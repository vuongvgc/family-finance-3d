import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  Check,
  CreditCard,
  ImagePlus,
  Loader2,
  Lock,
  Mic,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Type,
  Wallet,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  FAMILY_MEMBERS,
  INCOME_CATEGORIES,
  SPENDER_OPTIONS,
  ZONES,
  formatPeriodKeyLabel,
  formatVND,
  getMemberDisplayName,
  getPeriodKeyFromDate,
  isMonthClosed,
  type MemberId,
  type PaymentMethod,
  type TransactionType,
  type ZoneId,
} from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';
import { playCoinSound } from '../../lib/soundEffects';

export interface VoiceDraftItem {
  id: string;
  tx_type: TransactionType;
  member_id: MemberId;
  zone: ZoneId | 'income';
  category: string;
  amount: number;
  payment_method: PaymentMethod;
  note: string;
  date: string;
  needs_review: boolean;
}

interface VoiceExpenseModalProps {
  open: boolean;
  onClose: () => void;
  onSaved?: (count: number, totalExpense: number) => void;
}

type Stage = 'capture' | 'analyzing' | 'review';
type CaptureMode = 'voice' | 'bill' | 'text';

function getLocalToday(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function pickSupportedAudioMime(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return '';
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
    reader.readAsDataURL(blob);
  });
}

function compressImageToJpegBase64(
  file: File,
  maxDim = 1400,
  quality = 0.82
): Promise<{ base64: string; previewUrl: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = maxDim / Math.max(width, height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(url);
          reject(new Error('Không thể xử lý ảnh trên trình duyệt này.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        URL.revokeObjectURL(url);
        const commaIdx = dataUrl.indexOf(',');
        resolve({
          base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
          previewUrl: dataUrl,
          mimeType: 'image/jpeg',
        });
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Không thể đọc tệp ảnh này. Hãy chọn ảnh JPG/PNG khác.'));
    };
    img.src = url;
  });
}

function formatTimer(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function resolveZoneForCategory(txType: TransactionType, categoryId: string): ZoneId | 'income' {
  if (txType === 'income') return 'income';
  return CATEGORIES.find((c) => c.id === categoryId)?.zone ?? 'daily';
}

export function VoiceExpenseModal({ open, onClose, onSaved }: VoiceExpenseModalProps) {
  const { activeMember, deviceMember, memberNames, monthlyClosings, addTransaction } =
    useFinanceStore();

  const [stage, setStage] = useState<Stage>('capture');
  const [captureMode, setCaptureMode] = useState<CaptureMode>('voice');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [storyText, setStoryText] = useState('');
  const [billPreview, setBillPreview] = useState<string | null>(null);
  const [billBase64, setBillBase64] = useState<string | null>(null);
  const [billMime, setBillMime] = useState<string>('image/jpeg');
  const [billHint, setBillHint] = useState('');
  const [transcript, setTranscript] = useState('');
  const [items, setItems] = useState<VoiceDraftItem[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);

  const defaultMember: MemberId = useMemo(() => {
    if (activeMember !== 'all') return activeMember;
    return deviceMember ?? 'family';
  }, [activeMember, deviceMember]);

  const supportsMediaRecorder =
    typeof window !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const stopMediaResources = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaStreamRef.current) {
      for (const track of mediaStreamRef.current.getTracks()) {
        track.stop();
      }
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  // Reset state whenever modal opens/closes
  useEffect(() => {
    if (!open) {
      cancelledRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      stopMediaResources();
      setIsRecording(false);
      setRecordSeconds(0);
      return;
    }

    cancelledRef.current = false;
    setStage('capture');
    setCaptureMode(supportsMediaRecorder ? 'voice' : 'text');
    setErrorMsg(null);
    setTranscript('');
    setItems([]);
    setStoryText('');
    setBillPreview(null);
    setBillBase64(null);
    setBillHint('');
    setSaving(false);
  }, [open, supportsMediaRecorder]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      stopMediaResources();
    };
  }, []);

  const analyzePayload = async (payload: {
    audioBase64?: string;
    mimeType?: string;
    imageBase64?: string;
    imageMimeType?: string;
    text?: string;
  }) => {
    setStage('analyzing');
    setErrorMsg(null);

    try {
      const resp = await fetch('/api/parse-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          today: getLocalToday(),
          defaultMemberId: defaultMember,
          memberNames,
        }),
      });

      const data = (await resp.json().catch(() => ({}))) as {
        error?: string;
        transcript?: string;
        items?: Array<Omit<VoiceDraftItem, 'id'>>;
      };

      if (!resp.ok) {
        throw new Error(data.error || `Không thể phân tích (mã lỗi ${resp.status}).`);
      }

      const nextTranscript = data.transcript || payload.text || '';
      const rawItems = Array.isArray(data.items) ? data.items : [];

      if (rawItems.length === 0) {
        setTranscript(nextTranscript);
        setErrorMsg(
          nextTranscript
            ? `AI nghe được: "${nextTranscript}" nhưng không thấy khoản chi tiêu nào cụ thể. Bạn thử nói rõ món và số tiền hơn nhé.`
            : 'Không nghe rõ khoản chi tiêu nào. Bạn hãy thử ghi âm lại nhé.'
        );
        setStage('capture');
        return;
      }

      const mapped: VoiceDraftItem[] = rawItems.map((it, idx) => ({
        ...it,
        id: `draft-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      }));

      setTranscript(nextTranscript);
      setItems((prev) => (prev.length > 0 ? [...prev, ...mapped] : mapped));
      setStage('review');
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi kết nối AI. Vui lòng thử lại.';
      setErrorMsg(msg);
      setStage('capture');
    }
  };

  const startRecording = async () => {
    if (!supportsMediaRecorder) {
      setErrorMsg('Trình duyệt không hỗ trợ ghi âm. Hãy chuyển sang tab "Gõ kể chuyện".');
      setCaptureMode('text');
      return;
    }

    setErrorMsg(null);
    cancelledRef.current = false;
    audioChunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = pickSupportedAudioMime();
      const options: MediaRecorderOptions = {};
      if (preferredMime) options.mimeType = preferredMime;
      options.audioBitsPerSecond = 32000;

      const recorder = new MediaRecorder(stream, options);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mimeUsed = recorder.mimeType || preferredMime || 'audio/webm';
        const chunks = [...audioChunksRef.current];
        stopMediaResources();
        setIsRecording(false);

        if (cancelledRef.current) return;

        const blob = new Blob(chunks, { type: mimeUsed });
        if (blob.size < 800) {
          setErrorMsg('Đoạn ghi âm quá ngắn. Hãy bấm giữ hoặc nói rõ ít nhất 1-2 giây nhé.');
          return;
        }

        const base64 = await blobToBase64(blob);
        await analyzePayload({ audioBase64: base64, mimeType: mimeUsed });
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((prev) => {
          if (prev >= 179) {
            // Auto-stop at 3 minutes to keep payload fast
            recorder.stop();
            return 180;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      stopMediaResources();
      setIsRecording(false);
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Bạn chưa cấp quyền Micro cho trình duyệt. Hãy bật quyền Micro hoặc dùng tab "Gõ kể chuyện".'
          : 'Không thể khởi động Micro. Hãy kiểm tra thiết bị hoặc dùng tab "Gõ kể chuyện".';
      setErrorMsg(msg);
    }
  };

  const stopAndAnalyze = () => {
    cancelledRef.current = false;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const cancelRecording = () => {
    cancelledRef.current = true;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    } else {
      stopMediaResources();
      setIsRecording(false);
    }
    setRecordSeconds(0);
  };

  const handleAnalyzeText = () => {
    const trimmed = storyText.trim();
    if (!trimmed) {
      setErrorMsg('Hãy nhập hoặc dán đoạn kể chi tiêu trước khi phân tích nhé.');
      return;
    }
    void analyzePayload({ text: trimmed });
  };

  const handleBillFileChange = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    try {
      const compressed = await compressImageToJpegBase64(file);
      setBillPreview(compressed.previewUrl);
      setBillBase64(compressed.base64);
      setBillMime(compressed.mimeType);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không đọc được ảnh hóa đơn.');
    }
  };

  const handleAnalyzeBill = () => {
    if (!billBase64) {
      setErrorMsg('Hãy chụp hoặc chọn một ảnh hóa đơn / biên lai chuyển khoản trước nhé.');
      return;
    }
    void analyzePayload({
      imageBase64: billBase64,
      imageMimeType: billMime,
      text: billHint.trim() || undefined,
    });
  };

  const updateItem = (id: string, patch: Partial<VoiceDraftItem>) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const next: VoiceDraftItem = { ...item, ...patch };
        if (patch.tx_type && patch.tx_type !== item.tx_type) {
          if (patch.tx_type === 'income') {
            next.zone = 'income';
            next.category = 'salary';
            next.payment_method = 'cash';
            if (next.member_id === 'family') next.member_id = deviceMember ?? 'chong';
          } else {
            next.zone = 'daily';
            next.category = 'daily_meals';
          }
        } else if (patch.category) {
          next.zone = resolveZoneForCategory(next.tx_type, patch.category);
        }
        if (next.amount > 0 && next.note.trim()) {
          next.needs_review = false;
        }
        return next;
      })
    );
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const addEmptyItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        tx_type: 'expense',
        member_id: defaultMember,
        zone: 'daily',
        category: 'daily_meals',
        amount: 0,
        payment_method: 'cash',
        note: '',
        date: getLocalToday(),
        needs_review: true,
      },
    ]);
  };

  const validItems = useMemo(() => items.filter((i) => i.amount > 0), [items]);
  const totalExpense = useMemo(
    () => validItems.filter((i) => i.tx_type === 'expense').reduce((s, i) => s + i.amount, 0),
    [validItems]
  );
  const totalIncome = useMemo(
    () => validItems.filter((i) => i.tx_type === 'income').reduce((s, i) => s + i.amount, 0),
    [validItems]
  );
  const invalidCount = items.length - validItems.length;
  const closedPeriodLabels = useMemo(() => {
    const keys = new Set<string>();
    for (const item of validItems) {
      if (isMonthClosed(monthlyClosings, item.date || undefined)) {
        keys.add(getPeriodKeyFromDate(item.date || undefined));
      }
    }
    return Array.from(keys).map(formatPeriodKeyLabel);
  }, [validItems, monthlyClosings]);
  const hasClosedItems = closedPeriodLabels.length > 0;

  const handleConfirmSave = async () => {
    if (validItems.length === 0 || saving || hasClosedItems) return;
    setSaving(true);
    try {
      let savedCount = 0;
      for (const item of validItems) {
        const spentAt = item.date ? `${item.date}T12:00:00` : undefined;
        const catLabel =
          item.tx_type === 'income'
            ? INCOME_CATEGORIES.find((c) => c.id === item.category)?.label
            : CATEGORIES.find((c) => c.id === item.category)?.label;

        const created = await addTransaction({
          tx_type: item.tx_type,
          payment_method: item.tx_type === 'income' ? 'cash' : item.payment_method,
          member_id: item.member_id,
          zone: resolveZoneForCategory(item.tx_type, item.category),
          category: item.category,
          amount: item.amount,
          note: item.note.trim() || catLabel || 'Khoản chi',
          spent_at: spentAt,
        });
        if (!created) {
          setErrorMsg(
            `Không thể lưu khoản "${item.note || catLabel || 'giao dịch'}" vì tháng này đã chốt sổ hoặc có lỗi đồng bộ.`
          );
          return;
        }
        savedCount += 1;
      }
      playCoinSound();
      onSaved?.(savedCount, totalExpense);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-gradient-to-r from-amber-50/90 via-orange-50/70 to-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-orange-500/25">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Nhập chi tiêu bằng AI
              </h2>
              <p className="text-[11px] font-medium text-slate-500">
                {stage === 'review'
                  ? 'Kiểm tra & chỉnh sửa trước khi xác nhận lưu'
                  : 'Nói kể chuyện, chụp ảnh hóa đơn hoặc gõ tự nhiên'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="w-8 h-8 rounded-full bg-white hover:bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STAGE 1: CAPTURE */}
          {stage === 'capture' && (
            <div className="space-y-4">
              {/* Mode switcher */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => setCaptureMode('voice')}
                  disabled={isRecording}
                  className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    captureMode === 'voice'
                      ? 'bg-white text-orange-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" /> Nói
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode('bill')}
                  disabled={isRecording}
                  className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    captureMode === 'bill'
                      ? 'bg-white text-emerald-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" /> Chụp bill
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode('text')}
                  disabled={isRecording}
                  className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    captureMode === 'text'
                      ? 'bg-white text-indigo-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Type className="w-3.5 h-3.5" /> Gõ kể
                </button>
              </div>

              {captureMode === 'voice' ? (
                <div className="flex flex-col items-center text-center py-4 space-y-4">
                  <div className="relative flex items-center justify-center">
                    {isRecording && (
                      <>
                        <span className="absolute w-32 h-32 rounded-full bg-orange-400/20 animate-ping" />
                        <span className="absolute w-28 h-28 rounded-full bg-rose-400/25 animate-pulse" />
                      </>
                    )}
                    <button
                      type="button"
                      onClick={isRecording ? stopAndAnalyze : () => void startRecording()}
                      className={`relative z-10 w-24 h-24 rounded-full flex flex-col items-center justify-center text-white shadow-2xl active:scale-95 transition-all cursor-pointer ${
                        isRecording
                          ? 'bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-500/40'
                          : 'bg-gradient-to-br from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-orange-500/40'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-7 h-7 fill-current" />
                          <span className="text-[10px] font-extrabold mt-1">Xong</span>
                        </>
                      ) : (
                        <>
                          <Mic className="w-9 h-9" />
                          <span className="text-[10px] font-extrabold mt-0.5">Bấm kể</span>
                        </>
                      )}
                    </button>
                  </div>

                  {isRecording ? (
                    <div className="space-y-2">
                      <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-xs font-extrabold">
                        <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                        Đang nghe... {formatTimer(recordSeconds)}
                      </div>
                      <p className="text-xs text-slate-500">
                        Cứ kể tự nhiên cả ngày, nói xong bấm nút đỏ để AI tách danh sách.
                      </p>
                      <button
                        type="button"
                        onClick={cancelRecording}
                        className="text-xs font-bold text-slate-400 hover:text-slate-700 underline cursor-pointer"
                      >
                        Hủy đoạn ghi âm này
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-2 max-w-sm">
                      <p className="text-sm font-bold text-slate-800">
                        Chạm Micro và kể lại hôm nay nhà mình đã chi gì
                      </p>
                      <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200/70 text-left text-xs text-amber-950/85 leading-relaxed">
                        <div className="font-extrabold text-amber-800 mb-1">💡 Ví dụ bạn có thể nói:</div>
                        “Sáng hai vợ chồng ăn phở 90 nghìn, cà phê 65k. Trưa anh đổ xăng ô tô 800k quẹt thẻ tín dụng. Chiều mua sữa cho Winie sáu trăm rưỡi, tối đi chợ 180k.”
                      </div>
                    </div>
                  )}
                </div>
              ) : captureMode === 'bill' ? (
                <div className="space-y-3">
                  {/* Hidden file inputs for camera & gallery */}
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      void handleBillFileChange(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                  <input
                    ref={galleryInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handleBillFileChange(e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />

                  {billPreview ? (
                    <div className="relative rounded-2xl overflow-hidden border border-slate-200 bg-slate-950/5">
                      <img
                        src={billPreview}
                        alt="Ảnh hóa đơn xem trước"
                        className="w-full max-h-60 object-contain mx-auto"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setBillPreview(null);
                          setBillBase64(null);
                        }}
                        className="absolute top-2 right-2 px-2.5 py-1 rounded-xl bg-slate-900/75 text-white text-[11px] font-bold hover:bg-slate-900 cursor-pointer"
                      >
                        Đổi ảnh
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        className="flex flex-col items-center justify-center gap-2 py-7 px-3 rounded-2xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 text-emerald-800 transition-all cursor-pointer"
                      >
                        <Camera className="w-8 h-8 text-emerald-600" />
                        <span className="text-xs font-extrabold">Chụp ảnh hóa đơn</span>
                        <span className="text-[10px] font-medium text-emerald-700/80">
                          Mở camera ngay
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => galleryInputRef.current?.click()}
                        className="flex flex-col items-center justify-center gap-2 py-7 px-3 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/60 hover:bg-sky-50 text-sky-800 transition-all cursor-pointer"
                      >
                        <ImagePlus className="w-8 h-8 text-sky-600" />
                        <span className="text-xs font-extrabold">Chọn từ thư viện</span>
                        <span className="text-[10px] font-medium text-sky-700/80">
                          Bill chuyển khoản / Shopee
                        </span>
                      </button>
                    </div>
                  )}

                  <input
                    type="text"
                    value={billHint}
                    onChange={(e) => setBillHint(e.target.value)}
                    placeholder="Ghi chú thêm (không bắt buộc, VD: Quẹt thẻ tín dụng, mua cho Winie...)"
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-emerald-400 px-3.5 py-2.5 text-xs font-medium text-slate-800 outline-none"
                  />

                  <button
                    type="button"
                    disabled={!billBase64}
                    onClick={handleAnalyzeBill}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 disabled:opacity-45 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-lg shadow-emerald-500/25 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" /> Đọc hóa đơn bằng AI
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700">
                    Kể lại các khoản chi trong ngày (tự nhiên như nhắn tin):
                  </label>
                  <textarea
                    rows={4}
                    value={storyText}
                    onChange={(e) => setStoryText(e.target.value)}
                    placeholder="VD: Sáng ăn phở 90k, uống cafe 65k. Trưa đổ xăng ô tô 800k quẹt thẻ. Chiều mua sữa cho Winie 650 nghìn, tối đi chợ 180k..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-indigo-400 focus:ring-2 focus:ring-indigo-100 p-3.5 text-sm text-slate-800 outline-none resize-none"
                  />
                  <button
                    type="button"
                    onClick={handleAnalyzeText}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white font-extrabold text-sm shadow-lg shadow-indigo-500/25 active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" /> Phân tích ra danh sách chi tiêu
                  </button>
                </div>
              )}

              {/* If user returned from review to record more */}
              {items.length > 0 && !isRecording && (
                <button
                  type="button"
                  onClick={() => setStage('review')}
                  className="w-full py-2.5 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  ← Quay lại danh sách đang có ({items.length} khoản)
                </button>
              )}
            </div>
          )}

          {/* STAGE 2: ANALYZING */}
          {stage === 'analyzing' && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-3">
              <div className="w-16 h-16 rounded-3xl bg-gradient-to-br from-amber-100 to-orange-100 flex items-center justify-center text-orange-600 shadow-inner">
                <Loader2 className="w-8 h-8 animate-spin" />
              </div>
              <div className="text-sm font-extrabold text-slate-800">
                {captureMode === 'bill'
                  ? 'Gemini AI đang đọc hóa đơn & tách khoản chi...'
                  : 'Gemini AI đang nghe & tách từng khoản chi...'}
              </div>
              <p className="text-xs text-slate-500 max-w-xs">
                Tự động nhận diện số tiền, danh mục, người chi và tiền mặt / thẻ tín dụng.
              </p>
            </div>
          )}

          {/* STAGE 3: REVIEW & EDIT */}
          {stage === 'review' && (
            <div className="space-y-3.5">
              {/* Transcript box */}
              {transcript && (
                <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="font-extrabold text-slate-700">🎙️ Nội dung AI nghe được:</span>
                    <button
                      type="button"
                      onClick={() => setStage('capture')}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600 hover:text-orange-700 cursor-pointer"
                    >
                      <Mic className="w-3 h-3" /> Kể thêm
                    </button>
                  </div>
                  <p className="italic leading-relaxed text-slate-700">“{transcript}”</p>
                </div>
              )}

              {/* Editable draft list */}
              <div className="space-y-2.5">
                {items.map((item, idx) => {
                  const isIncome = item.tx_type === 'income';
                  const memberChoices = isIncome ? FAMILY_MEMBERS : SPENDER_OPTIONS;
                  const warn = item.needs_review || item.amount <= 0;

                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border transition-all space-y-2.5 ${
                        warn
                          ? 'bg-amber-50/60 border-amber-300 shadow-sm'
                          : 'bg-white border-slate-200 shadow-xs'
                      }`}
                    >
                      {/* Top row: Index + Type toggle + Note + Delete */}
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-600 text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateItem(item.id, { tx_type: isIncome ? 'expense' : 'income' })
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer ${
                            isIncome
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-rose-100 text-rose-700'
                          }`}
                          title="Bấm để đổi Chi / Thu"
                        >
                          {isIncome ? '+ Thu' : '- Chi'}
                        </button>
                        <input
                          type="text"
                          value={item.note}
                          onChange={(e) => updateItem(item.id, { note: e.target.value })}
                          placeholder="Ghi chú khoản chi..."
                          className="flex-1 min-w-0 text-sm font-bold text-slate-800 bg-transparent border-b border-transparent focus:border-sky-400 outline-none py-0.5"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label="Xóa khoản này"
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Middle row: Amount + Payment method + Date */}
                      <div className="grid grid-cols-12 gap-2 items-center">
                        <div className="col-span-5 relative">
                          <input
                            type="text"
                            inputMode="numeric"
                            value={item.amount > 0 ? item.amount.toLocaleString('vi-VN') : ''}
                            onChange={(e) => {
                              const num = Number(e.target.value.replace(/\D/g, '')) || 0;
                              updateItem(item.id, { amount: num });
                            }}
                            placeholder="Nhập số tiền"
                            className={`w-full rounded-xl border px-2.5 py-1.5 pr-6 text-sm font-extrabold outline-none ${
                              item.amount <= 0
                                ? 'border-amber-400 bg-white text-rose-600'
                                : isIncome
                                  ? 'border-slate-200 bg-slate-50 text-emerald-700 focus:bg-white focus:border-emerald-400'
                                  : 'border-slate-200 bg-slate-50 text-slate-900 focus:bg-white focus:border-sky-400'
                            }`}
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                            đ
                          </span>
                        </div>

                        {!isIncome ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateItem(item.id, {
                                payment_method:
                                  item.payment_method === 'credit_card' ? 'cash' : 'credit_card',
                              })
                            }
                            className={`col-span-3 flex items-center justify-center gap-1 py-1.5 px-2 rounded-xl border text-[11px] font-bold cursor-pointer ${
                              item.payment_method === 'credit_card'
                                ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                                : 'bg-slate-50 border-slate-200 text-slate-600'
                            }`}
                            title="Bấm để đổi Tiền mặt / Thẻ tín dụng"
                          >
                            {item.payment_method === 'credit_card' ? (
                              <>
                                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Thẻ TD</span>
                              </>
                            ) : (
                              <>
                                <Wallet className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">Tiền mặt</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="col-span-3 text-center text-[11px] font-bold text-emerald-600 bg-emerald-50 rounded-xl py-1.5">
                            Thu nhập
                          </div>
                        )}

                        <input
                          type="date"
                          value={item.date}
                          onChange={(e) => updateItem(item.id, { date: e.target.value })}
                          className="col-span-4 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-2 py-1.5 text-[11px] font-bold text-slate-700 outline-none"
                        />
                      </div>

                      {/* Bottom row: Member + Category */}
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={item.member_id}
                          onChange={(e) =>
                            updateItem(item.id, { member_id: e.target.value as MemberId })
                          }
                          className="rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none"
                        >
                          {memberChoices.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.emoji} {getMemberDisplayName(m.id, memberNames)}
                            </option>
                          ))}
                        </select>

                        <select
                          value={item.category}
                          onChange={(e) => updateItem(item.id, { category: e.target.value })}
                          className="rounded-xl border border-slate-200 bg-slate-50 focus:bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 outline-none"
                        >
                          {isIncome
                            ? INCOME_CATEGORIES.map((c) => (
                                <option key={c.id} value={c.id}>
                                  💰 {c.label}
                                </option>
                              ))
                            : (Object.keys(ZONES) as ZoneId[]).map((zId) => {
                                const zMeta = ZONES[zId];
                                const zCats = CATEGORIES.filter((c) => c.zone === zId);
                                return (
                                  <optgroup key={zId} label={`${zMeta.emoji} ${zMeta.label}`}>
                                    {zCats.map((c) => (
                                      <option key={c.id} value={c.id}>
                                        {c.label}
                                      </option>
                                    ))}
                                  </optgroup>
                                );
                              })}
                        </select>
                      </div>

                      {isMonthClosed(monthlyClosings, item.date || undefined) && (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-rose-700">
                          <Lock className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            Tháng {formatPeriodKeyLabel(getPeriodKeyFromDate(item.date || undefined))} đã
                            chốt sổ — đổi sang ngày tháng khác hoặc mở lại sổ trong Báo cáo
                          </span>
                        </div>
                      )}

                      {warn && (
                        <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-700">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {item.amount <= 0
                              ? 'Thiếu số tiền — hãy nhập số tiền trước khi lưu'
                              : 'AI chưa chắc chắn — bạn kiểm tra lại khoản này nhé'}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Add row / Re-record actions */}
              <div className="flex items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={addEmptyItem}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm dòng
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setItems([]);
                    setTranscript('');
                    setStage('capture');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Ghi lại từ đầu
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer in Review Stage */}
        {stage === 'review' && (
          <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/90 space-y-2.5">
            {hasClosedItems && (
              <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800">
                <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                <span>
                  Có khoản thuộc tháng {closedPeriodLabels.join(', ')} đã chốt sổ. Vui lòng đổi ngày
                  hoặc vào Báo cáo → Mở lại sổ trước khi lưu.
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-xs">
              <div className="font-bold text-slate-600">
                Tổng cộng ({validItems.length} khoản hợp lệ
                {invalidCount > 0 ? `, ${invalidCount} thiếu tiền` : ''})
              </div>
              <div className="flex items-center gap-3 font-extrabold">
                {totalExpense > 0 && (
                  <span className="text-rose-600">Chi: {formatVND(totalExpense)}</span>
                )}
                {totalIncome > 0 && (
                  <span className="text-emerald-600">Thu: +{formatVND(totalIncome)}</span>
                )}
              </div>
            </div>
            <button
              type="button"
              disabled={validItems.length === 0 || saving || hasClosedItems}
              onClick={() => void handleConfirmSave()}
              className={`w-full flex items-center justify-center gap-2 py-3 rounded-2xl disabled:opacity-50 disabled:cursor-not-allowed text-white font-extrabold text-sm shadow-lg active:scale-[0.99] transition-all cursor-pointer ${
                hasClosedItems
                  ? 'bg-slate-400 shadow-none'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-emerald-500/25'
              }`}
            >
              {hasClosedItems ? (
                <>
                  <Lock className="w-4 h-4" /> Tháng {closedPeriodLabels.join(', ')} đã chốt sổ
                </>
              ) : saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Đang lưu...
                </>
              ) : (
                <>
                  <Check className="w-4.5 h-4.5" /> Xác nhận lưu ({validItems.length} khoản)
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
