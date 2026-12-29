// JUGA · Rappels de colis par notification, même quand l'app est fermée.
//
// Cette fonction tourne sur Supabase (Edge Function). Elle est appelée
// toutes les 15 minutes par une tâche planifiée (pg_cron), regarde les
// colis vendus et pas encore déposés, et envoie une notification aux
// téléphones et ordinateurs qui l'ont activée dans Juga.
//
// Aucun module externe : le chiffrement Web Push (RFC 8291) et la
// signature VAPID (RFC 8292) sont faits avec WebCrypto.
//
// Secrets à créer dans Supabase (Edge Functions > Secrets) :
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, CRON_SECRET
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis par Supabase.

const SB_URL = (Deno.env.get('SUPABASE_URL') || '').replace(/\/$/, '');
const SB_KEY = Deno.env.get('JUGA_SERVICE_KEY') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const VAPID_PUBLIC = Deno.env.get('VAPID_PUBLIC_KEY') || '';
const VAPID_PRIVATE = Deno.env.get('VAPID_PRIVATE_KEY') || '';
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') || '';
const CRON_SECRET = Deno.env.get('CRON_SECRET') || '';
const HOUR = 36e5;
const QUIET_START = 22, QUIET_END = 8; // pas de notification la nuit (heure de Paris)

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-cron-secret',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* ---------------- Outils base64url ---------------- */
const enc = new TextEncoder();
function b64u(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function unb64u(text: string): Uint8Array {
  const s = atob(text.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((text.length + 3) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/* ---------------- VAPID (RFC 8292) ---------------- */
let signingKey: CryptoKey | null = null;
async function vapidKey(): Promise<CryptoKey> {
  if (signingKey) return signingKey;
  const pub = unb64u(VAPID_PUBLIC);
  if (pub.length !== 65 || pub[0] !== 4) throw new Error('VAPID_PUBLIC_KEY invalide');
  signingKey = await crypto.subtle.importKey('jwk', {
    kty: 'EC', crv: 'P-256', d: VAPID_PRIVATE, x: b64u(pub.slice(1, 33)), y: b64u(pub.slice(33, 65)), ext: true,
  }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  return signingKey;
}
async function vapidHeader(endpoint: string): Promise<string> {
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64u(enc.encode(JSON.stringify({
    aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: VAPID_SUBJECT,
  })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await vapidKey(), enc.encode(head + '.' + body)));
  return 'vapid t=' + head + '.' + body + '.' + b64u(sig) + ', k=' + VAPID_PUBLIC;
}

/* ---------------- Chiffrement du message (RFC 8291, aes128gcm) ---------------- */
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}
async function encrypt(payload: string, p256dh: string, authSecret: string): Promise<Uint8Array> {
  const uaPublic = unb64u(p256dh), auth = unb64u(authSecret);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair;
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const ikm = await hkdf(auth, shared, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const plain = concat(enc.encode(payload), new Uint8Array([2]));
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, plain));
  const header = new Uint8Array(21);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, 4096);
  header[20] = asPublic.length;
  return concat(header, asPublic, cipher);
}

type Sub = { endpoint: string; p256dh: string; auth: string; user_id: string };
async function push(sub: Sub, message: Record<string, unknown>): Promise<{ status: number; reason: string }> {
  const body = await encrypt(JSON.stringify(message), sub.p256dh, sub.auth);
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(sub.endpoint),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: '43200',
      Urgency: 'high',
    },
    body,
  });
  const reason = res.ok ? '' : (await res.text()).slice(0, 200);
  if (res.ok) await res.body?.cancel();
  else console.log('Push refusé', res.status, new URL(sub.endpoint).host, reason);
  return { status: res.status, reason };
}

/* ---------------- Accès à la base (API REST de Supabase) ---------------- */
async function db(path: string, init: RequestInit = {}): Promise<any> {
  const res = await fetch(SB_URL + '/rest/v1/' + path, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!res.ok) throw new Error('Base de données (' + path.split('?')[0] + ') : ' + res.status + ' ' + (await res.text()).slice(0, 200));
  return res.status === 204 || init.method === 'DELETE' ? null : res.json().catch(() => null);
}
const forgetSub = (endpoint: string) => db('juga_push?endpoint=eq.' + encodeURIComponent(endpoint), { method: 'DELETE' });

/* Envoie un message à tous les appareils d'un compte. */
async function sendToUser(subs: Sub[], message: Record<string, unknown>) {
  let ok = 0;
  const errors: string[] = [];
  for (const sub of subs) {
    try {
      const { status, reason } = await push(sub, message);
      if (status >= 200 && status < 300) ok++;
      else {
        errors.push(status + (reason ? ' ' + reason : ''));
        if (status === 404 || status === 410) await forgetSub(sub.endpoint); // appareil désabonné
      }
    } catch (error) { errors.push('0 ' + String((error as Error).message || error)); }
  }
  return { ok, errors };
}

/* ---------------- Règle des colis ---------------- */
type Article = { id: number | string; nom?: string; marque?: string; statut?: string; vente?: number; envoi?: any; vendu?: number; achat?: number; frais?: number; fraisVente?: { port?: number; boost?: number; emballage?: number } };
const name = (a: Article) => {
  const n = (a.nom || 'article').trim();
  return (n.charAt(0).toUpperCase() + n.slice(1) + (a.marque ? ' ' + a.marque : '')).trim();
};
function left(ms: number): string {
  const h = Math.round(Math.abs(ms) / HOUR);
  const t = h > 72 ? Math.round(h / 24) + ' j' : h < 1 ? 'moins d’1 h' : h + ' h';
  return ms < 0 ? 'en retard de ' + t : 'il reste ' + t;
}
export function dueParcels(articles: Article[], delayHours: number, now = Date.now()) {
  const delay = delayHours * HOUR, out: { a: Article; kind: 'moitie' | 'retard'; rest: number }[] = [];
  for (const a of articles) {
    const e = a && a.statut === 'Vendu' ? a.envoi : null;
    if (!e) continue;
    const s = e.etapes || {};
    if (s.depose || s.livre) continue;
    const due = (a.vente || e.cree || now) + delay, rest = due - now;
    if (rest < 0) out.push({ a, kind: 'retard', rest });
    else if (rest < delay / 2) out.push({ a, kind: 'moitie', rest });
  }
  return out.sort((x, y) => x.rest - y.rest);
}
function parisHour(now = new Date()): number {
  return Number(new Intl.DateTimeFormat('fr-FR', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Paris' }).format(now));
}

async function remindAll(force = false) {
  const h = parisHour();
  if (!force && (h >= QUIET_START || h < QUIET_END)) return { skipped: 'nuit' };
  const subs: Sub[] = await db('juga_push?select=endpoint,p256dh,auth,user_id');
  const byUser = new Map<string, Sub[]>();
  for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) || []), s]);
  const report: Record<string, unknown>[] = [];
  for (const [user, devices] of byUser) {
    const rows: { data: Article }[] = await db('articles?select=data&user_id=eq.' + user + '&data->>statut=eq.Vendu');
    const settings: { data: any }[] = await db('reglages?select=data&user_id=eq.' + user);
    const rule = Number(settings[0]?.data?.budget?.regle_colis);
    const delayHours = Number.isFinite(rule) && rule > 0 ? rule : 48;
    const sent: { article_id: string; kind: string }[] = await db('juga_push_sent?select=article_id,kind&user_id=eq.' + user);
    const already = new Set(sent.map(r => r.article_id + ':' + r.kind));
    const fresh = dueParcels(rows.map(r => r.data), delayHours).filter(x => !already.has(String(x.a.id) + ':' + x.kind));
    if (!fresh.length) continue;
    const late = fresh.filter(x => x.kind === 'retard');
    const title = fresh.length === 1
      ? (late.length ? 'Colis en retard' : 'Colis à déposer')
      : fresh.length + ' colis à déposer' + (late.length ? ' (' + late.length + ' en retard)' : '');
    const body = fresh.slice(0, 4).map(x => name(x.a) + ' · ' + left(x.rest)).join('\n') + (fresh.length > 4 ? '\n+ ' + (fresh.length - 4) + ' autres' : '');
    const result = await sendToUser(devices, { title, body, tag: 'juga-colis', url: './#colis' });
    if (result.ok) {
      await db('juga_push_sent', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify(fresh.map(x => ({ user_id: user, article_id: String(x.a.id), kind: x.kind }))),
      });
    }
    report.push({ colis: fresh.length, appareils: devices.length, ...result });
  }
  return { comptes: byUser.size, envois: report };
}

/* ---------------- Bilans du jour, de la semaine et du mois (v9) ----------------
   Envoyés à 21 h (heure de Paris). Le dernier jour du mois : bilan du mois.
   Le dimanche : bilan de la semaine. Les autres jours : bilan du jour.
   Chaque bilan se règle dans Juga › Réglages › Ventes et colis. */
type Kind = 'jour' | 'semaine' | 'mois';
const BILAN_HOUR = 21;
const euro = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace('.', ',') + ' €';
function parisDay(t: number | Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t));
}
function shiftDay(day: string, n: number): string {
  const d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
}
export function periodOf(kind: Kind, today: string) {
  if (kind === 'jour') return { from: today, to: today, key: 'jour:' + today, label: 'du jour', none: 'aujourd’hui' };
  if (kind === 'semaine') {
    const from = shiftDay(today, -((new Date(today + 'T12:00:00Z').getUTCDay() + 6) % 7));
    return { from, to: shiftDay(from, 6), key: 'semaine:' + from, label: 'de la semaine', none: 'cette semaine' };
  }
  const from = today.slice(0, 8) + '01';
  const month = new Intl.DateTimeFormat('fr-FR', { month: 'long', timeZone: 'UTC' }).format(new Date(from + 'T12:00:00Z'));
  return { from, to: today, key: 'mois:' + today.slice(0, 7), label: (/^[aeiouéh]/.test(month) ? 'd’' : 'de ') + month, none: 'ce mois-ci' };
}
export function kindFor(today: string, cfg: Record<string, unknown> | undefined): Kind | null {
  const on = (k: Kind) => !cfg || cfg[k] !== false;
  const lastOfMonth = shiftDay(today, 1).slice(5, 7) !== today.slice(5, 7);
  const sunday = new Date(today + 'T12:00:00Z').getUTCDay() === 0;
  if (lastOfMonth && on('mois')) return 'mois';
  if (sunday && on('semaine')) return 'semaine';
  return on('jour') ? 'jour' : null;
}
export function bilanMessage(kind: Kind, articles: Article[], budget: any, today: string) {
  const p = periodOf(kind, today);
  /* v10 : l'envoi, le boost et l'emballage payés à la vente comptent dans le coût. */
  const fee = (v: unknown) => Number(v) || 0;
  const cost = (a: Article) => fee(a.achat) + fee(a.frais) + fee(a.fraisVente?.port) + fee(a.fraisVente?.boost) + fee(a.fraisVente?.emballage);
  const sold = articles.filter(a => {
    if (!a || a.statut !== 'Vendu' || !a.vente) return false;
    const d = parisDay(a.vente);
    return d >= p.from && d <= p.to;
  });
  const ca = sold.reduce((t, a) => t + (Number(a.vendu) || 0), 0);
  const profit = sold.reduce((t, a) => t + (Number(a.vendu) || 0) - cost(a), 0);
  const lines = [sold.length
    ? sold.length + ' vente' + (sold.length > 1 ? 's' : '') + ', ' + euro(ca) + ' encaissés, ' + euro(profit) + ' de bénéfice'
    : 'Aucune vente ' + p.none + '.'];
  if (kind !== 'jour' && sold.length) {
    const best = sold.slice().sort((x, y) => ((Number(y.vendu) || 0) - cost(y)) - ((Number(x.vendu) || 0) - cost(x)))[0];
    lines.push('Meilleure vente : ' + name(best) + ' (+' + euro((Number(best.vendu) || 0) - cost(best)) + ')');
  }
  const goal = Number(budget?.objectif);
  if (goal > 0) {
    const month = articles.filter(a => a && a.statut === 'Vendu' && a.vente && parisDay(a.vente).slice(0, 7) === today.slice(0, 7));
    const monthProfit = month.reduce((t, a) => t + (Number(a.vendu) || 0) - cost(a), 0);
    lines.push('Objectif du mois : ' + Math.round(monthProfit / goal * 100) + ' % (' + euro(monthProfit) + ' / ' + euro(goal) + ')');
  }
  const toShip = articles.filter(a => a && a.statut === 'Vendu' && a.envoi && !(a.envoi.etapes?.depose || a.envoi.etapes?.livre)).length;
  if (toShip) lines.push(toShip + ' colis à déposer');
  return { title: 'Bilan ' + p.label, body: lines.join('\n'), tag: 'juga-bilan', url: './' };
}
async function soldArticles(user: string): Promise<Article[]> {
  const rows: { data: Article }[] = await db('articles?select=data&user_id=eq.' + user + '&data->>statut=eq.Vendu');
  return rows.map(r => r.data);
}
async function userBudget(user: string): Promise<any> {
  const settings: { data: any }[] = await db('reglages?select=data&user_id=eq.' + user);
  return settings[0]?.data?.budget || {};
}
async function digestAll(force = false) {
  if (!force && parisHour() !== BILAN_HOUR) return { skipped: 'pas l’heure' };
  const today = parisDay(new Date());
  const subs: Sub[] = await db('juga_push?select=endpoint,p256dh,auth,user_id');
  const byUser = new Map<string, Sub[]>();
  for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) || []), s]);
  const report: Record<string, unknown>[] = [];
  for (const [user, devices] of byUser) {
    const budget = await userBudget(user);
    const kind = kindFor(today, budget.bilans);
    if (!kind) continue;
    const key = periodOf(kind, today).key;
    const done: unknown[] = await db('juga_push_sent?select=article_id&kind=eq.bilan&user_id=eq.' + user + '&article_id=eq.' + encodeURIComponent(key));
    if (done.length) continue;
    const result = await sendToUser(devices, bilanMessage(kind, await soldArticles(user), budget, today));
    if (result.ok) {
      await db('juga_push_sent', {
        method: 'POST',
        headers: { Prefer: 'resolution=ignore-duplicates,return=minimal' },
        body: JSON.stringify([{ user_id: user, article_id: key, kind: 'bilan' }]),
      });
    }
    report.push({ bilan: kind, appareils: devices.length, ...result });
  }
  return { comptes: byUser.size, envois: report };
}

/* Utilisateur connecté (pour le bouton « Tester ») */
async function currentUser(req: Request): Promise<string | null> {
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token || token === SB_KEY) return null;
  const res = await fetch(SB_URL + '/auth/v1/user', { headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token } });
  if (!res.ok) { await res.body?.cancel(); return null; }
  const user = await res.json();
  return user?.id || null;
}

async function handle(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (!SB_URL || !SB_KEY || !VAPID_PUBLIC || !VAPID_PRIVATE || !VAPID_SUBJECT || !CRON_SECRET) {
    return json({ error: 'Secrets manquants. Vérifie VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT et CRON_SECRET.' }, 500);
  }
  const url = new URL(req.url);
  try {
    if (req.method === 'GET' && url.searchParams.has('cle')) return json({ publicKey: VAPID_PUBLIC });
    if (req.method !== 'POST') return json({ error: 'Méthode non prise en charge' }, 405);
    if (CRON_SECRET && req.headers.get('x-cron-secret') === CRON_SECRET) {
      const rappels = await remindAll(url.searchParams.has('force'));
      let bilans: unknown;
      try { bilans = await digestAll(url.searchParams.has('bilan')); } catch (error) { bilans = { error: String((error as Error).message || error) }; }
      return json({ rappels, bilans });
    }
    const user = await currentUser(req);
    if (!user) return json({ error: 'Non autorisé' }, 401);
    const devices: Sub[] = await db('juga_push?select=endpoint,p256dh,auth,user_id&user_id=eq.' + user);
    if (!devices.length) return json({ error: 'Aucun appareil abonné sur ce compte.' }, 404);
    const body = await req.json().catch(() => ({}));
    if (['jour', 'semaine', 'mois'].includes(body?.bilan)) {
      const today = parisDay(new Date());
      const message = bilanMessage(body.bilan as Kind, await soldArticles(user), await userBudget(user), today);
      return json({ appareils: devices.length, ...(await sendToUser(devices, message)) });
    }
    const result = await sendToUser(devices, {
      title: 'Juga · test', body: 'Les rappels de colis marchent sur cet appareil ✓', tag: 'juga-test', url: './#colis',
    });
    return json({ appareils: devices.length, ...result });
  } catch (error) {
    return json({ error: String((error as Error).message || error) }, 500);
  }
}

Deno.serve(handle);
