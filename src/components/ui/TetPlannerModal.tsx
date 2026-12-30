import { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Edit3,
  Gift,
  Minus,
  PiggyBank,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import {
  CATEGORIES,
  INCOME_CATEGORIES,
  LIXI_DENOMINATIONS,
  TET_GROUP_META,
  createDefaultTetPlan,
  formatShortVND,
  formatVND,
  getActiveTetYear,
  getMemberDisplayName,
  getTetCountdownInfo,
  getTodayDateStr,
  isSavingsCategory,
  type MemberId,
  type PaymentMethod,
  type TetGroupId,
  type TetPlan,
  type TetPlanItem,
  type Transaction,
} from '../../types/finance';
import { playCoinSound } from '../../lib/soundEffects';

function isIncomeTransaction(t: Pick<Transaction, 'tx_type' | 'zone'>): boolean {
  return t.tx_type === 'income' || t.zone === 'income';
}

interface TetPlannerModalProps {
  open: boolean;
  onClose: () => void;
}

type TetTab = 'checklist' | 'lixi' | 'transactions';

const TET_GROUPS_ORDER: TetGroupId[] = [
  'gifts_noi',
  'gifts_ngoai',
  'lixi',
  'shopping',
  'clothes',
  'travel',
  'other',
];

const WINIE_LIXI_PRESETS = [
  'Ông Bà Nội lì xì',
  'Ông Bà Ngoại lì xì',
  'Cô / Chú / Bác lì xì',
  'Ba Mẹ lì xì đầu năm',
];

export function TetPlannerModal({ open, onClose }: TetPlannerModalProps) {
  const {
    session,
    transactions,
    tetPlans,
    memberNames,
    showIncome,
    upsertTetPlan,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    openEditTransaction,
    openQuickAdd,
  } = useFinanceStore(
    useShallow((s) => ({
      session: s.session,
      transactions: s.transactions,
      tetPlans: s.tetPlans,
      memberNames: s.memberNames,
      showIncome: s.showIncome,
      upsertTetPlan: s.upsertTetPlan,
      addTransaction: s.addTransaction,
      updateTransaction: s.updateTransaction,
      deleteTransaction: s.deleteTransaction,
      openEditTransaction: s.openEditTransaction,
      openQuickAdd: s.openQuickAdd,
    }))
  );

  const defaultYear = useMemo(() => getActiveTetYear(), []);
  const [tetYear, setTetYear] = useState<number>(defaultYear);
  const [tab, setTab] = useState<TetTab>('checklist');
  const [groupFilter, setGroupFilter] = useState<TetGroupId | 'all'>('all');

  // Budget editing
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetInput, setBudgetInput] = useState('');

  // Quick bonus income form
  const [showBonusForm, setShowBonusForm] = useState(false);
  const [bonusAmountStr, setBonusAmountStr] = useState('');
  const [bonusMember, setBonusMember] = useState<MemberId>('chong');
  const [bonusNote, setBonusNote] = useState('Thưởng Tết');

  // Inline checklist log form
  const [loggingItemId, setLoggingItemId] = useState<string | null>(null);
  const [logAmountStr, setLogAmountStr] = useState('');
  const [logPayMethod, setLogPayMethod] = useState<PaymentMethod>('cash');
  const [logDateStr, setLogDateStr] = useState(() => getTodayDateStr());
  const [saving, setSaving] = useState(false);

  // Inline checklist edit form
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemGroup, setEditItemGroup] = useState<TetGroupId>('shopping');
  const [editItemTitle, setEditItemTitle] = useState('');
  const [editItemEstimatedStr, setEditItemEstimatedStr] = useState('');

  // Add new checklist item form
  const [showAddItem, setShowAddItem] = useState(false);
  const [newGroup, setNewGroup] = useState<TetGroupId>('shopping');
  const [newTitle, setNewTitle] = useState('');
  const [newEstimatedStr, setNewEstimatedStr] = useState('');

  // Winie lì xì form
  const [winieFrom, setWinieFrom] = useState('Ông Bà Nội lì xì');
  const [winieAmtStr, setWinieAmtStr] = useState('500.000');

  // Lì xì log feedback
  const [lixiLoggedMsg, setLixiLoggedMsg] = useState<string | null>(null);

  // Tag existing tx picker
  const [showTagExisting, setShowTagExisting] = useState(false);

  const plan: TetPlan = useMemo(() => {
    const existing = tetPlans[String(tetYear)];
    if (existing && Array.isArray(existing.items)) return existing;
    return createDefaultTetPlan(tetYear);
  }, [tetPlans, tetYear]);

  const countdown = useMemo(() => getTetCountdownInfo(tetYear), [tetYear]);

  const savePlan = (next: TetPlan) => {
    upsertTetPlan(tetYear, next);
  };

  // All real transactions tagged with this Tết year (cross-month!)
  const tetTransactions = useMemo(
    () => transactions.filter((t) => t.tet_year === tetYear),
    [transactions, tetYear]
  );

  const txById = useMemo(() => {
    const map = new Map<string, (typeof transactions)[number]>();
    for (const t of transactions) map.set(t.id, t);
    return map;
  }, [transactions]);

  // Compute Tết financials from real transactions
  const stats = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let creditCardExpense = 0;
    let winieLixiTotal = 0;
    const winieLixiTxs: typeof tetTransactions = [];

    for (const tx of tetTransactions) {
      if (isIncomeTransaction(tx)) {
        totalIncome += tx.amount;
      } else if (tx.member_id === 'winie' && isSavingsCategory(tx.category)) {
        const delta = tx.category === 'savings_withdraw' ? -tx.amount : tx.amount;
        winieLixiTotal += delta;
        winieLixiTxs.push(tx);
      } else if (!isSavingsCategory(tx.category)) {
        totalExpense += tx.amount;
        if (tx.payment_method === 'credit_card') {
          creditCardExpense += tx.amount;
        }
      }
    }

    const totalEstimated = plan.items.reduce((s, item) => s + (item.estimated || 0), 0);
    const doneCount = plan.items.filter(
      (item) => item.done || (item.tx_id && txById.has(item.tx_id))
    ).length;

    // Group breakdown: estimated vs actual linked spent
    const byGroup: Record<TetGroupId, { estimated: number; actual: number; count: number }> = {
      gifts_noi: { estimated: 0, actual: 0, count: 0 },
      gifts_ngoai: { estimated: 0, actual: 0, count: 0 },
      lixi: { estimated: 0, actual: 0, count: 0 },
      shopping: { estimated: 0, actual: 0, count: 0 },
      clothes: { estimated: 0, actual: 0, count: 0 },
      travel: { estimated: 0, actual: 0, count: 0 },
      other: { estimated: 0, actual: 0, count: 0 },
    };

    const linkedTxIds = new Set<string>();
    for (const item of plan.items) {
      const g = byGroup[item.group] ?? byGroup.other;
      g.estimated += item.estimated || 0;
      g.count += 1;
      if (item.tx_id) {
        const linked = txById.get(item.tx_id);
        if (linked) {
          g.actual += linked.amount;
          linkedTxIds.add(linked.id);
        }
      }
    }

    // Any tagged expense not linked to a checklist item still counts into its best-matching group
    for (const tx of tetTransactions) {
      if (isIncomeTransaction(tx) || isSavingsCategory(tx.category)) continue;
      if (linkedTxIds.has(tx.id)) continue;
      let target: TetGroupId = 'other';
      if (tx.member_id === 'noi') target = 'gifts_noi';
      else if (tx.member_id === 'ngoai') target = 'gifts_ngoai';
      else if (/lì xì|li xi|bao đỏ/i.test(tx.note)) target = 'lixi';
      else if (tx.zone === 'travel') target = 'travel';
      else if (tx.category === 'shop_clothes' || tx.category === 'shop_winie') target = 'clothes';
      else if (tx.zone === 'home' || tx.category === 'food') target = 'shopping';
      byGroup[target].actual += tx.amount;
    }

    const budgetPct = plan.budget > 0 ? Math.round((totalExpense / plan.budget) * 100) : 0;

    return {
      totalIncome,
      totalExpense,
      creditCardExpense,
      netBalance: totalIncome - totalExpense,
      budgetRemaining: plan.budget - totalExpense,
      budgetPct,
      totalEstimated,
      doneCount,
      byGroup,
      winieLixiTotal: Math.max(0, winieLixiTotal),
      winieLixiTxs,
    };
  }, [tetTransactions, plan, txById]);

  // Lì xì new bills calculator
  const denominations = plan.lixi_denominations ?? {
    '50000': 20,
    '100000': 15,
    '200000': 5,
    '500000': 2,
  };
  const lixiCalc = useMemo(() => {
    let totalBills = 0;
    let totalVnd = 0;
    for (const denom of LIXI_DENOMINATIONS) {
      const count = Math.max(0, Number(denominations[String(denom)] || 0));
      totalBills += count;
      totalVnd += count * denom;
    }
    return { totalBills, totalVnd };
  }, [denominations]);

  // Recent untagged transactions for quick 1-tap tagging
  const recentUntaggedTxs = useMemo(
    () => transactions.filter((t) => !t.tet_year).slice(0, 15),
    [transactions]
  );

  if (!open || !session) return null;

  const visibleItems =
    groupFilter === 'all' ? plan.items : plan.items.filter((i) => i.group === groupFilter);

  const handleSaveBudget = () => {
    const val = Number(budgetInput.replace(/\D/g, ''));
    if (val > 0) {
      savePlan({ ...plan, budget: val });
    }
    setEditingBudget(false);
  };

  const handleLogBonus = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(bonusAmountStr.replace(/\D/g, ''));
    if (!amt || amt <= 0 || saving) return;
    setSaving(true);
    await addTransaction({
      tx_type: 'income',
      payment_method: 'cash',
      member_id: bonusMember,
      zone: 'income',
      category: 'bonus',
      amount: amt,
      note: bonusNote.trim() || `Thưởng Tết ${tetYear}`,
      tet_year: tetYear,
      spent_at: `${getTodayDateStr()}T12:00:00`,
    });
    playCoinSound();
    setSaving(false);
    setBonusAmountStr('');
    setShowBonusForm(false);
  };

  const handleStartLogItem = (item: TetPlanItem) => {
    setEditingItemId(null);
    setLoggingItemId(item.id);
    setLogAmountStr(item.estimated > 0 ? item.estimated.toLocaleString('vi-VN') : '');
    setLogPayMethod('cash');
    setLogDateStr(getTodayDateStr());
  };

  const handleStartEditItem = (item: TetPlanItem) => {
    setLoggingItemId(null);
    setEditingItemId(item.id);
    setEditItemGroup(item.group);
    setEditItemTitle(item.title);
    setEditItemEstimatedStr(item.estimated > 0 ? item.estimated.toLocaleString('vi-VN') : '');
  };

  const handleSaveEditItem = (e: React.FormEvent, itemId: string) => {
    e.preventDefault();
    const title = editItemTitle.trim();
    const est = Number(editItemEstimatedStr.replace(/\D/g, '')) || 0;
    if (!title) return;
    const meta = TET_GROUP_META[editItemGroup];
    savePlan({
      ...plan,
      items: plan.items.map((it) => {
        if (it.id !== itemId) return it;
        const groupChanged = it.group !== editItemGroup;
        return {
          ...it,
          group: editItemGroup,
          title,
          estimated: est,
          ...(groupChanged
            ? {
                member_id: meta.defaultMember,
                zone: meta.defaultZone,
                category: meta.defaultCategory,
              }
            : {}),
        };
      }),
    });
    setEditingItemId(null);
  };

  const handleConfirmLogItem = async (item: TetPlanItem) => {
    const amt = Number(logAmountStr.replace(/\D/g, ''));
    if (!amt || amt <= 0 || saving) return;
    setSaving(true);
    const created = await addTransaction({
      tx_type: 'expense',
      payment_method: logPayMethod,
      member_id: item.member_id,
      zone: item.zone,
      category: item.category,
      amount: amt,
      note: item.title,
      tet_year: tetYear,
      spent_at: logDateStr ? `${logDateStr}T12:00:00` : undefined,
    });
    if (created) {
      savePlan({
        ...plan,
        items: plan.items.map((it) =>
          it.id === item.id ? { ...it, done: true, tx_id: created.id } : it
        ),
      });
    }
    setSaving(false);
    setLoggingItemId(null);
  };

  const handleToggleDoneOnly = (item: TetPlanItem) => {
    savePlan({
      ...plan,
      items: plan.items.map((it) => (it.id === item.id ? { ...it, done: !it.done } : it)),
    });
  };

  const handleDeleteItem = (itemId: string) => {
    savePlan({
      ...plan,
      items: plan.items.filter((it) => it.id !== itemId),
    });
  };

  const handleAddChecklistItem = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const est = Number(newEstimatedStr.replace(/\D/g, '')) || 0;
    if (!title) return;
    const meta = TET_GROUP_META[newGroup];
    const nextItem: TetPlanItem = {
      id: `tet-${tetYear}-${Date.now()}`,
      group: newGroup,
      title,
      estimated: est,
      member_id: meta.defaultMember,
      zone: meta.defaultZone,
      category: meta.defaultCategory,
    };
    savePlan({
      ...plan,
      items: [...plan.items, nextItem],
    });
    setNewTitle('');
    setNewEstimatedStr('');
    setShowAddItem(false);
  };

  const handleStepDenom = (denom: number, delta: number) => {
    const key = String(denom);
    const cur = Math.max(0, Number(denominations[key] || 0));
    const nextVal = Math.max(0, cur + delta);
    savePlan({
      ...plan,
      lixi_denominations: {
        ...denominations,
        [key]: nextVal,
      },
    });
  };

  const handleLogLixiBundle = async () => {
    if (lixiCalc.totalVnd <= 0 || saving) return;
    setSaving(true);
    const breakdown = LIXI_DENOMINATIONS.filter((d) => Number(denominations[String(d)] || 0) > 0)
      .map((d) => `${denominations[String(d)]}×${d / 1000}k`)
      .join(', ');
    const created = await addTransaction({
      tx_type: 'expense',
      payment_method: 'cash',
      member_id: 'family',
      zone: 'home',
      category: 'shop_gifts',
      amount: lixiCalc.totalVnd,
      note: `Đổi tiền lì xì Tết ${tetYear} (${breakdown})`,
      tet_year: tetYear,
      spent_at: `${getTodayDateStr()}T12:00:00`,
    });
    if (created) {
      // Link to any unlinked lixi checklist item if present
      const lixiItem = plan.items.find((i) => i.group === 'lixi' && !i.tx_id);
      if (lixiItem) {
        savePlan({
          ...plan,
          items: plan.items.map((it) =>
            it.id === lixiItem.id ? { ...it, done: true, tx_id: created.id } : it
          ),
        });
      }
      setLixiLoggedMsg(`Đã ghi ${formatVND(lixiCalc.totalVnd)} vào Chi tiêu Tết ${tetYear}!`);
      setTimeout(() => setLixiLoggedMsg(null), 3500);
    }
    setSaving(false);
  };

  const handleLogWinieLixi = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(winieAmtStr.replace(/\D/g, ''));
    if (!amt || amt <= 0 || saving) return;
    setSaving(true);
    await addTransaction({
      tx_type: 'expense',
      payment_method: 'cash',
      member_id: 'winie',
      zone: 'home',
      category: 'savings',
      amount: amt,
      note: `🧧 Tết ${tetYear} - ${winieFrom.trim() || 'Lì xì bé Winie'}`,
      tet_year: tetYear,
      spent_at: `${getTodayDateStr()}T12:00:00`,
    });
    playCoinSound();
    setSaving(false);
    setWinieAmtStr('');
  };

  const handleTagExistingTx = async (tx: (typeof transactions)[number], targetYear: number | null) => {
    await updateTransaction(tx.id, {
      tx_type: tx.tx_type ?? (tx.zone === 'income' ? 'income' : 'expense'),
      payment_method: tx.payment_method ?? 'cash',
      member_id: tx.member_id,
      zone: tx.zone,
      category: tx.category,
      amount: tx.amount,
      note: tx.note,
      tet_year: targetYear,
      spent_at: tx.spent_at,
    });
  };

  const countdownLabel =
    countdown.daysLeft > 0
      ? `Còn ${countdown.daysLeft} ngày đến Mùng 1`
      : countdown.daysLeft === 0
        ? '🎆 Hôm nay là Mùng 1 Tết!'
        : `Mùng 1 đã qua ${Math.abs(countdown.daysLeft)} ngày`;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92dvh] flex flex-col">
        {/* Festive Header */}
        <div className="bg-gradient-to-r from-red-600 via-rose-600 to-amber-500 px-5 py-4 text-white shrink-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl">🧧</span>
                <h2 className="text-lg font-black tracking-tight">
                  Sổ Tết {tetYear} · {countdown.canChi}
                </h2>
              </div>
              <p className="text-xs font-semibold text-amber-100 mt-0.5">
                {countdownLabel} (Mùng 1: {countdown.mung1Display})
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="flex items-center bg-white/20 rounded-xl p-0.5">
                <button
                  type="button"
                  onClick={() => setTetYear((y) => y - 1)}
                  className="p-1.5 hover:bg-white/20 rounded-lg cursor-pointer"
                  aria-label="Tết năm trước"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-xs font-extrabold">{tetYear}</span>
                <button
                  type="button"
                  onClick={() => setTetYear((y) => y + 1)}
                  className="p-1.5 hover:bg-white/20 rounded-lg cursor-pointer"
                  aria-label="Tết năm sau"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-full bg-white/20 hover:bg-white/30 cursor-pointer"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1.5 mt-3 p-1 rounded-2xl bg-black/15">
            {[
              { id: 'checklist' as const, label: '🏮 Kế hoạch' },
              { id: 'lixi' as const, label: '🧧 Lì xì & Winie' },
              { id: 'transactions' as const, label: `🧾 Giao dịch (${tetTransactions.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`py-1.5 px-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                  tab === t.id
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-white/90 hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4 flex-1 bg-gradient-to-b from-amber-50/40 to-white">
          {/* TAB 1: OVERVIEW + CHECKLIST */}
          {tab === 'checklist' && (
            <>
              {/* Summary Balance Card */}
              <div className="rounded-2xl bg-white border border-rose-100 shadow-xs p-4 space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-100">
                    <div className="text-[10px] font-bold text-emerald-700 uppercase">
                      Thu / Thưởng Tết
                    </div>
                    <div className="text-sm font-black text-emerald-800 mt-0.5">
                      {showIncome ? formatShortVND(stats.totalIncome) : '••••••'}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-100">
                    <div className="text-[10px] font-bold text-rose-700 uppercase">
                      Đã chi Tết
                    </div>
                    <div className="text-sm font-black text-rose-800 mt-0.5">
                      {formatShortVND(stats.totalExpense)}
                    </div>
                  </div>
                  <div
                    className={`p-2.5 rounded-xl border ${
                      stats.budgetRemaining >= 0
                        ? 'bg-amber-50 border-amber-200'
                        : 'bg-red-50 border-red-200'
                    }`}
                  >
                    <div className="text-[10px] font-bold text-slate-600 uppercase">
                      {stats.budgetRemaining >= 0 ? 'Còn ngân sách' : 'Vượt ngân sách'}
                    </div>
                    <div
                      className={`text-sm font-black mt-0.5 ${
                        stats.budgetRemaining >= 0 ? 'text-amber-800' : 'text-red-700'
                      }`}
                    >
                      {formatShortVND(Math.abs(stats.budgetRemaining))}
                    </div>
                  </div>
                </div>

                {/* Budget Progress Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-700">
                      Ngân sách Tết {tetYear}:{' '}
                      <strong className="text-rose-700">{formatVND(plan.budget)}</strong>
                    </span>
                    {!editingBudget ? (
                      <button
                        type="button"
                        onClick={() => {
                          setBudgetInput(plan.budget.toLocaleString('vi-VN'));
                          setEditingBudget(true);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-600 hover:text-sky-700 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> Sửa
                      </button>
                    ) : (
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={budgetInput}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '');
                            setBudgetInput(digits ? Number(digits).toLocaleString('vi-VN') : '');
                          }}
                          className="w-28 px-2 py-1 text-xs font-bold border border-slate-300 rounded-lg"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={handleSaveBudget}
                          className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Lưu
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        stats.budgetPct > 100
                          ? 'bg-red-500'
                          : stats.budgetPct >= 80
                            ? 'bg-amber-500'
                            : 'bg-gradient-to-r from-rose-500 to-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, stats.budgetPct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] text-slate-500 font-semibold">
                    <span>
                      Tiến độ: {stats.budgetPct}% • Xong {stats.doneCount}/{plan.items.length} mục
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span>Tổng dự toán: {formatShortVND(stats.totalEstimated)}</span>
                      {stats.totalEstimated > 0 && stats.totalEstimated !== plan.budget && (
                        <button
                          type="button"
                          onClick={() => savePlan({ ...plan, budget: stats.totalEstimated })}
                          className="px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-extrabold cursor-pointer"
                          title="Cập nhật Ngân sách tổng bằng Tổng dự toán các mục"
                        >
                          Đặt làm ngân sách
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Net Bonus vs Expense note + Quick Bonus button */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 flex-wrap">
                  <div className="text-[11px] font-semibold text-slate-600">
                    {showIncome && stats.totalIncome > 0 ? (
                      <>
                        Thưởng Tết − Chi Tết:{' '}
                        <strong
                          className={
                            stats.netBalance >= 0 ? 'text-emerald-700' : 'text-rose-700'
                          }
                        >
                          {stats.netBalance >= 0 ? '+' : ''}
                          {formatVND(stats.netBalance)}
                        </strong>
                      </>
                    ) : (
                      <span>💡 Mọi khoản ghi tại đây đều tự cộng vào Báo cáo tháng tương ứng.</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBonusForm((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3 h-3" /> Ghi Thưởng Tết
                  </button>
                </div>

                {showBonusForm && (
                  <form
                    onSubmit={handleLogBonus}
                    className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2"
                  >
                    <div className="text-xs font-extrabold text-emerald-900">
                      💰 Ghi nhận Thưởng Tết / Thu Tết {tetYear}
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Số tiền (VNĐ)"
                        value={bonusAmountStr}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '');
                          setBonusAmountStr(d ? Number(d).toLocaleString('vi-VN') : '');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-bold"
                        required
                      />
                      <select
                        value={bonusMember}
                        onChange={(e) => setBonusMember(e.target.value as MemberId)}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-bold"
                      >
                        <option value="chong">{getMemberDisplayName('chong', memberNames)}</option>
                        <option value="vo">{getMemberDisplayName('vo', memberNames)}</option>
                        <option value="family">Chung gia đình</option>
                      </select>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Ghi chú (VD: Thưởng Tết công ty)"
                        value={bonusNote}
                        onChange={(e) => setBonusNote(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-xs font-semibold"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                      >
                        Lưu
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Group Pills Filter */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setGroupFilter('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold shrink-0 border cursor-pointer ${
                    groupFilter === 'all'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  Tất cả ({plan.items.length})
                </button>
                {TET_GROUPS_ORDER.map((gid) => {
                  const meta = TET_GROUP_META[gid];
                  const gStat = stats.byGroup[gid];
                  if (gStat.count === 0 && gStat.actual === 0) return null;
                  return (
                    <button
                      key={gid}
                      type="button"
                      onClick={() => setGroupFilter(groupFilter === gid ? 'all' : gid)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold shrink-0 border cursor-pointer flex items-center gap-1 ${
                        groupFilter === gid
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>{meta.emoji}</span>
                      <span>{meta.shortLabel}</span>
                      <span className="opacity-75 text-[10px]">
                        {formatShortVND(gStat.actual)}/{formatShortVND(gStat.estimated)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Checklist Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-500">
                    📋 Checklist sắm Tết {tetYear}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowAddItem((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm mục
                  </button>
                </div>

                {showAddItem && (
                  <form
                    onSubmit={handleAddChecklistItem}
                    className="p-3 rounded-2xl bg-rose-50/70 border border-rose-200 space-y-2"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newGroup}
                        onChange={(e) => setNewGroup(e.target.value as TetGroupId)}
                        className="px-2.5 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-bold"
                      >
                        {TET_GROUPS_ORDER.map((gid) => (
                          <option key={gid} value={gid}>
                            {TET_GROUP_META[gid].emoji} {TET_GROUP_META[gid].label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="Dự toán (VNĐ)"
                        value={newEstimatedStr}
                        onChange={(e) => {
                          const d = e.target.value.replace(/\D/g, '');
                          setNewEstimatedStr(d ? Number(d).toLocaleString('vi-VN') : '');
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-bold"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        placeholder="Tên khoản (VD: Mua cây quất, Giỏ quà sếp...)"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-xs font-semibold"
                        required
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                      >
                        Thêm
                      </button>
                    </div>
                  </form>
                )}

                {visibleItems.map((item) => {
                  const meta = TET_GROUP_META[item.group] ?? TET_GROUP_META.other;
                  const linkedTx = item.tx_id ? txById.get(item.tx_id) : undefined;
                  const isDone = Boolean(item.done || linkedTx);
                  const isLogging = loggingItemId === item.id;
                  const isEditing = editingItemId === item.id;

                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3 transition-all ${
                        isDone
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <button
                            type="button"
                            onClick={() => handleToggleDoneOnly(item)}
                            className={`mt-0.5 w-5 h-5 rounded-lg flex items-center justify-center border shrink-0 cursor-pointer ${
                              isDone
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'bg-white border-slate-300 text-transparent hover:border-rose-400'
                            }`}
                            title={isDone ? 'Bỏ đánh dấu xong' : 'Đánh dấu đã xong'}
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-extrabold ${
                                isDone ? 'line-through text-slate-500' : 'text-slate-800'
                              }`}
                            >
                              {meta.emoji} {item.title}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                              <span>Dự toán: {formatVND(item.estimated)}</span>
                              {linkedTx && (
                                <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold">
                                  Thực chi: {formatVND(linkedTx.amount)}
                                  {linkedTx.payment_method === 'credit_card' ? ' 💳' : ''}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {!linkedTx && (
                            <button
                              type="button"
                              onClick={() =>
                                isLogging ? setLoggingItemId(null) : handleStartLogItem(item)
                              }
                              className="px-2.5 py-1 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold cursor-pointer"
                            >
                              {isLogging ? 'Đóng' : 'Ghi chi'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              isEditing ? setEditingItemId(null) : handleStartEditItem(item)
                            }
                            className={`p-1.5 rounded-lg cursor-pointer ${
                              isEditing
                                ? 'text-sky-700 bg-sky-100'
                                : 'text-slate-400 hover:text-sky-600 hover:bg-sky-50'
                            }`}
                            title="Sửa tên & ngân sách dự toán mục này"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Xóa khỏi checklist"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Inline Edit Item Form */}
                      {isEditing && (
                        <form
                          onSubmit={(e) => handleSaveEditItem(e, item.id)}
                          className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2"
                        >
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Nhóm
                              </label>
                              <select
                                value={editItemGroup}
                                onChange={(e) => setEditItemGroup(e.target.value as TetGroupId)}
                                className="w-full px-2 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold"
                              >
                                {TET_GROUPS_ORDER.map((gid) => (
                                  <option key={gid} value={gid}>
                                    {TET_GROUP_META[gid].emoji} {TET_GROUP_META[gid].label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Ngân sách dự toán (VNĐ)
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={editItemEstimatedStr}
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '');
                                  setEditItemEstimatedStr(d ? Number(d).toLocaleString('vi-VN') : '');
                                }}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-extrabold"
                                autoFocus
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={editItemTitle}
                              onChange={(e) => setEditItemTitle(e.target.value)}
                              className="flex-1 px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
                              required
                            />
                            <button
                              type="button"
                              onClick={() => setEditingItemId(null)}
                              className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                            >
                              Hủy
                            </button>
                            <button
                              type="submit"
                              className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold cursor-pointer"
                            >
                              Lưu
                            </button>
                          </div>
                        </form>
                      )}

                      {/* Inline 1-tap log form */}
                      {isLogging && (
                        <div className="mt-2.5 pt-2.5 border-t border-slate-100 space-y-2">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Số tiền thực chi
                              </label>
                              <input
                                type="text"
                                inputMode="numeric"
                                value={logAmountStr}
                                onChange={(e) => {
                                  const d = e.target.value.replace(/\D/g, '');
                                  setLogAmountStr(d ? Number(d).toLocaleString('vi-VN') : '');
                                }}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-extrabold"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                                Ngày chi
                              </label>
                              <input
                                type="date"
                                value={logDateStr}
                                onChange={(e) => setLogDateStr(e.target.value)}
                                className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold"
                              />
                            </div>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setLogPayMethod('cash')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  logPayMethod === 'cash'
                                    ? 'bg-slate-900 text-white border-slate-900'
                                    : 'bg-white text-slate-600 border-slate-200'
                                }`}
                              >
                                <Wallet className="w-3 h-3" /> Tiền mặt
                              </button>
                              <button
                                type="button"
                                onClick={() => setLogPayMethod('credit_card')}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                  logPayMethod === 'credit_card'
                                    ? 'bg-purple-600 text-white border-purple-600'
                                    : 'bg-white text-slate-600 border-slate-200'
                                }`}
                              >
                                <CreditCard className="w-3 h-3" /> Thẻ TD
                              </button>
                            </div>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleConfirmLogItem(item)}
                              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                            >
                              ✓ Lưu giao dịch
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {/* TAB 2: LÌ XÌ CALCULATOR & WINIE PIGGY */}
          {tab === 'lixi' && (
            <>
              {/* New Bills Calculator */}
              <div className="rounded-2xl bg-white border border-red-100 shadow-xs p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-rose-800 flex items-center gap-1.5">
                      <Gift className="w-4 h-4 text-rose-600" /> Bảng tính đổi tiền lì xì mới
                    </h3>
                    <p className="text-[11px] font-medium text-slate-500 mt-0.5">
                      Chọn số tờ theo mệnh giá để biết tổng tiền cần rút ngân hàng
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black text-rose-700">
                      {formatVND(lixiCalc.totalVnd)}
                    </div>
                    <div className="text-[10px] font-bold text-slate-500">
                      {lixiCalc.totalBills} tờ tiền mới
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  {LIXI_DENOMINATIONS.map((denom) => {
                    const count = Math.max(0, Number(denominations[String(denom)] || 0));
                    return (
                      <div
                        key={denom}
                        className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-rose-50/50 border border-rose-100"
                      >
                        <div>
                          <span className="text-xs font-black text-slate-800">
                            Tờ {formatVND(denom)}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 ml-2">
                            = {formatVND(count * denom)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleStepDenom(denom, -5)}
                            className="px-1.5 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            -5
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStepDenom(denom, -1)}
                            className="p-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-black text-rose-800">
                            {count}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStepDenom(denom, 1)}
                            className="p-1 rounded-lg bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStepDenom(denom, 5)}
                            className="px-1.5 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            +5
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {lixiLoggedMsg && (
                  <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                    ✓ {lixiLoggedMsg}
                  </div>
                )}

                <button
                  type="button"
                  disabled={lixiCalc.totalVnd <= 0 || saving}
                  onClick={() => void handleLogLixiBundle()}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-700 hover:to-rose-700 text-white text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  🧧 Ghi {formatVND(lixiCalc.totalVnd)} vào Chi tiêu Lì xì Tết {tetYear}
                </button>
              </div>

              {/* Winie Piggy Bank Lì Xì */}
              <div className="rounded-2xl bg-gradient-to-br from-pink-50 to-rose-50 border border-pink-200 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-black text-pink-900 flex items-center gap-1.5">
                      <PiggyBank className="w-4 h-4 text-pink-600" /> Lì xì Heo đất{' '}
                      {getMemberDisplayName('winie', memberNames)}
                    </h3>
                    <p className="text-[11px] font-medium text-pink-700 mt-0.5">
                      Cộng thẳng vào Heo đất riêng của bé, không tính vào chi tiêu sinh hoạt
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-black text-pink-800">
                      {formatVND(stats.winieLixiTotal)}
                    </div>
                    <div className="text-[10px] font-bold text-pink-600">
                      {stats.winieLixiTxs.length} bao lì xì
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {WINIE_LIXI_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setWinieFrom(p)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer ${
                        winieFrom === p
                          ? 'bg-pink-600 text-white border-pink-600'
                          : 'bg-white text-pink-800 border-pink-200 hover:bg-pink-100'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleLogWinieLixi} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="Ai lì xì bé?"
                    value={winieFrom}
                    onChange={(e) => setWinieFrom(e.target.value)}
                    className="col-span-6 px-3 py-2 rounded-xl bg-white border border-pink-200 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Số tiền"
                    value={winieAmtStr}
                    onChange={(e) => {
                      const d = e.target.value.replace(/\D/g, '');
                      setWinieAmtStr(d ? Number(d).toLocaleString('vi-VN') : '');
                    }}
                    className="col-span-4 px-3 py-2 rounded-xl bg-white border border-pink-200 text-xs font-extrabold"
                    required
                  />
                  <button
                    type="submit"
                    disabled={saving}
                    className="col-span-2 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    Bỏ heo
                  </button>
                </form>

                {stats.winieLixiTxs.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {stats.winieLixiTxs.map((tx) => (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-white/90 border border-pink-100 text-xs"
                      >
                        <span className="font-semibold text-slate-700 truncate">{tx.note}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-extrabold text-pink-700">
                            +{formatVND(tx.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void deleteTransaction(tx.id)}
                            className="text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {/* TAB 3: ALL TẾT TRANSACTIONS (CROSS-MONTH) */}
          {tab === 'transactions' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-bold text-slate-600">
                  Gom xuyên tháng tất cả giao dịch gắn nhãn 🧧 Tết {tetYear}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowTagExisting((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-extrabold cursor-pointer"
                  >
                    <Tag className="w-3.5 h-3.5" /> Gắn giao dịch cũ
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      openQuickAdd({ tet_year: tetYear });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ghi mới
                  </button>
                </div>
              </div>

              {showTagExisting && (
                <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <div className="text-xs font-extrabold text-amber-900">
                    Chọn giao dịch gần đây để gắn vào Sổ Tết {tetYear}:
                  </div>
                  <div className="max-h-48 overflow-y-auto space-y-1.5">
                    {recentUntaggedTxs.map((tx) => {
                      const d = new Date(tx.spent_at);
                      const dStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white border border-amber-100 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">
                              {tx.note || tx.category}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {dStr} • {getMemberDisplayName(tx.member_id, memberNames)} •{' '}
                              {formatVND(tx.amount)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleTagExistingTx(tx, tetYear)}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-extrabold shrink-0 cursor-pointer"
                          >
                            + Gắn Tết
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {tetTransactions.length === 0 ? (
                <div className="text-center py-10 px-4 rounded-2xl bg-white border border-slate-100">
                  <Sparkles className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                  <div className="text-sm font-extrabold text-slate-700">
                    Chưa có giao dịch Tết {tetYear} nào
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Bấm <strong>Ghi chi</strong> ở tab Kế hoạch hoặc bật nhãn 🧧 Tết khi thêm giao dịch mới.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {tetTransactions.map((tx) => {
                    const isInc = isIncomeTransaction(tx);
                    const isWiniePiggy = tx.member_id === 'winie' && isSavingsCategory(tx.category);
                    const catLabel = isInc
                      ? INCOME_CATEGORIES.find((c) => c.id === tx.category)?.label ?? 'Thu nhập'
                      : CATEGORIES.find((c) => c.id === tx.category)?.label ?? tx.category;
                    const d = new Date(tx.spent_at);
                    const dateStr = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

                    return (
                      <div
                        key={tx.id}
                        className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-slate-200"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-800 truncate flex items-center gap-1.5">
                            <span>{isInc ? '💰' : isWiniePiggy ? '🐷' : '🧧'}</span>
                            <span className="truncate">{tx.note || catLabel}</span>
                          </div>
                          <div className="text-[11px] font-medium text-slate-500 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{dateStr}</span>
                            <span>•</span>
                            <span>{getMemberDisplayName(tx.member_id, memberNames)}</span>
                            <span>•</span>
                            <span>{catLabel}</span>
                            {tx.payment_method === 'credit_card' && (
                              <span className="px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-bold">
                                💳 Thẻ TD
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-xs font-black ${
                              isInc
                                ? 'text-emerald-700'
                                : isWiniePiggy
                                  ? 'text-pink-700'
                                  : 'text-rose-700'
                            }`}
                          >
                            {isInc ? '+' : isWiniePiggy ? '🐷 ' : '-'}
                            {formatVND(tx.amount)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleTagExistingTx(tx, null)}
                            className="px-1.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-600 cursor-pointer"
                            title="Gỡ nhãn Tết (không xóa giao dịch)"
                          >
                            Gỡ
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              openEditTransaction(tx);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 cursor-pointer"
                            title="Sửa giao dịch"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
