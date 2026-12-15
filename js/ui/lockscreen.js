import { checkPasscode } from '../lock.js';
import { h } from './dom.js';

// Laid over the current screen, so half-typed input survives locking.
export function lock(passcode) {
  if (!passcode || document.querySelector('.lock')) return;
  const behind = [document.getElementById('view'), document.getElementById('tabs')];
  const input = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'aria-label': '暗証番号' });
  const message = h('div', { class: 'errors' });
  const overlay = h('div', { class: 'lock' }, h('div', null, '暗証番号'), input, message);
  input.addEventListener('input', async () => {
    if (input.value.length < 4) return;
    const code = input.value;
    if (await checkPasscode(code, passcode)) {
      overlay.remove();
      behind.forEach((el) => { el.inert = false; el.style.visibility = ''; });
    } else {
      message.textContent = '番号が違います';
      input.value = '';
    }
  });
  behind.forEach((el) => { el.inert = true; el.style.visibility = 'hidden'; });
  document.body.append(overlay);
  input.focus();
}
