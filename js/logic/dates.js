const pad = (n) => String(n).padStart(2, '0');
const utc = (s) => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10); // UTC in, UTC out

export const todayString = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
export const daysBetween = (from, to) => Math.round((utc(to) - utc(from)) / 86400000);
export const addDays = (date, n) => fromUtc(utc(date) + n * 86400000);
export const monthKey = (date) => date.slice(0, 7);
export const addMonths = (month, n) => {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
};
export const daysInMonth = (year, month1) => new Date(Date.UTC(year, month1, 0)).getUTCDate();

export function nextOccurrence(month, day, today) {
  const year = Number(today.slice(0, 4));
  const inYear = (y) => `${y}-${pad(month)}-${pad(Math.min(day, daysInMonth(y, month)))}`;
  const thisYear = inYear(year);
  return thisYear >= today ? thisYear : inYear(year + 1);
}
