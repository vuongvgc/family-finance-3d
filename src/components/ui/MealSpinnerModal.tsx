import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChefHat,
  Dices,
  Loader2,
  ShoppingBag,
  Sparkles,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { playSparkleSound } from '../../lib/soundEffects';
import { formatShortVND } from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';
import { getSeasonMeta } from '../../lib/worldMeta';

interface MealIdea {
  emoji: string;
  name: string;
  detail: string;
  estCost: number;
}

interface AiMealPlan extends MealIdea {
  dishes: string[];
  shopping_list: Array<{ item: string; est_price: number }>;
  quick_tip: string;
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

const BUDGET_PRESETS = [100_000, 150_000, 200_000, 300_000];

interface MealSpinnerModalProps {
  open: boolean;
  onClose: () => void;
  onLogMeal: (meal: MealIdea) => void;
}

export function MealSpinnerModal({ open, onClose, onLogMeal }: MealSpinnerModalProps) {
  const { transactions, selectedMonth } = useFinanceStore();

  const [mode, setMode] = useState<'spin' | 'ai'>('spin');
  const [currentIdx, setCurrentIdx] = useState(() => Math.floor(Math.random() * FAMILY_MEALS.length));
  const [spinning, setSpinning] = useState(false);

  // AI meal planner state
  const [budget, setBudget] = useState(150_000);
  const [preferences, setPreferences] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiPlan, setAiPlan] = useState<AiMealPlan | null>(null);

  const recentFoodNotes = useMemo(
    () =>
      transactions
        .filter((t) => t.category === 'food' || t.category === 'travel_dining')
        .slice(0, 12)
        .map((t) => t.note)
        .filter(Boolean),
    [transactions]
  );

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

  const handleAskAiMeal = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const seasonBadge = getSeasonMeta(selectedMonth).badge;
      const resp = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'plan_meal',
          budget,
          preferences,
          recentFoodNotes,
          seasonBadge,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as AiMealPlan & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Không thể gợi ý thực đơn lúc này.');
      setAiPlan(data);
      playSparkleSound();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi kết nối Gemini AI.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90dvh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-orange-100 text-orange-600 flex items-center justify-center">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Hôm nay nhà mình ăn gì?</h2>
              <p className="text-[11px] font-semibold text-slate-500">
                Quay nhanh hoặc nhờ AI lên mâm cơm theo ngân sách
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

        {/* Mode Switcher */}
        <div className="px-5 pt-3 shrink-0">
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-slate-100">
            <button
              type="button"
              onClick={() => setMode('spin')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                mode === 'spin'
                  ? 'bg-white text-orange-600 shadow-xs'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <Dices className="w-3.5 h-3.5" /> Quay nhanh
            </button>
            <button
              type="button"
              onClick={() => setMode('ai')}
              className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                mode === 'ai'
                  ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-xs'
                  : 'text-orange-600 hover:text-orange-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Gợi ý AI
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {mode === 'spin' ? (
            <>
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
            </>
          ) : (
            <div className="space-y-3.5">
              {/* Budget selector */}
              <div className="space-y-1.5">
                <div className="text-xs font-extrabold text-slate-700">Ngân sách đi chợ bữa này:</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {BUDGET_PRESETS.map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setBudget(amt)}
                      className={`py-2 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                        budget === amt
                          ? 'bg-orange-500 text-white border-orange-500 shadow-xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-orange-50'
                      }`}
                    >
                      {formatShortVND(amt)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Craving / Preference input */}
              <input
                type="text"
                value={preferences}
                onChange={(e) => setPreferences(e.target.value)}
                placeholder="Khẩu vị (không bắt buộc, VD: có cá, ít dầu mỡ, bé Winie ăn được...)"
                className="w-full rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-orange-400 px-3.5 py-2.5 text-xs font-semibold text-slate-800 outline-none"
              />

              <button
                type="button"
                disabled={aiLoading}
                onClick={() => void handleAskAiMeal()}
                className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 disabled:opacity-50 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-orange-500/25 cursor-pointer"
              >
                {aiLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> AI đang lên thực đơn...
                  </>
                ) : (
                  <>
                    <ChefHat className="w-4 h-4" />{' '}
                    {aiPlan ? 'Gợi ý mâm cơm khác' : 'Lên thực đơn bằng Gemini AI'}
                  </>
                )}
              </button>

              {aiError && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{aiError}</span>
                </div>
              )}

              {aiPlan && !aiLoading && (
                <div className="space-y-3 p-4 rounded-3xl bg-gradient-to-br from-orange-50 via-amber-50/70 to-white border border-orange-200">
                  <div className="text-center">
                    <div className="text-4xl">{aiPlan.emoji || '🍲'}</div>
                    <div className="text-base font-black text-slate-900 mt-1">{aiPlan.name}</div>
                    <p className="text-xs font-semibold text-slate-600 mt-0.5">{aiPlan.detail}</p>
                    <div className="inline-block mt-2 px-3 py-1 rounded-full bg-white text-orange-700 text-xs font-extrabold border border-orange-200">
                      Ước tính: ~{formatShortVND(aiPlan.estCost)}
                    </div>
                  </div>

                  {aiPlan.dishes.length > 0 && (
                    <div className="p-3 rounded-2xl bg-white/90 border border-orange-100 space-y-1">
                      <div className="text-[11px] font-extrabold text-orange-800">🍽️ Thực đơn gợi ý:</div>
                      <ul className="text-xs text-slate-700 space-y-0.5 list-disc pl-4">
                        {aiPlan.dishes.map((d, i) => (
                          <li key={i} className="font-semibold">
                            {d}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {aiPlan.shopping_list.length > 0 && (
                    <div className="p-3 rounded-2xl bg-white/90 border border-orange-100 space-y-1">
                      <div className="text-[11px] font-extrabold text-slate-700">🛒 Danh sách đi chợ:</div>
                      <div className="space-y-1">
                        {aiPlan.shopping_list.map((s, i) => (
                          <div
                            key={i}
                            className="flex items-center justify-between text-xs text-slate-700"
                          >
                            <span>{s.item}</span>
                            <span className="font-extrabold text-orange-700">
                              {formatShortVND(s.est_price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {aiPlan.quick_tip && (
                    <div className="text-[11px] font-semibold text-amber-900 bg-amber-100/70 rounded-xl px-3 py-2">
                      💡 <strong>Mẹo nấu nhanh:</strong> {aiPlan.quick_tip}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => onLogMeal(aiPlan)}
                    className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-emerald-500/25 cursor-pointer"
                  >
                    <ShoppingBag className="w-4 h-4" /> Chốt mâm này & Ghi tiền chợ
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
