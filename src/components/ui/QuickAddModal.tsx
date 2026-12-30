import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Lock, Mic, MicOff, Sparkles, X } from 'lucide-react';
import {
  CATEGORIES,
  FAMILY_MEMBERS,
  INCOME_CATEGORIES,
  SPENDER_OPTIONS,
  ZONES,
  addMonthsToDateStr,
  findPossibleDuplicate,
  formatPeriodKeyLabel,
  formatVND,
  getActiveTetYear,
  getCategoriesForMember,
  getMemberDisplayName,
  getMemberMeta,
  getPeriodKeyFromDate,
  getZonesForMember,
  isMonthClosed,
  resolveTransactionZone,
  type MemberId,
  type PaymentMethod,
  type TransactionType,
  type ZoneId,
} from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';
import { playCoinSound } from '../../lib/soundEffects';
import {
  parseVietnameseMultiEntry,
  parseVietnameseQuickEntry,
  type ParsedQuickEntry,
} from '../../lib/quickParser';

const EXPENSE_QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000, 1_000_000, 5_000_000];
const INCOME_QUICK_AMOUNTS = [1_000_000, 5_000_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000];

export function QuickAddModal() {
  const {
    quickAddOpen,
    quickAddPreset,
    editingTransaction,
    activeMember,
    deviceMember,
    memberNames,
    transactions,
    monthlyClosings,
    closeQuickAdd,
    addTransaction,
    updateTransaction,
  } = useFinanceStore();

  const [txType, setTxType] = useState<TransactionType>('expense');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [memberId, setMemberId] = useState<MemberId>('family');
  const [zone, setZone] = useState<ZoneId>('home');
  const [category, setCategory] = useState<string>('food');
  const [amountStr, setAmountStr] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [quickLine, setQuickLine] = useState<string>('');
  const [batchEntries, setBatchEntries] = useState<ParsedQuickEntry[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [dateStr, setDateStr] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [saving, setSaving] = useState(false);
  const [installments, setInstallments] = useState<number>(1);
  const activeTetYear = useMemo(() => getActiveTetYear(), []);
  const [tetYear, setTetYear] = useState<number | null>(null);
  const categoryTouchedRef = useRef(false);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const supportsVoice =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const visibleZones = useMemo(
    () => getZonesForMember(memberId),
    [memberId]
  );

  const zoneCategories = useMemo(
    () => getCategoriesForMember(zone, memberId),
    [zone, memberId]
  );

  const memberOptions = txType === 'income' ? FAMILY_MEMBERS : SPENDER_OPTIONS;

  const activeSuggestions = useMemo(() => {
    if (txType === 'income') {
      return INCOME_CATEGORIES.find((c) => c.id === category)?.suggestions ?? [];
    }
    return CATEGORIES.find((c) => c.id === category)?.suggestions ?? [];
  }, [txType, category]);

  useEffect(() => {
    if (!quickAddOpen) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    if (editingTransaction) {
      const isInc =
        editingTransaction.tx_type === 'income' || editingTransaction.zone === 'income';
      setTxType(isInc ? 'income' : 'expense');
      setPaymentMethod(editingTransaction.payment_method ?? 'cash');
      setMemberId(editingTransaction.member_id);
      if (!isInc) {
        const resolved = resolveTransactionZone(editingTransaction);
        if (resolved !== 'income') setZone(resolved);
      }
      setCategory(editingTransaction.category);
      setAmountStr(editingTransaction.amount.toLocaleString('vi-VN'));
      setNote(editingTransaction.note || '');
      setTetYear(editingTransaction.tet_year ?? null);
      setDateStr(new Date(editingTransaction.spent_at).toISOString().slice(0, 10));
      return;
    }

    const nextType: TransactionType = quickAddPreset?.tx_type ?? 'expense';
    setTxType(nextType);
    setPaymentMethod('cash');

    const requestedZone = quickAddPreset?.zone ?? 'home';
    const personalFallback: MemberId = deviceMember ?? (nextType === 'income' ? 'chong' : 'vo');
    const defaultMember: MemberId =
      activeMember !== 'all'
        ? nextType === 'income' && activeMember === 'family'
          ? deviceMember ?? 'chong'
          : activeMember
        : nextType === 'income'
          ? personalFallback
          : requestedZone === 'home' || requestedZone === 'travel'
            ? 'family'
            : personalFallback;
    setMemberId(defaultMember);

    if (nextType === 'income') {
      setCategory(quickAddPreset?.category ?? 'salary');
    } else {
      const allowedZones = getZonesForMember(defaultMember);
      const nextZone = allowedZones.includes(requestedZone)
        ? requestedZone
        : allowedZones[0] ?? 'home';
      setZone(nextZone);
      const allowedCats = getCategoriesForMember(nextZone, defaultMember);
      const defaultCat =
        quickAddPreset?.category && allowedCats.some((c) => c.id === quickAddPreset.category)
          ? quickAddPreset.category
          : allowedCats[0]?.id ?? CATEGORIES.find((c) => c.zone === nextZone)?.id ?? 'food';
      setCategory(defaultCat);
    }

    setAmountStr('');
    setNote('');
    setQuickLine('');
    setBatchEntries([]);
    setInstallments(1);
    setTetYear(quickAddPreset?.tet_year ?? null);
    categoryTouchedRef.current = false;
    setDateStr(new Date().toISOString().slice(0, 10));

    if (quickAddPreset?.autoVoice && supportsVoice) {
      // Start voice recognition right away when opened from the outer Mic FAB
      const timer = window.setTimeout(() => {
        startVoiceInput();
      }, 60);
      return () => window.clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quickAddOpen, quickAddPreset, editingTransaction, activeMember]);

  const handleQuickLineChange = (val: string) => {
    setQuickLine(val);
    const entries = parseVietnameseMultiEntry(val);
    if (entries.length >= 2) {
      setBatchEntries(entries);
      return;
    }
    setBatchEntries([]);
    const parsed = entries[0];
    if (!parsed) return;
    if (parsed.tx_type) setTxType(parsed.tx_type);
    if (parsed.payment_method) setPaymentMethod(parsed.payment_method);
    if (parsed.member_id) setMemberId(parsed.member_id);
    if (parsed.zone) setZone(parsed.zone);
    if (parsed.category) setCategory(parsed.category);
    if (parsed.amount) setAmountStr(parsed.amount.toLocaleString('vi-VN'));
    if (parsed.note) setNote(parsed.note);
  };

  const handleNoteChange = (val: string) => {
    setNote(val);
    // Auto-suggest zone & category from the note unless the user already picked one manually
    if (editingTransaction || categoryTouchedRef.current || txType !== 'expense') return;
    const parsed = parseVietnameseQuickEntry(val);
    if (!parsed?.zone || !parsed.category) return;
    const allowed = getCategoriesForMember(parsed.zone, memberId);
    if (!allowed.some((c) => c.id === parsed.category)) return;
    setZone(parsed.zone);
    setCategory(parsed.category);
  };

  const startVoiceInput = () => {
    type SpeechRecCtor = new () => {
      lang: string;
      interimResults: boolean;
      continuous: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) return;

    try {
      recognitionRef.current?.stop();
      const rec = new SpeechRec();
      rec.lang = 'vi-VN';
      rec.interimResults = true;
      rec.continuous = false;

      rec.onresult = (event) => {
        let transcript = '';
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        handleQuickLineChange(transcript);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);

      recognitionRef.current = rec;
      setIsListening(true);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    startVoiceInput();
  };

  if (!quickAddOpen) return null;

  const handleMemberChange = (nextMember: MemberId) => {
    setMemberId(nextMember);
    if (txType === 'expense') {
      const allowedZones = getZonesForMember(nextMember);
      const nextZone = allowedZones.includes(zone) ? zone : allowedZones[0] ?? 'home';
      if (nextZone !== zone) setZone(nextZone);
      const allowedCats = getCategoriesForMember(nextZone, nextMember);
      if (!allowedCats.some((c) => c.id === category)) {
        if (allowedCats[0]) setCategory(allowedCats[0].id);
      }
    }
  };

  const handleTypeSwitch = (nextType: TransactionType) => {
    setTxType(nextType);
    if (nextType === 'income') {
      if (memberId === 'family') setMemberId('chong');
      setCategory('salary');
    } else {
      const allowedZones = getZonesForMember(memberId);
      const nextZone = allowedZones.includes(zone) ? zone : allowedZones[0] ?? 'home';
      setZone(nextZone);
      const firstCat = getCategoriesForMember(nextZone, memberId)[0];
      setCategory(firstCat?.id ?? 'food');
    }
  };

  const handleZoneChange = (nextZone: ZoneId) => {
    categoryTouchedRef.current = true;
    setZone(nextZone);
    const firstCat = getCategoriesForMember(nextZone, memberId)[0];
    if (firstCat) setCategory(firstCat.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || isPeriodLocked) return;

    // Multi-item batch save from voice/text (e.g. "ăn sáng 45k, cafe 35k, sữa winie 650k")
    if (!editingTransaction && batchEntries.length >= 2) {
      setSaving(true);
      const spentAt = dateStr ? `${dateStr}T12:00:00` : undefined;
      let savedAny = false;
      for (const entry of batchEntries) {
        if (!entry.amount || entry.amount <= 0) continue;
        const entryType: TransactionType = entry.tx_type ?? 'expense';
        const entryZone: ZoneId | 'income' =
          entryType === 'income' ? 'income' : entry.zone ?? 'daily';
        const entryMember: MemberId =
          entry.member_id ??
          (entryType === 'income'
            ? deviceMember ?? 'chong'
            : activeMember !== 'all'
              ? activeMember
              : deviceMember ?? 'vo');
        const entryCat =
          entry.category ??
          (entryType === 'income'
            ? 'salary'
            : getCategoriesForMember(entryZone as ZoneId, entryMember)[0]?.id ?? 'daily_meals');
        const created = await addTransaction({
          tx_type: entryType,
          payment_method: entryType === 'income' ? 'cash' : entry.payment_method ?? 'cash',
          member_id: entryMember,
          zone: entryZone,
          category: entryCat,
          amount: entry.amount,
          note: entry.note,
          tet_year: tetYear,
          spent_at: spentAt,
        });
        if (!created) {
          setSaving(false);
          return;
        }
        savedAny = true;
      }
      if (savedAny) playCoinSound();
      setSaving(false);
      closeQuickAdd();
      return;
    }

    const numericAmount = Number(amountStr.replace(/\D/g, ''));
    if (!numericAmount || numericAmount <= 0) return;

    const fallbackLabel =
      txType === 'income'
        ? INCOME_CATEGORIES.find((c) => c.id === category)?.label
        : CATEGORIES.find((c) => c.id === category)?.label;

    setSaving(true);
    const payload = {
      tx_type: txType,
      payment_method: txType === 'income' ? ('cash' as const) : paymentMethod,
      member_id: memberId,
      zone: txType === 'income' ? ('income' as const) : zone,
      category,
      amount: numericAmount,
      note: note.trim() || fallbackLabel || '',
      tet_year: tetYear,
      spent_at: dateStr ? `${dateStr}T12:00:00` : undefined,
    };

    if (editingTransaction) {
      const ok = await updateTransaction(editingTransaction.id, payload);
      setSaving(false);
      if (ok) closeQuickAdd();
      return;
    } else if (txType === 'expense' && paymentMethod === 'credit_card' && installments > 1) {
      // Credit-card installment plan: one transaction per month, Kỳ i/N
      const baseNote = payload.note;
      for (let i = 0; i < installments; i++) {
        const instDate = i === 0 ? dateStr : addMonthsToDateStr(dateStr, i);
        const created = await addTransaction({
          ...payload,
          note: `${baseNote} (Kỳ ${i + 1}/${installments})`,
          spent_at: instDate ? `${instDate}T12:00:00` : undefined,
        });
        if (!created) {
          setSaving(false);
          return;
        }
      }
    } else {
      const created = await addTransaction(payload);
      if (!created) {
        setSaving(false);
        return;
      }
      if (txType === 'expense' && category === 'savings') {
        playCoinSound();
      }
    }
    setSaving(false);
    closeQuickAdd();
  };

  const quickAmounts = txType === 'income' ? INCOME_QUICK_AMOUNTS : EXPENSE_QUICK_AMOUNTS;
  const typedDigits = amountStr.replace(/\D/g, '');
  const typedNum = Number(typedDigits);
  // MoMo-style smart chips: typing "17" suggests 17.000 / 170.000 / 1.700.000
  const smartAmounts =
    typedDigits.length > 0 && typedDigits.length <= 3 && typedNum > 0
      ? Array.from(new Set([typedNum * 1_000, typedNum * 10_000, typedNum * 100_000, typedNum * 1_000_000]))
          .filter((v) => v <= 2_000_000_000)
          .slice(0, 4)
      : null;

  const noteForCompare =
    note.trim() ||
    (txType === 'income'
      ? INCOME_CATEGORIES.find((c) => c.id === category)?.label
      : CATEGORIES.find((c) => c.id === category)?.label) ||
    '';
  const possibleDuplicate =
    txType === 'expense' && typedNum > 0 && batchEntries.length < 2
      ? findPossibleDuplicate(
          { amount: typedNum, note: noteForCompare, category, dateStr },
          transactions,
          editingTransaction?.id
        )
      : undefined;
  const totalInstallment = typedNum * installments;

  const lockedPeriodLabels = (() => {
    const keys = new Set<string>();
    if (editingTransaction && isMonthClosed(monthlyClosings, editingTransaction.spent_at)) {
      keys.add(getPeriodKeyFromDate(editingTransaction.spent_at));
    }
    if (!editingTransaction && txType === 'expense' && paymentMethod === 'credit_card' && installments > 1) {
      for (let i = 0; i < installments; i++) {
        const instDate = i === 0 ? dateStr : addMonthsToDateStr(dateStr, i);
        if (isMonthClosed(monthlyClosings, instDate)) {
          keys.add(getPeriodKeyFromDate(instDate));
        }
      }
    } else if (isMonthClosed(monthlyClosings, dateStr)) {
      keys.add(getPeriodKeyFromDate(dateStr));
    }
    return Array.from(keys).map(formatPeriodKeyLabel);
  })();
  const isPeriodLocked = lockedPeriodLabels.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        {/* Header + Expense/Income Switch */}
        <div className="px-4 py-3 flex items-center justify-between border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => handleTypeSwitch('expense')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                txType === 'expense'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              💸 Chi tiêu
            </button>
            <button
              type="button"
              onClick={() => handleTypeSwitch('income')}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                txType === 'income'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-800'
              }`}
            >
              💰 Thu nhập
            </button>
          </div>
          <button
            type="button"
            onClick={closeQuickAdd}
            className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-4 space-y-3.5 overflow-y-auto flex-1">
            {/* 0. Nhập siêu nhanh 1 dòng kiểu Zalo + Nói tiếng Việt 🎤 (hỗ trợ nhiều khoản!) */}
            {!editingTransaction && (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Sparkles className="w-4 h-4 text-amber-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={quickLine}
                      onChange={(e) => handleQuickLineChange(e.target.value)}
                      placeholder={
                        isListening
                          ? 'Đang nghe... VD: "ăn sáng 45k, cafe 35k"'
                          : 'Gõ/nói 1 hoặc nhiều khoản: "ăn sáng 45k, cafe 35k"...'
                      }
                      className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-amber-50/75 border border-amber-200 focus:border-amber-400 focus:bg-white outline-none text-xs font-bold text-slate-800 placeholder:text-amber-700/60"
                    />
                  </div>
                  {supportsVoice && (
                    <button
                      type="button"
                      onClick={toggleVoiceInput}
                      title={isListening ? 'Dừng nghe' : 'Nói tiếng Việt để ghi nhanh'}
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                        isListening
                          ? 'bg-rose-500 text-white animate-pulse shadow-md shadow-rose-500/35'
                          : 'bg-amber-100 hover:bg-amber-200 text-amber-800'
                      }`}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                  )}
                </div>

                {/* Multi-item Batch Preview Card */}
                {batchEntries.length >= 2 && (
                  <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-amber-900">
                        ✨ Tách được {batchEntries.length} giao dịch
                      </span>
                      <span className="text-xs font-extrabold text-orange-700">
                        {formatVND(batchEntries.reduce((s, e) => s + (e.amount || 0), 0))}
                      </span>
                    </div>
                    <div className="space-y-1.5">
                      {batchEntries.map((entry, idx) => {
                        const mId =
                          entry.member_id ??
                          (activeMember !== 'all' ? activeMember : deviceMember ?? 'vo');
                        const mMeta = getMemberMeta(mId);
                        const catMeta =
                          entry.tx_type === 'income'
                            ? INCOME_CATEGORIES.find((c) => c.id === entry.category)
                            : CATEGORIES.find((c) => c.id === entry.category);
                        return (
                          <div
                            key={`${idx}-${entry.note}`}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/90 border border-amber-100"
                          >
                            <div className="min-w-0 flex items-center gap-1.5">
                              <span className="text-sm shrink-0">{mMeta.emoji}</span>
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-800 truncate">
                                  {entry.note}
                                </div>
                                <div className="text-[10px] font-semibold text-slate-400">
                                  {getMemberDisplayName(mId, memberNames)} •{' '}
                                  {catMeta?.label ?? 'Ăn uống hằng ngày'}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span className="text-xs font-extrabold text-slate-900">
                                {formatVND(entry.amount || 0)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setBatchEntries((prev) => prev.filter((_, i) => i !== idx))
                                }
                                title="Bỏ khoản này"
                                className="p-0.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 1. Thành viên / Chi chung */}
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
              {txType === 'income' ? 'Thu nhập của ai?' : 'Chi chung hay của ai?'}
            </label>
            <div className={`grid gap-1.5 ${txType === 'income' ? 'grid-cols-5' : 'grid-cols-3 sm:grid-cols-6'}`}>
              {memberOptions.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => handleMemberChange(m.id)}
                  className={`flex flex-col items-center py-2 px-1 rounded-2xl text-[11px] font-bold transition-all cursor-pointer ${
                    memberId === m.id
                      ? 'text-white shadow-md scale-105'
                      : m.isShared
                        ? 'bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  style={memberId === m.id ? { backgroundColor: m.color } : undefined}
                >
                  <span className="text-base">{m.emoji}</span>
                  <span className="mt-0.5 truncate max-w-full">
                    {getMemberDisplayName(m.id, memberNames)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Khu vực 3D (chỉ hiện các khu vực phù hợp với thành viên đang chọn!) */}
          {txType === 'expense' && (
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                Khu vực
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                {visibleZones.map((zId) => {
                  const z = ZONES[zId];
                  const active = zone === zId;
                  return (
                    <button
                      key={zId}
                      type="button"
                      onClick={() => handleZoneChange(zId)}
                      className={`min-w-0 flex flex-col items-center py-2 px-1 rounded-2xl text-[11px] font-bold transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white shadow-md'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      <span className="text-base">{z.emoji}</span>
                      <span className="mt-0.5 truncate max-w-full">{z.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 3. Mục chi tiết */}
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
              {txType === 'income' ? 'Nguồn thu' : 'Loại chi tiêu'}
            </label>
            <div className="flex flex-wrap gap-1.5">
              {(txType === 'income' ? INCOME_CATEGORIES : zoneCategories).map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    categoryTouchedRef.current = true;
                    setCategory(c.id);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    category === c.id
                      ? 'text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                  style={category === c.id ? { backgroundColor: c.color } : undefined}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          {/* Nguồn tiền (chỉ hiện cho Chi tiêu) */}
          {txType === 'expense' && (
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`py-2 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-sky-50 border-sky-400 text-sky-800 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                💵 Tiền mặt / TK
              </button>
              <button
                type="button"
                onClick={() => setPaymentMethod('credit_card')}
                className={`py-2 px-3 rounded-2xl text-xs font-bold border transition-all cursor-pointer ${
                  paymentMethod === 'credit_card'
                    ? 'bg-purple-50 border-purple-400 text-purple-800 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100'
                }`}
              >
                💳 Thẻ tín dụng
              </button>
            </div>
          )}

          {/* 4. Số tiền */}
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
              Số tiền (VNĐ)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={amountStr}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setAmountStr(digits ? Number(digits).toLocaleString('vi-VN') : '');
              }}
              placeholder={txType === 'income' ? 'VD: 20.000.000' : 'VD: 250.000'}
              required={batchEntries.length < 2}
              className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-xl font-extrabold text-slate-900"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {(smartAmounts ?? quickAmounts).map((amt) => (
                <button
                  key={amt}
                  type="button"
                  onClick={() => setAmountStr(amt.toLocaleString('vi-VN'))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    txType === 'income'
                      ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'
                      : 'bg-sky-50 hover:bg-sky-100 text-sky-700'
                  }`}
                >
                  {amt >= 1_000_000 ? `${amt / 1_000_000}tr` : `${amt / 1_000}k`}
                </button>
              ))}
            </div>
          </div>

          {/* Credit card installment plan */}
          {txType === 'expense' && paymentMethod === 'credit_card' && !editingTransaction && (
            <div className="p-2.5 rounded-2xl bg-purple-50/80 border border-purple-200 space-y-1.5">
              <div className="text-[11px] font-extrabold text-purple-900">
                💳 Chia trả góp qua thẻ (số tiền phía trên = tiền mỗi kỳ)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 3, 6, 9, 12].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setInstallments(n)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                      installments === n
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'bg-white text-purple-800 border border-purple-200 hover:bg-purple-100'
                    }`}
                  >
                    {n === 1 ? 'Trả 1 lần' : `${n} tháng`}
                  </button>
                ))}
              </div>
              {installments > 1 && typedNum > 0 && (
                <div className="text-[11px] font-semibold text-purple-800">
                  Sẽ tạo {installments} kỳ × {formatVND(typedNum)} = {formatVND(totalInstallment)} (từ tháng
                  của ngày chọn, mỗi tháng 1 kỳ)
                </div>
              )}
            </div>
          )}

          {/* 5. Ghi chú & Ngày */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                Ghi chú
              </label>
              <input
                type="text"
                value={note}
                onChange={(e) => handleNoteChange(e.target.value)}
                placeholder={
                  txType === 'income' ? 'VD: Lương tháng, thưởng...' : 'VD: Đổ xăng, mua sữa Winie...'
                }
                className="w-full px-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-semibold text-slate-800"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1.5">
                Ngày
              </label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="w-full px-3 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-xs font-bold text-slate-700"
              />
            </div>
          </div>

          {/* 5b. Gắn nhãn Khoản Tết (optional cross-month Tết tag) */}
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-rose-50/60 border border-rose-100">
            <div className="text-xs font-bold text-rose-800 flex items-center gap-1.5">
              <span>🧧</span>
              <span>Gắn vào Sổ Tết {tetYear ?? activeTetYear}</span>
            </div>
            <button
              type="button"
              onClick={() => setTetYear((cur) => (cur ? null : activeTetYear))}
              className={`px-3 py-1 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tetYear
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-rose-100'
              }`}
            >
              {tetYear ? `✓ Tết ${tetYear}` : 'Bật'}
            </button>
          </div>

          {isPeriodLocked && (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-2xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800">
              <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
              <span>
                Tháng {lockedPeriodLabels.join(', ')} đã chốt sổ nên không thể{' '}
                {editingTransaction ? 'chỉnh sửa' : 'ghi thêm'} giao dịch. Hãy chọn tháng khác hoặc
                vào <strong>Báo cáo → Mở lại</strong> để mở khóa.
              </span>
            </div>
          )}

          {possibleDuplicate && (
            <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-900">
              ⚠️ Ngày {new Date(possibleDuplicate.spent_at).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })}{' '}
              đã có khoản “{possibleDuplicate.note || 'cùng số tiền'}” ({formatVND(possibleDuplicate.amount)}) —
              có thể bạn đang ghi trùng. Kiểm tra trước khi lưu nhé!
            </div>
          )}

          {activeSuggestions.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {activeSuggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setNote(s)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          </div>

          {/* Sticky Mobile Footer: Primary CTA ALWAYS visible! */}
          <div className="p-4 pt-3 border-t border-slate-100 bg-white shrink-0">
            <button
              type="submit"
              disabled={saving || isPeriodLocked}
              className={`w-full py-3.5 rounded-2xl text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                isPeriodLocked
                  ? 'bg-slate-400 shadow-none'
                  : txType === 'income'
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-600 shadow-emerald-500/25'
                    : 'bg-gradient-to-r from-sky-500 to-indigo-600 shadow-sky-500/25'
              }`}
            >
              {isPeriodLocked ? (
                <>
                  <Lock className="w-4 h-4" /> Tháng {lockedPeriodLabels.join(', ')} đã chốt sổ
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />{' '}
                  {saving
                    ? 'Đang lưu...'
                    : editingTransaction
                      ? 'Lưu thay đổi'
                      : batchEntries.length >= 2
                        ? `Lưu tất cả (${batchEntries.length}) • ${formatVND(
                            batchEntries.reduce((s, e) => s + (e.amount || 0), 0)
                          )}`
                        : txType === 'income'
                          ? 'Lưu thu nhập'
                          : 'Lưu chi tiêu'}
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
