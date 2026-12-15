import { daysBetween, nextOccurrence } from './dates.js';
import { balance } from './stats.js';

// muted means "no follow-up reminders"; unpaid money is still shown.
const active = (data) => data.customers.filter((c) => !c.muted);

export function eventReminders(data, today) {
  const out = [];
  for (const c of active(data)) {
    const events = [];
    if (c.birthday) events.push({ kind: 'birthday', itemId: c.id, label: '誕生日', ...c.birthday });
    for (const a of c.anniversaries ?? []) events.push({ kind: 'anniversary', itemId: a.id, label: a.label, month: a.month, day: a.day });
    for (const e of events) {
      const date = nextOccurrence(e.month, e.day, today);
      const days = daysBetween(today, date);
      if (days > 14) continue;
      const stage = days <= 0 ? 0 : days <= 3 ? 3 : 14;
      const ackKey = `${e.kind}:${e.itemId}:${date}:${stage}`;
      if (c.acks?.includes(ackKey)) continue;
      out.push({ customerId: c.id, kind: e.kind, label: e.label, month: e.month, day: e.day, date, days, highlight: [14, 3, 0].includes(days), ackKey });
    }
  }
  return out.sort((a, b) => a.days - b.days);
}

const overdue = (data, today, lastDate, limit) => active(data)
  .map((c) => ({ customerId: c.id, days: daysBetween(lastDate(c) ?? c.createdAt, today) }))
  .filter((r) => r.days >= limit)
  .sort((a, b) => b.days - a.days);

export const contactDue = (data, today) => overdue(data, today, (c) => c.lastContactDate, data.settings.contactDays);

export function visitDue(data, today) {
  const last = new Map();
  for (const v of data.visits) {
    if (v.amount > 0 && v.date <= today && v.date > (last.get(v.customerId) ?? '')) last.set(v.customerId, v.date);
  }
  return overdue(data, today, (c) => last.get(c.id), data.settings.visitDays);
}

export const dueUrikake = (data, today) => data.visits
  .filter((v) => v.urikake?.dueDate && balance(v.urikake) > 0)
  .map((v) => ({ customerId: v.customerId, visitId: v.id, balance: balance(v.urikake), dueDate: v.urikake.dueDate, days: daysBetween(today, v.urikake.dueDate) }))
  .filter((r) => r.days <= 7)
  .sort((a, b) => a.days - b.days);
