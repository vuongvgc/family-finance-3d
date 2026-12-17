import { useEffect, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  BellRing,
  Check,
  Copy,
  Download,
  Loader2,
  LogOut,
  Send,
  Settings,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { FAMILY_MEMBERS, type MemberId, type PersonMemberId } from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';
import { exportTransactionsToCSV } from '../../lib/csvExport';
import {
  getPushStatus,
  sendTestReminder,
  subscribeDailyReminder,
  unsubscribeDailyReminder,
  type PushStatus,
} from '../../lib/pushNotifications';

interface FamilySettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function FamilySettingsModal({ open, onClose }: FamilySettingsModalProps) {
  const {
    session,
    memberNames,
    deviceMember,
    transactions,
    ecoMode,
    soundMuted,
    setDeviceMember,
    setEcoMode,
    setSoundMuted,
    updateFamilySettings,
    leaveFamily,
  } = useFinanceStore(
    useShallow((s) => ({
      session: s.session,
      memberNames: s.memberNames,
      deviceMember: s.deviceMember,
      transactions: s.transactions,
      ecoMode: s.ecoMode,
      soundMuted: s.soundMuted,
      setDeviceMember: s.setDeviceMember,
      setEcoMode: s.setEcoMode,
      setSoundMuted: s.setSoundMuted,
      updateFamilySettings: s.updateFamilySettings,
      leaveFamily: s.leaveFamily,
    }))
  );

  const [familyName, setFamilyName] = useState('');
  const [budgetStr, setBudgetStr] = useState('');
  const [namesDraft, setNamesDraft] = useState<Record<MemberId, string>>(memberNames);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [pushStatus, setPushStatus] = useState<PushStatus | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !session) return;
    setFamilyName(session.family_name);
    setBudgetStr(session.monthly_budget.toLocaleString('vi-VN'));
    setNamesDraft(memberNames);
    setSaved(false);
    setPushMsg(null);
    if (session.mode === 'neon' && session.token) {
      void getPushStatus(session.token).then(setPushStatus);
    } else {
      setPushStatus(null);
    }
  }, [open, session, memberNames]);

  const handleTogglePush = async () => {
    if (!session?.token || pushBusy) return;
    setPushBusy(true);
    setPushMsg(null);
    try {
      if (pushStatus?.subscribed) {
        await unsubscribeDailyReminder(session.token);
        setPushStatus((prev) =>
          prev ? { ...prev, subscribed: false, endpoint: null } : prev
        );
        setPushMsg('Đã tắt nhắc nhở trên thiết bị này.');
      } else {
        const res = await subscribeDailyReminder(session.token, deviceMember ?? 'all', {
          remindIfLogged: pushStatus?.remindIfLogged ?? false,
          budgetAlerts: pushStatus?.budgetAlerts ?? true,
          aiDigest: pushStatus?.aiDigest ?? true,
          weatherAlerts: pushStatus?.weatherAlerts ?? true,
        });
        setPushStatus((prev) =>
          prev
            ? { ...prev, subscribed: true, permission: 'granted', endpoint: res.endpoint }
            : prev
        );
        setPushMsg('✅ Đã bật thông báo thông minh trên thiết bị này!');
      }
    } catch (err) {
      setPushMsg(err instanceof Error ? err.message : 'Không thể thay đổi thông báo.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTogglePushPref = async (
    key: 'remindIfLogged' | 'budgetAlerts' | 'aiDigest' | 'weatherAlerts'
  ) => {
    if (!session?.token || !pushStatus?.subscribed || pushBusy) return;
    const nextPrefs = {
      remindIfLogged:
        key === 'remindIfLogged' ? !pushStatus.remindIfLogged : pushStatus.remindIfLogged,
      budgetAlerts: key === 'budgetAlerts' ? !pushStatus.budgetAlerts : pushStatus.budgetAlerts,
      aiDigest: key === 'aiDigest' ? !pushStatus.aiDigest : pushStatus.aiDigest,
      weatherAlerts:
        key === 'weatherAlerts' ? !pushStatus.weatherAlerts : pushStatus.weatherAlerts,
    };
    setPushBusy(true);
    setPushMsg(null);
    try {
      const res = await subscribeDailyReminder(session.token, deviceMember ?? 'all', nextPrefs);
      setPushStatus((prev) =>
        prev ? { ...prev, ...nextPrefs, endpoint: res.endpoint } : prev
      );
    } catch (err) {
      setPushMsg(err instanceof Error ? err.message : 'Không cập nhật được tùy chọn.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleTestPush = async (action: 'test' | 'test_ai' | 'test_weather' = 'test') => {
    if (!session?.token || pushBusy) return;
    setPushBusy(true);
    setPushMsg(null);
    try {
      const loc = useFinanceStore.getState().weatherLocation;
      await sendTestReminder(
        session.token,
        pushStatus?.endpoint,
        action,
        loc.mode === 'gps'
          ? { lat: loc.latitude, lon: loc.longitude, name: loc.name }
          : { city: loc.key }
      );
      setPushMsg(
        action === 'test_ai'
          ? '🤖 Đã gửi thử thông báo AI đánh giá chi tiêu! Kiểm tra thanh thông báo nhé.'
          : action === 'test_weather'
            ? '🌤️ Đã gửi thử bản tin thời tiết 06:00 sáng! Kiểm tra thanh thông báo nhé.'
            : '🔔 Đã gửi thông báo thử! Kiểm tra thanh thông báo nhé.'
      );
    } catch (err) {
      setPushMsg(err instanceof Error ? err.message : 'Gửi thông báo thử thất bại.');
    } finally {
      setPushBusy(false);
    }
  };

  if (!open || !session) return null;

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(session.family_code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const numericBudget = Number(budgetStr.replace(/\D/g, ''));
    updateFamilySettings({
      family_name: familyName,
      monthly_budget: numericBudget > 0 ? numericBudget : session.monthly_budget,
      memberNames: namesDraft,
    });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 650);
  };

  const handleExportAll = () => {
    exportTransactionsToCSV(
      transactions,
      `toan-bo-so-chi-tieu-${session.family_code}.csv`,
      namesDraft
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Cài đặt Gia đình</h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Ngân sách, tên thành viên & xuất dữ liệu
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
          {/* Family Code Share Box */}
          <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-100 flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold uppercase text-sky-600 flex items-center gap-1">
                <Shield className="w-3 h-3" /> Mã gia đình đang dùng
              </div>
              <div className="text-base font-extrabold tracking-wider text-slate-900 mt-0.5">
                {session.family_code}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCopyCode}
              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white text-sky-700 text-xs font-bold shadow-xs hover:bg-sky-100 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã chép' : 'Chép mã'}
            </button>
          </div>

          {/* Family Name & Monthly Budget */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Tên gia đình
              </label>
              <input
                type="text"
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Ngân sách / tháng (VNĐ)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={budgetStr}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setBudgetStr(digits ? Number(digits).toLocaleString('vi-VN') : '');
                }}
                required
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-sky-500 focus:bg-white outline-none text-sm font-extrabold text-slate-800"
              />
            </div>
          </div>

          {/* Rename Members (so any family can customize names!) */}
          <div>
            <label className="block text-[11px] font-bold uppercase text-slate-400 mb-2">
              Đổi tên thành viên trong nhà
            </label>
            <div className="grid grid-cols-2 gap-2">
              {FAMILY_MEMBERS.map((m) => (
                <div
                  key={m.id}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-slate-50 border border-slate-200"
                >
                  <span className="text-base">{m.emoji}</span>
                  <input
                    type="text"
                    value={namesDraft[m.id] ?? m.name}
                    onChange={(e) =>
                      setNamesDraft((prev) => ({ ...prev, [m.id]: e.target.value }))
                    }
                    className="w-full bg-transparent outline-none text-xs font-bold text-slate-800"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Default Device Profile ("Máy này là của ai?") */}
          <div className="p-3.5 rounded-2xl bg-sky-50/70 border border-sky-200/80 space-y-2">
            <div>
              <div className="text-xs font-extrabold text-slate-900">
                📱 Máy này là của ai? (Mặc định thiết bị)
              </div>
              <p className="text-[11px] font-medium text-slate-500 leading-snug">
                Mở app sẽ vào thẳng bản đồ của bạn và tự chọn sẵn khi ghi chi tiêu cá nhân
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDeviceMember(null)}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                  deviceMember === null
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Hỏi mỗi lần mở
              </button>
              {FAMILY_MEMBERS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDeviceMember(m.id as PersonMemberId)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                    deviceMember === m.id
                      ? 'text-white shadow-sm'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                  }`}
                  style={deviceMember === m.id ? { backgroundColor: m.color } : undefined}
                >
                  {m.emoji} {namesDraft[m.id] || m.name}
                </button>
              ))}
            </div>
          </div>

          {/* Daily 21:00 Smart Push Notification Reminder */}
          <div className="p-3.5 rounded-2xl bg-amber-50/75 border border-amber-200/80 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  {pushStatus?.subscribed ? (
                    <BellRing className="w-5 h-5" />
                  ) : (
                    <Bell className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-slate-900">
                    Thông báo thông minh (06:00 & 21:00)
                  </div>
                  <p className="text-[11px] font-medium text-slate-500 leading-snug">
                    Thời tiết 06:00 sáng, nhắc ghi chi tiêu 21:00, cảnh báo ngân sách & AI tổng kết
                  </p>
                </div>
              </div>

              {session.mode === 'neon' &&
                pushStatus?.supported &&
                pushStatus.configured &&
                !pushStatus.needsIosPwa && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pushStatus.subscribed}
                    disabled={pushBusy}
                    onClick={() => void handleTogglePush()}
                    className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer disabled:opacity-50 ${
                      pushStatus.subscribed ? 'bg-amber-500' : 'bg-slate-300'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                        pushStatus.subscribed ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                )}
            </div>

            {session.mode !== 'neon' ? (
              <p className="text-[11px] font-semibold text-amber-800/80">
                Cần đăng nhập chế độ Đồng bộ đám mây để nhận thông báo hằng ngày.
              </p>
            ) : pushStatus?.needsIosPwa ? (
              <p className="text-[11px] font-semibold text-amber-900 bg-white/80 px-2.5 py-2 rounded-xl border border-amber-200">
                📱 Trên iPhone: bấm <b>Chia sẻ → Thêm vào MH chính</b>, sau đó mở app từ icon ngoài màn hình chính để bật thông báo.
              </p>
            ) : pushStatus && !pushStatus.supported ? (
              <p className="text-[11px] font-semibold text-slate-500">
                Trình duyệt hiện tại chưa hỗ trợ Push Notification.
              </p>
            ) : pushStatus && !pushStatus.configured ? (
              <p className="text-[11px] font-semibold text-amber-800/80">
                Chưa cấu hình <code>VAPID_PUBLIC_KEY</code> / <code>VAPID_PRIVATE_KEY</code> trên Vercel.
              </p>
            ) : pushStatus?.subscribed ? (
              <div className="space-y-2 pt-1.5 border-t border-amber-200/60">
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushStatus.weatherAlerts}
                    disabled={pushBusy}
                    onChange={() => void handleTogglePushPref('weatherAlerts')}
                    className="rounded accent-amber-600"
                  />
                  🌤️ Bản tin thời tiết lúc 06:00 sáng mỗi ngày
                </label>
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushStatus.aiDigest}
                    disabled={pushBusy}
                    onChange={() => void handleTogglePushPref('aiDigest')}
                    className="rounded accent-amber-600"
                  />
                  🤖 AI đánh giá chi tiêu tối Chủ nhật & cuối tháng
                </label>
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushStatus.budgetAlerts}
                    disabled={pushBusy}
                    onChange={() => void handleTogglePushPref('budgetAlerts')}
                    className="rounded accent-amber-600"
                  />
                  ⚠️ Cảnh báo ngay khi chạm 80% / 100% ngân sách tháng
                </label>
                <label className="flex items-center gap-2 text-[11px] font-bold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pushStatus.remindIfLogged}
                    disabled={pushBusy}
                    onChange={() => void handleTogglePushPref('remindIfLogged')}
                    className="rounded accent-amber-600"
                  />
                  📊 Vẫn gửi tổng kết 21:00 ngay cả khi hôm nay đã ghi
                </label>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={() => void handleTestPush('test')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-amber-100 text-amber-800 border border-amber-300 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {pushBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Gửi thử nhắc nhở
                  </button>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={() => void handleTestPush('test_weather')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {pushBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    Gửi thử thời tiết 6h
                  </button>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={() => void handleTestPush('test_ai')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {pushBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    Gửi thử AI đánh giá
                  </button>
                </div>
              </div>
            ) : null}

            {pushMsg && (
              <p className="text-[11px] font-bold text-slate-700 bg-white/80 px-2.5 py-1.5 rounded-xl border border-amber-200">
                {pushMsg}
              </p>
            )}
          </div>

          {/* Eco / Battery Saver Mode Toggle */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <BatteryCharging className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900">
                  Chế độ Tiết kiệm Pin / Máy yếu
                </div>
                <p className="text-[11px] font-medium text-slate-500 leading-snug">
                  Khóa 30 FPS, đóng băng bóng đổ tĩnh & tắt mây/hạt phụ giúp máy mát rượi
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={ecoMode}
              onClick={() => setEcoMode(!ecoMode)}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                ecoMode ? 'bg-emerald-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  ecoMode ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Sound Effects Mute Toggle (Office-friendly) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0">
                {soundMuted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-extrabold text-slate-900">
                  Âm thanh hiệu ứng vui (Web Audio)
                </div>
                <p className="text-[11px] font-medium text-slate-500 leading-snug">
                  Tiếng xu keng, còi xe, lửa khinh khí cầu (tắt khi ngồi văn phòng)
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!soundMuted}
              onClick={() => setSoundMuted(!soundMuted)}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                !soundMuted ? 'bg-sky-500' : 'bg-slate-300'
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                  !soundMuted ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" /> {saved ? 'Đã lưu cài đặt!' : 'Lưu thay đổi'}
          </button>

          {/* Export CSV & Leave Family */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleExportAll}
              className="flex-1 py-2.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" /> Tải file Excel (.csv)
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                leaveFamily();
              }}
              className="px-4 py-2.5 rounded-2xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Đổi mã
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
