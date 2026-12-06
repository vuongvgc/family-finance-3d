import {
  CATEGORIES,
  INCOME_CATEGORIES,
  ZONES,
  getMemberDisplayName,
  resolveTransactionZone,
  type MemberId,
  type Transaction,
} from '../types/finance';

export function exportTransactionsToCSV(
  transactions: Transaction[],
  filename: string,
  memberNames?: Partial<Record<MemberId, string>>
) {
  const headers = [
    'Ngày',
    'Loại',
    'Nguồn tiền',
    'Thành viên',
    'Khu vực',
    'Danh mục',
    'Số tiền (VNĐ)',
    'Ghi chú',
  ];

  const rows = transactions.map((tx) => {
    const isIncome = tx.tx_type === 'income' || tx.zone === 'income';
    const paymentLabel = isIncome
      ? 'Thu nhập'
      : tx.payment_method === 'credit_card'
        ? 'Thẻ tín dụng'
        : 'Tiền mặt / TK';
    const date = new Date(tx.spent_at).toLocaleDateString('vi-VN');
    const memberLabel = getMemberDisplayName(tx.member_id, memberNames);
    const resolvedZone = resolveTransactionZone(tx);
    const zoneLabel = isIncome
      ? 'Thu nhập'
      : ZONES[resolvedZone as keyof typeof ZONES]?.label ?? resolvedZone;
    const catLabel = isIncome
      ? INCOME_CATEGORIES.find((c) => c.id === tx.category)?.label ?? tx.category
      : CATEGORIES.find((c) => c.id === tx.category)?.label ?? tx.category;

    const escape = (val: string | number) => `"${String(val).replace(/"/g, '""')}"`;
    return [
      escape(date),
      escape(isIncome ? 'Thu nhập' : 'Chi tiêu'),
      escape(paymentLabel),
      escape(memberLabel),
      escape(zoneLabel),
      escape(catLabel),
      tx.amount,
      escape(tx.note || ''),
    ].join(',');
  });

  // Add UTF-8 BOM so Microsoft Excel displays Vietnamese characters cleanly
  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
