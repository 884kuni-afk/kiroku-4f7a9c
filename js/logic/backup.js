import { daysBetween } from './dates.js';

export function serializeBackup(data, today) {
  return JSON.stringify({ app: 'kiroku', version: 1, exportedAt: today,
    data: { ...data, settings: { ...data.settings, passcode: null } } });
}

const str = (x) => typeof x === 'string';
const obj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const day = (x) => str(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
const yen = (x) => Number.isInteger(x) && x >= 0;
const text = (x) => (str(x) ? x : '');
const list = (x) => (Array.isArray(x) ? x.filter(obj) : []);
const records = (xs, ok) => Array.isArray(xs) && xs.every((r) => obj(r) && str(r.id) && ok(r));
const monthDay = (x) => obj(x) && Number.isInteger(x.month) && Number.isInteger(x.day);

const outing = (o) => o === null || o === undefined || (obj(o) && yen(o.cost));
const urikake = (u) => u === null || u === undefined || (obj(u) && yen(u.amount) && (!u.dueDate || day(u.dueDate))
  && records(u.payments, (p) => yen(p.amount) && day(p.date)));

// Every field the screens rely on gets a safe value, so a restored file can never stop the app from opening.
function customer(c, fallbackDate) {
  const out = { ...c };
  for (const k of ['nickname', 'job', 'area', 'drink', 'tobacco', 'ng', 'memo']) out[k] = text(c[k]);
  out.birthday = monthDay(c.birthday) ? c.birthday : null;
  out.bottles = list(c.bottles);
  out.anniversaries = list(c.anniversaries).filter(monthDay);
  out.custom = list(c.custom);
  out.acks = Array.isArray(c.acks) ? c.acks.filter(str) : [];
  out.photo = str(c.photo) && c.photo.startsWith('data:image/') ? c.photo : null;
  out.muted = c.muted === true;
  out.createdAt = day(c.createdAt) ? c.createdAt : fallbackDate;
  out.lastContactDate = day(c.lastContactDate) ? c.lastContactDate : null;
  return out;
}

function settings(s) {
  const positive = (n, d) => (Number.isInteger(n) && n > 0 ? n : d);
  return {
    contactDays: positive(s.contactDays, 7), visitDays: positive(s.visitDays, 30),
    goals: Object.fromEntries(Object.entries(obj(s.goals) ? s.goals : {}).filter(([, n]) => yen(n))),
    passcode: null, lastBackupDate: day(s.lastBackupDate) ? s.lastBackupDate : null,
  };
}

function readFile(source) {
  const fail = () => { throw new Error('このファイルは読み込めません'); };
  let file;
  try { file = JSON.parse(source); } catch { fail(); }
  const d = file?.data;
  const valid = file?.app === 'kiroku' && file.version === 1 && obj(d?.settings)
    && records(d.customers, (c) => str(c.name))
    && records(d.visits, (v) => str(v.customerId) && day(v.date) && yen(v.amount) && outing(v.dohan) && outing(v.after) && urikake(v.urikake))
    && records(d.plans, (p) => str(p.customerId) && day(p.date) && (p.expected === null || p.expected === undefined || yen(p.expected)))
    && records(d.lineLogs, (l) => str(l.customerId) && day(l.date));
  if (!valid) fail();
  return file;
}

export function parseBackup(source) {
  const { data: d, exportedAt } = readFile(source);
  const fallbackDate = day(exportedAt) ? exportedAt : '2000-01-01';
  return {
    customers: d.customers.map((c) => customer(c, fallbackDate)),
    visits: d.visits.map((v) => ({ ...v, dohan: v.dohan ?? null, after: v.after ?? null, urikake: v.urikake ?? null, memo: text(v.memo) })),
    plans: d.plans.map((p) => ({ ...p, expected: p.expected ?? null, dohan: p.dohan === true, memo: text(p.memo) })),
    lineLogs: d.lineLogs.map((l) => ({ ...l, text: text(l.text), memo: text(l.memo) })),
    settings: settings(d.settings),
  };
}

export const backupDate = (source) => { const { exportedAt } = readFile(source); return day(exportedAt) ? exportedAt : null; };

export const backupDue = (settings, data, today) => data.customers.length > 0
  && (!settings.lastBackupDate || daysBetween(settings.lastBackupDate, today) >= 7);
