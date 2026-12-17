import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';

export function PeriodPill() {
  const { periodMode, selectedYear, selectedMonth, togglePeriodMode, stepPeriod } =
    useFinanceStore(
      useShallow((s) => ({
        periodMode: s.periodMode,
        selectedYear: s.selectedYear,
        selectedMonth: s.selectedMonth,
        togglePeriodMode: s.togglePeriodMode,
        stepPeriod: s.stepPeriod,
      }))
    );

  const fullLabel =
    periodMode === 'month'
      ? `T${selectedMonth + 1}/${selectedYear}`
      : `Năm ${selectedYear}`;
  const compactLabel =
    periodMode === 'month'
      ? `T${selectedMonth + 1}/${String(selectedYear).slice(-2)}`
      : `${selectedYear}`;

  return (
    <div className="pointer-events-auto inline-flex items-center gap-0 sm:gap-0.5 px-0.5 sm:px-1 py-1 rounded-2xl bg-white/90 backdrop-blur-md shadow-md border border-white/80 shrink-0">
      <button
        type="button"
        onClick={() => stepPeriod(-1)}
        title={periodMode === 'month' ? 'Tháng trước' : 'Năm trước'}
        className="w-6 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
      >
        <ChevronLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </button>

      <button
        type="button"
        onClick={togglePeriodMode}
        title="Bấm để chuyển giữa Tháng và Năm"
        className="px-1 sm:px-1.5 py-1 rounded-xl text-[11px] sm:text-xs font-extrabold text-slate-800 hover:bg-sky-50 hover:text-sky-700 transition-colors whitespace-nowrap cursor-pointer"
      >
        <span className="sm:hidden">{compactLabel}</span>
        <span className="hidden sm:inline">{fullLabel}</span>
      </button>

      <button
        type="button"
        onClick={() => stepPeriod(1)}
        title={periodMode === 'month' ? 'Tháng sau' : 'Năm sau'}
        className="w-6 h-7 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 active:scale-95 transition-all cursor-pointer"
      >
        <ChevronRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
      </button>
    </div>
  );
}
