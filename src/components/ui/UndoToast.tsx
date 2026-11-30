import { RotateCcw, X } from 'lucide-react';
import { formatVND } from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';

export function UndoToast() {
  const { lastDeleted, undoDelete, dismissUndo } = useFinanceStore();
  if (!lastDeleted) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-24px)] max-w-md">
      <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-slate-900/95 text-white shadow-2xl border border-slate-700 backdrop-blur-md">
        <div className="min-w-0 text-xs">
          <span className="text-slate-300">Đã xóa </span>
          <span className="font-bold text-white truncate">
            {lastDeleted.note || 'giao dịch'}
          </span>{' '}
          <span className="font-bold text-amber-300">({formatVND(lastDeleted.amount)})</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void undoDelete()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-extrabold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Hoàn tác
          </button>
          <button
            type="button"
            onClick={dismissUndo}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
