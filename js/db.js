const KINDS = ['customers', 'visits', 'plans', 'lineLogs', 'settings'];

export const defaultSettings = () => ({ contactDays: 7, visitDays: 30, goals: {}, passcode: null, lastBackupDate: null });

const done = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onabort = tx.onerror = () => reject(tx.error);
});
const request = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

export async function openDb() {
  const open = indexedDB.open('kiroku', 2);
  open.onupgradeneeded = () => [...KINDS, 'snapshot']
    .filter((k) => !open.result.objectStoreNames.contains(k))
    .forEach((k) => open.result.createObjectStore(k, { keyPath: 'id' }));
  const db = await request(open);
  const write = async (kinds, fn) => {
    const tx = db.transaction(kinds, 'readwrite');
    fn((k) => tx.objectStore(k));
    await done(tx);
  };
  return {
    async loadAll() {
      const tx = db.transaction(KINDS, 'readonly');
      const [customers, visits, plans, lineLogs, settings] =
        await Promise.all(KINDS.map((k) => request(tx.objectStore(k).getAll())));
      const { id, ...saved } = settings[0] ?? {};
      return { customers, visits, plans, lineLogs, settings: { ...defaultSettings(), ...saved } };
    },
    put: (kind, record) => write([kind], (os) => os(kind).put(kind === 'settings' ? { ...record, id: 'settings' } : record)),
    remove: (kind, ids) => write([kind], (os) => ids.forEach((id) => os(kind).delete(id))),
    // The data as it was before the last restore, so a wrong file can be undone.
    saveSnapshot: (data) => write(['snapshot'], (os) => os('snapshot').put({ id: 'previous', data })),
    loadSnapshot: async () => (await request(db.transaction(['snapshot']).objectStore('snapshot').get('previous')))?.data ?? null,
    replaceAll: (data) => write(KINDS, (os) => {
      for (const k of KINDS) {
        os(k).clear();
        if (k === 'settings') os(k).put({ ...data.settings, id: 'settings' });
        else data[k].forEach((r) => os(k).put(r));
      }
    }),
  };
}
