/* Notifications quand l'app est fermée (fonction Supabase « colis-rappel »). */
import { SB_KEY, SB_URL } from '../core/config.js';
import { S } from '../core/store.js';
import { h } from '../core/util.js';
import { btn, toast } from '../ui/ui.js';
const FN = SB_URL + '/functions/v1/colis-rappel', ok = 'serviceWorker' in navigator && 'PushManager' in window && typeof Notification === 'function';
const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1, installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const bytes = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0));
function device() {
  const u = navigator.userAgent, os = /iPhone/.test(u) ? 'iPhone' : iOS ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Appareil', nav = /Edg\//.test(u) ? 'Edge' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : '';
  return (os + (nav ? ' ' + nav : '')).slice(0, 60);
}
const ready = () => Promise.race([navigator.serviceWorker.ready, new Promise((_, ko) => setTimeout(() => ko(Error('Le mode hors ligne n’est pas prêt. Recharge la page.')), 8000))]);
const current = async () => { try { return await (await ready()).pushManager.getSubscription(); } catch { return null; } };
async function enable() {
  const p = await Notification.requestPermission(); if (p !== 'granted') throw Error(p === 'denied' ? 'Les notifications sont bloquées. Autorise-les dans les réglages du navigateur ou du téléphone.' : 'Tu n’as pas autorisé les notifications.');
  const res = await fetch(FN + '?cle=1', { headers: { apikey: SB_KEY } }), data = await res.json().catch(() => ({}));
  if (!res.ok || !data.publicKey) throw Error(data.error || 'Le serveur de rappels n’est pas encore installé (voir docs/NOTIFICATIONS.md).');
  const reg = await ready(), key = bytes(data.publicKey); let sub = await reg.pushManager.getSubscription();
  if (sub && String(new Uint8Array(sub.options?.applicationServerKey || [])) !== String(key)) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const j = sub.toJSON(), { error } = await S.sb.from('juga_push').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, appareil: device() }, { onConflict: 'endpoint' });
  if (error) { await sub.unsubscribe().catch(() => {}); throw Error(/does not exist|schema cache/.test(error.message) ? 'Il manque une table : lance notifications.sql dans Supabase.' : 'Refusé par Supabase : ' + error.message); }
}
async function call(body) {
  const { data } = await S.sb.auth.getSession(), token = data.session?.access_token; if (!token) throw Error('Connecte-toi d’abord.');
  const res = await fetch(FN, { method: 'POST', headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), out = await res.json().catch(() => ({}));
  if (!res.ok || !out.ok) throw Error(out.error || 'Envoi refusé' + (out.errors?.length ? ' (' + out.errors.join(', ') + ')' : '') + '.');
}
export function pushBox() {
  const text = h('p.note', 'Vérification…'), err = h('p.say', { role: 'alert' }), row = h('div.row');
  const act = (label, cls, fn, done) => btn(label, async () => { [...row.children].forEach(b => { b.disabled = true; }); err.textContent = ''; try { await fn(); toast(done); } catch (e) { err.textContent = e.message; } show(); }, cls);
  async function show() {
    row.replaceChildren();
    if (!ok) { text.textContent = iOS && !installed ? 'Sur iPhone et iPad : ajoute d’abord Juga à l’écran d’accueil (Partager, puis « Sur l’écran d’accueil »), et ouvre-le depuis l’icône.' : 'Ce navigateur ne permet pas les notifications quand l’app est fermée.'; return; }
    if (!S.uid || !S.sb) { text.textContent = 'Connecte-toi pour activer les rappels.'; return; }
    if (Notification.permission === 'denied') { text.textContent = 'Notifications bloquées pour Juga. Autorise-les dans les réglages du navigateur ou du téléphone.'; return; }
    const sub = await current(); let saved = false;
    if (sub) { const r = await S.sb.from('juga_push').select('endpoint').eq('endpoint', sub.endpoint); saved = !r.error && r.data.length > 0; }
    if (sub && saved) {
      text.textContent = 'Activé sur cet appareil. Un rappel arrive quand un colis dépasse la moitié du délai, puis s’il est en retard. Jamais entre 22 h et 8 h.';
      row.append(act('Envoyer un test', 'small', () => call({ test: true }), 'Notification envoyée'), act('Bilan de la semaine', 'small', () => call({ bilan: 'semaine' }), 'Bilan envoyé'), act('Désactiver ici', 'small ghost', async () => { await S.sb.from('juga_push').delete().eq('endpoint', sub.endpoint); await sub.unsubscribe(); }, 'Rappels désactivés sur cet appareil'));
    } else { text.textContent = sub ? 'Autorisé ici, mais pas enregistré sur le serveur.' : 'Pas encore activé sur cet appareil. À faire sur chaque téléphone ou ordinateur.'; row.append(act('Activer sur cet appareil', 'main small', enable, 'Rappels activés')); }
  }
  show(); return h('div', text, err, row);
}
