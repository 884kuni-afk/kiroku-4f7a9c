import { monthKey } from '../logic/dates.js';
import { serializeBackup, parseBackup, backupDate } from '../logic/backup.js';
import { makePasscode } from '../lock.js';
import { h, field, button, yenInput, parseYen, guard } from './dom.js';
import { shareFile } from './share.js';

export function render(root, { store, today, go, refresh }) {
  const settings = store.data.settings;

  const month = h('input', { type: 'month', value: monthKey(today) });
  const goal = yenInput(settings.goals[month.value]);
  month.addEventListener('change', () => { goal.value = settings.goals[month.value] ?? ''; });
  const saveGoal = (e) => guard(async () => {
    const value = parseYen(goal.value);
    if (value === null || !month.value) return alert('金額は0以上の数字で入れてください');
    const goals = { ...store.data.settings.goals };
    if (goal.value.trim() === '') delete goals[month.value]; else goals[month.value] = value;
    await store.saveSettings({ goals });
    alert('保存しました');
  }, e.target);

  const contact = h('input', { type: 'text', inputmode: 'numeric', value: String(settings.contactDays) });
  const visit = h('input', { type: 'text', inputmode: 'numeric', value: String(settings.visitDays) });
  const saveDays = (e) => guard(async () => {
    const [contactDays, visitDays] = [contact, visit].map((i) => parseYen(i.value));
    if (!contactDays || !visitDays) return alert('日数は1以上の数字で入れてください');
    await store.saveSettings({ contactDays, visitDays });
    alert('保存しました');
  }, e.target);

  const code = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', placeholder: '4桁' });
  const code2 = h('input', { type: 'password', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', placeholder: 'もう一度' });
  const savePasscode = (e) => guard(async () => {
    if (code.value !== code2.value || !/^\d{4}$/.test(code.value)) return alert('同じ4桁の数字を2回入れてください');
    await store.saveSettings({ passcode: await makePasscode(code.value) });
    alert('暗証番号を設定しました');
    refresh();
  }, e.target);

  const exportBackup = (e) => guard(async () => {
    const shared = await shareFile(`kiroku-${today}.json`, 'application/json', serializeBackup(store.data, today));
    // A plain download can silently do nothing on a home-screen app, so ask.
    if (shared === 'downloaded' && !confirm('ファイルは保存できましたか？')) return;
    if (shared) { await store.saveSettings({ lastBackupDate: today }); refresh(); }
  }, e.target);

  const file = h('input', { type: 'file', accept: '.json,application/json' });
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    let data, date;
    try {
      const source = await file.files[0].text();
      data = parseBackup(source);
      date = backupDate(source);
    } catch (e) { alert(e.message); file.value = ''; return; }
    const count = (d) => `お客様${d.customers.length}人・来店${d.visits.length}件（最新 ${d.visits.map((v) => v.date).sort().at(-1) ?? 'なし'}）`;
    if (confirm(`今のデータを、バックアップに置き換えます。\n\n今：${count(store.data)}\nファイル（${date ?? '日付不明'}）：${count(data)}\n\nよろしいですか？`)) {
      await guard(async () => { await store.restore(data); alert('復元しました'); go('home'); });
    }
    file.value = '';
  });

  const undo = h('div');
  store.hasSnapshot().then((has) => {
    if (has) undo.append(button('復元する前の状態に戻す', (e) => confirm('直前の復元を取り消して、復元前のデータに戻しますか？')
      && guard(async () => { await store.undoRestore(); alert('戻しました'); go('home'); }, e.target), 'wide'));
  }).catch((e) => console.error(e));

  root.append(
    h('div', { class: 'head' }, h('h1', null, '設定'), button('‹ ホーム', () => go('home'))),
    h('h2', null, '月の目標'),
    h('div', { class: 'card' }, field('月', month), field('目標金額（空欄なら前の月と同じ）', goal), button('目標を保存', saveGoal, 'primary wide')),
    h('h2', null, 'お知らせ'),
    h('div', { class: 'card' }, field('連絡が何日空いたら表示', contact), field('来店が何日空いたら表示', visit), button('日数を保存', saveDays, 'wide')),
    h('h2', null, '暗証番号'),
    h('div', { class: 'card' }, h('div', { class: 'sub' }, settings.passcode ? '設定されています' : '設定されていません'),
      field(settings.passcode ? '新しい暗証番号' : '暗証番号', code), field('確認', code2), button('暗証番号を保存', savePasscode, 'wide'),
      settings.passcode && button('暗証番号を解除', (e) => confirm('暗証番号を解除しますか？') && guard(async () => { await store.saveSettings({ passcode: null }); refresh(); }, e.target), 'danger wide'),
      h('div', { class: 'sub' }, '画面を隠すための番号です。忘れた場合は、アプリを削除してバックアップから復元します。')),
    h('h2', null, 'バックアップ'),
    h('div', { class: 'card' }, h('div', { class: 'sub' }, `前回：${settings.lastBackupDate?.replaceAll('-', '/') ?? 'まだありません'}`),
      button('バックアップを保存', exportBackup, 'primary wide'),
      h('div', { class: 'sub warn' }, 'ファイルには暗号がかかりません。人に送らず、「ファイル」に保存してください。'),
      field('バックアップから復元', file), undo));
}
