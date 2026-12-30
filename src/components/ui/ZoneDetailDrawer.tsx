import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import {
  CATEGORIES,
  ZONES,
  formatVND,
  getCategoriesForMember,
  getMemberDisplayName,
  getMemberMeta,
  isMonthClosed,
  resolveTransactionZone,
  type ZoneId,
} from '../../types/finance';
import { filterTransactionsByPeriod, useFinanceStore } from '../../store/useFinanceStore';

const PAGE_SIZE = 40;

interface ZoneDetailDrawerProps {
  zone: ZoneId;
  initialCategory?: string | null;
  onClose: () => void;
}

export function ZoneDetailDrawer({ zone, initialCategory, onClose }: ZoneDetailDrawerProps) {
  const {
    transactions,
    activeMember,
    memberNames,
    periodMode,
    selectedYear,
    selectedMonth,
    monthlyClosings,
    deleteTransaction,
    openQuickAdd,
    openEditTransaction,
  } = useFinanceStore(
    useShallow((s) => ({
      transactions: s.transactions,
      activeMember: s.activeMember,
      memberNames: s.memberNames,
      periodMode: s.periodMode,
      selectedYear: s.selectedYear,
      selectedMonth: s.selectedMonth,
      monthlyClosings: s.monthlyClosings,
      deleteTransaction: s.deleteTransaction,
      openQuickAdd: s.openQuickAdd,
      openEditTransaction: s.openEditTransaction,
    }))
  );
  const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'all');
  const [renderLimit, setRenderLimit] = useState(PAGE_SIZE);

  const zoneMeta = ZONES[zone];
  const zoneCategories = useMemo(
    () => getCategoriesForMember(zone, activeMember),
    [zone, activeMember]
  );

  const periodTx = useMemo(
    () => filterTransactionsByPeriod(transactions, periodMode, selectedYear, selectedMonth),
    [transactions, periodMode, selectedYear, selectedMonth]
  );

  const zoneTransactions = useMemo(
    () =>
      periodTx.filter(
        (t) =>
          resolveTransactionZone(t) === zone &&
          (activeMember === 'all' || t.member_id === activeMember)
      ),
    [periodTx, zone, activeMember]
  );

  const visibleTransactions = useMemo(
    () =>
      selectedCategory === 'all'
        ? zoneTransactions
        : zoneTransactions.filter((t) => t.category === selectedCategory),
    [zoneTransactions, selectedCategory]
  );

  const activeChipRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setRenderLimit(PAGE_SIZE);
    activeChipRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [selectedCategory, zone]);

  const slicedTransactions = useMemo(
    () => visibleTransactions.slice(0, renderLimit),
    [visibleTransactions, renderLimit]
  );

  const displayedTotal = useMemo(
    () => visibleTransactions.reduce((sum, t) => sum + t.amount, 0),
    [visibleTransactions]
  );

  const creditCardTotal = useMemo(
    () =>
      periodTx
        .filter(
          (t) =>
            t.tx_type !== 'income' &&
            t.zone !== 'income' &&
            t.payment_method === 'credit_card' &&
            (activeMember === 'all' || t.member_id === activeMember)
        )
        .reduce((s, t) => s + t.amount, 0),
    [periodTx, activeMember]
  );

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center p-2 sm:p-4">
      <div className="pointer-events-auto w-full max-w-lg max-h-[64vh] flex flex-col bg-white/92 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/80 overflow-hidden animate-in slide-in-from-bottom duration-200">
        {/* Handle bar */}
        <div className="flex justify-center pt-2.5 pb-1">
          <div className="w-10 h-1.5 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="px-5 pt-1 pb-3 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shadow-sm"
              style={{ backgroundColor: `${zoneMeta.color}18` }}
            >
              {zoneMeta.emoji}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">{zoneMeta.label}</h2>
              <p className="text-xs font-medium text-slate-500">{zoneMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase text-slate-400">
                {selectedCategory === 'all' ? 'Tổng khu vực' : 'Tổng mục đang xem'}
              </div>
              <div className="text-sm font-extrabold text-slate-900">
                {formatVND(displayedTotal)}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết khu vực"
              title="Đóng"
              className="w-9 h-9 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="px-5 py-2.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-100">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Tất cả ({zoneTransactions.length})
          </button>
          {zoneCategories.map((cat) => {
            const catSum = zoneTransactions
              .filter((t) => t.category === cat.id)
              .reduce((s, t) => s + t.amount, 0);
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                ref={active ? activeChipRef : undefined}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  active
                    ? 'text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
                style={active ? { backgroundColor: cat.color } : undefined}
              >
                {cat.label}
                {catSum > 0 && (
                  <span className="ml-1 opacity-85">
                    • {(catSum / 1000).toLocaleString('vi-VN')}k
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Transaction List (auto-paginated + content-visibility for 120Hz scrolling!) */}
        <div
          className="flex-1 overflow-y-auto px-5 py-3 space-y-2.5"
          onScroll={(e) => {
            if (renderLimit >= visibleTransactions.length) return;
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < 180) {
              setRenderLimit((prev) => Math.min(visibleTransactions.length, prev + PAGE_SIZE));
            }
          }}
        >
          {/* Credit Card Statement Reminder inside Home -> Nợ / Trả góp */}
          {zone === 'home' && selectedCategory === 'debt' && creditCardTotal > 0 && (
            <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-extrabold text-purple-800">
                  💳 Tổng quẹt Thẻ tín dụng kỳ này
                </div>
                <div className="text-[11px] font-medium text-purple-600 mt-0.5">
                  Đã tính vào từng mục chi — trả thẻ không cần ghi lại
                </div>
              </div>
              <div className="text-sm font-extrabold text-purple-900 shrink-0">
                {formatVND(creditCardTotal)}
              </div>
            </div>
          )}

          {visibleTransactions.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm font-semibold text-slate-500">Chưa có giao dịch nào ở mục này</p>
              <p className="text-xs text-slate-400 mt-1">Bấm nút bên dưới để thêm nhanh trong 3 giây</p>
            </div>
          ) : (
            <>
              {slicedTransactions.map((tx) => {
                const member = getMemberMeta(tx.member_id);
                const cat = CATEGORIES.find((c) => c.id === tx.category);
                const dateStr = new Date(tx.spent_at).toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                });
                return (
                  <div
                    key={tx.id}
                    className="tx-item-cv flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50/90 border border-slate-100"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0"
                        style={{ backgroundColor: `${member.color}22` }}
                      >
                        {member.emoji}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              cat?.bgClass ?? 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {cat?.label ?? tx.category}
                          </span>
                          {tx.payment_method === 'credit_card' && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-purple-100 text-purple-700">
                              💳 Thẻ
                            </span>
                          )}
                          <span className="text-[11px] font-semibold text-slate-400">
                            {getMemberDisplayName(tx.member_id, memberNames)} • {dateStr}
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-800 truncate mt-0.5">
                          {tx.note || cat?.label}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-sm font-extrabold mr-1 ${
                          cat?.isPositive ? 'text-emerald-600' : 'text-slate-900'
                        }`}
                      >
                        {cat?.isPositive ? '+' : '-'}
                        {formatVND(tx.amount)}
                      </span>
                      {isMonthClosed(monthlyClosings, tx.spent_at) ? (
                        <span
                          title="Tháng đã chốt sổ — bấm 'Mở lại' trong Báo cáo để sửa/xóa"
                          className="p-2 rounded-lg text-slate-300 inline-flex items-center"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openEditTransaction(tx)}
                            title="Chỉnh sửa giao dịch"
                            className="p-2 rounded-lg text-slate-400 hover:text-sky-600 hover:bg-sky-50 transition-colors cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteTransaction(tx.id)}
                            title="Xóa giao dịch"
                            className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {renderLimit < visibleTransactions.length && (
                <button
                  type="button"
                  onClick={() =>
                    setRenderLimit((prev) => Math.min(visibleTransactions.length, prev + PAGE_SIZE))
                  }
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  Xem thêm ({visibleTransactions.length - renderLimit} giao dịch nữa)
                </button>
              )}
            </>
          )}
        </div>

        {/* Footer Action */}
        <div className="p-4 pt-2 border-t border-slate-100 bg-white/80">
          <button
            type="button"
            onClick={() =>
              openQuickAdd({
                zone,
                category: selectedCategory === 'all' ? zoneCategories[0]?.id : selectedCategory,
              })
            }
            className="w-full py-3 rounded-2xl text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98] cursor-pointer"
            style={{ backgroundColor: zoneMeta.color }}
          >
            <Plus className="w-4 h-4" /> Thêm vào {zoneMeta.label}
          </button>
        </div>
      </div>
    </div>
  );
}
