export function parseYen(text) {
  const s = String(text ?? '').normalize('NFKC').replace(/[¥\\,円\s]/g, '');
  if (s === '') return 0;
  return /^\d{1,12}$/.test(s) ? Number(s) : null;
}
export const formatYen = (n) => `¥${Math.round(n).toLocaleString('ja-JP')}`;
