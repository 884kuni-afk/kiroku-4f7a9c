import { monthKey } from './dates.js';

const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);
// Map.groupBy is missing before iOS 17.4.
const groupBy = (list, key) => {
  const map = new Map();
  for (const x of list) {
    const k = key(x);
    if (map.has(k)) map.get(k).push(x); else map.set(k, [x]);
  }
  return map;
};
const inMonth = (data, month) => data.visits.filter((v) => monthKey(v.date) === month);
const visitCount = (visits) => new Set(visits.filter((v) => v.amount > 0).map((v) => `${v.customerId}|${v.date}`)).size;

export const balance = (u) => (u ? u.amount - sum(u.payments, (p) => p.amount) : 0);

export function monthSummary(data, month) {
  const vs = inMonth(data, month);
  return {
    sales: sum(vs, (v) => v.amount),
    visitCount: visitCount(vs),
    dohanCount: vs.filter((v) => v.dohan).length,
    afterCount: vs.filter((v) => v.after).length,
    expense: sum(vs, (v) => (v.dohan?.cost ?? 0) + (v.after?.cost ?? 0)),
    unpaid: sum(vs, (v) => balance(v.urikake)),
  };
}

export function ranking(data, month) {
  const groups = groupBy(inMonth(data, month), (v) => v.customerId);
  return [...groups]
    .map(([customerId, vs]) => ({ customerId, total: sum(vs, (v) => v.amount), count: visitCount(vs) }))
    .filter((r) => r.total > 0)
    .sort((a, b) => b.total - a.total || b.count - a.count);
}

export function customerStats(data, customerId) {
  const vs = data.visits.filter((v) => v.customerId === customerId);
  const total = sum(vs, (v) => v.amount);
  const count = visitCount(vs);
  const byMonth = [...groupBy(vs.filter((v) => v.amount > 0), (v) => monthKey(v.date))]
    .map(([month, list]) => ({ month, total: sum(list, (v) => v.amount), count: visitCount(list) }))
    .sort((a, b) => b.month.localeCompare(a.month));
  const lastVisit = vs.filter((v) => v.amount > 0).map((v) => v.date).sort().at(-1) ?? null;
  return { total, count, average: count ? Math.round(total / count) : 0, lastVisit, byMonth, unpaid: sum(vs, (v) => balance(v.urikake)) };
}

export const daySales = (data, date) => sum(data.visits.filter((v) => v.date === date), (v) => v.amount);

export function yearSummary(data, year) {
  const months = Array.from({ length: 12 }, (_, i) =>
    sum(inMonth(data, `${year}-${String(i + 1).padStart(2, '0')}`), (v) => v.amount));
  return { total: sum(months, (n) => n), months };
}

export function goalFor(goals, month) {
  const key = Object.keys(goals).filter((k) => k <= month).sort().at(-1);
  return key ? goals[key] : null;
}

export function forecast(data, today) {
  const month = monthKey(today);
  const { sales } = monthSummary(data, month);
  const goal = goalFor(data.settings.goals, month);
  const planned = sum(data.plans.filter((p) => monthKey(p.date) === month && p.date >= today
    && !data.visits.some((v) => v.customerId === p.customerId && v.date === p.date && v.amount > 0)), (p) => p.expected ?? 0);
  return { sales, goal, remaining: goal === null ? null : Math.max(goal - sales, 0), projected: sales + planned };
}
