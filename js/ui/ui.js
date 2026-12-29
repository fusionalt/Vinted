/* Composants partagés : boutons, champs, feuilles, messages, menus, chiffres. */
import { h, add, eur, local } from '../core/util.js';
import { name } from '../core/model.js';
import { on } from '../core/store.js';
import { icon, garment, hanger } from './icons.js';
import { allowed, forgetLevels, hold, motion, slidePill } from './motion.js';
export { icon };

export const $ = id => document.getElementById(id);
/* btn('Vendre', fn, 'main') ; styles : main, ghost, danger, small ; icône facultative en premier. */
export function btn(label, onclick, cls = '', ico) {
  return h('button.btn', { type: 'button', class: cls, onclick }, ico && icon(ico), h('span', label));
}
export function iconBtn(ico, label, onclick, cls = '') {
  return h('button.ib', { type: 'button', class: cls, onclick, 'aria-label': label, title: label }, icon(ico));
}
let slid = null;          // dernier choix touché : le fond glisse dans le groupe redessiné
export function seg(options, value, pick, label) {
  const key = (label || '') + options.map(o => Array.isArray(o) ? o[0] : o).join();
  const box = h('div.seg', { role: 'group', 'aria-label': label }, options.map(o => {
    const [v, text, count] = Array.isArray(o) ? o : [o, o];
    return h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => { slid = { key, t: performance.now(), r: box.querySelector('[aria-pressed=true]')?.getBoundingClientRect() }; pick(v); } }, text, count != null && h('small', String(count)));
  }));
  if (slid?.key === key && performance.now() - slid.t < 400) { const from = slid.r; slid = null; requestAnimationFrame(() => slidePill(box.querySelector('[aria-pressed=true]'), from)); }
  return box;
}
export function field(label, input, help) {
  return h('label.field', h('span', label), input, help && h('small', help));
}
export const input = (props = {}) => h('input', { autocomplete: 'off', ...props });
export const euros = (props = {}) => h('input', { type: 'number', min: 0, step: '0.01', inputmode: 'decimal', autocomplete: 'off', ...props });
export function select(options, value, props = {}) {
  const s = h('select', props, options.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v }, t); }));
  s.value = value ?? ''; return s;
}
export function toggle(label, value, onchange, help) {
  return h('label.switch', h('span', label, help && h('small', help)), h('input', { type: 'checkbox', role: 'switch', checked: value, onchange: e => onchange(e.target.checked) }), h('i', { 'aria-hidden': 'true' }));
}
export const empty = (title, text, ...actions) => h('div.empty', hanger(), h('strong', title), text && h('p', text), actions.length > 0 && h('div.row', actions));

export function thumb(a, cls = '') {
  const box = h('span.thumb', { class: cls });
  if (a?.photos?.[0]) box.append(h('img', { src: a.photos[0], alt: '', loading: 'lazy', decoding: 'async' }));
  else box.innerHTML = garment(a || {});
  return box;
}
export function status(a, dorm) {
  const map = { 'En stock': 'idle', 'En vente': 'live', 'Réservé': 'held', 'Vendu': 'sold' };
  return h('span.st', { class: map[a.statut] }, dorm ? 'Dort' : a.statut);
}
export const who = m => h('span.who', { data: { n: m || '' }, title: m || 'En commun', 'aria-label': m || 'En commun' }, m ? m[0].toUpperCase() : '•');

/* Champ avec suggestions tirées de ce qui a déjà été saisi. */
let lists = 0;
export function combo(el, values) {
  const id = 'dl' + ++lists, box = h('div.combo'), pop = h('div.combo-pop', { id, role: 'listbox', hidden: true });
  let active = -1;
  const choose = v => { el.value = v; pop.hidden = true; el.dispatchEvent(new Event('input', { bubbles: true })); };
  const show = () => {
    const q = el.value.trim().toLowerCase(), found = values().filter(v => v.toLowerCase().includes(q) && v.toLowerCase() !== q).slice(0, 8);
    active = -1; pop.replaceChildren(...found.map(v => h('div', { role: 'option', onpointerdown: e => { e.preventDefault(); choose(v); } }, v)));
    pop.hidden = !found.length || document.activeElement !== el;
  };
  el.addEventListener('focus', show); el.addEventListener('input', show); el.addEventListener('blur', () => { pop.hidden = true; });
  el.addEventListener('keydown', e => {
    if (pop.hidden || !['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(e.key)) return;
    if (e.key === 'Escape') { pop.hidden = true; e.stopPropagation(); e.preventDefault(); return; }
    if (e.key === 'Enter') { if (active >= 0) { e.preventDefault(); choose(pop.children[active].textContent); } return; }
    e.preventDefault(); active = (active + (e.key === 'ArrowDown' ? 1 : -1) + pop.children.length) % pop.children.length;
    [...pop.children].forEach((c, i) => c.setAttribute('aria-selected', String(i === active)));
  });
  el.setAttribute('role', 'combobox'); el.setAttribute('aria-controls', id);
  box.append(el, pop); return box;
}

/* ---- Messages courts, avec « Annuler » quand c'est possible ---- */
let toastTimer;
export function toast(message) {
  const { text, undo } = typeof message === 'string' ? { text: message } : message;
  const box = $('toast'); clearTimeout(toastTimer);
  box.replaceChildren(h('span', text), undo ? btn('Annuler', () => { undo(); toast('C’est annulé'); }, 'undo') : '');
  box.classList.add('on'); box.classList.toggle('timed', !!undo); box.popover = 'manual';
  try { box.hidePopover(); } catch { /* déjà fermé */ } try { box.showPopover(); } catch { /* ancien navigateur */ }
  toastTimer = setTimeout(hideToast, undo ? 7000 : 3200);
}
function hideToast() { const box = $('toast'); box.classList.remove('on'); setTimeout(() => { if (!box.classList.contains('on')) try { box.hidePopover(); } catch { /* rien */ } }, 250); }
on('toast', toast);

/* ---- Feuilles (fenêtres) ----
   render(corps, api) peut être rappelé quand les données changent, sauf pendant une saisie. */
const sheets = [];
export function sheet({ title, wide, side, cls = '', render, foot, onclose, live, locked }) {
  const body = h('div.sheet-body'), footBox = h('div.sheet-foot'), heading = h('h2', title);
  const el = h('dialog.sheet', { class: [side && 'side', wide && 'wide', cls].filter(Boolean).join(' ') },
    h('header', heading, !locked && iconBtn('x', 'Fermer', () => api.close())), body, footBox);
  const draw = () => { body.replaceChildren(); footBox.replaceChildren(); const out = render?.(body, api); if (out) add(body, out); const f = foot?.(api); if (f) add(footBox, f); footBox.hidden = !footBox.childNodes.length; };
  const api = { el, body, foot: footBox, live, draw, title: t => { heading.textContent = t; },
    close(now) {
      if (!el.open || api.leaving && now !== true) return;
      if (now === true || !allowed() || document.hidden) return el.close();
      api.leaving = true; const low = matchMedia('(max-width: 860px)').matches, r = parseFloat(el.dataset.drag || 0);
      el.animate(low ? [{ transform: `translateY(${r}px)` }, { transform: 'translateY(100%)' }] : side ? [{}, { transform: 'translateX(60px)', opacity: 0 }] : [{}, { transform: 'translateY(16px) scale(.98)', opacity: 0 }], { duration: low ? 200 : 150, easing: 'ease-in', fill: 'forwards' });
      el.classList.add('leaving'); setTimeout(() => el.close(), low ? 190 : 140);
    } };
  if (!locked) dragDown(el, api);
  el.addEventListener('close', () => { sheets.splice(sheets.indexOf(api), 1); el.remove(); onclose?.(); });
  if (locked) el.addEventListener('cancel', e => e.preventDefault());
  let down = null; el.addEventListener('pointerdown', e => { down = e.target; });
  el.addEventListener('click', e => { if (!locked && e.target === el && down === el) api.close(); });
  draw(); document.body.append(el); sheets.push(api); el.showModal();
  el.querySelector('[data-focus]')?.focus();
  return api;
}
export const typing = root => { const a = document.activeElement; return a && root.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox'; };
export function refreshSheets() { for (const s of [...sheets]) if (s.live && !s.leaving && !typing(s.el)) s.draw(); }
export const closeSheets = () => { for (const s of [...sheets]) s.close(true); };
/* Sur téléphone, on tire la feuille vers le bas pour la fermer. */
function dragDown(el, api) {
  const head = el.querySelector('header'); let y0 = null, dy = 0, t0 = 0;
  head.addEventListener('pointerdown', e => { if (e.target.closest('button') || !matchMedia('(max-width: 860px)').matches) return; y0 = e.clientY; dy = 0; t0 = e.timeStamp; head.setPointerCapture(e.pointerId); });
  head.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); el.style.transform = dy ? `translateY(${dy}px)` : ''; });
  const end = e => {
    if (y0 === null) return; y0 = null; const quick = dy > 30 && dy / Math.max(1, e.timeStamp - t0) > .6;
    if (e.type === 'pointerup' && (dy > 110 || quick)) { el.dataset.drag = dy; api.close(); return; }
    if (dy && allowed()) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' }); el.style.transform = '';
  };
  head.addEventListener('pointerup', end); head.addEventListener('pointercancel', end);
}
export const sheetOpen = () => sheets.length > 0;

export function ask({ title, text, ok, danger, cancel = 'Garder' }) {
  return new Promise(resolve => {
    let answer = false;
    sheet({ title, cls: 'ask', onclose: () => resolve(answer), render: b => { b.append(h('p', text)); },
      foot: s => [btn(cancel, () => s.close(), 'ghost'), h('button.btn', { type: 'button', class: danger ? 'danger' : 'main', data: { focus: '' }, onclick: () => { answer = true; s.close(); } }, h('span', ok))] });
  });
}
export function menu(anchor, items) {
  document.querySelector('.menu')?.remove();
  const close = () => { el.remove(); removeEventListener('pointerdown', away, true); removeEventListener('keydown', key, true); removeEventListener('hashchange', close); };
  const away = e => { if (!el.contains(e.target)) close(); };
  const key = e => {
    const all = [...el.children], i = all.indexOf(document.activeElement);
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); anchor.focus(); }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus(); }
  };
  const el = h('div.menu', { role: 'menu' }, items.filter(Boolean).map(([ico, text, fn, cls]) => h('button', { type: 'button', role: 'menuitem', class: cls, onclick: () => { close(); fn(); } }, icon(ico), text)));
  (anchor.closest('dialog') || document.body).append(el);
  const r = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
  el.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.right - w)) + 'px';
  el.style.top = (r.bottom + hh + 8 > innerHeight ? Math.max(8, r.top - hh - 6) : r.bottom + 6) + 'px';
  el.firstChild.focus(); addEventListener('pointerdown', away, true); addEventListener('keydown', key, true); addEventListener('hashchange', close);
}
export async function copy(text, done = 'Copié') {
  try { await navigator.clipboard.writeText(text); toast(done); }
  catch { sheet({ title: 'Copie ce texte', render: b => { const t = h('textarea', { rows: 8, readOnly: true, value: text }); b.append(t); setTimeout(() => t.select()); } }); }
}

/* ---- Chiffres qui roulent ----
   Chaque chiffre est une petite bande 0–9 qui glisse, une seule fois : à l'ouverture
   de la page, puis seulement si la valeur change. Jamais en boucle. */
const shown = new Map();
export const forgetFigures = () => { shown.clear(); forgetLevels(); };
export function figure(key, value, format = eur, cls = '') {
  const text = format(value), last = shown.get(key), box = h('span.fig', { class: cls, 'aria-label': text, role: 'text' });
  shown.set(key, text);
  if (!motion('chiffres') || last === text) { box.textContent = text; return box; }
  const old = (last ?? '').replace(/\D/g, ''), digits = text.replace(/\D/g, '').length;
  let i = 0;
  const cols = [];
  for (const c of text) {
    if (/\d/.test(c)) {
      const at = i - digits + old.length, from = last && at >= 0 ? +old[at] : 0;
      const strip = h('i', { style: { '--d': from, '--n': i } }, h('b', '0123456789'.split('').map(d => h('span', d))));
      cols.push([strip, +c]); box.append(h('span.dig', { 'aria-hidden': 'true' }, strip)); i++;
    } else box.append(h('span', { 'aria-hidden': 'true' }, c));
  }
  const wait = hold();
  setTimeout(() => { for (const [strip, d] of cols) strip.style.setProperty('--d', d); }, 40 + wait);
  setTimeout(() => { if (box.isConnected) box.textContent = text; }, 1500 + wait);
  return box;
}
export const person = (list, value, props = {}) => select([['', 'En commun'], ...list], value, props);
export const say = (el, text, ok) => { el.textContent = text; el.className = 'say' + (ok ? ' ok' : ''); };
export const remember = { get: k => local.get('fusiona-opts', {})[k] || [], add(k, v) { if (!v) return; const m = local.get('fusiona-opts', {}); m[k] = [...new Set([...(m[k] || []), v])]; local.set('fusiona-opts', m); } };
export const label = a => name(a);
