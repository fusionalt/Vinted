/* Petits outils partagés : création d'éléments, formats, dates. Aucune dépendance. */

/* h('button.btn#id', {onclick, class, data:{}, style:{}, html}, ...enfants) */
export function h(spec, props, ...kids) {
  if (props instanceof Node || Array.isArray(props) || typeof props !== 'object' || props === null) {
    if (props !== undefined && props !== null) kids.unshift(props);
    props = {};
  }
  const [, tag, rest] = /^([a-z0-9]*)(.*)$/i.exec(spec);
  const node = document.createElement(tag || 'div');
  for (const [, mark, name] of rest.matchAll(/([.#])([\w-]+)/g)) mark === '.' ? node.classList.add(name) : (node.id = name);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = [node.className, value].filter(Boolean).join(' ');
    else if (key === 'html') node.innerHTML = value;
    else if (key === 'data') Object.assign(node.dataset, value);
    else if (key === 'style') for (const [k, v] of Object.entries(value)) k.startsWith('--') ? node.style.setProperty(k, v) : (node.style[k] = v);
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key in node && !['list', 'form', 'role', 'width', 'height'].includes(key)) node[key] = value;
    else node.setAttribute(key, value === true ? '' : value);
  }
  add(node, kids);
  return node;
}
export function add(node, kids) {
  for (const kid of [kids].flat(Infinity)) {
    if (kid === undefined || kid === null || kid === false || kid === '') continue;
    node.append(kid instanceof Node ? kid : String(kid));
  }
  return node;
}
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---- Nombres et textes ---- */
const EUR = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const EUR0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const eur = v => EUR.format(Number.isFinite(+v) ? +v : 0);
/* Prix courts : pas de centimes quand ils valent zéro. */
export const eurs = v => (Math.abs(v - Math.round(v)) < 0.005 ? EUR0 : EUR).format(Number.isFinite(+v) ? +v : 0);
export const signed = v => (v > 0 ? '+' : v < 0 ? '−' : '') + eurs(Math.abs(v));
export const plural = (n, one, many = one + 's') => n + ' ' + (Math.abs(n) > 1 ? many : one);
export const up = s => { s = String(s ?? '').trim(); return s.charAt(0).toUpperCase() + s.slice(1); };
export const clean = v => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/* ---- Dates ---- */
export const DAY = 864e5, HOUR = 36e5;
export const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const dayKey = d => { d = new Date(d); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); };
export const shiftDay = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
export const monday = d => shiftDay(d, -((d.getDay() + 6) % 7));
export const minutes = t => { const [a, b] = String(t).split(':').map(Number); return a * 60 + b; };
export const timeAt = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
export const fmtDay = (t, o = { day: 'numeric', month: 'short' }) => new Date(t).toLocaleDateString('fr-FR', o);
export const fmtTime = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
export function ago(t, now = Date.now()) {
  const days = Math.round((new Date(now).setHours(0, 0, 0, 0) - new Date(t).setHours(0, 0, 0, 0)) / DAY);
  if (days <= 0) { const hours = Math.floor((now - t) / HOUR); return hours < 1 ? 'à l’instant' : 'il y a ' + hours + ' h'; }
  if (days === 1) return 'hier';
  if (days < 7) return fmtDay(t, { weekday: 'long' });
  return fmtDay(t);
}

/* ---- Comparaisons ---- */
/* Postgres réordonne les clés : on compare toujours avec des clés triées. */
export const stableJSON = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x)
  ? Object.keys(x).sort().reduce((o, key) => (o[key] = x[key], o), {}) : x);
export const same = (a, b) => a === b || stableJSON(a) === stableJSON(b);
export const uuid = () => crypto.randomUUID();
export const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---- Navigateur ---- */
export function loadScript(src) {
  loadScript.cache ??= new Map();
  if (!loadScript.cache.has(src)) loadScript.cache.set(src, new Promise((ok, ko) => {
    const s = document.createElement('script'); s.src = src; s.onload = ok;
    s.onerror = () => { loadScript.cache.delete(src); s.remove(); ko(Error('Téléchargement impossible. Vérifie ta connexion.')); };
    document.head.append(s);
  }));
  return loadScript.cache.get(src);
}
export function download(name, content, type = 'application/json') {
  const a = h('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const local = {
  get(key, fallback = null) { try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* stockage plein ou bloqué */ } }
};
