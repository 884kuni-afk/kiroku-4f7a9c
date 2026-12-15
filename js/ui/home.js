import { forecast } from '../logic/stats.js';
import { eventReminders, contactDue, visitDue, dueUrikake } from '../logic/reminders.js';
import { backupDue } from '../logic/backup.js';
import { buildIcs } from '../logic/ics.js';
import { h, button, formatYen, md, nameOf, guard } from './dom.js';
import { shareFile } from './share.js';

export function render(root, { store, today, go, refresh }) {
  const data = store.data;
  const f = forecast(data, today);
  const person = (id, sub, ...extra) => h('div', { class: 'card' },
    h('div', { class: 'row' }, h('div', { class: 'grow' }, nameOf(store, id), h('div', { class: 'sub' }, sub)), button('詳細', () => go('customer', { id }))),
    extra);
  const contacted = (id, keys) => button('連絡した', (e) => guard(async () => { await store.markContacted(id, today, keys); refresh(); }, e.target), 'primary');
  const section = (title, items) => items.length > 0 && [h('h2', null, title), items];

  const reminders = eventReminders(data, today);
  const events = reminders.map((r) => {
    const c = store.customerById(r.customerId);
    const el = person(r.customerId, `${r.label} ${md(r.date)}（${r.days === 0 ? '今日' : `あと${r.days}日`}）`,
      h('div', { class: 'actions' }, contacted(r.customerId, [r.ackKey]),
        button('カレンダーに登録', () => shareFile('yotei.ics', 'text/calendar', buildIcs(`${c.nickname || c.name} ${r.label}`, r.month, r.day, today)))));
    if (r.highlight) el.classList.add('hl');
    return el;
  });
  const listed = new Set(reminders.map((r) => r.customerId));
  const contacts = contactDue(data, today).filter((r) => !listed.has(r.customerId))
    .map((r) => person(r.customerId, `連絡が${r.days}日空いています`, h('div', { class: 'actions' }, contacted(r.customerId, []))));
  const away = visitDue(data, today).map((r) => person(r.customerId, `${r.days}日来ていません`));
  const unpaid = dueUrikake(data, today).map((r) => h('div', { class: 'card row', role: 'button', tabindex: '0', onClick: () => go('record', { id: r.visitId }) },
    h('div', { class: 'grow' }, nameOf(store, r.customerId), h('div', { class: r.days < 0 ? 'sub warn' : 'sub' },
      `期限 ${md(r.dueDate)}（${r.days < 0 ? `${-r.days}日超過` : r.days === 0 ? '今日' : `あと${r.days}日`}）`)),
    h('b', null, formatYen(r.balance))));
  const plans = data.plans.filter((p) => p.date === today).map((p) => person(p.customerId,
    `${p.expected !== null ? `見込み ${formatYen(p.expected)}` : '来店予定'}${p.dohan ? '・同伴' : ''}${p.memo ? `・${p.memo}` : ''}`,
    h('div', { class: 'actions' }, button('来店した', () => go('record', { fromPlanId: p.id }), 'primary'))));

  root.append(...[
    // iOS keeps a separate store for the Safari tab and the home-screen icon.
    navigator.standalone === false && h('div', { class: 'card hl warn' },
      '記録を始める前に、共有ボタンから「ホーム画面に追加」して、そのアイコンから開いてください。ここで入力した内容は、アイコン側には引き継がれません。'),
    h('div', { class: 'head' }, h('h1', null, `${Number(today.slice(5, 7))}月${Number(today.slice(8))}日`), button('設定', () => go('settings'))),
    backupDue(data.settings, data, today) && h('div', { class: 'card hl' }, 'バックアップをしばらく取っていません。',
      h('div', { class: 'actions' }, button('設定を開く', () => go('settings')))),
    h('div', { class: 'card' }, h('div', { class: 'sub' }, '今月の売上'), h('div', { class: 'big' }, formatYen(f.sales)),
      f.goal === null ? h('div', { class: 'actions' }, button('月の目標を設定', () => go('settings')))
        : [h('div', { class: 'progress' }, h('i', { style: `width:${Math.min(100, f.goal ? (f.sales / f.goal) * 100 : 100)}%` })),
          h('div', { class: 'row' }, '目標', formatYen(f.goal)), h('div', { class: 'row' }, '残り', formatYen(f.remaining))],
      h('div', { class: 'row' }, '着地見込み（予定込み）', formatYen(f.projected))),
    section('今日の来店予定', plans),
    section('今日連絡する人', [...events, ...contacts]),
    section('しばらく来ていない人', away),
    section('支払期限が近い売掛', unpaid),
  ].flat(Infinity).filter(Boolean));
}
