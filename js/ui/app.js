import { openDb } from '../db.js';
import { createStore } from '../store.js';
import { todayString } from '../logic/dates.js';
import { h, button } from './dom.js';
import { lock } from './lockscreen.js';
import * as calendar from './calendar.js';
import * as record from './record.js';
import * as home from './home.js';
import * as customers from './customers.js';
import * as customer from './customer.js';
import * as summary from './summary.js';
import * as settings from './settings.js';

const screens = { home, calendar, record, customers, customer, summary, settings };
const TABS = [['home', 'ホーム'], ['calendar', 'カレンダー'], ['record', '＋記録'], ['customers', 'お客様'], ['summary', '集計']];

const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
let store;
let current = { route: 'home', params: {} };

function go(route, params = {}, { keepScroll = false } = {}) {
  current = { route, params };
  const y = keepScroll ? window.scrollY : 0;
  view.replaceChildren();
  screens[route].render(view, { store, today: todayString(), go, refresh: () => go(route, params, { keepScroll: true }) }, params);
  tabs.replaceChildren(...TABS.map(([r, label]) => button(label, () => go(r), r === route ? 'active' : '')));
  window.scrollTo(0, y);
}

try {
  store = await createStore(await openDb());
  navigator.storage?.persist?.();
  go('home');
  lock(store.data.settings.passcode);
  let shownOn = todayString();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') lock(store.data.settings.passcode);
    else if (shownOn !== todayString()) {
      shownOn = todayString();
      // A new day: refresh the lists, but never wipe a form being filled in.
      if (['home', 'calendar', 'summary'].includes(current.route)) go(current.route, current.params);
    }
  });
  navigator.serviceWorker?.register('sw.js').catch((e) => console.error(e));
} catch (e) {
  console.error(e);
  view.append(h('p', { class: 'errors' }, 'データを開けませんでした。プライベートブラウズを解除して、開き直してください。'));
}
