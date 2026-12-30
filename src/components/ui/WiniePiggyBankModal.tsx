import { useMemo, useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  BookHeart,
  Check,
  Lock,
  Pencil,
  PiggyBank,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  computeWiniePiggyBalance,
  formatPeriodKeyLabel,
  formatShortVND,
  formatVND,
  getPeriodKeyFromDate,
  isMonthClosed,
  isSavingsCategory,
} from '../../types/finance';
import { isIncomeTransaction, useFinanceStore } from '../../store/useFinanceStore';
import { playCoinSound, playSparkleSound } from '../../lib/soundEffects';

interface WiniePiggyBankModalProps {
  open: boolean;
  onClose: () => void;
}

const SOURCE_PRESETS = [
  { emoji: '🧧', label: 'Lì xì Tết / Sinh nhật', defaultNote: 'Tiền lì xì bỏ heo đất Winie' },
  { emoji: '👵', label: 'Ông Bà Nội / Ngoại cho', defaultNote: 'Ông Bà cho Winie bỏ heo đất' },
  { emoji: '⭐', label: 'Thưởng bé ngoan', defaultNote: 'Thưởng Winie ngoan (dọn đồ chơi / ăn giỏi)' },
  { emoji: '🎓', label: 'Ba Mẹ góp quỹ học', defaultNote: 'Ba Mẹ góp quỹ tương lai Winie' },
];

const QUICK_AMOUNTS = [50_000, 100_000, 200_000, 500_000, 1_000_000];

const WINIE_GOAL_PRESETS = [
  { title: 'Xe đạp mới cho Winie', target: 2_500_000 },
  { title: 'Chuyến đi Disneyland / Phú Quốc', target: 20_000_000 },
  { title: 'Quỹ học tập & năng khiếu Winie', target: 50_000_000 },
  { title: 'Sổ tiết kiệm 18 tuổi của Winie', target: 100_000_000 },
];

function getLocalToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function WiniePiggyBankModal({ open, onClose }: WiniePiggyBankModalProps) {
  const {
    transactions,
    winieGoal,
    memberNames,
    monthlyClosings,
    addTransaction,
    deleteTransaction,
    updateWinieGoal,
  } = useFinanceStore();

  const [tab, setTab] = useState<'deposit' | 'withdraw' | 'timeline'>('deposit');
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('Tiền lì xì bỏ heo đất Winie');
  const [dateStr, setDateStr] = useState(getLocalToday);
  const [saving, setSaving] = useState(false);
  const [justSavedMsg, setJustSavedMsg] = useState<string | null>(null);

  // Edit goal state
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalTitle, setGoalTitle] = useState(winieGoal.title);
  const [goalTargetStr, setGoalTargetStr] = useState(winieGoal.target.toLocaleString('vi-VN'));

  const winieName = memberNames.winie || 'Winie';

  const piggyTx = useMemo(
    () =>
      transactions
        .filter(
          (t) =>
            t.member_id === 'winie' &&
            !isIncomeTransaction(t) &&
            isSavingsCategory(t.category)
        )
        .sort((a, b) => new Date(b.spent_at).getTime() - new Date(a.spent_at).getTime()),
    [transactions]
  );

  const balance = useMemo(() => computeWiniePiggyBalance(transactions), [transactions]);
  const totalDeposited = useMemo(
    () => piggyTx.filter((t) => t.category === 'savings').reduce((s, t) => s + t.amount, 0),
    [piggyTx]
  );

  if (!open) return null;

  const pct = Math.min(100, Math.round((balance / Math.max(1, winieGoal.target)) * 100));
  const stageMeta =
    pct >= 100
      ? { emoji: '👑🐷', label: 'Heo Vàng hoàng gia (100%!)', badgeClass: 'bg-amber-100 text-amber-800' }
      : pct >= 70
        ? { emoji: '🎀🐷', label: 'Heo hồng siêu cấp', badgeClass: 'bg-pink-100 text-pink-700' }
        : pct >= 25
          ? { emoji: '🐷✨', label: 'Heo mũm mĩm đang lớn', badgeClass: 'bg-rose-100 text-rose-700' }
          : { emoji: '🐷', label: 'Heo con mới tập ăn xu', badgeClass: 'bg-orange-100 text-orange-700' };

  const isDateLocked = isMonthClosed(monthlyClosings, dateStr);
  const lockedDateLabel = formatPeriodKeyLabel(getPeriodKeyFromDate(dateStr));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountStr.replace(/\D/g, ''));
    if (!numeric || numeric <= 0 || saving || isDateLocked) return;

    setSaving(true);
    try {
      const isDeposit = tab === 'deposit';
      const created = await addTransaction({
        tx_type: 'expense',
        payment_method: 'cash',
        member_id: 'winie',
        zone: 'home',
        category: isDeposit ? 'savings' : 'savings_withdraw',
        amount: numeric,
        note:
          note.trim() ||
          (isDeposit ? `Bỏ heo đất ${winieName}` : `Rút heo đất dùng cho ${winieName}`),
        spent_at: dateStr ? `${dateStr}T12:00:00` : undefined,
      });
      if (!created) return;

      if (isDeposit) {
        playCoinSound();
        setJustSavedMsg(`🎉 Đã bỏ ${formatShortVND(numeric)} vào Heo Đất ${winieName}!`);
      } else {
        setJustSavedMsg(`Đã rút ${formatShortVND(numeric)} từ Heo Đất ${winieName}.`);
      }
      setAmountStr('');
      setTimeout(() => setJustSavedMsg(null), 3200);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Number(goalTargetStr.replace(/\D/g, '')) || winieGoal.target;
    updateWinieGoal({ title: goalTitle, target: targetNum });
    playSparkleSound();
    setEditingGoal(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-pink-100 overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-pink-50 via-rose-50 to-amber-50 border-b border-pink-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center shadow-md shadow-pink-500/25">
              <PiggyBank className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Heo Đất của {winieName} 🧸
              </h2>
              <p className="text-[11px] font-semibold text-pink-700">
                Quỹ tiết kiệm riêng trọn đời • không bị lẫn với chi tiêu Ba Mẹ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Heo Đất Winie"
            className="w-8 h-8 rounded-full bg-white hover:bg-pink-100 border border-pink-200 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Hero Piggy Balance Card */}
          <div className="p-4 rounded-3xl bg-gradient-to-br from-pink-500 via-rose-500 to-amber-500 text-white shadow-lg shadow-pink-500/20 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-pink-100">
                  Số dư Heo Đất hiện tại
                </div>
                <div className="text-3xl font-black tracking-tight mt-0.5">
                  {formatVND(balance)}
                </div>
                <div className="text-[11px] font-semibold text-pink-100 mt-0.5">
                  Tổng đã nuôi heo: {formatShortVND(totalDeposited)} ({piggyTx.length} lần ghi)
                </div>
              </div>
              <div className="text-4xl drop-shadow-sm select-none">{stageMeta.emoji}</div>
            </div>

            {/* Goal progress */}
            <div className="p-3 rounded-2xl bg-white/15 backdrop-blur-sm space-y-1.5 border border-white/20">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-extrabold truncate">🎯 {winieGoal.title}</span>
                <button
                  type="button"
                  onClick={() => {
                    setGoalTitle(winieGoal.title);
                    setGoalTargetStr(winieGoal.target.toLocaleString('vi-VN'));
                    setEditingGoal((v) => !v);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/20 hover:bg-white/30 text-[10px] font-bold shrink-0 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" /> Sửa
                </button>
              </div>
              <div className="h-2.5 rounded-full bg-black/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-200 via-yellow-300 to-white transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-bold text-pink-50">
                <span>{stageMeta.label}</span>
                <span>
                  {pct}% / {formatShortVND(winieGoal.target)}
                </span>
              </div>
            </div>
          </div>

          {/* Inline Goal Editor */}
          {editingGoal && (
            <form
              onSubmit={handleSaveGoal}
              className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-amber-900">
                🎯 Đặt mục tiêu ước mơ cho {winieName}
              </div>
              <div className="flex flex-wrap gap-1">
                {WINIE_GOAL_PRESETS.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => {
                      setGoalTitle(p.title);
                      setGoalTargetStr(p.target.toLocaleString('vi-VN'));
                    }}
                    className="px-2 py-1 rounded-lg bg-white hover:bg-amber-100 border border-amber-200 text-[10px] font-bold text-amber-900 cursor-pointer"
                  >
                    {p.title} ({formatShortVND(p.target)})
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  placeholder="Tên mục tiêu..."
                  className="col-span-7 rounded-xl border border-amber-200 bg-white px-2.5 py-2 text-xs font-bold text-slate-800 outline-none"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={goalTargetStr}
                  onChange={(e) => {
                    const num = Number(e.target.value.replace(/\D/g, ''));
                    setGoalTargetStr(num ? num.toLocaleString('vi-VN') : '');
                  }}
                  placeholder="Số tiền"
                  className="col-span-5 rounded-xl border border-amber-200 bg-white px-2.5 py-2 text-xs font-extrabold text-slate-900 outline-none"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingGoal(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:bg-amber-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" /> Lưu mục tiêu
                </button>
              </div>
            </form>
          )}

          {/* Success banner */}
          {justSavedMsg && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{justSavedMsg}</span>
            </div>
          )}

          {/* Action Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => {
                setTab('deposit');
                setNote('Tiền lì xì bỏ heo đất Winie');
              }}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'deposit'
                  ? 'bg-white text-pink-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ArrowDownCircle className="w-3.5 h-3.5" /> Bỏ heo
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('withdraw');
                setNote(`Rút heo đất mua đồ cho ${winieName}`);
              }}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'withdraw'
                  ? 'bg-white text-teal-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ArrowUpCircle className="w-3.5 h-3.5" /> Rút dùng
            </button>
            <button
              type="button"
              onClick={() => setTab('timeline')}
              className={`flex items-center justify-center gap-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                tab === 'timeline'
                  ? 'bg-white text-amber-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <BookHeart className="w-3.5 h-3.5" /> Kỷ niệm ({piggyTx.length})
            </button>
          </div>

          {/* DEPOSIT / WITHDRAW FORM */}
          {tab !== 'timeline' ? (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
              {tab === 'deposit' && (
                <div className="grid grid-cols-2 gap-1.5">
                  {SOURCE_PRESETS.map((src) => (
                    <button
                      key={src.label}
                      type="button"
                      onClick={() => setNote(src.defaultNote)}
                      className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left text-[11px] font-bold transition-all cursor-pointer ${
                        note === src.defaultNote
                          ? 'bg-pink-50 border-pink-300 text-pink-800'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-pink-50/50'
                      }`}
                    >
                      <span>{src.emoji}</span>
                      <span className="truncate">{src.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Quick amounts */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountStr(amt.toLocaleString('vi-VN'))}
                    className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-extrabold text-amber-800 cursor-pointer"
                  >
                    +{formatShortVND(amt)}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-12 gap-2">
                <div className="col-span-7 relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={amountStr}
                    onChange={(e) => {
                      const num = Number(e.target.value.replace(/\D/g, ''));
                      setAmountStr(num ? num.toLocaleString('vi-VN') : '');
                    }}
                    placeholder="Nhập số tiền..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-pink-400 px-3.5 py-2.5 pr-8 text-base font-black text-slate-900 outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">
                    đ
                  </span>
                </div>
                <input
                  type="date"
                  value={dateStr}
                  onChange={(e) => setDateStr(e.target.value)}
                  className="col-span-5 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white px-2.5 py-2.5 text-xs font-bold text-slate-700 outline-none"
                />
              </div>

              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Lời nhắn kỷ niệm (VD: Tết 2026 - Ông Ngoại lì xì...)"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-pink-400 px-3.5 py-2.5 text-xs font-semibold text-slate-800 outline-none"
              />

              {isDateLocked && (
                <div className="flex items-start gap-2 px-3 py-2 rounded-2xl bg-rose-50 border border-rose-200 text-[11px] font-bold text-rose-800">
                  <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                  <span>
                    Tháng {lockedDateLabel} đã chốt sổ. Hãy chọn ngày tháng khác hoặc vào Báo cáo →
                    Mở lại sổ trước khi ghi.
                  </span>
                </div>
              )}

              <button
                type="submit"
                disabled={!amountStr || saving || isDateLocked}
                className={`w-full py-3 rounded-2xl font-extrabold text-sm text-white shadow-lg active:scale-[0.99] transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isDateLocked
                    ? 'bg-slate-400 shadow-none'
                    : tab === 'deposit'
                      ? 'bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 shadow-pink-500/25'
                      : 'bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-600 hover:to-emerald-700 shadow-teal-500/25'
                }`}
              >
                {isDateLocked
                  ? `🔒 Tháng ${lockedDateLabel} đã chốt sổ`
                  : tab === 'deposit'
                    ? `🐷 Bỏ vào Heo Đất ${winieName}`
                    : `💸 Xác nhận rút từ Heo Đất`}
              </button>
            </form>
          ) : (
            /* MEMORY TIMELINE */
            <div className="space-y-2">
              {piggyTx.length === 0 ? (
                <div className="p-6 rounded-2xl bg-pink-50/60 border border-pink-100 text-center space-y-1">
                  <div className="text-3xl">🐷</div>
                  <div className="text-xs font-extrabold text-slate-700">
                    Heo Đất {winieName} đang chờ đồng xu đầu tiên!
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Mỗi lần lì xì hay thưởng bé ngoan sẽ được lưu thành kỷ niệm tại đây.
                  </p>
                </div>
              ) : (
                piggyTx.map((tx) => {
                  const isWithdraw = tx.category === 'savings_withdraw';
                  return (
                    <div
                      key={tx.id}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-slate-800 truncate">
                          {isWithdraw ? '💸' : '🪙'} {tx.note}
                        </div>
                        <div className="text-[10px] font-semibold text-slate-500 mt-0.5">
                          {tx.spent_at.slice(0, 10)}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-xs font-black ${
                            isWithdraw ? 'text-teal-700' : 'text-pink-600'
                          }`}
                        >
                          {isWithdraw ? '-' : '+'}
                          {formatShortVND(tx.amount)}
                        </span>
                        {isMonthClosed(monthlyClosings, tx.spent_at) ? (
                          <span
                            title="Tháng đã chốt sổ — bấm 'Mở lại' trong Báo cáo để xóa"
                            className="p-1 rounded-lg text-slate-300 inline-flex items-center"
                          >
                            <Lock className="w-3.5 h-3.5" />
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void deleteTransaction(tx.id)}
                            aria-label="Xóa mục này"
                            className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
