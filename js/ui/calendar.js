import { addMonths, daysInMonth, monthKey } from '../logic/dates.js';
import { daySales, balance } from '../logic/stats.js';
import { h, button, formatYen, nameOf, guard } from './dom.js';

export function render(root, ctx, params) {
  const { store, today, go } = ctx;
  const selected = params.date ?? today;
  const month = params.month ?? monthKey(selected);
  const [year, m] = month.split('-').map(Number);
  const show = (p) => go('calendar', { month, date: selected, ...p }, { keepScroll: true });
  const moveMonth = (n) => { const next = addMonths(month, n); show({ month: next, date: `${next}-01` }); };

  const cells = ['日', '月', '火', '水', '木', '金', '土'].map((d) => h('div', { class: 'dow' }, d));
  for (let i = 0; i < new Date(year, m - 1, 1).getDay(); i++) cells.push(h('div'));
  for (let d = 1; d <= daysInMonth(year, m); d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    const sales = daySales(store.data, date);
    const planned = store.data.plans.filter((p) => p.date === date).length;
    const recorded = store.data.visits.some((v) => v.date === date);
    cells.push(h('button', { type: 'button', 'aria-label': `${m}月${d}日`, class: `${date === today ? 'today' : ''} ${date === selected ? 'selected' : ''}`, onClick: () => show({ date }) },
      h('span', { class: 'num' }, String(d)),
      sales > 0 && h('span', { class: 'yen' }, sales.toLocaleString('ja-JP')),
      !sales && recorded && h('span', { class: 'mark' }, '記録'),
      planned > 0 && h('span', { class: 'mark' }, `予定${planned}`)));
  }

  root.append(
    h('div', { class: 'head' }, button('‹', () => moveMonth(-1)), h('h1', null, `${year}年${m}月`), button('›', () => moveMonth(1))),
    h('div', { class: 'cal' }, cells),
    h('h2', null, `${Number(selected.slice(5, 7))}月${Number(selected.slice(8))}日　合計 ${formatYen(daySales(store.data, selected))}`),
    ...store.data.plans.filter((p) => p.date === selected).map((p) => planCard(ctx, p)),
    ...store.data.visits.filter((v) => v.date === selected).map((v) => visitCard(ctx, v)),
    h('div', { class: 'actions' },
      button('記録を追加', () => go('record', { date: selected }), 'primary'),
      button('予定を追加', () => go('record', { type: 'plan', date: selected }))));
}

function planCard({ store, go, refresh }, p) {
  return h('div', { class: 'card hl' },
    h('div', null, `予定：${nameOf(store, p.customerId)}${p.expected !== null ? `　見込み ${formatYen(p.expected)}` : ''}${p.dohan ? '　同伴' : ''}`),
    p.memo && h('div', { class: 'sub' }, p.memo),
    h('div', { class: 'actions' },
      button('来店した', () => go('record', { fromPlanId: p.id }), 'primary'),
      button('編集', () => go('record', { type: 'plan', planId: p.id })),
      button('削除', (e) => confirm('この予定を削除しますか？') && guard(async () => { await store.deletePlan(p.id); refresh(); }, e.target), 'danger')));
}

export function visitCard({ store, go, refresh }, v, { withDate = false } = {}) {
  const extra = (label, x) => x && h('div', { class: 'sub' }, `${label}：${x.place || '（行き先なし）'}　経費 ${formatYen(x.cost)}`);
  return h('div', { class: 'card' },
    h('div', { class: 'row' },
      h('div', { class: 'grow' }, withDate ? v.date.replaceAll('-', '/') : nameOf(store, v.customerId)),
      h('b', null, formatYen(v.amount))),
    extra('同伴', v.dohan),
    extra('アフター', v.after),
    v.urikake && h('div', { class: balance(v.urikake) > 0 ? 'sub warn' : 'sub' },
      `売掛 ${formatYen(v.urikake.amount)}（残り ${formatYen(balance(v.urikake))}${v.urikake.dueDate ? `・期限 ${v.urikake.dueDate.replaceAll('-', '/')}` : ''}）`),
    v.memo && h('div', { class: 'sub' }, v.memo),
    h('div', { class: 'actions' },
      button('編集', () => go('record', { id: v.id })),
      button('削除', (e) => confirm('この記録を削除しますか？集計の金額も変わります。') && guard(async () => { await store.deleteVisit(v.id); refresh(); }, e.target), 'danger')));
}
