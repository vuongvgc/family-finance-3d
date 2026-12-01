import { useEffect, useState } from 'react';
import { Check, PiggyBank, Sparkles, Sprout, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { useFinanceStore } from '../../store/useFinanceStore';
import { formatVND } from '../../types/finance';

interface DreamGoalModalProps {
  open: boolean;
  totalSavings: number;
  onClose: () => void;
}

const GOAL_PRESETS = [
  { title: 'Chuyến đi Phú Quốc cho Winie', target: 15_000_000 },
  { title: 'Ghế massage biếu Nội Ngoại', target: 22_000_000 },
  { title: 'Quỹ học tập tương lai Winie', target: 50_000_000 },
  { title: 'Quỹ dự phòng gia đình 6 tháng', target: 100_000_000 },
];

export function DreamGoalModal({ open, totalSavings, onClose }: DreamGoalModalProps) {
  const { dreamGoal, updateDreamGoal, openQuickAdd } = useFinanceStore(
    useShallow((s) => ({
      dreamGoal: s.dreamGoal,
      updateDreamGoal: s.updateDreamGoal,
      openQuickAdd: s.openQuickAdd,
    }))
  );

  const [title, setTitle] = useState(dreamGoal.title);
  const [targetStr, setTargetStr] = useState(dreamGoal.target.toLocaleString('vi-VN'));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(dreamGoal.title);
    setTargetStr(dreamGoal.target.toLocaleString('vi-VN'));
    setSaved(false);
  }, [open, dreamGoal]);

  if (!open) return null;

  const targetNum = Number(targetStr.replace(/\D/g, '')) || dreamGoal.target;
  const pct = Math.min(100, Math.round((totalSavings / Math.max(1, targetNum)) * 100));
  const stageMeta =
    pct >= 100
      ? { emoji: '🌳', label: 'Trĩu quả vàng 100%!', color: 'text-amber-600 bg-amber-100' }
      : pct >= 70
        ? { emoji: '🌸', label: 'Đang nở hoa rực rỡ', color: 'text-pink-600 bg-pink-100' }
        : pct >= 25
          ? { emoji: '🌿', label: 'Cây xanh đang lớn', color: 'text-emerald-700 bg-emerald-100' }
          : { emoji: '🌱', label: 'Mầm non mới nhú', color: 'text-lime-700 bg-lime-100' };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateDreamGoal({ title, target: targetNum });
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 550);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <Sprout className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Cây Tài Lộc Gia Đình</h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Cây lớn lên theo tổng tiền bỏ heo tích lũy
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng mục tiêu"
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 overflow-y-auto">
          {/* Progress Card */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-amber-50/70 border border-emerald-200/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full ${stageMeta.color}`}>
                {stageMeta.emoji} {stageMeta.label}
              </span>
              <span className="text-sm font-black text-emerald-700">{pct}%</span>
            </div>

            <div className="h-3 rounded-full bg-white/90 border border-emerald-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-emerald-500 to-amber-400 transition-all duration-500"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-emerald-800">Đã tích lũy: {formatVND(totalSavings)}</span>
              <span className="text-slate-500">Mục tiêu: {formatVND(targetNum)}</span>
            </div>
          </div>

          {/* Quick Presets */}
          <div>
            <div className="text-[11px] font-bold uppercase text-slate-400 mb-1.5 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" /> Gợi ý mục tiêu nhanh
            </div>
            <div className="flex flex-wrap gap-1.5">
              {GOAL_PRESETS.map((p) => (
                <button
                  key={p.title}
                  type="button"
                  onClick={() => {
                    setTitle(p.title);
                    setTargetStr(p.target.toLocaleString('vi-VN'));
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-700 text-[11px] font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  {p.title}
                </button>
              ))}
            </div>
          </div>

          {/* Editable Title & Target */}
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Tên ước mơ của cả nhà
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white outline-none text-sm font-bold text-slate-800"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-slate-400 mb-1">
                Số tiền mục tiêu (VNĐ)
              </label>
              <input
                type="text"
                inputMode="numeric"
                value={targetStr}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setTargetStr(digits ? Number(digits).toLocaleString('vi-VN') : '');
                }}
                required
                className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white outline-none text-sm font-extrabold text-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                openQuickAdd({ zone: 'home', category: 'savings' });
              }}
              className="flex-1 py-3 rounded-2xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <PiggyBank className="w-4 h-4" /> Bỏ thêm vào quỹ
            </button>
            <button
              type="submit"
              className="flex-1 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" /> {saved ? 'Đã lưu!' : 'Lưu mục tiêu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
