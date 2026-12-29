/* Copie locale (IndexedDB) : démarrage immédiat, travail hors connexion, sauvegardes. */
let opening;
function open() {
  return opening ??= new Promise((ok, ko) => {
    const r = indexedDB.open('fusiona', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => { opening = null; ko(r.error); };
  });
}
async function run(mode, action) {
  const db = await open();
  return new Promise((ok, ko) => {
    const t = db.transaction('kv', mode), q = action(t.objectStore('kv'));
    t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => ko(t.error);
  });
}
export const disk = {
  get: key => run('readonly', s => s.get(key)).catch(() => undefined),
  set: (key, value) => run('readwrite', s => s.put(value, key)).then(() => true, () => false),
  del: key => run('readwrite', s => s.delete(key)).catch(() => {})
};
