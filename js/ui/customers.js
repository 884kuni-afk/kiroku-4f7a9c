import { monthKey } from '../logic/dates.js';
import { customerStats } from '../logic/stats.js';
import { h, button, formatYen, md } from './dom.js';

export function render(root, { store, today, go }, params) {
  const search = h('input', { type: 'text', placeholder: '名前で検索', value: params.q ?? '' });
  const list = h('div');
  const month = monthKey(today);
  const draw = () => {
    params.q = search.value;
    const q = search.value.trim();
    const hits = store.data.customers
      .filter((c) => `${c.name} ${c.nickname}`.includes(q))
      .map((c) => ({ c, s: customerStats(store.data, c.id) }))
      .sort((a, b) => (b.s.lastVisit ?? '').localeCompare(a.s.lastVisit ?? ''));
    list.replaceChildren(...(hits.length ? hits.map(({ c, s }) => h('div', { class: 'card row', role: 'button', tabindex: '0', onClick: () => go('customer', { id: c.id }) },
      h('div', { class: 'grow' }, c.nickname || c.name, h('div', { class: 'sub' }, s.lastVisit ? `最後の来店 ${md(s.lastVisit)}` : '来店の記録なし')),
      h('div', null, formatYen(s.byMonth.find((m) => m.month === month)?.total ?? 0), h('div', { class: 'sub' }, '今月'))))
      : [h('p', { class: 'sub' }, q ? '見つかりません' : 'まだ登録がありません')]));
  };
  search.addEventListener('input', draw);
  root.append(h('div', { class: 'head' }, h('h1', null, 'お客様'), button('＋新規登録', () => go('customer', { edit: true }), 'primary')), search, h('h2', null, `${store.data.customers.length}人`), list);
  draw();
}
