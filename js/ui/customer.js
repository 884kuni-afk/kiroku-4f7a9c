import { customerStats } from '../logic/stats.js';
import { daysInMonth } from '../logic/dates.js';
import { validateCustomer } from '../logic/validate.js';
import { h, field, check, button, formatYen, md, guard } from './dom.js';
import { visitCard } from './calendar.js';
import { newCustomer } from './record.js';
import { buildIcs } from '../logic/ics.js';
import { shareFile } from './share.js';

export function render(root, ctx, params) {
  const c = ctx.store.customerById(params.id);
  if (params.edit || !c) editForm(root, ctx, c);
  else detail(root, ctx, c);
}

const bd = (b) => (b ? `${b.year ? `${b.year}年` : ''}${b.month}月${b.day}日` : '');

function detail(root, ctx, c) {
  const { store, today, go, refresh } = ctx;
  const s = customerStats(store.data, c.id);
  const info = [['本名・名前', c.name], ['呼び名', c.nickname], ['誕生日', bd(c.birthday)], ['仕事', c.job], ['住んでいる地域', c.area],
    ['好きなお酒', c.drink], ['タバコ', c.tobacco], ['NG話題', c.ng],
    ...c.bottles.map((b) => ['ボトルキープ', [b.name, b.memo].filter(Boolean).join(' / ')]),
    ...c.anniversaries.map((a) => [a.label, bd(a)]),
    ...c.custom.map((x) => [x.label, x.value]), ['メモ', c.memo]].filter(([, v]) => v);
  const stat = (label, value) => h('div', { class: 'card' }, h('span', { class: 'sub' }, label), h('b', null, value));
  const visits = store.data.visits.filter((v) => v.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));
  const logs = store.data.lineLogs.filter((l) => l.customerId === c.id).sort((a, b) => b.date.localeCompare(a.date));

  const logDate = h('input', { type: 'date', value: today });
  const logText = h('textarea', { placeholder: 'LINEの文章を貼り付け' });
  const logMemo = h('input', { type: 'text' });
  const addLog = (e) => guard(async () => {
    if (!logText.value.trim() && !logMemo.value.trim()) return;
    await store.saveLineLog({ customerId: c.id, date: logDate.value || today, text: logText.value, memo: logMemo.value });
    refresh();
  }, e.target);

  root.append(
    h('div', { class: 'head' }, button('‹ 一覧', () => go('customers')), button('編集', () => go('customer', { id: c.id, edit: true }))),
    h('div', { class: 'row' }, c.photo && h('img', { class: 'photo', src: c.photo, alt: '' }), h('h1', { class: 'grow' }, c.nickname || c.name)),
    h('div', { class: 'actions' },
      button('来店を記録', () => go('record', { customerId: c.id }), 'primary'),
      button('予定を追加', () => go('record', { type: 'plan', customerId: c.id })),
      button('連絡した', (e) => guard(async () => { await store.markContacted(c.id, today); refresh(); }, e.target))),
    h('div', { class: 'sub' }, `最後の連絡：${c.lastContactDate?.replaceAll('-', '/') ?? 'なし'}`),
    h('div', { class: 'stats' }, stat('累計', formatYen(s.total)), stat('来店回数', `${s.count}回`), stat('平均', formatYen(s.average)),
      stat('最後の来店', s.lastVisit ? s.lastVisit.replaceAll('-', '/') : 'なし'), stat('売掛の残り', formatYen(s.unpaid))),
    h('h2', null, '基本情報'),
    h('div', { class: 'card' }, info.length ? info.map(([k, v]) => h('div', null, h('span', { class: 'sub' }, k), h('div', { class: 'sub', style: 'color:inherit;font-size:16px' }, v))) : 'まだありません'),
    ...[...(c.birthday ? [{ label: '誕生日', ...c.birthday }] : []), ...c.anniversaries].map((a) => button(`${a.label}（${a.month}/${a.day}）をカレンダーに登録`,
      () => shareFile('yotei.ics', 'text/calendar', buildIcs(`${c.nickname || c.name} ${a.label}`, a.month, a.day, today)), 'wide')),
    h('h2', null, '月ごと'),
    h('div', { class: 'card' }, s.byMonth.length ? s.byMonth.map((m) => h('div', { class: 'row' }, `${m.month.replace('-', '年')}月`, `${formatYen(m.total)}（${m.count}回）`)) : 'まだありません'),
    h('h2', null, 'LINEの記録'),
    h('div', { class: 'card' }, field('日付', logDate), field('文章', logText), field('自分のメモ', logMemo), button('記録を追加', addLog, 'primary wide')),
    ...logs.map((l) => h('div', { class: 'card' }, h('b', null, l.date.replaceAll('-', '/')),
      l.text && h('div', { class: 'sub' }, l.text), l.memo && h('div', null, `メモ：${l.memo}`),
      button('削除', (e) => confirm('このLINE記録を削除しますか？') && guard(async () => { await store.deleteLineLog(l.id); refresh(); }, e.target), 'danger'))),
    h('h2', null, '来店履歴'),
    ...(visits.length ? visits.map((v) => visitCard(ctx, v, { withDate: true })) : [h('p', { class: 'sub' }, 'まだありません')]),
    h('h2', null, ''),
    button('このお客様を削除', (e) => confirm(`${c.nickname || c.name}さんを削除しますか？\n来店記録・予定・LINE記録も消え、集計の金額が変わります。元に戻せません。`)
      && guard(async () => { await store.deleteCustomer(c.id); go('customers'); }, e.target), 'danger wide'));
}

// Downscale to 600px so photos do not fill up storage and backups.
async function shrink(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 600 / Math.max(bitmap.width, bitmap.height));
  const canvas = h('canvas', { width: Math.round(bitmap.width * scale), height: Math.round(bitmap.height * scale) });
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

function rowList(items, columns, addLabel) {
  const box = h('div');
  const rows = [];
  const add = (item = {}) => {
    const inputs = columns.map(([key, placeholder]) => [key, h('input', { type: 'text', placeholder, value: item[key] != null ? String(item[key]) : '' })]);
    const row = { id: item.id ?? crypto.randomUUID(), inputs };
    const el = h('div', { class: 'card' }, ...inputs.map(([, i]) => i), button('この行を消す', () => { rows.splice(rows.indexOf(row), 1); el.remove(); }, 'danger'));
    rows.push(row);
    box.append(el);
  };
  items.forEach(add);
  return {
    el: h('div', { class: 'field' }, box, button(addLabel, () => add())),
    read: () => rows.map((r) => ({ id: r.id, ...Object.fromEntries(r.inputs.map(([k, i]) => [k, i.value.trim()])) }))
      .filter((r) => columns.some(([k]) => r[k])),
  };
}

const num = (s) => (String(s).trim() === '' ? null : Number(String(s).normalize('NFKC').trim()));
const validDay = (month, day, year) => Number.isInteger(month) && month >= 1 && month <= 12 && Number.isInteger(day) && day >= 1
  && day <= daysInMonth(2024, month) && (year === null || (Number.isInteger(year) && year >= 1900 && year <= 2100));

function editForm(root, { store, today, go }, existing) {
  const c = existing ?? newCustomer('', today);
  const text = (value) => h('input', { type: 'text', value });
  const fields = [['name', '名前（必須）'], ['nickname', '呼び名'], ['job', '仕事'], ['area', '住んでいる地域'], ['drink', '好きなお酒'], ['tobacco', 'タバコ'], ['ng', 'NG話題']]
    .map(([key, label]) => [key, label, text(c[key])]);
  const by = h('input', { type: 'text', inputmode: 'numeric', placeholder: '年（空欄OK）', value: String(c.birthday?.year ?? '') });
  const bm = h('input', { type: 'text', inputmode: 'numeric', placeholder: '月', value: String(c.birthday?.month ?? '') });
  const bday = h('input', { type: 'text', inputmode: 'numeric', placeholder: '日', value: String(c.birthday?.day ?? '') });
  const bottles = rowList(c.bottles, [['name', 'ボトル名'], ['memo', 'メモ（残量など）']], 'ボトルを追加');
  const anniversaries = rowList(c.anniversaries, [['label', '何の記念日'], ['month', '月'], ['day', '日'], ['year', '年（空欄OK）']], '記念日を追加');
  const custom = rowList(c.custom, [['label', '項目名'], ['value', '内容']], '自由な項目を追加');
  const memo = h('textarea', { value: c.memo });
  const muted = h('input', { type: 'checkbox', checked: c.muted });
  let photo = c.photo;
  const preview = h('div');
  const showPhoto = () => preview.replaceChildren(...(photo ? [h('img', { class: 'photo', src: photo, alt: '' }), button('写真を外す', () => { photo = null; showPhoto(); }, 'danger')] : []));
  const file = h('input', { type: 'file', accept: 'image/*' });
  file.addEventListener('change', async () => {
    try { if (file.files[0]) { photo = await shrink(file.files[0]); showPhoto(); } } catch { alert('この写真は読み込めませんでした。'); }
  });
  showPhoto();
  const errors = h('div', { class: 'errors' });

  const save = (e) => guard(async () => {
    const next = { ...(existing ? store.customerById(existing.id) : c), ...Object.fromEntries(fields.map(([k, , i]) => [k, i.value.trim()])),
      bottles: bottles.read(), memo: memo.value, muted: muted.checked, photo,
      custom: custom.read().map(({ label, value }) => ({ label: label || 'メモ', value })),
      anniversaries: anniversaries.read().map((a) => ({ id: a.id, label: a.label || '記念日', month: num(a.month), day: num(a.day), year: num(a.year) })),
      birthday: [by, bm, bday].some((i) => i.value.trim()) ? { year: num(by.value), month: num(bm.value), day: num(bday.value) } : null };
    const problems = validateCustomer(next);
    if (next.birthday && !validDay(next.birthday.month, next.birthday.day, next.birthday.year)) problems.push('誕生日の月日を確認してください');
    if (next.anniversaries.some((a) => !validDay(a.month, a.day, a.year))) problems.push('記念日の月日を確認してください');
    if (problems.length) { errors.textContent = problems.join('\n'); return; }
    const saved = await store.saveCustomer(next);
    go('customer', { id: saved.id });
  }, e.target);

  root.append(
    h('div', { class: 'head' }, h('h1', null, existing ? '編集' : '新規登録'), button('やめる', () => (existing ? go('customer', { id: existing.id }) : go('customers')))),
    ...fields.slice(0, 2).map(([, label, input]) => field(label, input)),
    h('div', { class: 'field' }, h('span', { class: 'sub' }, '誕生日'), h('div', { class: 'row' }, by, bm, bday)),
    ...fields.slice(2).map(([, label, input]) => field(label, input)),
    h('h2', null, 'ボトルキープ'), bottles.el,
    h('h2', null, '記念日'), anniversaries.el,
    h('h2', null, '自由な項目'), custom.el,
    h('h2', null, '写真'), preview, file,
    h('h2', null, ''), field('自由メモ', memo), check('このお客様のお知らせを出さない', muted),
    errors, button('保存', save, 'primary wide'));
}
