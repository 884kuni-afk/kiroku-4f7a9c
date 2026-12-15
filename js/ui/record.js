import { validateVisit, removedPayments } from '../logic/validate.js';
import { todayString } from '../logic/dates.js';
import { balance } from '../logic/stats.js';
import { h, field, check, button, yenInput, formatYen, parseYen, guard } from './dom.js';

export function render(root, ctx, params) {
  const { store, today } = ctx;
  const plan = store.data.plans.find((p) => p.id === (params.planId ?? params.fromPlanId));
  const visit = store.data.visits.find((v) => v.id === params.id)
    ?? (params.fromPlanId && plan ? store.planToVisit(plan.id) : null);
  const isPlan = params.type === 'plan';
  const editing = !!(params.id || params.planId || params.fromPlanId);
  const src = isPlan ? plan : visit;
  const picker = customerPicker(ctx, src?.customerId ?? params.customerId ?? '');
  const date = h('input', { type: 'date', value: src?.date ?? params.date ?? today });

  root.append(
    h('h1', null, params.fromPlanId ? '来店の記録' : editing ? '編集' : '記録する'),
    !editing && h('div', { class: 'actions' },
      button('来店の記録', () => ctx.go('record', { ...params, type: 'visit' }), isPlan ? '' : 'primary'),
      button('来店予定', () => ctx.go('record', { ...params, type: 'plan' }), isPlan ? 'primary' : '')),
    field('日付', date),
    picker.el);
  (isPlan ? planForm : visitForm)(root, ctx, { params, src, date, picker });
}

function customerPicker({ store }, initialId) {
  let id = initialId;
  const box = h('div', { class: 'field' });
  const draw = () => {
    const chosen = store.customerById(id);
    if (chosen) {
      box.replaceChildren(h('div', { class: 'card row' }, h('div', { class: 'grow' }, `お客様：${chosen.nickname || chosen.name}`),
        button('変更', () => { id = ''; draw(); })));
      return;
    }
    const search = h('input', { type: 'text', placeholder: '名前で検索、または新しい名前' });
    const list = h('div', { class: 'actions' });
    const suggest = () => {
      const q = search.value.trim();
      const hits = store.data.customers.filter((c) => `${c.name} ${c.nickname}`.includes(q)).slice(0, 8);
      const exact = store.data.customers.some((c) => c.name === q || c.nickname === q);
      list.replaceChildren(
        ...hits.map((c) => button(c.nickname || c.name, () => { id = c.id; draw(); })),
        ...(q && !exact ? [button(`「${q}」を新しく登録`, (e) => guard(async () => {
          id = (await store.saveCustomer(newCustomer(q, todayString()))).id; draw();
        }, e.target), 'primary')] : []));
    };
    search.addEventListener('input', suggest);
    box.replaceChildren(field('お客様', search), list);
    suggest();
  };
  draw();
  return { el: box, get id() { return id; } };
}


export const newCustomer = (name, createdAt) => ({ name, nickname: '', birthday: null, job: '', area: '', drink: '', tobacco: '', ng: '',
  bottles: [], anniversaries: [], photo: null, memo: '', custom: [], muted: false, createdAt, lastContactDate: null, acks: [] });

function planForm(root, { store, go }, { params, src, date, picker }) {
  const expected = h('input', { type: 'text', inputmode: 'numeric', placeholder: '空欄でもOK', value: src?.expected != null ? String(src.expected) : '' });
  const dohan = h('input', { type: 'checkbox', checked: src?.dohan });
  const memo = h('textarea', { value: src?.memo ?? '' });
  const errors = h('div', { class: 'errors' });
  const save = (e) => guard(async () => {
    const value = expected.value.trim() === '' ? null : parseYen(expected.value);
    const problems = [!picker.id && 'お客様を選んでください', !date.value && '日付を入れてください',
      expected.value.trim() !== '' && value === null && '金額は0以上の数字で入れてください'].filter(Boolean);
    if (problems.length) { errors.textContent = problems.join('\n'); return; }
    await store.savePlan({ id: params.planId, customerId: picker.id, date: date.value, expected: value, dohan: dohan.checked, memo: memo.value });
    go('calendar', { date: date.value });
  }, e.target);
  root.append(field('見込み金額', expected), check('同伴の予定', dohan), field('メモ', memo), errors, button('予定を保存', save, 'primary wide'));
}

function visitForm(root, { store, go, today }, { params, src, date, picker }) {
  const amount = yenInput(src?.amount);
  const outing = (label, value) => {
    const on = h('input', { type: 'checkbox', checked: !!value });
    const place = h('input', { type: 'text', value: value?.place ?? '' });
    const cost = yenInput(value?.cost);
    const detail = h('div', { class: 'card' }, field(`${label}先`, place), field(`${label}の経費`, cost));
    detail.hidden = !value;
    on.addEventListener('change', () => { detail.hidden = !on.checked; });
    return { el: [check(label, on), detail], read: () => (on.checked ? { place: place.value.trim(), cost: parseYen(cost.value) } : null) };
  };
  const dohan = outing('同伴', src?.dohan);
  const after = outing('アフター', src?.after);

  const u = src?.urikake;
  const uOn = h('input', { type: 'checkbox', checked: !!u });
  const uAmount = yenInput(u?.amount);
  const due = h('input', { type: 'date', value: u?.dueDate ?? '' });
  const rows = [];
  const payBox = h('div');
  const rest = h('div', { class: 'sub' });
  const readUrikake = () => (uOn.checked ? {
    amount: parseYen(uAmount.value), dueDate: due.value || null,
    payments: rows.map((r) => ({ id: r.id, date: r.date.value || today, amount: parseYen(r.amount.value) })).filter((p) => p.amount !== 0),
  } : null);
  const showRest = () => {
    const now = readUrikake();
    rest.textContent = now && now.amount !== null && now.payments.every((p) => p.amount !== null) ? `残り ${formatYen(balance(now))}` : '';
  };
  const addPayment = (p) => {
    const row = { id: p?.id ?? crypto.randomUUID(), date: h('input', { type: 'date', value: p?.date ?? today }), amount: yenInput(p?.amount) };
    const el = h('div', { class: 'row' }, row.date, row.amount, button('×', () => { rows.splice(rows.indexOf(row), 1); el.remove(); showRest(); }, 'danger'));
    row.amount.addEventListener('input', showRest);
    rows.push(row);
    payBox.append(el);
  };
  u?.payments.forEach(addPayment);
  uAmount.addEventListener('input', showRest);
  const uBox = h('div', { class: 'card' }, field('売掛の金額', uAmount), field('支払期限', due),
    h('div', { class: 'sub' }, '入金（分割は何回でも追加できます）'), payBox, button('入金を追加', () => { addPayment(); showRest(); }), rest);
  uBox.hidden = !u;
  uOn.addEventListener('change', () => { uBox.hidden = !uOn.checked; showRest(); });
  showRest();

  const memo = h('textarea', { value: src?.memo ?? '' });
  const errors = h('div', { class: 'errors' });
  const save = (e) => guard(async () => {
    let urikake = readUrikake();
    if (urikake && urikake.amount === 0 && !urikake.payments.length) urikake = null;
    const next = { id: params.id, customerId: picker.id, date: date.value, amount: parseYen(amount.value),
      dohan: dohan.read(), after: after.read(), urikake, memo: memo.value };
    const problems = validateVisit(next);
    if (problems.length) { errors.textContent = problems.join('\n'); return; }
    const lost = removedPayments(params.id ? src : null, next);
    if (lost && !confirm(`入金の記録${lost}件が消えます。このまま保存しますか？`)) return;
    await store.saveVisit(next, { fromPlanId: params.fromPlanId });
    go('calendar', { date: next.date });
  }, e.target);

  root.append(field('使用金額（サービス料込みの総額）', amount), ...dohan.el, ...after.el, check('売掛あり', uOn), uBox,
    field('メモ', memo), errors, button('保存', save, 'primary wide'));
}
