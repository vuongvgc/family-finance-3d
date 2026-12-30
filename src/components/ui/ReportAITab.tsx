import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  Repeat,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  CATEGORIES,
  INCOME_CATEGORIES,
  ZONES,
  computeFamilySavingsBalance,
  formatShortVND,
  formatVND,
  getMemberDisplayName,
  getMemberMeta,
  isSavingsCategory,
  resolveTransactionZone,
  type MemberId,
  type Transaction,
  type TransactionType,
  type ZoneId,
} from '../../types/finance';
import { isIncomeTransaction, useFinanceStore } from '../../store/useFinanceStore';

interface ReportAITabProps {
  periodLabel: string;
  periodTx: Transaction[];
  budgetTarget: number;
  summary: {
    income: number;
    expense: number;
    savings: number;
    creditCard: number;
    byZone: Record<ZoneId, number>;
    byMember: Record<string, number>;
  };
  prevMonthStats: { monthNum: number; expense: number } | null;
}

interface ReportInsightsResult {
  headline: string;
  health_score: number;
  daily_cap_advice: string;
  alerts: Array<{ title: string; detail: string; severity: 'good' | 'warn' | 'alert' }>;
  tips: string[];
}

interface AskFinanceResult {
  answer: string;
  highlight_amount?: number;
  matched_ids: string[];
  follow_ups: string[];
}

interface AuditResult {
  summary: string;
  duplicates: Array<{ keep_id: string; duplicate_id: string; reason: string }>;
  recurring_suggestions: Array<{
    tx_type: TransactionType;
    member_id: MemberId;
    category: string;
    amount: number;
    note: string;
    due_day?: number;
    reason: string;
  }>;
}

const SAMPLE_QUESTIONS = [
  'Tháng này nhà mình chi cho Winie bao nhiêu rồi?',
  'Khoản chi nào tốn nhiều tiền nhất trong tháng này?',
  'Tổng tiền đi ăn ngoài & cà phê tháng này là bao nhiêu?',
  '3 tháng gần đây đổ xăng & bảo dưỡng xe hết mấy tiền?',
];

function getCatLabel(tx: Pick<Transaction, 'tx_type' | 'zone' | 'category'>): string {
  if (tx.tx_type === 'income' || tx.zone === 'income') {
    return INCOME_CATEGORIES.find((c) => c.id === tx.category)?.label ?? tx.category;
  }
  return CATEGORIES.find((c) => c.id === tx.category)?.label ?? tx.category;
}

export function ReportAITab({
  periodLabel,
  periodTx,
  budgetTarget,
  summary,
  prevMonthStats,
}: ReportAITabProps) {
  const {
    transactions,
    dreamGoal,
    memberNames,
    recurringTemplates,
    periodMode,
    selectedYear,
    selectedMonth,
    deleteTransaction,
    addRecurringTemplate,
  } = useFinanceStore();

  const [subMode, setSubMode] = useState<'insights' | 'qa' | 'audit'>('insights');

  // #2 Insights state
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insights, setInsights] = useState<ReportInsightsResult | null>(null);

  // #3 Q&A state
  const [question, setQuestion] = useState('');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);
  const [qaResult, setQaResult] = useState<AskFinanceResult | null>(null);
  const [lastAsked, setLastAsked] = useState('');

  // #5 Audit state
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [audit, setAudit] = useState<AuditResult | null>(null);
  const [removedDupIds, setRemovedDupIds] = useState<string[]>([]);
  const [addedRecKeys, setAddedRecKeys] = useState<string[]>([]);

  const cumulativeSavings = useMemo(
    () => computeFamilySavingsBalance(transactions),
    [transactions]
  );

  // Always include 100% of currently viewed period transactions first, followed by recent history
  const prioritizedTransactions = useMemo(() => {
    const periodIds = new Set(periodTx.map((t) => t.id));
    return [...periodTx, ...transactions.filter((t) => !periodIds.has(t.id))];
  }, [periodTx, transactions]);

  const txMap = useMemo(() => {
    const map = new Map<string, Transaction>();
    for (const tx of transactions) map.set(tx.id, tx);
    return map;
  }, [transactions]);

  // #2 Handler
  const handleRunInsights = async () => {
    setInsightsLoading(true);
    setInsightsError(null);
    try {
      const catTotals = new Map<string, number>();
      for (const tx of periodTx) {
        if (isIncomeTransaction(tx) || isSavingsCategory(tx.category)) continue;
        const label = getCatLabel(tx);
        catTotals.set(label, (catTotals.get(label) ?? 0) + tx.amount);
      }
      const topCategories = Array.from(catTotals.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([label, amount]) => ({ label, amount }));

      const now = new Date();
      let daysRemaining = 0;
      if (
        periodMode === 'month' &&
        now.getFullYear() === selectedYear &&
        now.getMonth() === selectedMonth
      ) {
        const lastDay = new Date(selectedYear, selectedMonth + 1, 0).getDate();
        daysRemaining = Math.max(0, lastDay - now.getDate());
      }

      const byZoneNamed = (Object.keys(ZONES) as ZoneId[])
        .map((id) => ({ zone: ZONES[id].label, amount: summary.byZone[id] }))
        .filter((z) => z.amount > 0)
        .sort((a, b) => b.amount - a.amount);

      const byMemberNamed = Object.entries(summary.byMember)
        .filter(([, amt]) => amt > 0)
        .map(([id, amount]) => ({
          member: getMemberDisplayName(id as MemberId, memberNames),
          amount,
        }))
        .sort((a, b) => b.amount - a.amount);

      const resp = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'report_insights',
          payload: {
            periodLabel,
            budgetTarget,
            currentExpense: summary.expense,
            currentIncome: summary.income,
            currentSavings: summary.savings,
            creditCardSpent: summary.creditCard,
            prevMonth: prevMonthStats,
            daysRemaining,
            dreamGoal: {
              title: dreamGoal.title,
              target: dreamGoal.target,
              cumulativeSavings,
            },
            byZone: byZoneNamed,
            topCategories,
            byMember: byMemberNamed,
            transactionCount: periodTx.length,
          },
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as ReportInsightsResult & {
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Không thể phân tích lúc này.');
      setInsights(data);
    } catch (err) {
      setInsightsError(err instanceof Error ? err.message : 'Lỗi kết nối AI.');
    } finally {
      setInsightsLoading(false);
    }
  };

  // #3 Handler
  const handleAsk = async (qOverride?: string) => {
    const q = (qOverride ?? question).trim();
    if (!q || qaLoading) return;
    setQuestion(q);
    setLastAsked(q);
    setQaLoading(true);
    setQaError(null);
    try {
      const compactTx = prioritizedTransactions.slice(0, 350).map((t) => ({
        id: t.id,
        d: t.spent_at.slice(0, 10),
        t: isIncomeTransaction(t) ? 'income' : 'expense',
        m: getMemberDisplayName(t.member_id, memberNames),
        c: getCatLabel(t),
        a: t.amount,
        p: t.payment_method ?? 'cash',
        n: t.note,
      }));

      const resp = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'ask_finance',
          question: q,
          periodLabel,
          today: new Date().toISOString().slice(0, 10),
          memberNames,
          transactions: compactTx,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as AskFinanceResult & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Không thể tra cứu bằng AI.');
      setQaResult(data);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Lỗi kết nối AI.');
    } finally {
      setQaLoading(false);
    }
  };

  // #5 Handler
  const handleRunAudit = async () => {
    setAuditLoading(true);
    setAuditError(null);
    setRemovedDupIds([]);
    setAddedRecKeys([]);
    try {
      const compactTx = prioritizedTransactions.slice(0, 250).map((t) => ({
        id: t.id,
        d: t.spent_at.slice(0, 10),
        t: isIncomeTransaction(t) ? 'income' : 'expense',
        m: t.member_id,
        c: t.category,
        a: t.amount,
        n: t.note,
      }));

      const existingRecurring = recurringTemplates.map((r) => ({
        tx_type: r.tx_type,
        category: r.category,
        note: r.note,
        amount: r.amount,
      }));

      const resp = await fetch('/api/ai-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'audit_transactions',
          periodLabel,
          transactions: compactTx,
          existingRecurring,
        }),
      });
      const data = (await resp.json().catch(() => ({}))) as AuditResult & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Không thể quét sổ chi tiêu.');
      setAudit(data);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Lỗi kết nối AI.');
    } finally {
      setAuditLoading(false);
    }
  };

  const handleDeleteDuplicate = async (dupId: string) => {
    await deleteTransaction(dupId);
    setRemovedDupIds((prev) => [...prev, dupId]);
  };

  const handleAddRecurring = (
    sug: AuditResult['recurring_suggestions'][number],
    key: string
  ) => {
    const resolvedZone =
      sug.tx_type === 'income'
        ? 'income'
        : resolveTransactionZone({ tx_type: sug.tx_type, zone: 'home', category: sug.category });
    addRecurringTemplate({
      tx_type: sug.tx_type,
      member_id: sug.member_id,
      zone: resolvedZone,
      category: sug.category,
      amount: sug.amount,
      note: sug.note,
      due_day:
        sug.tx_type === 'expense' && sug.due_day && sug.due_day >= 1 && sug.due_day <= 31
          ? sug.due_day
          : undefined,
    });
    setAddedRecKeys((prev) => [...prev, key]);
  };

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-indigo-50/80 border border-indigo-100">
        <button
          type="button"
          onClick={() => setSubMode('insights')}
          className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
            subMode === 'insights'
              ? 'bg-white text-indigo-700 shadow-xs'
              : 'text-indigo-500 hover:text-indigo-700'
          }`}
        >
          <TrendingUp className="w-3.5 h-3.5" /> Nhận xét
        </button>
        <button
          type="button"
          onClick={() => setSubMode('qa')}
          className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
            subMode === 'qa'
              ? 'bg-white text-sky-700 shadow-xs'
              : 'text-indigo-500 hover:text-indigo-700'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" /> Hỏi đáp
        </button>
        <button
          type="button"
          onClick={() => setSubMode('audit')}
          className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-extrabold transition-all cursor-pointer ${
            subMode === 'audit'
              ? 'bg-white text-emerald-700 shadow-xs'
              : 'text-indigo-500 hover:text-indigo-700'
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" /> Quét trùng
        </button>
      </div>

      {/* ==================== #2: REPORT INSIGHTS ==================== */}
      {subMode === 'insights' && (
        <div className="space-y-3">
          {!insights && !insightsLoading && (
            <div className="p-5 rounded-3xl bg-gradient-to-br from-indigo-50 via-sky-50 to-white border border-indigo-100 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  AI Nhận xét {periodLabel} & Cây Tài Lộc
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  So sánh với tháng trước, chấm điểm tài chính, cảnh báo mục chi tăng vọt và tính hạn mức mỗi ngày còn lại.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunInsights()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-sky-500 hover:from-indigo-600 hover:to-sky-600 text-white font-extrabold text-xs shadow-md shadow-indigo-500/25 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" /> Phân tích ngay bằng Gemini
              </button>
            </div>
          )}

          {insightsLoading && (
            <div className="py-10 flex flex-col items-center gap-2.5 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
              <div className="text-xs font-extrabold text-slate-700">
                Gemini đang phân tích số liệu {periodLabel}...
              </div>
            </div>
          )}

          {insightsError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{insightsError}</span>
            </div>
          )}

          {insights && !insightsLoading && (
            <div className="space-y-3">
              {/* Score & Headline */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-600 text-white flex items-center gap-3.5 shadow-md">
                <div className="w-14 h-14 rounded-2xl bg-white/15 backdrop-blur-sm flex flex-col items-center justify-center shrink-0 border border-white/25">
                  <span className="text-xl font-black leading-none">{insights.health_score}</span>
                  <span className="text-[9px] font-bold opacity-85">/100</span>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-sky-100">
                    Đánh giá {periodLabel}
                  </div>
                  <p className="text-xs sm:text-sm font-bold leading-snug mt-0.5">
                    {insights.headline}
                  </p>
                </div>
              </div>

              {/* Daily cap & Dream goal pacing */}
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                <div className="font-extrabold text-emerald-800 mb-0.5">
                  🌱 Lộ trình ngân sách & Cây Tài Lộc
                </div>
                <p className="leading-relaxed">{insights.daily_cap_advice}</p>
              </div>

              {/* Alerts */}
              {insights.alerts.length > 0 && (
                <div className="space-y-2">
                  {insights.alerts.map((al, i) => (
                    <div
                      key={i}
                      className={`p-3 rounded-2xl border text-xs ${
                        al.severity === 'alert'
                          ? 'bg-rose-50 border-rose-200 text-rose-900'
                          : al.severity === 'warn'
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-teal-50 border-teal-200 text-teal-900'
                      }`}
                    >
                      <div className="font-extrabold">{al.title}</div>
                      <p className="mt-0.5 opacity-90">{al.detail}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* Actionable Tips */}
              {insights.tips.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-800">
                    💡 Gợi ý cho nhà mình:
                  </div>
                  <ul className="space-y-1 text-xs text-slate-700 list-disc pl-4">
                    {insights.tips.map((tip, i) => (
                      <li key={i} className="leading-relaxed">
                        {tip}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                onClick={() => void handleRunInsights()}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                ↻ Phân tích lại
              </button>
            </div>
          )}
        </div>
      )}

      {/* ==================== #3: NATURAL LANGUAGE Q&A ==================== */}
      {subMode === 'qa' && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleAsk();
            }}
            className="flex items-center gap-1.5"
          >
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Hỏi gì cũng được (VD: Tháng này chi cho Winie bao nhiêu?)"
              className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-sky-400 px-3.5 py-2.5 text-xs font-semibold text-slate-800 outline-none"
            />
            <button
              type="submit"
              disabled={!question.trim() || qaLoading}
              className="px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-sky-500 to-indigo-600 hover:from-sky-600 hover:to-indigo-700 disabled:opacity-45 text-white font-extrabold text-xs flex items-center gap-1 cursor-pointer shrink-0"
            >
              {qaLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              Hỏi
            </button>
          </form>

          {/* Quick sample question chips */}
          {!qaResult && !qaLoading && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold text-slate-500">Gợi ý câu hỏi nhanh:</div>
              <div className="flex flex-wrap gap-1.5">
                {SAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void handleAsk(q)}
                    className="text-left px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200/70 text-[11px] font-bold text-sky-800 cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {qaLoading && (
            <div className="py-8 flex flex-col items-center gap-2 text-center">
              <Loader2 className="w-6 h-6 animate-spin text-sky-600" />
              <div className="text-xs font-bold text-slate-600">
                Đang tra cứu sổ chi tiêu cho câu hỏi: “{lastAsked}”
              </div>
            </div>
          )}

          {qaError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {qaError}
            </div>
          )}

          {qaResult && !qaLoading && (
            <div className="space-y-3">
              <div className="p-4 rounded-2xl bg-sky-50/80 border border-sky-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-sky-700">💬 Trợ lý AI trả lời</span>
                  {typeof qaResult.highlight_amount === 'number' && qaResult.highlight_amount > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-600 text-white text-xs font-black">
                      {formatVND(qaResult.highlight_amount)}
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm font-semibold text-slate-800 leading-relaxed whitespace-pre-line">
                  {qaResult.answer}
                </p>
              </div>

              {/* Matched transactions */}
              {qaResult.matched_ids.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-extrabold text-slate-500">
                    Giao dịch liên quan ({qaResult.matched_ids.length}):
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {qaResult.matched_ids.map((id) => {
                      const tx = txMap.get(id);
                      if (!tx) return null;
                      const mMeta = getMemberMeta(tx.member_id);
                      return (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-slate-800 truncate">{tx.note}</div>
                            <div className="text-[10px] text-slate-500">
                              {tx.spent_at.slice(0, 10)} · {mMeta.emoji}{' '}
                              {getMemberDisplayName(tx.member_id, memberNames)} · {getCatLabel(tx)}
                            </div>
                          </div>
                          <span className="font-extrabold text-slate-900 shrink-0">
                            {formatShortVND(tx.amount)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Follow-up suggestions */}
              {qaResult.follow_ups.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {qaResult.follow_ups.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => void handleAsk(f)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-sky-50 text-[11px] font-bold text-slate-700 hover:text-sky-700 cursor-pointer"
                    >
                      ↳ {f}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ==================== #5: DUPLICATES & RECURRING AUDIT ==================== */}
      {subMode === 'audit' && (
        <div className="space-y-3">
          {!audit && !auditLoading && (
            <div className="p-5 rounded-3xl bg-gradient-to-br from-emerald-50 via-teal-50 to-white border border-emerald-100 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-500 text-white flex items-center justify-center shadow-lg shadow-emerald-500/25">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Quét ghi trùng & Gợi ý khoản cố định
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Phát hiện khi hai vợ chồng lỡ ghi trùng 1 khoản, đồng thời tìm các hóa đơn lặp hằng tháng để thêm vào Khoản cố định chỉ với 1 chạm.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunAudit()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white font-extrabold text-xs shadow-md shadow-emerald-500/25 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" /> Quét sổ chi tiêu ngay
              </button>
            </div>
          )}

          {auditLoading && (
            <div className="py-10 flex flex-col items-center gap-2.5 text-center">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
              <div className="text-xs font-extrabold text-slate-700">
                AI đang rà soát các giao dịch trùng & hóa đơn lặp hằng tháng...
              </div>
            </div>
          )}

          {auditError && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {auditError}
            </div>
          )}

          {audit && !auditLoading && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{audit.summary}</span>
              </div>

              {/* Duplicates */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-800">
                  ⚠️ Giao dịch nghi ngờ ghi trùng ({audit.duplicates.length})
                </div>
                {audit.duplicates.length === 0 ? (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-semibold">
                    Tuyệt vời! Không phát hiện giao dịch nào bị nhập trùng.
                  </div>
                ) : (
                  audit.duplicates.map((dup, idx) => {
                    const keepTx = txMap.get(dup.keep_id);
                    const dupTx = txMap.get(dup.duplicate_id);
                    const alreadyRemoved = removedDupIds.includes(dup.duplicate_id) || !dupTx;
                    return (
                      <div
                        key={`${dup.duplicate_id}-${idx}`}
                        className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs"
                      >
                        <div className="font-bold text-amber-900">{dup.reason}</div>
                        <div className="grid grid-cols-1 gap-1.5">
                          {keepTx && (
                            <div className="px-2.5 py-1.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between">
                              <span className="truncate font-semibold text-slate-700">
                                Giữ: {keepTx.note} ({keepTx.spent_at.slice(0, 10)})
                              </span>
                              <span className="font-extrabold text-slate-900 shrink-0 ml-2">
                                {formatShortVND(keepTx.amount)}
                              </span>
                            </div>
                          )}
                          {dupTx && (
                            <div className="px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-2">
                              <span className="truncate font-semibold text-rose-800">
                                Trùng: {dupTx.note} ({dupTx.spent_at.slice(0, 10)}) —{' '}
                                {formatShortVND(dupTx.amount)}
                              </span>
                              <button
                                type="button"
                                disabled={alreadyRemoved}
                                onClick={() => void handleDeleteDuplicate(dup.duplicate_id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-[11px] shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" /> Xóa
                              </button>
                            </div>
                          )}
                          {alreadyRemoved && (
                            <div className="text-[11px] font-bold text-emerald-700">
                              ✓ Đã xóa bản ghi trùng này.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Recurring Suggestions */}
              <div className="space-y-2">
                <div className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                  <Repeat className="w-3.5 h-3.5 text-sky-600" /> Gợi ý thêm vào Khoản cố định (
                  {audit.recurring_suggestions.length})
                </div>
                {audit.recurring_suggestions.length === 0 ? (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-semibold">
                    Chưa thấy khoản lặp hằng tháng nào mới cần bổ sung.
                  </div>
                ) : (
                  audit.recurring_suggestions.map((sug, idx) => {
                    const key = `${sug.category}-${sug.note}-${idx}`;
                    const added = addedRecKeys.includes(key);
                    return (
                      <div
                        key={key}
                        className="p-3 rounded-2xl bg-white border border-slate-200 flex items-center justify-between gap-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-800 truncate">
                            {sug.note} · {formatVND(sug.amount)}
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {getMemberDisplayName(sug.member_id, memberNames)}
                            {sug.due_day ? ` · Ngày ${sug.due_day} hàng tháng` : ''} — {sug.reason}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={added}
                          onClick={() => handleAddRecurring(sug, key)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-extrabold text-[11px] shrink-0 cursor-pointer ${
                            added
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-sky-500 hover:bg-sky-600 text-white'
                          }`}
                        >
                          {added ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Đã thêm
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" /> Thêm
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleRunAudit()}
                className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold text-xs cursor-pointer"
              >
                ↻ Quét lại
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
