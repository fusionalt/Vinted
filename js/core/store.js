/* L'état de Juga et sa synchronisation avec Supabase.

   Principe : chaque article est un objet qu'on remplace, jamais qu'on modifie.
   `base` garde la dernière version connue du serveur, `dirty` la liste de ce qui
   reste à envoyer. Les deux sont copiés sur l'appareil : une modification faite
   sans réseau survit à la fermeture de l'app et part dès que la connexion revient. */
import { SB_URL, SB_KEY, SDK, DEFAULT_NAMES } from './config.js';
import { disk } from './disk.js';
import { DAY, debounce, loadScript, local, same } from './util.js';
import { autoDrops, mergeBudget, mergeItem, newBudget, scoped } from './model.js';

export const S = {
  mode: 'boot',            // boot, out (écran de connexion), guest, user
  user: null, uid: null, sb: null,
  articles: [], bud: newBudget(), budReady: false,
  team: [], teamReady: false, teamNote: '',
  member: localStorage.getItem('fusiona-espace') || '',
  sync: { state: 'idle', text: '' }
};
const bus = new EventTarget();
export const on = (topic, fn) => { bus.addEventListener(topic, e => fn(e.detail)); };
export const emit = (topic, detail) => bus.dispatchEvent(new CustomEvent(topic, { detail }));

/* ---- Équipe et espace affiché ---- */
export function names() {
  const n = S.bud.equipe?.noms || local.get('juga-equipe');
  return Array.isArray(n) && n.length === 2 && n.every(x => typeof x === 'string' && x.trim()) ? n : DEFAULT_NAMES;
}
export const mine = x => !S.member || (x.member || '') === S.member;
export const stock = () => S.member ? S.articles.filter(mine) : S.articles;
export const article = id => index.get(+id);
export function setMember(m) {
  S.member = names().includes(m) ? m : '';
  localStorage.setItem('fusiona-espace', S.member);
  emit('change', 'member');
}

/* ---- État de la synchronisation ---- */
function sync(state, text) {
  S.sync = { state, text };
  emit('sync', S.sync);
}
function settle() {
  if (S.mode === 'guest') return sync('guest', 'Mode invité : rien n’est enregistré');
  if (!S.uid) return sync('idle', '');
  const n = dirty.size + (budDirty ? 1 : 0);
  if (!n) return sync('ok', 'Tout est enregistré');
  const what = n > 1 ? n + ' modifications en attente' : '1 modification en attente';
  sync(navigator.onLine ? 'wait' : 'offline', navigator.onLine ? what : 'Hors connexion, ' + what);
}

/* ======================= Articles ======================= */
const index = new Map(), base = new Map(), dirty = new Set();
let revs = {}, hasRev = true, flushing = false, retry = 0, retryTimer = 0;
/* behind : on a pu rater des changements (démarrage, coupure). On relit le serveur avant d'écrire.
   touched : articles envoyés pendant une lecture, dont la réponse serait déjà périmée. */
let behind = true; const touched = new Set();
const refresh = () => { S.articles = [...index.values()]; };
const saveLocal = debounce(() => {
  if (S.uid) disk.set('v10:articles:' + S.uid, { articles: S.articles, revs, pending: [...dirty].map(id => [id, base.get(id) ?? null]) });
}, 250);

/* Applique des changements [id, article|null] et renvoie la fonction qui les annule. */
function change(entries) {
  const before = entries.map(([id]) => [id, index.get(id) ?? null]);
  for (const [id, value] of entries) {
    value ? index.set(id, value) : index.delete(id);
    if (S.uid) (base.get(id) ?? null) === value ? dirty.delete(id) : dirty.add(id);
  }
  refresh(); saveLocal(); settle(); emit('change', 'stock');
  if (S.uid) laterFlush();
  return () => change(before);
}
export const put = (...items) => change(items.flat().map(a => [a.id, a]));
export const drop = (...ids) => change(ids.flat().map(id => [id, null]));
export function patch(id, fields) { const a = index.get(id); return a ? put(typeof fields === 'function' ? fields(a) : { ...a, ...fields }) : () => {}; }
export function newId() { let id = Date.now(); while (index.has(id)) id++; return id; }
export function replaceAll(list) {
  const keep = new Set(list.map(a => a.id));
  return change([...[...index.keys()].filter(id => !keep.has(id)).map(id => [id, null]), ...list.map(a => [a.id, a])]);
}

const laterFlush = debounce(() => flush(), 500);
export async function flush() {
  if (!S.sb || !S.uid || flushing || !dirty.size) return;
  const owner = S.uid; flushing = true; clearTimeout(retryTimer);
  sync('saving', 'Enregistrement…');
  try {
    if (behind && !await pull()) throw Error('Hors connexion');
    while (dirty.size && S.uid === owner) {
      const ids = [...dirty], up = ids.filter(id => index.has(id)), del = ids.filter(id => !index.has(id));
      for (let i = 0; i < up.length; i += 20) {
        const sent = up.slice(i, i + 20).map(id => index.get(id)).filter(Boolean);
        if (!sent.length) continue;
        sent.forEach(a => touched.add(a.id));
        const r = await S.sb.from('articles').upsert(sent.map(a => ({ id: a.id, data: a }))).select(hasRev ? 'id,updated_at' : 'id');
        if (r.error) throw r.error;
        if (S.uid !== owner) return;
        for (const row of r.data) if (row.updated_at) revs[row.id] = row.updated_at;
        for (const a of sent) { base.set(a.id, a); index.get(a.id) === a ? dirty.delete(a.id) : dirty.add(a.id); }
      }
      for (let i = 0; i < del.length; i += 100) {
        const part = del.slice(i, i + 100); part.forEach(id => touched.add(id));
        const r = await S.sb.from('articles').delete().in('id', part);
        if (r.error) throw r.error;
        if (S.uid !== owner) return;
        for (const id of part) { base.delete(id); delete revs[id]; index.has(id) ? dirty.add(id) : dirty.delete(id); }
      }
    }
    retry = 0; saveLocal(); settle();
  } catch (error) {
    if (missingColumn(error) && hasRev) { hasRev = false; retry = 0; laterFlush(); }
    else {
      behind = true; settle();
      const wait = Math.min(120, 4 * 2 ** retry++);
      retryTimer = setTimeout(() => flush(), wait * 1000);
      if (navigator.onLine && retry === 2) emit('toast', 'Enregistrement en ligne impossible pour l’instant. Tes modifications sont gardées sur cet appareil.');
    }
  } finally { flushing = false; }
}
const missingColumn = e => ['42703', 'PGRST204'].includes(e?.code);

async function pages(query) {
  const rows = [];
  for (let from = 0; ; from += 500) {
    const r = await query().range(from, from + 499);
    if (r.error) throw r.error;
    rows.push(...r.data);
    if (r.data.length < 500) return rows;
  }
}
/* Reçoit la version du serveur : on la prend telle quelle, ou on fusionne si on a modifié le même article. */
function receive(id, remote) {
  if (!dirty.has(id)) { remote ? (index.set(id, remote), base.set(id, remote)) : (index.delete(id), base.delete(id)); return; }
  if (remote) { if (index.has(id)) index.set(id, mergeItem(base.get(id), index.get(id), remote)); base.set(id, remote); }
  else { base.delete(id); if (!index.has(id)) dirty.delete(id); }
}
let pulling = null;
export function pull() { return pulling ??= doPull().finally(() => { pulling = null; }); }
async function doPull() {
  const owner = S.uid; if (!owner || !S.sb) return false;
  const known = [...base.keys()]; touched.clear();
  /* Une session expirée renvoie une liste vide sans erreur : ce n'est pas un stock vidé. */
  const emptied = async list => !list.length && known.length && !(await S.sb.auth.getSession()).data.session;
  try {
    if (hasRev) {
      /* Avec juga-v10.sql : on ne retélécharge que les articles modifiés depuis la dernière fois. */
      try {
        const list = await pages(() => S.sb.from('articles').select('id,updated_at').order('id'));
        if (await emptied(list)) return false;
        const seen = new Map(list.map(r => [r.id, r.updated_at]));
        const need = list.filter(r => revs[r.id] !== r.updated_at || !base.has(r.id)).map(r => r.id);
        for (let i = 0; i < need.length; i += 40) {
          const r = await S.sb.from('articles').select('id,data,updated_at').in('id', need.slice(i, i + 40));
          if (r.error) throw r.error;
          if (S.uid !== owner) return false;
          for (const row of r.data) if (!touched.has(row.id)) { receive(row.id, row.data); revs[row.id] = row.updated_at; }
        }
        for (const id of known) if (!seen.has(id) && !touched.has(id)) { receive(id, null); delete revs[id]; }
      } catch (error) { if (!missingColumn(error)) throw error; hasRev = false; }
    }
    if (!hasRev) {
      const rows = await pages(() => S.sb.from('articles').select('id,data').order('id'));
      if (S.uid !== owner || await emptied(rows)) return false;
      const seen = new Set(rows.map(r => r.id));
      for (const r of rows) if (!touched.has(r.id) && (dirty.has(r.id) || !same(base.get(r.id), r.data))) receive(r.id, r.data);
      for (const id of known) if (!seen.has(id) && !touched.has(id)) receive(id, null);
    }
    behind = false; refresh(); saveLocal(); return true;
  } catch { return false; }
}

/* ======================= Budget, planning et réglages partagés ======================= */
let budBase = newBudget(), budDirty = false, budQueue = Promise.resolve(), budTimer = 0, budRetry = 0;
const saveBudLocal = () => { if (S.uid) disk.set('v10:budget:' + S.uid, { bud: S.bud, base: budBase, dirty: budDirty }); };
async function loadBudget() {
  const owner = S.uid;
  const r = await S.sb.from('reglages').select('data').eq('user_id', owner).maybeSingle();
  if (r.error) throw r.error;
  if (S.uid !== owner) return;
  receiveBudget(r.data?.data?.budget);
}
function receiveBudget(remote) {
  const next = Object.assign(newBudget(), remote);
  const shown = budDirty ? mergeBudget(budBase, S.bud, next) : next;
  const changed = !S.budReady || !same(shown, S.bud);
  budBase = structuredClone(next); S.bud = shown; S.budReady = true;
  saveBudLocal();
  local.set('juga-equipe', names());
  if (changed) emit('change', 'budget');
}
/* budget(b => { b.apports.push(…) }) : modifie, affiche, enregistre. */
export function budget(edit, { quiet } = {}) {
  if (S.uid && !S.budReady) { emit('toast', 'Le budget se charge encore, réessaie dans un instant.'); return false; }
  const next = structuredClone(S.bud); edit(next);
  if (same(next, S.bud)) return true;
  S.bud = next;
  if (S.uid) { budDirty = true; saveBudLocal(); settle(); clearTimeout(budTimer); budTimer = setTimeout(pushBudget, 400); }
  if (!quiet) emit('change', 'budget');
  return true;
}
export function pushBudget() {
  if (!S.sb || !S.uid || !budDirty) return budQueue;
  const owner = S.uid;
  return budQueue = budQueue.then(async () => {
    if (S.uid !== owner || !budDirty) return;
    sync('saving', 'Enregistrement…');
    const local = structuredClone(S.bud), from = structuredClone(budBase), table = () => S.sb.from('reglages');
    for (let attempt = 0; attempt < 5; attempt++) {
      const read = await table().select('data').eq('user_id', owner).maybeSingle();
      if (read.error) throw read.error;
      const data = read.data?.data || {}, merged = mergeBudget(from, local, data.budget);
      const next = { ...data, budget: merged, fusiona_revision: crypto.randomUUID() };
      let write;
      if (read.data) {
        /* On n'écrit que si personne n'a enregistré entre-temps, sinon on relit et on refusionne. */
        const q = table().update({ data: next }).eq('user_id', owner);
        write = await (data.fusiona_revision ? q.eq('data->>fusiona_revision', data.fusiona_revision) : q.is('data->>fusiona_revision', null)).select('user_id');
      } else write = await table().insert({ user_id: owner, data: next }).select('user_id');
      if (write.error?.code === '23505') continue;
      if (write.error) throw write.error;
      if (!write.data.length) continue;
      if (S.uid !== owner) return;
      const live = mergeBudget(local, S.bud, merged), changed = !same(live, S.bud);
      budBase = structuredClone(merged); S.bud = live; budDirty = !same(live, merged); budRetry = 0;
      saveBudLocal(); settle();
      if (changed) emit('change', 'budget');
      if (budDirty) budTimer = setTimeout(pushBudget, 400);
      return;
    }
    throw Error('Conflit de sauvegarde');
  }).catch(() => {
    if (S.uid !== owner) return;
    settle(); budTimer = setTimeout(pushBudget, Math.min(120, 4 * 2 ** budRetry++) * 1000);
  });
}
export const option = (key, fallback) => S.bud[scoped(key, S.member)] ?? fallback;
export const setOption = (key, value, member = S.member) => budget(b => { b[scoped(key, member)] = value; });

/* ======================= Tâches et apports (table fusiona_equipe) ======================= */
export async function loadTeam() {
  const owner = S.uid; if (!owner || !S.sb) return;
  try {
    const rows = await pages(() => S.sb.from('fusiona_equipe').select('*').eq('user_id', owner).order('id'));
    if (S.uid !== owner) return;
    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const changed = !S.teamReady || !same(rows, S.team);
    S.team = rows; S.teamReady = true; S.teamNote = '';
    disk.set('v10:team:' + owner, rows);
    if (changed) emit('change', 'team');
  } catch (error) {
    if (S.uid !== owner) return;
    S.teamReady = false;
    S.teamNote = ['PGRST205', '42P01'].includes(error?.code) ? 'Il manque une table : lance equipe.sql dans Supabase.' : 'Hors connexion : les tâches et apports sont en lecture seule.';
    emit('change', 'team');
  }
}
export async function teamWrite(action, row, fields = {}) {
  if (S.uid && !S.teamReady) { emit('toast', S.teamNote || 'Les tâches se chargent encore.'); return false; }
  if (!S.uid) {
    if (action === 'insert') S.team = [{ done: false, en_cours: false, cents: 0, article: '', member: '', created_at: new Date().toISOString(), ...row }, ...S.team];
    if (action === 'update') S.team = S.team.map(r => r.id === row.id ? { ...r, ...fields } : r);
    if (action === 'delete') S.team = S.team.filter(r => r.id !== row.id);
    emit('change', 'team'); return true;
  }
  try {
    const t = S.sb.from('fusiona_equipe');
    /* On ne touche la ligne que si elle est encore telle qu'on la voit. */
    const r = await (action === 'insert' ? t.insert(row) : (action === 'delete' ? t.delete() : t.update(fields)).eq('user_id', S.uid).eq('id', row.id).eq('member', row.member).eq('done', row.done)).select('id');
    if (r.error) throw r.error;
    if (!r.data.length) emit('toast', 'Cette ligne vient d’être modifiée sur un autre appareil.');
    await loadTeam(); return r.data.length > 0;
  } catch (error) {
    emit('toast', missingColumn(error) ? 'La base doit être mise à jour : lance juga-v9.sql dans Supabase.' : 'Enregistrement impossible. Vérifie ta connexion.');
    return false;
  }
}
export const teamMoney = member => S.team.reduce((t, r) => t + (r.kind === 'money' && (!member || r.member === member) ? +r.cents : 0), 0) / 100;

export async function renameTeam(next) {
  const map = new Map(names().map((o, i) => [o, next[i]]).filter(([a, b]) => a !== b));
  if (!map.size) return;
  if (S.uid) for (const [from, to] of map) {
    const r = await S.sb.from('fusiona_equipe').update({ member: to }).eq('user_id', S.uid).eq('member', from);
    if (r.error) throw Error(['23514', 'PGRST204', '42703'].includes(r.error.code) ? 'Lance d’abord juga-v9.sql dans Supabase (SQL Editor), puis réessaie.' : 'Renommage impossible : ' + r.error.message);
  } else S.team = S.team.map(r => map.has(r.member) ? { ...r, member: map.get(r.member) } : r);
  const moved = S.articles.filter(a => map.has(a.member)).map(a => ({ ...a, member: map.get(a.member) }));
  if (map.has(S.member)) { S.member = map.get(S.member); localStorage.setItem('fusiona-espace', S.member); }
  budget(b => {
    for (const k of ['apports', 'depenses', 'viseur', 'events']) for (const x of b[k]) if (map.has(x.member)) x.member = map.get(x.member);
    const copies = {};
    for (const k of Object.keys(b)) { const i = k.lastIndexOf('_'), who = k.slice(i + 1); if (i > 0 && map.has(who)) { copies[k.slice(0, i + 1) + map.get(who)] = b[k]; delete b[k]; } }
    Object.assign(b, copies, { equipe: { noms: next.slice() } });
  });
  if (moved.length) put(moved);
  local.set('juga-equipe', next);
  if (S.uid) loadTeam();
}

/* ======================= Temps réel ======================= */
let channel = null, lastPull = 0;
function listen() {
  const owner = S.uid;
  channel = S.sb.channel('juga-' + owner)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'articles' }, async c => {
      if (S.uid !== owner) return;
      const id = c.new?.id ?? c.old?.id; if (id == null) return;
      if (c.eventType === 'DELETE') { delete revs[id]; receive(id, null); }
      else {
        let row = c.new;
        /* Au-delà de 1 Mo (beaucoup de photos), Supabase n'envoie pas le contenu : on va le chercher. */
        if (!row.data) { const r = await S.sb.from('articles').select('*').eq('id', id).maybeSingle(); if (r.error || !r.data || S.uid !== owner) return; row = r.data; }
        if (row.updated_at && revs[id] && Date.parse(row.updated_at) < Date.parse(revs[id])) return; // écho d'une version déjà remplacée
        if (row.updated_at) revs[id] = row.updated_at;
        if (same(row.data, base.get(id))) return;
        receive(id, row.data);
      }
      refresh(); saveLocal(); emit('change', 'stock');
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'reglages', filter: 'user_id=eq.' + owner }, c => { if (S.uid === owner && c.new?.data?.budget) receiveBudget(c.new.data.budget); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'fusiona_equipe' }, () => { if (S.uid === owner) loadTeam(); })
    .subscribe(state => { if (state === 'SUBSCRIBED' && Date.now() - lastPull > 15e3) syncAll(); });
}
export async function syncAll() {
  const owner = S.uid; if (!owner || !S.sb) return;
  lastPull = Date.now();
  const ok = await pull(); if (S.uid !== owner) return;
  try { await loadBudget(); } catch { /* copie locale conservée */ }
  await loadTeam(); if (S.uid !== owner) return;
  settle();
  if (!ok) { if (!dirty.size && !budDirty) sync('offline', 'Hors connexion, dernière copie affichée'); }
  else { emit('change', 'stock'); applyAutoDrops(); }
  flush(); pushBudget();
  return ok;
}

/* ======================= Compte ======================= */
const memory = {
  getItem: k => localStorage.getItem(k) || sessionStorage.getItem(k),
  setItem: (k, v) => (localStorage.getItem('fusiona-remember') === '0' ? sessionStorage : localStorage).setItem(k, v),
  removeItem: k => { localStorage.removeItem(k); sessionStorage.removeItem(k); }
};
let recovering = /type=recovery/.test(location.hash);
export async function start() {
  const last = local.get('juga-last');
  try { await loadScript(SDK); } catch {
    if (last) return enter({ id: last.uid, email: last.email }, true);
    S.mode = 'out'; emit('auth', { view: 'offline' }); return;
  }
  S.sb = window.supabase.createClient(SB_URL, SB_KEY, { auth: { storage: memory, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
  S.sb.auth.onAuthStateChange((event, session) => setTimeout(() => {
    if (event === 'PASSWORD_RECOVERY') recovering = true;
    if (recovering) return emit('auth', { view: 'reset' });
    if (session?.user) enter(session.user); else if (event === 'SIGNED_OUT') leave();
  }));
  const { data } = await S.sb.auth.getSession();
  if (recovering) return emit('auth', { view: 'reset' });
  if (data.session) enter(data.session.user);
  else if (last && !navigator.onLine) enter({ id: last.uid, email: last.email }, true);
  else if (S.mode === 'boot') { S.mode = 'out'; emit('auth', { view: 'login' }); }
}
export function endRecovery() { recovering = false; history.replaceState(null, '', location.pathname); }

export async function enter(user, offline = false) {
  if (S.uid === user.id) { S.user = user; if (!channel && !offline) { listen(); syncAll(); } return; }
  const guest = S.mode === 'guest' && !S.demo ? S.articles : [];
  reset(); S.uid = user.id; S.user = user;
  if (!offline) local.set('juga-last', { uid: user.id, email: user.email });
  /* 1. La copie de l'appareil s'affiche tout de suite. */
  const [art, bud, team] = await Promise.all(['articles', 'budget', 'team'].map(k => disk.get('v10:' + k + ':' + user.id)));
  if (S.uid !== user.id) return;
  if (art) {
    for (const a of art.articles) { index.set(a.id, a); base.set(a.id, a); }
    revs = art.revs || {};
    for (const [id, b] of art.pending || []) { dirty.add(id); b ? base.set(id, b) : base.delete(id); }
    refresh();
  }
  if (bud) { S.bud = bud.bud; budBase = bud.base; budDirty = bud.dirty; S.budReady = true; }
  if (team) S.team = team;
  if (S.member && !names().includes(S.member)) S.member = '';
  if (art) { S.mode = 'user'; emit('auth', null); emit('change', 'enter'); }
  if (offline) { S.mode = 'user'; S.teamNote = 'Hors connexion : les tâches et apports sont en lecture seule.'; settle(); if (!dirty.size && !budDirty) sync('offline', 'Hors connexion, dernière copie affichée'); if (!art) { emit('auth', null); emit('change', 'enter'); } return; }
  /* 2. Puis le serveur prend le relais. */
  sync('saving', 'Synchronisation…');
  const ok = await syncAll();
  if (S.uid !== user.id) return;
  if (!ok && !art) { reset(); S.mode = 'out'; emit('auth', { view: 'login', message: 'Chargement impossible. Vérifie ta connexion puis réessaie.' }); return; }
  if (!art) { S.mode = 'user'; emit('auth', null); emit('change', 'enter'); }
  listen();
  adoptGoal();
  emit('entered', { guest });
  weeklyBackup();
  navigator.storage?.persist?.().catch(() => {});
}
/* Objectif enregistré sur l'appareil par les toutes premières versions. */
function adoptGoal() {
  const add = {};
  for (const m of ['', ...names()]) { const k = scoped('objectif', m), v = +localStorage.getItem(m ? 'fusiona-obj_' + m : 'fusiona-obj'); if (S.bud[k] == null && v > 0) add[k] = v; }
  if (Object.keys(add).length) budget(b => { Object.assign(b, add); });
}
function reset() {
  if (channel) { S.sb?.removeChannel(channel); channel = null; }
  clearTimeout(retryTimer); clearTimeout(budTimer);
  index.clear(); base.clear(); dirty.clear(); touched.clear(); revs = {}; hasRev = behind = true; retry = budRetry = 0;
  budBase = newBudget(); budDirty = false; budQueue = Promise.resolve();
  Object.assign(S, { uid: null, user: null, articles: [], bud: newBudget(), budReady: false, team: [], teamReady: false, teamNote: '', demo: false });
}
export function leave() {
  reset(); localStorage.removeItem('juga-last'); S.mode = 'out'; settle();
  emit('auth', { view: 'login' });
}
export async function signOut(everywhere) {
  await Promise.race([Promise.all([flush(), pushBudget()]), new Promise(r => setTimeout(r, 4000))]);
  const uid = S.uid, left = dirty.size + (budDirty ? 1 : 0);
  if (left) throw Error('Il reste ' + left + ' modification(s) non envoyée(s). Reconnecte-toi à internet avant de te déconnecter.');
  await S.sb?.auth.signOut(everywhere ? { scope: 'global' } : { scope: 'local' });
  for (const k of ['articles', 'budget', 'team', 'backups']) disk.del('v10:' + k + ':' + uid);
  if (S.uid) leave();
}
export function enterGuest(seed) {
  reset(); S.mode = 'guest'; S.budReady = S.teamReady = true;
  if (seed) { S.demo = true; seed.articles.forEach(a => index.set(a.id, a)); refresh(); Object.assign(S.bud, seed.bud); S.team = seed.team; }
  S.member = ''; settle(); emit('auth', null); emit('change', 'enter');
}
/* Un compte tout neuf : on demandera les prénoms. */
export const isNewAccount = () => S.mode === 'user' && S.budReady && !S.bud.equipe && !S.articles.length
  && !['apports', 'depenses', 'viseur', 'events'].some(k => S.bud[k].length) && !Object.keys(S.bud).some(k => /^(regle_|plafond_|objectif)/.test(k));

/* ======================= Tâches de fond ======================= */
export function applyAutoDrops() {
  if (S.mode === 'user' && !S.budReady) return;
  const next = autoDrops(S.articles, S.bud); if (!next.length) return;
  const n = next.filter(a => a.majVinted?.le === a.baisseAuto).length;
  const undo = put(next);
  if (n) emit('toast', { text: n > 1 ? n + ' prix baissés automatiquement. À reporter sur Vinted.' : '1 prix baissé automatiquement. À reporter sur Vinted.', undo });
}
export const backups = () => disk.get('v10:backups:' + S.uid).then(x => x || []);
async function weeklyBackup() {
  if (!S.uid || !S.articles.length) return;
  const uid = S.uid, list = await backups();
  if (list[0] && Date.now() - list[0].at < 7 * DAY) return;
  if (S.uid === uid) disk.set('v10:backups:' + uid, [{ at: Date.now(), articles: S.articles, bud: S.bud }, ...list].slice(0, 4));
}
addEventListener('online', () => { if (S.uid) { sync('saving', 'Synchronisation…'); S.sb ? S.sb.auth.getSession().then(r => r.data.session ? syncAll() : emit('auth', { view: 'login', message: 'Reconnecte-toi pour envoyer tes modifications. Elles sont gardées sur cet appareil.' })) : location.reload(); } });
addEventListener('offline', () => { behind = true; settle(); });
addEventListener('pagehide', () => { if (dirty.size) flush(); if (budDirty) pushBudget(); });
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); if (dirty.size) flush(); if (budDirty) pushBudget(); return; }
  if (S.uid && Date.now() - hiddenAt > 6e4) hasRev ? syncAll() : (loadBudget().catch(() => {}), loadTeam());
});
setInterval(() => { if (!document.hidden && S.uid && S.sb) loadTeam(); }, 45e3);
setInterval(applyAutoDrops, 36e5);
addEventListener('beforeunload', e => { if (S.mode === 'guest' && !S.demo && S.articles.length) e.preventDefault(); });
