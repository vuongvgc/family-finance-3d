import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Gauge,
  History,
  Plus,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  MAINTENANCE_CATEGORY_META,
  MAINTENANCE_PRESETS,
  SPENDER_OPTIONS,
  addMonthsToDateStr,
  formatDateVN,
  formatShortVND,
  formatVND,
  getMaintenanceStatus,
  getMemberDisplayName,
  getTodayDateStr,
  type MaintenanceCategory,
  type MaintenanceItem,
  type MaintenancePreset,
  type MemberId,
  type PaymentMethod,
} from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';

interface MaintenanceModalProps {
  open: boolean;
  onClose: () => void;
}

const CATEGORY_ORDER: MaintenanceCategory[] = ['car', 'motorbike', 'ac', 'appliance', 'other'];
const INTERVAL_QUICK_OPTIONS = [2, 3, 4, 6, 12];
const REMIND_OPTIONS = [3, 7, 14, 30];

export function MaintenanceModal({ open, onClose }: MaintenanceModalProps) {
  const {
    maintenanceItems,
    memberNames,
    addMaintenanceItem,
    updateMaintenanceItem,
    deleteMaintenanceItem,
    completeMaintenanceItem,
  } = useFinanceStore();

  const [filterCategory, setFilterCategory] = useState<'all' | MaintenanceCategory>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [doneBanner, setDoneBanner] = useState<string | null>(null);

  // Add/Edit form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceCategory>('ac');
  const [intervalMonths, setIntervalMonths] = useState(4);
  const [lastDoneAt, setLastDoneAt] = useState(getTodayDateStr);
  const [nextDueAt, setNextDueAt] = useState(() => addMonthsToDateStr(getTodayDateStr(), 4));
  const [remindBeforeDays, setRemindBeforeDays] = useState(7);
  const [estimatedCostStr, setEstimatedCostStr] = useState('');
  const [odometerKmStr, setOdometerKmStr] = useState('');
  const [intervalKmStr, setIntervalKmStr] = useState('');
  const [memberId, setMemberId] = useState<MemberId>('family');
  const [note, setNote] = useState('');

  // Complete panel state
  const [completeDate, setCompleteDate] = useState(getTodayDateStr);
  const [completeCostStr, setCompleteCostStr] = useState('');
  const [completeKmStr, setCompleteKmStr] = useState('');
  const [completeNote, setCompleteNote] = useState('');
  const [completeLogExpense, setCompleteLogExpense] = useState(true);
  const [completeMemberId, setCompleteMemberId] = useState<MemberId>('family');
  const [completePaymentMethod, setCompletePaymentMethod] = useState<PaymentMethod>('cash');
  const [submittingComplete, setSubmittingComplete] = useState(false);

  const todayStr = getTodayDateStr();

  const enrichedItems = useMemo(() => {
    return maintenanceItems
      .map((item) => ({
        item,
        ...getMaintenanceStatus(item, todayStr),
      }))
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [maintenanceItems, todayStr]);

  const overdueCount = useMemo(
    () => enrichedItems.filter((x) => x.status === 'overdue').length,
    [enrichedItems]
  );
  const dueSoonCount = useMemo(
    () => enrichedItems.filter((x) => x.status === 'due_soon').length,
    [enrichedItems]
  );

  const visibleItems = useMemo(() => {
    if (filterCategory === 'all') return enrichedItems;
    return enrichedItems.filter((x) => x.item.category === filterCategory);
  }, [enrichedItems, filterCategory]);

  if (!open) return null;

  const resetForm = () => {
    const today = getTodayDateStr();
    setEditingId(null);
    setTitle('');
    setCategory('ac');
    setIntervalMonths(4);
    setLastDoneAt(today);
    setNextDueAt(addMonthsToDateStr(today, 4));
    setRemindBeforeDays(7);
    setEstimatedCostStr('');
    setOdometerKmStr('');
    setIntervalKmStr('');
    setMemberId('family');
    setNote('');
  };

  const openNewForm = (preset?: MaintenancePreset) => {
    const today = getTodayDateStr();
    setEditingId(null);
    setCompletingId(null);
    if (preset) {
      setTitle(preset.title);
      setCategory(preset.category);
      setIntervalMonths(preset.interval_months);
      setLastDoneAt(today);
      setNextDueAt(addMonthsToDateStr(today, preset.interval_months));
      setRemindBeforeDays(preset.remind_before_days);
      setEstimatedCostStr(preset.estimated_cost ? String(preset.estimated_cost) : '');
      setOdometerKmStr('');
      setIntervalKmStr(preset.interval_km ? String(preset.interval_km) : '');
      setMemberId(preset.member_id);
      setNote(preset.note || '');
    } else {
      resetForm();
    }
    setFormOpen(true);
  };

  const openEditForm = (item: MaintenanceItem) => {
    setEditingId(item.id);
    setCompletingId(null);
    setTitle(item.title);
    setCategory(item.category);
    setIntervalMonths(item.interval_months);
    setLastDoneAt(item.last_done_at);
    setNextDueAt(item.next_due_at);
    setRemindBeforeDays(item.remind_before_days || 7);
    setEstimatedCostStr(item.estimated_cost ? String(item.estimated_cost) : '');
    setOdometerKmStr(item.odometer_km ? String(item.odometer_km) : '');
    setIntervalKmStr(item.interval_km ? String(item.interval_km) : '');
    setMemberId(item.member_id);
    setNote(item.note || '');
    setFormOpen(true);
  };

  const handleCategoryChange = (nextCat: MaintenanceCategory) => {
    setCategory(nextCat);
    if (!editingId) {
      const meta = MAINTENANCE_CATEGORY_META[nextCat];
      setIntervalMonths(meta.defaultIntervalMonths);
      setNextDueAt(addMonthsToDateStr(lastDoneAt, meta.defaultIntervalMonths));
    }
  };

  const handleIntervalChange = (months: number) => {
    const clean = Math.max(1, Math.min(60, Math.round(months) || 1));
    setIntervalMonths(clean);
    setNextDueAt(addMonthsToDateStr(lastDoneAt, clean));
  };

  const handleLastDoneChange = (val: string) => {
    setLastDoneAt(val);
    if (val) {
      setNextDueAt(addMonthsToDateStr(val, intervalMonths));
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const meta = MAINTENANCE_CATEGORY_META[category];
    const parsedCost = Number(estimatedCostStr.replace(/\D/g, '')) || undefined;
    const parsedKm = Number(odometerKmStr.replace(/\D/g, '')) || undefined;
    const parsedIntervalKm = Number(intervalKmStr.replace(/\D/g, '')) || undefined;

    const payload = {
      title: title.trim(),
      category,
      interval_months: intervalMonths,
      last_done_at: lastDoneAt || todayStr,
      next_due_at: nextDueAt || addMonthsToDateStr(lastDoneAt || todayStr, intervalMonths),
      remind_before_days: remindBeforeDays,
      estimated_cost: parsedCost,
      odometer_km: meta.supportsOdometer ? parsedKm : undefined,
      interval_km: meta.supportsOdometer ? parsedIntervalKm : undefined,
      member_id: memberId,
      zone: meta.defaultZone,
      expense_category: meta.defaultExpenseCategory,
      note: note.trim() || undefined,
    };

    if (editingId) {
      updateMaintenanceItem(editingId, payload);
    } else {
      addMaintenanceItem(payload);
    }
    setFormOpen(false);
    resetForm();
  };

  const openCompletePanel = (item: MaintenanceItem) => {
    if (completingId === item.id) {
      setCompletingId(null);
      return;
    }
    setFormOpen(false);
    setCompletingId(item.id);
    setCompleteDate(getTodayDateStr());
    setCompleteCostStr(item.estimated_cost ? String(item.estimated_cost) : '');
    setCompleteKmStr(
      item.odometer_km && item.interval_km
        ? String(item.odometer_km + item.interval_km)
        : item.odometer_km
          ? String(item.odometer_km)
          : ''
    );
    setCompleteNote('');
    setCompleteLogExpense(true);
    setCompleteMemberId(item.member_id || 'family');
    setCompletePaymentMethod('cash');
  };

  const handleConfirmComplete = async (item: MaintenanceItem) => {
    setSubmittingComplete(true);
    try {
      const parsedCost = Number(completeCostStr.replace(/\D/g, '')) || undefined;
      const parsedKm = Number(completeKmStr.replace(/\D/g, '')) || undefined;
      await completeMaintenanceItem(item.id, {
        doneAt: completeDate || todayStr,
        actualCost: parsedCost,
        odometerKm: parsedKm,
        note: completeNote.trim() || undefined,
        logExpense: completeLogExpense && Boolean(parsedCost && parsedCost > 0),
        memberId: completeMemberId,
        paymentMethod: completePaymentMethod,
      });
      const nextDue = addMonthsToDateStr(completeDate || todayStr, item.interval_months);
      setCompletingId(null);
      setDoneBanner(
        `Đã hoàn thành "${item.title}" • Lịch tiếp theo: ${formatDateVN(nextDue)}${
          completeLogExpense && parsedCost ? ` • Đã ghi ${formatShortVND(parsedCost)}` : ''
        }`
      );
      setTimeout(() => setDoneBanner(null), 3500);
    } finally {
      setSubmittingComplete(false);
    }
  };

  const catMeta = MAINTENANCE_CATEGORY_META[category];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-xl max-h-[92vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-amber-50/80 via-white to-sky-50/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow-md shadow-amber-500/25 shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                Lịch Bảo Dưỡng & Vệ Sinh
              </h2>
              <p className="text-[11px] font-medium text-slate-500 truncate">
                Tự nhắc qua Push • Bấm xong là ghi chi tiêu & hẹn lại lịch
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 text-slate-500 cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary & Filter Bar */}
        <div className="px-5 py-2.5 border-b border-slate-100 bg-slate-50/70 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-[11px] font-bold flex-wrap">
              {overdueCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">
                  <AlertTriangle className="w-3 h-3" /> {overdueCount} quá hạn
                </span>
              )}
              {dueSoonCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">
                  <Bell className="w-3 h-3" /> {dueSoonCount} sắp đến hạn
                </span>
              )}
              {overdueCount === 0 && dueSoonCount === 0 && maintenanceItems.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700">
                  <CheckCircle2 className="w-3 h-3" /> Tất cả đều đúng lịch
                </span>
              )}
              <span className="text-slate-500 font-semibold">
                {maintenanceItems.length} lịch đang theo dõi
              </span>
            </div>

            <button
              type="button"
              onClick={() => (formOpen ? setFormOpen(false) : openNewForm())}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              {formOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {formOpen ? 'Đóng form' : 'Thêm lịch'}
            </button>
          </div>

          {maintenanceItems.length > 0 && !formOpen && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                type="button"
                onClick={() => setFilterCategory('all')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer transition-all ${
                  filterCategory === 'all'
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                Tất cả ({maintenanceItems.length})
              </button>
              {CATEGORY_ORDER.map((cat) => {
                const count = maintenanceItems.filter((m) => m.category === cat).length;
                if (count === 0) return null;
                const meta = MAINTENANCE_CATEGORY_META[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setFilterCategory(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 cursor-pointer transition-all ${
                      filterCategory === cat
                        ? 'bg-slate-900 text-white'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {meta.emoji} {meta.label} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {doneBanner && (
            <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{doneBanner}</span>
            </div>
          )}

          {/* Add / Edit Form */}
          {formOpen && (
            <form
              onSubmit={handleSaveForm}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-slate-900">
                  {editingId ? 'Chỉnh sửa lịch bảo dưỡng' : 'Thêm lịch bảo dưỡng mới'}
                </h3>
                {!editingId && (
                  <span className="text-[11px] font-semibold text-slate-500">
                    Chọn nhanh mẫu bên dưới ↓
                  </span>
                )}
              </div>

              {!editingId && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {MAINTENANCE_PRESETS.map((p) => (
                    <button
                      key={p.title}
                      type="button"
                      onClick={() => openNewForm(p)}
                      className="px-2.5 py-1 rounded-xl bg-white hover:bg-amber-50 border border-slate-200 hover:border-amber-300 text-[11px] font-bold text-slate-700 cursor-pointer transition-all"
                    >
                      {MAINTENANCE_CATEGORY_META[p.category].emoji} {p.title}
                    </button>
                  ))}
                </div>
              )}

              {/* Category selector */}
              <div className="grid grid-cols-5 gap-1.5">
                {CATEGORY_ORDER.map((cat) => {
                  const meta = MAINTENANCE_CATEGORY_META[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategoryChange(cat)}
                      className={`flex flex-col items-center gap-0.5 py-2 px-1 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <span className="text-base leading-none">{meta.emoji}</span>
                      <span className="truncate max-w-full">{meta.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Title */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Tên việc cần nhớ *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Vệ sinh máy lạnh phòng ngủ, Thay nhớt xe Vision..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400"
                />
              </div>

              {/* Interval */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Chu kỳ lặp lại (tháng)
                </label>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {INTERVAL_QUICK_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleIntervalChange(m)}
                      className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border cursor-pointer ${
                        intervalMonths === m
                          ? 'bg-amber-500 text-white border-amber-500'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m === 12 ? '1 năm' : `${m} tháng`}
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={intervalMonths}
                    onChange={(e) => handleIntervalChange(Number(e.target.value))}
                    className="w-20 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              {/* Dates */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Lần làm gần nhất
                  </label>
                  <input
                    type="date"
                    value={lastDoneAt}
                    onChange={(e) => handleLastDoneChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Hạn lần tới (tự tính / sửa tay)
                  </label>
                  <input
                    type="date"
                    value={nextDueAt}
                    onChange={(e) => setNextDueAt(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              {/* Cost & Remind Before */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Chi phí dự kiến (VNĐ)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={estimatedCostStr}
                    onChange={(e) => setEstimatedCostStr(e.target.value.replace(/\D/g, ''))}
                    placeholder="VD: 300000"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                  />
                  {Number(estimatedCostStr) > 0 && (
                    <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                      {formatVND(Number(estimatedCostStr))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Nhắc trước bao lâu?
                  </label>
                  <div className="flex items-center gap-1">
                    {REMIND_OPTIONS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setRemindBeforeDays(d)}
                        className={`flex-1 py-2 rounded-xl text-[11px] font-bold border cursor-pointer ${
                          remindBeforeDays === d
                            ? 'bg-sky-600 text-white border-sky-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {d}n
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Odometer fields for Car / Motorbike */}
              {catMeta.supportsOdometer && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Số km lần gần nhất (tùy chọn)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={odometerKmStr}
                      onChange={(e) => setOdometerKmStr(e.target.value.replace(/\D/g, ''))}
                      placeholder="VD: 15000"
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Định mức km (VD: 2000 / 5000)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={intervalKmStr}
                      onChange={(e) => setIntervalKmStr(e.target.value.replace(/\D/g, ''))}
                      placeholder={category === 'car' ? '5000' : '2000'}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                    />
                  </div>
                </div>
              )}

              {/* Member & Note */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Người phụ trách / chi
                  </label>
                  <select
                    value={memberId}
                    onChange={(e) => setMemberId(e.target.value as MemberId)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800"
                  >
                    {SPENDER_OPTIONS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.emoji} {getMemberDisplayName(m.id, memberNames)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Ghi chú (SĐT thợ, gara, loại nhớt...)
                  </label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="VD: Anh Hùng thợ lạnh 090..."
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setFormOpen(false);
                    resetForm();
                  }}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-extrabold shadow-md cursor-pointer"
                >
                  {editingId ? 'Lưu thay đổi' : 'Lưu lịch bảo dưỡng'}
                </button>
              </div>
            </form>
          )}

          {/* Empty State with 1-tap Presets */}
          {maintenanceItems.length === 0 && !formOpen && (
            <div className="text-center py-6 px-3 space-y-4">
              <div className="w-14 h-14 mx-auto rounded-3xl bg-amber-100 text-amber-600 flex items-center justify-center">
                <Wrench className="w-7 h-7" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Chưa có lịch bảo dưỡng nào
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  Thêm lịch vệ sinh máy lạnh, thay nhớt xe máy, bảo dưỡng ô tô... App sẽ tự nhắc
                  trước hạn và cho phép bấm xong là ghi chi tiêu luôn.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-left">
                {MAINTENANCE_PRESETS.map((preset) => {
                  const meta = MAINTENANCE_CATEGORY_META[preset.category];
                  return (
                    <button
                      key={preset.title}
                      type="button"
                      onClick={() => openNewForm(preset)}
                      className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 hover:bg-amber-50 border border-slate-200 hover:border-amber-300 transition-all cursor-pointer"
                    >
                      <span className="text-xl">{meta.emoji}</span>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-slate-800 truncate">
                          {preset.title}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          Mỗi {preset.interval_months === 12 ? '1 năm' : `${preset.interval_months} tháng`}{' '}
                          • ~{formatShortVND(preset.estimated_cost)}
                        </div>
                      </div>
                      <Plus className="w-4 h-4 text-amber-600 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Maintenance Items List */}
          {visibleItems.map(({ item, status, daysLeft }) => {
            const meta = MAINTENANCE_CATEGORY_META[item.category] ?? MAINTENANCE_CATEGORY_META.other;
            const isCompleting = completingId === item.id;
            const isHistoryOpen = expandedHistoryId === item.id;
            const history = Array.isArray(item.history) ? item.history : [];

            const borderClass =
              status === 'overdue'
                ? 'border-rose-300 bg-rose-50/40'
                : status === 'due_soon'
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-slate-200 bg-white';

            const badgeClass =
              status === 'overdue'
                ? 'bg-rose-100 text-rose-700'
                : status === 'due_soon'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-emerald-100 text-emerald-700';

            const statusLabel =
              daysLeft < 0
                ? `Quá hạn ${Math.abs(daysLeft)} ngày`
                : daysLeft === 0
                  ? 'Đến hạn hôm nay'
                  : `Còn ${daysLeft} ngày`;

            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-3.5 transition-all space-y-2.5 ${borderClass}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg shrink-0 ${meta.bgClass}`}
                    >
                      {meta.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-extrabold text-slate-900">{item.title}</h4>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeClass}`}
                        >
                          <Clock className="w-2.5 h-2.5" /> {statusLabel}
                        </span>
                      </div>

                      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap mt-1 text-[11px] font-semibold text-slate-600">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          Hạn: <strong className="text-slate-900">{formatDateVN(item.next_due_at)}</strong>
                        </span>
                        <span>
                          Chu kỳ:{' '}
                          {item.interval_months === 12 ? '1 năm' : `${item.interval_months} tháng`}
                        </span>
                        {item.estimated_cost && item.estimated_cost > 0 && (
                          <span className="text-emerald-700 font-bold">
                            ~{formatShortVND(item.estimated_cost)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-x-3 gap-y-0.5 flex-wrap mt-0.5 text-[11px] text-slate-500">
                        <span>Lần trước: {formatDateVN(item.last_done_at)}</span>
                        <span>Phụ trách: {getMemberDisplayName(item.member_id, memberNames)}</span>
                        {item.odometer_km && item.odometer_km > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-sky-700 font-semibold">
                            <Gauge className="w-3 h-3" />
                            {item.odometer_km.toLocaleString('vi-VN')} km
                            {item.interval_km
                              ? ` → ${(item.odometer_km + item.interval_km).toLocaleString('vi-VN')} km`
                              : ''}
                          </span>
                        )}
                      </div>

                      {item.note && (
                        <p className="text-[11px] text-slate-500 mt-1 italic">📝 {item.note}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Row */}
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100/80">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(item)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Sửa
                    </button>
                    {history.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(isHistoryOpen ? null : item.id)
                        }
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                      >
                        <History className="w-3 h-3" /> Lịch sử ({history.length})
                      </button>
                    )}
                    {confirmDeleteId === item.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          deleteMaintenanceItem(item.id);
                          setConfirmDeleteId(null);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold bg-rose-600 text-white cursor-pointer"
                      >
                        Xác nhận xóa?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Xóa
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => openCompletePanel(item)}
                    className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                      isCompleting
                        ? 'bg-slate-200 text-slate-700'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    {isCompleting ? 'Đóng' : 'Đã làm xong'}
                  </button>
                </div>

                {/* Inline Complete & Log Expense Panel */}
                {isCompleting && (
                  <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2.5 shadow-sm">
                    <div className="text-xs font-extrabold text-emerald-800">
                      ✅ Xác nhận hoàn thành & đặt lịch chu kỳ mới
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Ngày thực hiện
                        </label>
                        <input
                          type="date"
                          value={completeDate}
                          onChange={(e) => setCompleteDate(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Chi phí thực tế (VNĐ)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={completeCostStr}
                          onChange={(e) => setCompleteCostStr(e.target.value.replace(/\D/g, ''))}
                          placeholder="0 nếu miễn phí"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        />
                      </div>
                    </div>

                    {meta.supportsOdometer && (
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                          Số km hiện tại trên đồng hồ (tùy chọn)
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={completeKmStr}
                          onChange={(e) => setCompleteKmStr(e.target.value.replace(/\D/g, ''))}
                          placeholder="VD: 18500"
                          className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-900"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Ghi chú lần làm này (tùy chọn)
                      </label>
                      <input
                        type="text"
                        value={completeNote}
                        onChange={(e) => setCompleteNote(e.target.value)}
                        placeholder="VD: Thay nhớt Motul + lọc gió"
                        className="w-full px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800"
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={completeLogExpense}
                        onChange={(e) => setCompleteLogExpense(e.target.checked)}
                        className="w-4 h-4 rounded accent-emerald-600"
                      />
                      <span>Ghi luôn vào sổ chi tiêu gia đình</span>
                    </label>

                    {completeLogExpense && Number(completeCostStr) > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={completeMemberId}
                          onChange={(e) => setCompleteMemberId(e.target.value as MemberId)}
                          className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
                        >
                          {SPENDER_OPTIONS.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.emoji} {getMemberDisplayName(m.id, memberNames)}
                            </option>
                          ))}
                        </select>
                        <select
                          value={completePaymentMethod}
                          onChange={(e) =>
                            setCompletePaymentMethod(e.target.value as PaymentMethod)
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700"
                        >
                          <option value="cash">💵 Tiền mặt / CK</option>
                          <option value="credit_card">💳 Thẻ tín dụng</option>
                        </select>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Hạn mới:{' '}
                        <strong className="text-slate-800">
                          {formatDateVN(
                            addMonthsToDateStr(completeDate || todayStr, item.interval_months)
                          )}
                        </strong>
                      </span>
                      <button
                        type="button"
                        disabled={submittingComplete}
                        onClick={() => void handleConfirmComplete(item)}
                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-extrabold shadow-sm cursor-pointer"
                      >
                        {submittingComplete ? 'Đang lưu...' : 'Xác nhận xong'}
                      </button>
                    </div>
                  </div>
                )}

                {/* History list */}
                {isHistoryOpen && history.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-white/80 border border-slate-200 space-y-1.5">
                    <div className="text-[11px] font-extrabold text-slate-600">
                      Lịch sử thực hiện gần đây
                    </div>
                    {history.map((h, idx) => (
                      <div
                        key={`${h.done_at}-${idx}`}
                        className="flex items-center justify-between gap-2 text-[11px] text-slate-600 border-t border-slate-100 first:border-t-0 pt-1 first:pt-0"
                      >
                        <div className="min-w-0">
                          <span className="font-bold text-slate-800">
                            {formatDateVN(h.done_at)}
                          </span>
                          {h.odometer_km ? (
                            <span className="ml-1.5 text-sky-700 font-semibold">
                              • {h.odometer_km.toLocaleString('vi-VN')} km
                            </span>
                          ) : null}
                          {h.note ? <span className="ml-1.5 text-slate-500">• {h.note}</span> : null}
                        </div>
                        {h.amount ? (
                          <span className="font-extrabold text-emerald-700 shrink-0">
                            {formatShortVND(h.amount)}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
