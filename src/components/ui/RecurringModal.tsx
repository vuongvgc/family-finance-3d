import { useState } from 'react';
import { Check, Eye, EyeOff, Plus, Repeat, Trash2, X } from 'lucide-react';
import {
  FAMILY_MEMBERS,
  INCOME_CATEGORIES,
  SPENDER_OPTIONS,
  ZONES,
  formatVND,
  getCategoriesForMember,
  getMemberDisplayName,
  getMemberMeta,
  getZonesForMember,
  type MemberId,
  type TransactionType,
  type ZoneId,
} from '../../types/finance';
import { useFinanceStore } from '../../store/useFinanceStore';

interface RecurringModalProps {
  open: boolean;
  onClose: () => void;
}

export function RecurringModal({ open, onClose }: RecurringModalProps) {
  const {
    recurringTemplates,
    memberNames,
    selectedMonth,
    selectedYear,
    showIncome,
    toggleShowIncome,
    addRecurringTemplate,
    deleteRecurringTemplate,
    applyRecurringTemplates,
  } = useFinanceStore();

  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    recurringTemplates.map((t) => t.id)
  );
  const [adding, setAdding] = useState(false);
  const [appliedCount, setAppliedCount] = useState<number | null>(null);

  // New template form state
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [memberId, setMemberId] = useState<MemberId>('family');
  const [zone, setZone] = useState<ZoneId>('home');
  const [category, setCategory] = useState<string>('utilities');
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');
  const [dueDayStr, setDueDayStr] = useState('');

  if (!open) return null;

  const toggleId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleApply = async () => {
    const validIds = selectedIds.filter((id) => recurringTemplates.some((t) => t.id === id));
    const count = await applyRecurringTemplates(validIds);
    setAppliedCount(count);
    setTimeout(() => {
      setAppliedCount(null);
      onClose();
    }, 900);
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amountStr.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;

    const parsedDay = Number(dueDayStr);
    const validDueDay =
      txType === 'expense' && parsedDay >= 1 && parsedDay <= 31 ? Math.round(parsedDay) : undefined;

    addRecurringTemplate({
      tx_type: txType,
      member_id: memberId,
      zone: txType === 'income' ? 'income' : zone,
      category,
      amount: numeric,
      note: note.trim() || 'Khoản cố định',
      due_day: validDueDay,
    });

    setAmountStr('');
    setNote('');
    setDueDayStr('');
    setAdding(false);
  };

  const incomeTemplates = recurringTemplates.filter((t) => t.tx_type === 'income');
  const expenseTemplates = recurringTemplates.filter((t) => t.tx_type === 'expense');

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/45 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
              <Repeat className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">Khoản cố định hằng tháng</h2>
              <p className="text-[11px] font-semibold text-slate-500">
                1 chạm ghi nhanh cho Tháng {selectedMonth + 1}/{selectedYear} (gồm cả Thu nhập & Chi tiêu)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto">
          {/* Income Recurring Section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-extrabold uppercase tracking-wide text-emerald-700">
                💰 Thu nhập cố định ({incomeTemplates.length})
              </span>
              <button
                type="button"
                onClick={toggleShowIncome}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold cursor-pointer"
              >
                {showIncome ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                {showIncome ? 'Ẩn số' : 'Hiện số'}
              </button>
            </div>
            <div className="space-y-1.5">
              {incomeTemplates.map((tpl) => {
                const checked = selectedIds.includes(tpl.id);
                const member = getMemberMeta(tpl.member_id);
                return (
                  <div
                    key={tpl.id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-2xl border transition-all ${
                      checked
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-slate-50 border-slate-100 opacity-65'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(tpl.id)}
                        className="w-4 h-4 accent-emerald-600 rounded"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-800 truncate">{tpl.note}</div>
                        <div className="text-[11px] font-semibold text-slate-500">
                          {member.emoji} {getMemberDisplayName(tpl.member_id, memberNames)}
                        </div>
                      </div>
                    </label>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold text-emerald-700">
                        {showIncome ? `+${formatVND(tpl.amount)}` : '+••••••'}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteRecurringTemplate(tpl.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Expense Recurring Section */}
          <div>
            <span className="block text-xs font-extrabold uppercase tracking-wide text-slate-500 mb-2">
              💸 Chi tiêu cố định ({expenseTemplates.length})
            </span>
            <div className="space-y-1.5">
              {expenseTemplates.map((tpl) => {
                const checked = selectedIds.includes(tpl.id);
                const member = getMemberMeta(tpl.member_id);
                const zMeta = tpl.zone !== 'income' ? ZONES[tpl.zone] : null;
                return (
                  <div
                    key={tpl.id}
                    className={`flex items-center justify-between gap-2 p-3 rounded-2xl border transition-all ${
                      checked
                        ? 'bg-sky-50/60 border-sky-200'
                        : 'bg-slate-50 border-slate-100 opacity-65'
                    }`}
                  >
                    <label className="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleId(tpl.id)}
                        className="w-4 h-4 accent-sky-600 rounded"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-800 truncate">{tpl.note}</div>
                        <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5 flex-wrap">
                          <span>
                            {member.emoji} {getMemberDisplayName(tpl.member_id, memberNames)} •{' '}
                            {zMeta?.emoji} {zMeta?.label}
                          </span>
                          {tpl.due_day && (
                            <span className="px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-bold">
                              📅 Ngày {tpl.due_day}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-extrabold text-slate-800">
                        -{formatVND(tpl.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteRecurringTemplate(tpl.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add New Template Inline Form */}
          {adding ? (
            <form
              onSubmit={handleCreateTemplate}
              className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-700">
                  Thêm khoản lặp lại mỗi tháng
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTxType('expense');
                      setCategory('utilities');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      txType === 'expense' ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    Chi tiêu
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTxType('income');
                      setCategory('salary');
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      txType === 'income' ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600'
                    }`}
                  >
                    Thu nhập
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={memberId}
                  onChange={(e) => {
                    const nextM = e.target.value as MemberId;
                    setMemberId(nextM);
                    if (txType === 'expense') {
                      const allowedZones = getZonesForMember(nextM);
                      const nextZ = allowedZones.includes(zone) ? zone : allowedZones[0] ?? 'home';
                      setZone(nextZ);
                      const first = getCategoriesForMember(nextZ, nextM)[0];
                      if (first) setCategory(first.id);
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                >
                  {(txType === 'income' ? FAMILY_MEMBERS : SPENDER_OPTIONS).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.emoji} {getMemberDisplayName(m.id, memberNames)}
                    </option>
                  ))}
                </select>

                {txType === 'expense' ? (
                  <select
                    value={zone}
                    onChange={(e) => {
                      const nextZ = e.target.value as ZoneId;
                      setZone(nextZ);
                      const first = getCategoriesForMember(nextZ, memberId)[0];
                      if (first) setCategory(first.id);
                    }}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    {getZonesForMember(memberId).map((zId) => (
                      <option key={zId} value={zId}>
                        {ZONES[zId].emoji} {ZONES[zId].label}
                      </option>
                    ))}
                  </select>
                ) : (
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                  >
                    {INCOME_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Tên khoản (VD: Hạn thẻ tín dụng)"
                  required
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  value={amountStr}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setAmountStr(digits ? Number(digits).toLocaleString('vi-VN') : '');
                  }}
                  placeholder="Số tiền (VNĐ)"
                  required
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold"
                />
              </div>

              {txType === 'expense' && (
                <div className="flex items-center gap-2">
                  <label className="text-[11px] font-bold text-slate-500 shrink-0">
                    📅 Nhắc vào ngày hàng tháng (tùy chọn):
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={31}
                    value={dueDayStr}
                    onChange={(e) => setDueDayStr(e.target.value)}
                    placeholder="VD: 15"
                    className="w-20 px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-center"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAdding(false)}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-500 cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Lưu mẫu
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="w-full py-2.5 rounded-2xl border border-dashed border-slate-300 text-slate-600 hover:bg-slate-50 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Thêm khoản cố định mới
            </button>
          )}
        </div>

        {/* Footer 1-Tap Apply */}
        <div className="p-4 border-t border-slate-100 bg-white">
          <button
            type="button"
            onClick={handleApply}
            disabled={selectedIds.length === 0 || appliedCount !== null}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg disabled:opacity-60 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            {appliedCount !== null
              ? `Đã ghi xong ${appliedCount} khoản vào Tháng ${selectedMonth + 1}!`
              : `Ghi nhanh ${selectedIds.filter((id) => recurringTemplates.some((t) => t.id === id)).length} khoản đã chọn vào T${selectedMonth + 1}/${selectedYear}`}
          </button>
        </div>
      </div>
    </div>
  );
}
