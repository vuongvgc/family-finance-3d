import { useMemo, useState } from 'react';
import {
  Bell,
  Cake,
  Calendar,
  Clock,
  Edit3,
  Gift,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  IMPORTANT_EVENT_META,
  formatDateVN,
  formatShortVND,
  formatVND,
  getImportantEventOccurrence,
  getTodayDateStr,
  type EventCalendarType,
  type ImportantEvent,
  type ImportantEventCategory,
} from '../../types/finance';
import { getTodayLunarVN } from '../../lib/lunarCalendar';
import { useFinanceStore } from '../../store/useFinanceStore';

interface ImportantEventsModalProps {
  open: boolean;
  onClose: () => void;
  onLogExpense?: (evt: ImportantEvent) => void;
  onPreviewEvent?: (evt: ImportantEvent) => void;
}

const CATEGORY_ORDER: ImportantEventCategory[] = [
  'birthday',
  'anniversary',
  'memorial',
  'health',
  'other',
];
const REMIND_OPTIONS = [3, 7, 14, 30];

export function ImportantEventsModal({
  open,
  onClose,
  onLogExpense,
  onPreviewEvent,
}: ImportantEventsModalProps) {
  const { importantEvents, addImportantEvent, updateImportantEvent, deleteImportantEvent } =
    useFinanceStore();

  const [filterCategory, setFilterCategory] = useState<'all' | ImportantEventCategory>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ImportantEventCategory>('birthday');
  const [calendar, setCalendar] = useState<EventCalendarType>('solar');
  const [dayStr, setDayStr] = useState('1');
  const [monthStr, setMonthStr] = useState('1');
  const [startYearStr, setStartYearStr] = useState('');
  const [repeatYearly, setRepeatYearly] = useState(true);
  const [remindBeforeDays, setRemindBeforeDays] = useState(7);
  const [budgetStr, setBudgetStr] = useState('');
  const [note, setNote] = useState('');

  const todayStr = getTodayDateStr();
  const todayLunar = useMemo(() => getTodayLunarVN(), []);

  const enrichedEvents = useMemo(() => {
    return importantEvents
      .map((evt) => ({
        evt,
        info: getImportantEventOccurrence(evt, todayStr),
      }))
      .sort((a, b) => {
        // Past one-time events go to bottom
        if (a.info.status === 'past' && b.info.status !== 'past') return 1;
        if (b.info.status === 'past' && a.info.status !== 'past') return -1;
        return a.info.daysLeft - b.info.daysLeft;
      });
  }, [importantEvents, todayStr]);

  const soonCount = useMemo(
    () => enrichedEvents.filter((x) => x.info.status === 'today' || x.info.status === 'soon').length,
    [enrichedEvents]
  );

  const visibleEvents = useMemo(() => {
    if (filterCategory === 'all') return enrichedEvents;
    return enrichedEvents.filter((x) => x.evt.category === filterCategory);
  }, [enrichedEvents, filterCategory]);

  if (!open) return null;

  const resetForm = () => {
    const now = new Date();
    setEditingId(null);
    setTitle('');
    setCategory('birthday');
    setCalendar('solar');
    setDayStr(String(now.getDate()));
    setMonthStr(String(now.getMonth() + 1));
    setStartYearStr('');
    setRepeatYearly(true);
    setRemindBeforeDays(7);
    setBudgetStr('');
    setNote('');
  };

  const openNewForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (evt: ImportantEvent) => {
    setEditingId(evt.id);
    setTitle(evt.title);
    setCategory(evt.category);
    setCalendar(evt.calendar);
    setDayStr(String(evt.day));
    setMonthStr(String(evt.month));
    setStartYearStr(evt.start_year ? String(evt.start_year) : '');
    setRepeatYearly(evt.repeat_yearly !== false);
    setRemindBeforeDays(evt.remind_before_days || 7);
    setBudgetStr(evt.estimated_budget ? String(evt.estimated_budget) : '');
    setNote(evt.note || '');
    setFormOpen(true);
  };

  const handleCategorySelect = (cat: ImportantEventCategory) => {
    setCategory(cat);
    if (!editingId) {
      const meta = IMPORTANT_EVENT_META[cat];
      setCalendar(meta.defaultCalendar);
      setRemindBeforeDays(meta.defaultRemindDays);
      setRepeatYearly(cat !== 'health');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const day = Math.max(1, Math.min(31, Number(dayStr) || 1));
    const month = Math.max(1, Math.min(12, Number(monthStr) || 1));
    const parsedYear = Number(startYearStr);
    const start_year = parsedYear >= 1900 && parsedYear <= 2100 ? parsedYear : undefined;
    const estimated_budget = Number(budgetStr.replace(/\D/g, '')) || undefined;

    const payload: Omit<ImportantEvent, 'id'> = {
      title: title.trim(),
      category,
      calendar,
      day,
      month,
      start_year,
      repeat_yearly: repeatYearly,
      remind_before_days: remindBeforeDays,
      estimated_budget,
      note: note.trim() || undefined,
    };

    if (editingId) {
      updateImportantEvent(editingId, payload);
    } else {
      addImportantEvent(payload);
    }
    setFormOpen(false);
    resetForm();
  };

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
        <div className="px-5 pt-4 pb-3 border-b border-slate-100 flex items-center justify-between gap-3 bg-gradient-to-r from-pink-50/90 via-white to-rose-50/80">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-white flex items-center justify-center shadow-md shadow-pink-500/25 shrink-0">
              <Cake className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-extrabold text-slate-900 truncate">
                Ngày Quan Trọng Gia Đình
              </h2>
              <p className="text-[11px] font-semibold text-slate-500 truncate">
                Hôm nay: {formatDateVN(todayStr)} • 🌙 {String(todayLunar.day).padStart(2, '0')}/
                {String(todayLunar.month).padStart(2, '0')} ÂL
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
              {soonCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700">
                  <Bell className="w-3 h-3" /> {soonCount} sự kiện sắp tới
                </span>
              )}
              <span className="text-slate-500 font-semibold">
                {importantEvents.length} ngày đã lưu • Hỗ trợ Dương & Âm lịch
              </span>
            </div>

            <button
              type="button"
              onClick={() => (formOpen ? setFormOpen(false) : openNewForm())}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              {formOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
              {formOpen ? 'Đóng form' : 'Thêm ngày'}
            </button>
          </div>

          {importantEvents.length > 0 && !formOpen && (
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
                Tất cả ({importantEvents.length})
              </button>
              {CATEGORY_ORDER.map((cat) => {
                const count = importantEvents.filter((e) => e.category === cat).length;
                if (count === 0) return null;
                const meta = IMPORTANT_EVENT_META[cat];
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
          {/* Add / Edit Form */}
          {formOpen && (
            <form
              onSubmit={handleSave}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <h3 className="text-sm font-extrabold text-slate-900">
                {editingId ? 'Chỉnh sửa sự kiện' : 'Thêm ngày quan trọng mới'}
              </h3>

              {/* Category selector */}
              <div className="grid grid-cols-5 gap-1.5">
                {CATEGORY_ORDER.map((cat) => {
                  const meta = IMPORTANT_EVENT_META[cat];
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleCategorySelect(cat)}
                      className={`flex flex-col items-center gap-0.5 py-2 px-1 rounded-xl text-[10px] sm:text-[11px] font-bold border transition-all cursor-pointer ${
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
                  Tên sự kiện *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="VD: Đám giỗ Ông Nội, Tiêm ngừa Winie, Sinh nhật..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              {/* Solar / Lunar + Repeat */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Loại lịch
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setCalendar('solar')}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        calendar === 'solar'
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <Sun className="w-3 h-3" /> Dương
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalendar('lunar')}
                      className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        calendar === 'lunar'
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'text-slate-600'
                      }`}
                    >
                      <Moon className="w-3 h-3" /> Âm lịch
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Lặp lại
                  </label>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setRepeatYearly(true)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        repeatYearly ? 'bg-pink-500 text-white shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Hằng năm
                    </button>
                    <button
                      type="button"
                      onClick={() => setRepeatYearly(false)}
                      className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                        !repeatYearly ? 'bg-teal-600 text-white shadow-sm' : 'text-slate-600'
                      }`}
                    >
                      Chỉ 1 lần
                    </button>
                  </div>
                </div>
              </div>

              {/* Day / Month / Year */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Ngày {calendar === 'lunar' ? '(ÂL)' : ''}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={calendar === 'lunar' ? 30 : 31}
                    required
                    value={dayStr}
                    onChange={(e) => setDayStr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Tháng {calendar === 'lunar' ? '(ÂL)' : ''}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    required
                    value={monthStr}
                    onChange={(e) => setMonthStr(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {repeatYearly ? 'Năm gốc (tính tuổi)' : 'Năm diễn ra'}
                  </label>
                  <input
                    type="number"
                    min={1900}
                    max={2100}
                    value={startYearStr}
                    onChange={(e) => setStartYearStr(e.target.value)}
                    placeholder={repeatYearly ? 'VD: 1996' : '2026'}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-sm font-bold text-slate-900"
                  />
                </div>
              </div>

              {/* Remind Before & Budget */}
              <div className="grid grid-cols-2 gap-2.5">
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
                            ? 'bg-pink-600 text-white border-pink-600'
                            : 'bg-white text-slate-600 border-slate-200'
                        }`}
                      >
                        {d}n
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Dự trù quà / tiệc (tùy chọn)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={budgetStr}
                    onChange={(e) => setBudgetStr(e.target.value.replace(/\D/g, ''))}
                    placeholder="VD: 1000000"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-900"
                  />
                  {Number(budgetStr) > 0 && (
                    <div className="text-[10px] font-bold text-emerald-700 mt-0.5">
                      {formatVND(Number(budgetStr))}
                    </div>
                  )}
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Ghi chú (ý tưởng quà, địa điểm...)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="VD: Đặt bánh kem, mua hoa, khám ở Nhi Đồng..."
                  className="w-full px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-800"
                />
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
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white text-xs font-extrabold shadow-md cursor-pointer"
                >
                  {editingId ? 'Lưu thay đổi' : 'Lưu sự kiện'}
                </button>
              </div>
            </form>
          )}

          {/* Events List */}
          {visibleEvents.map(({ evt, info }) => {
            const meta = IMPORTANT_EVENT_META[evt.category] ?? IMPORTANT_EVENT_META.other;

            const cardClass =
              info.status === 'today'
                ? 'border-pink-400 bg-gradient-to-r from-pink-50 to-rose-50 shadow-md shadow-pink-500/10'
                : info.status === 'soon'
                  ? 'border-rose-300 bg-rose-50/45'
                  : info.status === 'past'
                    ? 'border-slate-200 bg-slate-50 opacity-75'
                    : 'border-slate-200 bg-white';

            const badgeClass =
              info.status === 'today'
                ? 'bg-pink-600 text-white animate-pulse'
                : info.status === 'soon'
                  ? 'bg-rose-100 text-rose-700'
                  : info.status === 'past'
                    ? 'bg-slate-200 text-slate-600'
                    : 'bg-slate-100 text-slate-700';

            const countdownLabel =
              info.daysLeft === 0
                ? 'Hôm nay 🎉'
                : info.daysLeft === 1
                  ? 'Ngày mai!'
                  : info.daysLeft > 1
                    ? `Còn ${info.daysLeft} ngày`
                    : `Đã qua ${Math.abs(info.daysLeft)} ngày`;

            const milestoneLabel = info.milestoneYears
              ? evt.category === 'birthday'
                ? `Tròn ${info.milestoneYears} tuổi`
                : evt.category === 'anniversary'
                  ? `Kỷ niệm ${info.milestoneYears} năm`
                  : `Năm thứ ${info.milestoneYears}`
              : null;

            return (
              <div
                key={evt.id}
                className={`rounded-2xl border p-3.5 transition-all space-y-2 ${cardClass}`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg shrink-0 ${meta.bgClass}`}
                    >
                      {meta.emoji}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-extrabold text-slate-900">{evt.title}</h4>
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold ${badgeClass}`}
                        >
                          <Clock className="w-2.5 h-2.5" /> {countdownLabel}
                        </span>
                        {milestoneLabel && (
                          <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-extrabold">
                            <Sparkles className="w-2.5 h-2.5" /> {milestoneLabel}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-x-3 gap-y-1 flex-wrap mt-1 text-[11px] font-semibold text-slate-600">
                        {evt.calendar === 'lunar' ? (
                          <span className="inline-flex items-center gap-1 text-indigo-700 font-bold">
                            <Moon className="w-3 h-3" /> {info.lunarLabel} →{' '}
                            <strong className="text-slate-900">{info.solarLabel}</strong>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            <strong className="text-slate-900">{info.solarLabel}</strong>
                            {evt.start_year && evt.repeat_yearly ? (
                              <span className="text-slate-400">
                                (gốc {String(evt.day).padStart(2, '0')}/
                                {String(evt.month).padStart(2, '0')}/{evt.start_year})
                              </span>
                            ) : null}
                          </span>
                        )}

                        {evt.estimated_budget && evt.estimated_budget > 0 && (
                          <span className="text-emerald-700 font-bold">
                            Dự trù ~{formatShortVND(evt.estimated_budget)}
                          </span>
                        )}
                      </div>

                      {evt.note && (
                        <p className="text-[11px] text-slate-500 mt-1 italic">📝 {evt.note}</p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action row */}
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-100/80">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(evt)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-slate-500 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" /> Sửa
                    </button>
                    {confirmDeleteId === evt.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          deleteImportantEvent(evt.id);
                          setConfirmDeleteId(null);
                        }}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-extrabold bg-rose-600 text-white cursor-pointer"
                      >
                        Xác nhận xóa?
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(evt.id)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" /> Xóa
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    {onPreviewEvent &&
                      (evt.category === 'birthday' || evt.category === 'anniversary') && (
                        <button
                          type="button"
                          onClick={() => onPreviewEvent(evt)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-extrabold cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Xem 3D
                        </button>
                      )}
                    {onLogExpense && (
                      <button
                        type="button"
                        onClick={() => onLogExpense(evt)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-pink-50 hover:bg-pink-100 text-pink-700 border border-pink-200 text-[11px] font-extrabold cursor-pointer"
                      >
                        <Gift className="w-3 h-3" /> Ghi chi quà / tiệc
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
