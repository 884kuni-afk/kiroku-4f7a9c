import { formatYen, parseYen } from '../logic/money.js';
export { formatYen, parseYen };

// Text always goes in as text nodes, never as HTML.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value' || k === 'checked') continue;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  if (props && 'value' in props) el.value = props.value ?? '';
  if (props && 'checked' in props) el.checked = !!props.checked;
  return el;
}

export const field = (label, control) => h('label', { class: 'field' }, h('span', null, label), control);
export const check = (label, input) => h('label', { class: 'check' }, input, label);
export const button = (label, onClick, cls) => h('button', { type: 'button', class: cls, onClick }, label);
export const yenInput = (value) => h('input', { type: 'text', inputmode: 'numeric', placeholder: '0', value: value ? String(value) : '' });
export const md = (date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
export const nameOf = (store, id) => {
  const c = store.customerById(id);
  return c ? c.nickname || c.name : '（削除済み）';
};

// Runs a save/delete once, and tells the user when storage fails.
export async function guard(fn, btn) {
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  try {
    await fn();
  } catch (e) {
    console.error(e);
    alert('保存できませんでした。空き容量を確認して、もう一度試してください。');
  } finally {
    if (btn) btn.disabled = false;
  }
}
