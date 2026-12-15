import { monthKey, addMonths } from '../logic/dates.js';
import { monthSummary, ranking, yearSummary, goalFor } from '../logic/stats.js';
import { h, button, formatYen, nameOf } from './dom.js';

export function render(root, { store, today, go }, params) {
  const month = params.month ?? monthKey(today);
  const year = Number(month.slice(0, 4));
  const s = monthSummary(store.data, month);
  const goal = goalFor(store.data.settings.goals, month);
  const y = yearSummary(store.data, year);
  const max = Math.max(1, ...y.months);
  const show = (m) => go('summary', { month: m }, { keepScroll: true });
  const stat = (label, value) => h('div', { class: 'card' }, h('span', { class: 'sub' }, label), h('b', null, value));
  const rank = ranking(store.data, month);

  root.append(...[
    h('div', { class: 'head' }, button('‹', () => show(addMonths(month, -1))), h('h1', null, `${year}年${Number(month.slice(5))}月`), button('›', () => show(addMonths(month, 1)))),
    h('div', { class: 'card' }, h('div', { class: 'sub' }, '売上'), h('div', { class: 'big' }, formatYen(s.sales)),
      goal ? h('div', { class: 'sub' }, `目標 ${formatYen(goal)} の ${Math.floor((s.sales / goal) * 100)}%`) : null),
    h('div', { class: 'stats' }, stat('来店回数', `${s.visitCount}回`), stat('同伴', `${s.dohanCount}回`), stat('アフター', `${s.afterCount}回`),
      stat('経費合計', formatYen(s.expense)), stat('売掛の未回収', formatYen(s.unpaid))),
    h('h2', null, 'この月のランキング'),
    ...(rank.length ? rank.map((r, i) => h('div', { class: 'card row', role: 'button', tabindex: '0', onClick: () => go('customer', { id: r.customerId }) },
      h('b', null, `${i + 1}`), h('div', { class: 'grow' }, nameOf(store, r.customerId), h('div', { class: 'sub' }, `${r.count}回`)), h('b', null, formatYen(r.total))))
      : [h('p', { class: 'sub' }, 'この月の記録はありません')]),
    h('h2', null, `${year}年の合計 ${formatYen(y.total)}`),
    h('div', { class: 'card' }, h('div', { class: 'bars' }, y.months.map((n, i) => h('div', { title: formatYen(n) },
      h('i', { style: `height:${(n / max) * 85}%` }), `${i + 1}月`))),
      y.months.map((n, i) => n > 0 && h('div', { class: 'row sub' }, `${i + 1}月`, formatYen(n)))),
  ].filter(Boolean));
}
