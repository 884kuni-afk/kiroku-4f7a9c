const withId = (r) => (r.id ? r : { ...r, id: crypto.randomUUID() });

export async function createStore(adapter) {
  const store = { data: await adapter.loadAll() };

  // Write first, update memory only after the write succeeded.
  async function save(kind, record) {
    const rec = withId(record);
    await adapter.put(kind, rec);
    const list = store.data[kind];
    const i = list.findIndex((x) => x.id === rec.id);
    if (i < 0) list.push(rec); else list[i] = rec;
    return rec;
  }
  async function drop(kind, ids) {
    if (!ids.length) return;
    await adapter.remove(kind, ids);
    store.data[kind] = store.data[kind].filter((x) => !ids.includes(x.id));
  }
  const customerById = (id) => store.data.customers.find((c) => c.id === id);

  Object.assign(store, {
    customerById,
    saveCustomer: (c) => save('customers', c),
    async deleteCustomer(id) {
      for (const kind of ['visits', 'plans', 'lineLogs']) {
        await drop(kind, store.data[kind].filter((x) => x.customerId === id).map((x) => x.id));
      }
      await drop('customers', [id]);
    },
    async saveVisit(v, { fromPlanId } = {}) {
      const saved = await save('visits', v);
      if (fromPlanId) await drop('plans', [fromPlanId]);
      return saved;
    },
    deleteVisit: (id) => drop('visits', [id]),
    savePlan: (p) => save('plans', p),
    deletePlan: (id) => drop('plans', [id]),
    planToVisit(planId) {
      const p = store.data.plans.find((x) => x.id === planId);
      return { customerId: p.customerId, date: p.date, amount: 0, dohan: p.dohan ? { place: '', cost: 0 } : null,
        after: null, urikake: null, memo: p.memo };
    },
    async saveLineLog(log) {
      const saved = await save('lineLogs', log);
      const c = customerById(log.customerId);
      if (c && log.date > (c.lastContactDate ?? '')) await save('customers', { ...c, lastContactDate: log.date });
      return saved;
    },
    deleteLineLog: (id) => drop('lineLogs', [id]),
    markContacted(customerId, today, ackKeys = []) {
      const c = customerById(customerId);
      return save('customers', { ...c, lastContactDate: today, acks: [...new Set([...(c.acks ?? []), ...ackKeys])] });
    },
    async saveSettings(patch) {
      const settings = { ...store.data.settings, ...patch };
      await adapter.put('settings', settings);
      store.data.settings = settings;
    },
    async restore(next) {
      // The passcode belongs to this phone, not to the backup file.
      const data = { ...next, settings: { ...next.settings, passcode: store.data.settings.passcode } };
      await adapter.saveSnapshot(store.data);
      await adapter.replaceAll(data);
      store.data = structuredClone(data);
    },
    hasSnapshot: async () => !!(await adapter.loadSnapshot()),
    async undoRestore() {
      const previous = await adapter.loadSnapshot();
      if (previous) await store.restore(previous);
    },
  });
  return store;
}
