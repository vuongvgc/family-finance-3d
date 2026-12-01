import { useState } from 'react';
import { Dices, ShoppingBag, UtensilsCrossed, X } from 'lucide-react';
import { playSparkleSound } from '../../lib/soundEffects';
import { formatShortVND } from '../../types/finance';

interface MealIdea {
  emoji: string;
  name: string;
  detail: string;
  estCost: number;
}

const FAMILY_MEALS: MealIdea[] = [
  { emoji: '🍲', name: 'Cá kho tộ & Canh chua', detail: 'Kèm rau luộc chấm kho quẹt', estCost: 140_000 },
  { emoji: '🍖', name: 'Sườn xào chua ngọt', detail: 'Canh rau ngót thịt băm + đậu hũ chiên', estCost: 150_000 },
  { emoji: '🥘', name: 'Thịt kho tàu trứng cút', detail: 'Dưa cải chua + canh bí đao', estCost: 130_000 },
  { emoji: '🍜', name: 'Lẩu gà lá é cuối tuần', detail: 'Nấm, bún tươi & rau mồng tơi', estCost: 260_000 },
  { emoji: '🥩', name: 'Bò xào bông cải xanh', detail: 'Trứng chiên hành + canh cải ngọt', estCost: 165_000 },
  { emoji: '🍗', name: 'Gà rang gừng sả', detail: 'Canh mướp nấu tôm + rau muống xào tỏi', estCost: 135_000 },
  { emoji: '🍤', name: 'Tôm rim mặn ngọt', detail: 'Canh cua rau đay + cà pháo giòn', estCost: 175_000 },
  { emoji: '🍲', name: 'Bún bò Huế đổi vị', detail: 'Nấu nồi gọn cho cả nhà ăn tối', estCost: 180_000 },
  { emoji: '🐟', name: 'Cá hồi áp chảo sốt bơ tỏi', detail: 'Măng tây xào + canh rong biển cho Winie', estCost: 220_000 },
  { emoji: '🥟', name: 'Bún chả / Nem rán nhà làm', detail: 'Rau sống tươi + nước chấm chua ngọt', estCost: 160_000 },
  { emoji: '🍳', name: 'Chả lá lốt & Đậu nhồi thịt', detail: 'Canh bầu nấu tôm thanh mát', estCost: 125_000 },
  { emoji: '🍛', name: 'Cà ri gà bánh mì', detail: 'Khoai lang bùi béo — Winie siêu mê', estCost: 155_000 },
];

interface MealSpinnerModalProps {
  open: boolean;
  onClose: () => void;
  onLogMeal: (meal: MealIdea) => void;
}

export function MealSpinnerModal({ open, onClose, onLogMeal }: MealSpinnerModalProps) {
  const [currentIdx, setCurrentIdx] = useState(() => Math.floor(Math.random() * FAMILY_MEALS.length));
  const [spinning, setSpinning] = useState(false);

  if (!open) return null;

  const current = FAMILY_MEALS[currentIdx];

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    let ticks = 0;
    const totalTicks = 10;
    const timer = setInterval(() => {
      ticks += 1;
      setCurrentIdx((prev) => (prev + 1 + Math.floor(Math.random() * 3)) % FAMILY_MEALS.length);
      if (ticks >= totalTicks) {
        clearInterval(timer);
        setSpinning(false);
        playSparkleSound();
      }
    }, 65);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-sm bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Hôm nay nhà mình ăn gì?</h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Bấm quay ngẫu nhiên mâm cơm ngon
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng gợi ý món ăn"
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div
            className={`p-5 rounded-3xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200/80 text-center transition-transform ${
              spinning ? 'scale-[0.98]' : 'scale-100'
            }`}
          >
            <div className="text-5xl mb-2">{current.emoji}</div>
            <div className="text-lg font-black text-slate-900">{current.name}</div>
            <p className="text-xs font-semibold text-slate-600 mt-1">{current.detail}</p>
            <div className="inline-block mt-3 px-3 py-1 rounded-full bg-white text-orange-700 text-xs font-extrabold shadow-xs border border-orange-100">
              Dự kiến đi chợ: ~{formatShortVND(current.estCost)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSpin}
              disabled={spinning}
              className="flex-1 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Dices className="w-4 h-4" /> {spinning ? 'Đang quay...' : 'Quay món khác'}
            </button>
            <button
              type="button"
              onClick={() => onLogMeal(current)}
              disabled={spinning}
              className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/25 cursor-pointer disabled:opacity-60"
            >
              <ShoppingBag className="w-4 h-4" /> Chốt & Ghi chợ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
