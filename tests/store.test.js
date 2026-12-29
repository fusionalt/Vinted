/* La synchronisation, contre un faux Supabase : coupures, deux appareils, courses. */
import test from 'node:test'; import assert from 'node:assert/strict';
const eq = assert.deepEqual, mem = new Map();
const storage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
Object.assign(globalThis, { localStorage: storage, sessionStorage: storage, addEventListener() {}, location: { hash: '', pathname: '/' }, document: { addEventListener() {}, hidden: false },
  indexedDB: { open() { const r = {}; queueMicrotask(() => r.onerror?.()); return r; } }, setInterval() { return 0; } });
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const server = { rows: new Map(), reg: null, down: false, session: true, clock: 0, noRev: false, delay: 0, log: [] };
const fake = {
  auth: { getSession: async () => ({ data: { session: server.session ? {} : null } }) }, removeChannel() {},
  channel() { const c = { on: () => c, subscribe: () => c }; return c; },
  from(t) {
    const q = { op: 'select', f: [], cols: '' }, api = {
      select(c) { q.cols = c; return api; }, upsert(r) { q.op = 'upsert'; q.rows = r; return api; }, insert(r) { q.op = 'insert'; q.rows = r; return api; }, update(r) { q.op = 'update'; q.rows = r; return api; }, delete() { q.op = 'delete'; return api; },
      eq() { return api; }, is() { return api; }, order() { return api; }, in(c, v) { q.ids = v; return api; }, range(a, b) { q.range = [a, b]; return api; }, maybeSingle() { q.one = true; return api; },
      then(ok, ko) { return run(t, q).then(ok, ko); } };
    return api;
  }
};
async function run(t, q) {
  const snap = t === 'articles' ? [...server.rows].map(([id, r]) => ({ id, ...structuredClone(r) })) : null;
  if (server.delay) await wait(server.delay);
  if (server.down) return { error: { message: 'réseau' } };
  if (t === 'fusiona_equipe') return { data: [] };
  if (t === 'reglages') { if (q.op === 'select') return { data: server.reg }; server.reg = { data: structuredClone(q.rows.data ?? q.rows) }; return { data: [{}] }; }
  if (server.noRev && /updated_at/.test(q.cols)) return { error: { code: '42703' } };
  server.log.push(q.op + (q.ids ? q.ids.length : ''));
  if (q.op === 'upsert') { for (const r of q.rows) server.rows.set(r.id, { data: structuredClone(r.data), updated_at: new Date(++server.clock).toISOString() }); return { data: q.rows.map(r => ({ id: r.id, updated_at: server.rows.get(r.id).updated_at })) }; }
  if (q.op === 'delete') { q.ids.forEach(id => server.rows.delete(id)); return { data: [] }; }
  let rows = snap.sort((a, b) => a.id - b.id); if (q.ids) rows = rows.filter(r => q.ids.includes(r.id)); if (q.range) rows = rows.slice(q.range[0], q.range[1] + 1);
  return { data: rows };
}
const remote = (id, d) => server.rows.set(id, { data: { id, ...d }, updated_at: new Date(++server.clock).toISOString() });
const X = await import('../js/core/store.js'), { S } = X;
let user = 0;
async function fresh(o = {}) {
  Object.assign(server, { rows: new Map(), reg: null, down: false, session: true, noRev: false, delay: 0, log: [] }, o);
  if (S.uid) X.leave(); S.sb = fake; server.rows.set(1, { data: { id: 1, nom: 'Polo', prix: 30 }, updated_at: new Date(++server.clock).toISOString() });
  await X.enter({ id: 'u' + ++user, email: '' });
}
for (const noRev of [false, true]) {
  const mode = noRev ? ' (base sans juga-v10.sql)' : '';
  test('charge puis enregistre' + mode, async () => { await fresh({ noRev }); eq(S.articles.length, 1); X.patch(1, { prix: 25 }); await X.flush(); eq(server.rows.get(1).data.prix, 25); eq(S.sync.state, 'ok'); });
  test('coupure : la modification attend, puis fusionne avec celle de l’autre appareil' + mode, async () => {
    await fresh({ noRev }); server.down = true; X.patch(1, { prix: 25 }); await X.flush(); eq(S.sync.state, 'wait');
    server.down = false; remote(1, { nom: 'Polo bleu', prix: 30 }); await X.flush();
    eq(server.rows.get(1).data, { id: 1, nom: 'Polo bleu', prix: 25 }); eq(X.article(1).nom, 'Polo bleu');
  });
  test('un article ajouté pendant une lecture ne disparaît pas' + mode, async () => {
    await fresh({ noRev }); server.delay = 30; const p = X.pull(); await wait(5); server.delay = 0; X.put({ id: 2, nom: 'Jean', prix: 20 }); await X.flush(); await p; assert.ok(X.article(2));
  });
}
test('annuler pendant l’envoi remet bien l’ancienne version en ligne', async () => {
  await fresh(); server.delay = 20; const undo = X.patch(1, { prix: 10 }), f = X.flush(); await wait(5); undo(); await f; await X.flush(); eq(server.rows.get(1).data.prix, 30); eq(S.sync.state, 'ok');
});
test('supprimer puis annuler', async () => { await fresh(); const undo = X.drop(1); await X.flush(); eq(server.rows.size, 0); undo(); await X.flush(); eq(server.rows.get(1).data.nom, 'Polo'); });
test('supprimé ailleurs : disparaît ici', async () => { await fresh(); server.rows.delete(1); await X.pull(); eq(S.articles.length, 0); });
test('session expirée : le stock affiché n’est pas vidé', async () => { await fresh(); server.session = false; server.rows.clear(); eq(await X.pull(), false); eq(S.articles.length, 1); });
test('plus de 1000 articles', async () => { await fresh(); for (let i = 2; i <= 1300; i++) remote(i, { nom: 'A' + i }); await X.pull(); eq(S.articles.length, 1300); });
test('seul ce qui a changé est retéléchargé', async () => { await fresh(); for (let i = 2; i <= 50; i++) remote(i, { nom: 'A' + i }); await X.pull(); remote(7, { nom: 'Z' }); server.log = []; await X.pull(); eq(server.log, ['select', 'select1']); eq(X.article(7).nom, 'Z'); });
test('budget : fusion avec l’autre appareil', async () => {
  await fresh(); X.budget(b => { b.apports.push({ id: 1, montant: 5 }); }); await X.pushBudget();
  const r = server.reg.data; r.budget.apports.push({ id: 2, montant: 7 }); r.autre = 'gardé';
  X.budget(b => { b.plafond = 100; }); await X.pushBudget(); eq(server.reg.data.budget.apports.length, 2); eq(server.reg.data.budget.plafond, 100); eq(server.reg.data.autre, 'gardé'); eq(S.bud.apports.length, 2);
});
test.after(() => setTimeout(() => process.exit(process.exitCode || 0), 100));
