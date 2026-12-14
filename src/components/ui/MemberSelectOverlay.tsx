import { useMemo } from 'react';
import { ArrowRight, LogOut, Mic, Plus, Shield, Smartphone, Trees, Users, Zap } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import {
  COMMON_MEMBER,
  FAMILY_MEMBERS,
  formatShortVND,
  formatVND,
  getMemberMeta,
  isSavingsCategory,
  type PersonMemberId,
} from '../../types/finance';
import { filterTransactionsByPeriod, useFinanceStore } from '../../store/useFinanceStore';
import type { QuickHabitPreset } from '../../lib/quickHabits';
import { CharacterStage3D } from '../three/CharacterStage3D';
import { PeriodPill } from './PeriodPill';

interface MemberSelectOverlayProps {
  paused?: boolean;
  quickHabits: QuickHabitPreset[];
  onOpenQuickAdd: () => void;
  onOpenVoiceAi: () => void;
  onOneTapHabit: (habit: QuickHabitPreset) => void;
}

export function MemberSelectOverlay({
  paused = false,
  quickHabits,
  onOpenQuickAdd,
  onOpenVoiceAi,
  onOneTapHabit,
}: MemberSelectOverlayProps) {
  const {
    session,
    transactions,
    activeMember,
    deviceMember,
    memberNames,
    periodMode,
    selectedYear,
    selectedMonth,
    setActiveMember,
    setDeviceMember,
    setScreen,
    leaveFamily,
  } = useFinanceStore(
    useShallow((s) => ({
      session: s.session,
      transactions: s.transactions,
      activeMember: s.activeMember,
      deviceMember: s.deviceMember,
      memberNames: s.memberNames,
      periodMode: s.periodMode,
      selectedYear: s.selectedYear,
      selectedMonth: s.selectedMonth,
      setActiveMember: s.setActiveMember,
      setDeviceMember: s.setDeviceMember,
      setScreen: s.setScreen,
      leaveFamily: s.leaveFamily,
    }))
  );

  const periodTx = useMemo(
    () => filterTransactionsByPeriod(transactions, periodMode, selectedYear, selectedMonth),
    [transactions, periodMode, selectedYear, selectedMonth]
  );

  const selectedObj = activeMember === 'all' ? null : getMemberMeta(activeMember);

  const totalSpent = periodTx
    .filter(
      (t) =>
        t.tx_type !== 'income' &&
        t.zone !== 'income' &&
        (activeMember === 'all' ? true : t.member_id === activeMember) &&
        !isSavingsCategory(t.category)
    )
    .reduce((sum, t) => sum + t.amount, 0);

  return (
    <div className="relative w-full h-full">
      {/* Fullscreen 3D Character Selection Stage */}
      <div className="absolute inset-0">
        <CharacterStage3D
          activeMember={activeMember}
          transactions={periodTx}
          paused={paused}
          onSelectMember={(id) => setActiveMember(id)}
        />
      </div>

      {/* Top Glass Header (Mobile-first 2-row safe layout) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 p-3 flex flex-col gap-2 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-1.5 bg-white/88 backdrop-blur-md px-3 py-2 rounded-2xl shadow-md border border-white/80 min-w-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-100 text-sky-700 shrink-0">
              <Shield className="w-3 h-3" /> {session?.family_code}
            </span>
            <span className="text-xs font-bold text-slate-700 truncate">
              {session?.family_name}
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <PeriodPill />
            <button
              type="button"
              onClick={leaveFamily}
              title="Đổi mã gia đình"
              className="w-10 h-10 flex items-center justify-center rounded-2xl bg-white/88 backdrop-blur-md shadow-md border border-white/80 text-slate-600 hover:text-rose-600 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="self-start bg-white/80 backdrop-blur-md px-3.5 py-1.5 rounded-2xl shadow-sm border border-white/70">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900">
            Xem chi tiêu của ai?
          </h1>
        </div>
      </div>

      {/* Bottom Control Card + 1-Tap Quick Habits Strip */}
      <div className="pointer-events-none absolute bottom-0 left-0 right-0 p-3 sm:p-4 pb-5 sm:pb-6 flex flex-col items-center gap-2 z-20">
        {quickHabits.length > 0 && (
          <div className="pointer-events-auto w-full max-w-lg flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <span className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-full bg-amber-100/95 text-amber-800 text-[10px] font-extrabold shrink-0 shadow-sm border border-amber-200">
              <Zap className="w-3 h-3" /> 1 chạm
            </span>
            {quickHabits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => onOneTapHabit(h)}
                title={`Ghi ngay: ${h.note} (${formatVND(h.amount)})`}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-white/92 backdrop-blur-md hover:bg-amber-50 text-slate-800 border border-white/90 shadow-md text-[11px] font-bold shrink-0 active:scale-95 transition-all cursor-pointer"
              >
                <span>{h.emoji}</span>
                <span>{h.label}</span>
                <span className="text-[10px] font-extrabold text-amber-700">
                  {formatShortVND(h.amount)}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="pointer-events-auto w-full max-w-lg bg-white/88 backdrop-blur-xl rounded-3xl shadow-2xl border border-white/80 p-3.5 sm:p-4">
          {/* Quick Member Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-3">
            <button
              type="button"
              onClick={() => setActiveMember('all')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                activeMember === 'all'
                  ? 'bg-slate-900 text-white shadow-md'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" /> Tất cả
            </button>
            <button
              type="button"
              onClick={() => setActiveMember('family')}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                activeMember === 'family'
                  ? 'text-white shadow-md scale-105'
                  : 'bg-teal-50 text-teal-800 hover:bg-teal-100'
              }`}
              style={activeMember === 'family' ? { backgroundColor: COMMON_MEMBER.color } : undefined}
            >
              <span>{COMMON_MEMBER.emoji}</span> Chi chung
            </button>
            {FAMILY_MEMBERS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setActiveMember(m.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold shrink-0 transition-all cursor-pointer ${
                  activeMember === m.id
                    ? 'text-white shadow-md scale-105'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
                style={activeMember === m.id ? { backgroundColor: m.color } : undefined}
              >
                <span>{m.emoji}</span> {memberNames[m.id] || m.name}
                {deviceMember === m.id && <span title="Mặc định máy này">📱</span>}
              </button>
            ))}
          </div>

          {/* Device Default Profile Toggle (for individual members) */}
          {activeMember !== 'all' && activeMember !== 'family' && (
            <div className="pb-2.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() =>
                  setDeviceMember(
                    deviceMember === activeMember ? null : (activeMember as PersonMemberId)
                  )
                }
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer ${
                  deviceMember === activeMember
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                {deviceMember === activeMember
                  ? '✅ Mặc định trên máy này (mở app vào thẳng)'
                  : `Đặt ${memberNames[activeMember] || selectedObj?.name} làm mặc định máy này`}
              </button>
            </div>
          )}

          <div className="pt-2.5 border-t border-slate-100 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-500 truncate">
                  {selectedObj
                    ? `${selectedObj.emoji} ${
                        activeMember !== 'all' && activeMember !== 'family'
                          ? memberNames[activeMember] || selectedObj.name
                          : selectedObj.name
                      } (${selectedObj.role})`
                    : '👨‍👩‍👧‍👦 Toàn bộ gia đình'}
                </div>
                <div className="text-lg font-extrabold text-slate-900 leading-tight">
                  {formatVND(totalSpent)}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeMember === 'winie' && (
                  <button
                    type="button"
                    onClick={() => setScreen('winie_forest')}
                    className="flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-bold text-xs active:scale-95 transition-all cursor-pointer"
                    title="Vào Khu Rừng Cổ Tích của Winie"
                  >
                    <Trees className="w-3.5 h-3.5" /> Rừng
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setScreen('island')}
                  className="flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs active:scale-95 transition-all cursor-pointer"
                >
                  Vào bản đồ <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Primary Quick-Record Actions */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenQuickAdd}
                className="flex-1 flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-sm shadow-lg shadow-sky-500/25 active:scale-[0.98] transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Ghi nhanh
              </button>
              <button
                type="button"
                onClick={onOpenVoiceAi}
                aria-label="Kể chi tiêu bằng AI"
                title="Kể chi tiêu cả ngày bằng AI (Gemini)"
                className="flex items-center justify-center gap-1.5 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold text-sm shadow-lg shadow-orange-500/25 active:scale-[0.98] transition-all shrink-0 cursor-pointer"
              >
                <Mic className="w-4 h-4" /> AI
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
