/* Réglages des animations (par appareil) et effets partagés.
   Règle : une animation répond à un geste ou à un changement, puis s'arrête. */
import { local } from '../core/util.js';
const KEY = 'juga-motion', calm = matchMedia('(prefers-reduced-motion: reduce)'), fine = matchMedia('(hover: hover) and (pointer: fine)');
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
export const MOTIONS = [
  ['lancement', 'Écran de lancement', 'Le logo se referme sur sa couture, puis l’écran s’ouvre.'],
  ['vente', 'Vente enregistrée', 'L’étiquette se décroche et reçoit le tampon « Vendu ».'],
  ['objectif', 'Objectif atteint', 'Une pluie d’étiquettes, une seule fois, quand le mois est gagné.'],
  ['chiffres', 'Chiffres qui roulent', 'À l’ouverture d’une page et quand une valeur change.'],
  ['graphiques', 'Graphiques et jauges', 'Les barres poussent et les jauges se remplissent.'],
  ['photo', 'Ouverture d’un article', 'La photo s’agrandit depuis l’endroit où tu l’as touchée.'],
  ['listes', 'Listes qui se réorganisent', 'Les articles glissent à leur nouvelle place quand tu tries, coches ou déplaces.'],
  ['onglets', 'Changement de page et d’onglet', 'Un fondu court, et le curseur du menu glisse jusqu’au bon endroit.'],
  ['portant', 'Étiquettes du portant', 'Elles s’accrochent à l’ouverture et se balancent au passage du curseur ou du doigt.'],
  ['theme', 'Changement de thème', 'La nouvelle couleur s’étend depuis le bouton touché.'],
  ['curseur', 'Lumière du curseur', 'L’arrière-plan s’éclaire autour du curseur, sur ordinateur.'],
  ['survol', 'Effets au survol', 'Les éléments réagissent légèrement sous le curseur.']
];
let prefs = { mode: 'auto', ...local.get(KEY, {}) };
export const motionPrefs = () => ({ ...prefs });
export function setMotion(p) { prefs = { ...prefs, ...p }; local.set(KEY, prefs); applyMotion(); }
export const allowed = () => prefs.mode === 'on' || prefs.mode !== 'off' && !calm.matches;
export const motion = key => allowed() && prefs[key] !== false;
export const canBuzz = 'vibrate' in navigator && !fine.matches;
export const buzz = (pattern = 10) => { if (canBuzz && prefs.vibration !== false) try { navigator.vibrate(pattern); } catch { /* refusé */ } };
export function applyMotion() {
  const root = document.documentElement;
  root.toggleAttribute('data-calm', !allowed());
  for (const [key] of MOTIONS) root.toggleAttribute('data-m-' + key, motion(key) && (key !== 'curseur' || fine.matches));
}
calm.addEventListener('change', applyMotion);
let frame = 0, x = 0, y = 0;
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch' || !motion('curseur')) return;
  x = e.clientX; y = e.clientY;
  frame ||= requestAnimationFrame(() => { frame = 0; const s = document.documentElement.style; s.setProperty('--mx', x + 'px'); s.setProperty('--my', y + 'px'); });
}, { passive: true });

/* ---- Écran de lancement : les deux moitiés du logo se rejoignent sur la couture ---- */
let opensAt = 0;
export function launch() {
  const el = document.getElementById('launch'); if (!el) return;
  if (!motion('lancement')) { el.remove(); return; }
  const t0 = performance.now(), leave = () => { el.classList.add('open'); setTimeout(() => el.remove(), 700); };
  opensAt = t0 + 1250;
  let done = false;
  return { ready() { if (done) return; done = true; opensAt = Math.max(performance.now(), t0 + 1150) + 120; setTimeout(leave, Math.max(0, 1150 - (performance.now() - t0))); } };
}
/* Temps à attendre pour que l'écran de lancement ne cache pas une animation d'entrée. */
export const hold = () => Math.max(0, Math.round(opensAt - performance.now()));

/* ---- Passages d'un état à l'autre ---- */
const quiet = t => { for (const p of [t.ready, t.finished, t.updateCallbackDone]) p.catch(() => {}); return t; };
const canView = () => document.startViewTransition && !document.hidden;
export function swap(render) { if (motion('onglets') && canView()) quiet(document.startViewTransition(render)); else render(); }

/* La photo touchée grandit jusqu'à la fiche qui s'ouvre. */
export function morph(from, open, find) {
  if (!from?.isConnected || !motion('photo') || !canView()) return open();
  const root = document.documentElement; let to;
  root.classList.add('vt-photo'); from.style.viewTransitionName = 'photo';
  const t = quiet(document.startViewTransition(() => { from.style.viewTransitionName = ''; open(); to = find(); if (to) { to.style.viewTransitionName = 'photo'; to.closest('dialog').style.viewTransitionName = 'fiche'; } }));
  t.finished.catch(() => {}).then(() => { root.classList.remove('vt-photo'); from.style.viewTransitionName = ''; if (to) { to.style.viewTransitionName = ''; const d = to.closest('dialog'); if (d) d.style.viewTransitionName = ''; } });
}
/* La nouvelle couleur part du bouton et recouvre l'écran. */
export function reveal(change, e) {
  if (!motion('theme') || !canView()) return change();
  const r = e?.currentTarget?.getBoundingClientRect?.() || e?.target?.getBoundingClientRect?.(), cx = r ? r.left + r.width / 2 : innerWidth / 2, cy = r ? r.top + r.height / 2 : innerHeight / 2, far = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)), root = document.documentElement;
  root.classList.add('vt-theme');
  const t = quiet(document.startViewTransition(change));
  t.ready.then(() => root.animate({ clipPath: [`circle(0 at ${cx}px ${cy}px)`, `circle(${far}px at ${cx}px ${cy}px)`] }, { duration: 520, easing: 'cubic-bezier(.5, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  t.finished.catch(() => {}).then(() => root.classList.remove('vt-theme'));
}

/* ---- Valeurs qui reprennent d'où elles étaient ---- */
const levels = new Map();
export const forgetLevels = () => levels.clear();
export const firstTime = key => { if (levels.has(key)) return false; levels.set(key, 1); return true; };
/* Jauge : se remplit depuis sa dernière valeur connue. */
export function fill(el, key, pct) {
  const from = levels.get(key) ?? 0; levels.set(key, pct); el.style.width = pct + '%';
  if (motion('graphiques') && Math.abs(from - pct) > .2) el.animate([{ width: from + '%' }, { width: pct + '%' }], { duration: 750, delay: hold(), easing: EASE, fill: 'backwards' });
  return el;
}
/* Repère : glisse de son ancienne position à la nouvelle. */
export function glide(el, key, at) {
  const from = levels.get(key); levels.set(key, at); el.style.left = at + '%';
  if (from != null && from !== at && motion('graphiques')) el.animate([{ left: from + '%' }, { left: at + '%' }], { duration: 420, easing: EASE });
  return el;
}
/* Barres : poussent depuis la base, l'une après l'autre. */
export function growBars(key, list) {
  const old = levels.get(key); levels.set(key, list.map(b => b.size));
  if (!motion('graphiques')) return;
  list.forEach(({ el, size, neg }, i) => {
    const from = old?.length === list.length ? old[i] : 0; if (!size || Math.abs(from - size) < .3) return;
    el.style.transformOrigin = neg ? 'top' : 'bottom';
    el.animate([{ transform: `scaleY(${from / size})` }, { transform: 'none' }], { duration: 620, delay: hold() + (old ? 0 : Math.min(i * 16, 420)), easing: EASE, fill: 'backwards' });
  });
}

/* ---- Listes : chaque élément marqué data-k glisse de son ancienne place à la nouvelle ----
   const joue = track(zone); … on redessine … joue(); */
export function track(root) {
  if (!motion('listes') || document.hidden) return () => {};
  const was = new Map(), near = r => r.bottom > -300 && r.top < innerHeight + 300;
  for (const e of root.querySelectorAll('[data-k]')) { const r = e.getBoundingClientRect(); if (near(r)) was.set(e.dataset.k, r); }
  return () => {
    if (!was.size) return;
    let fresh = 0;
    const next = [...root.querySelectorAll('[data-k]')].map(e => [e, e.getBoundingClientRect()]).filter(([, r]) => near(r) && r.width);
    for (const [e, r] of next) {
      const o = was.get(e.dataset.k);
      if (!o) { e.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: Math.min(fresh++ * 18, 200), easing: EASE, fill: 'backwards' }); continue; }
      const dx = o.left - r.left, dy = o.top - r.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 400, easing: EASE });
    }
  };
}
/* Le fond du bouton actif glisse depuis l'ancien. */
export function slidePill(to, from) {
  if (!motion('onglets') || !to || !from?.width) return;
  const r = to.getBoundingClientRect(); if (!r.width || Math.abs(from.top - r.top) > 600) return;
  to.animate([{ transform: `translate(${from.left - r.left}px, ${from.top - r.top}px) scale(${from.width / r.width}, ${from.height / r.height})` }, { transform: 'none' }], { duration: 340, easing: EASE, pseudoElement: '::before' });
}
