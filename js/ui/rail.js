/* Le portant : les articles en vente, accrochés du plus récent au plus ancien,
   avec des disques séparateurs comme en magasin. À droite du disque « dort », il faut agir. */
import { h, eurs, plural } from '../core/util.js';
import { age, gain, name } from '../core/model.js';
import { garment } from './icons.js';
import { firstTime, hold, motion } from './motion.js';
import { hint } from './charts.js';

export function rail(items, { dorm, open, more, add }) {
  const list = items.map(a => ({ a, d: age(a) })).sort((x, y) => x.d - y.d || y.a.id - x.a.id), MAX = 48;
  const shown = list.length > MAX ? [...list.slice(0, MAX / 2), ...list.slice(-MAX / 2)] : list;
  const steps = [7, 15].filter(s => s < dorm).map(s => [s, s + ' j']).concat([[dorm, dorm + ' j']]);
  const track = h('div.rail-track', { tabindex: 0, role: 'list', 'aria-label': 'Articles en vente, du plus récent au plus ancien' });
  let at = 0;
  const disc = ([days, text]) => h('div.disc', { class: days === dorm && 'dorm', role: 'presentation' }, h('span', text));
  shown.forEach(({ a, d }, i) => {
    let pass = null;
    while (at < steps.length && d >= steps[at][0]) pass = steps[at++];
    if (pass) track.append(disc(pass));
    if (list.length > MAX && i === MAX / 2) track.append(h('button.rail-more', { type: 'button', onclick: more }, '+' + (list.length - MAX)));
    const tag = h('button.hang', { type: 'button', role: 'listitem', class: [d >= dorm && 'dorm', a.statut === 'Réservé' && 'held'].filter(Boolean).join(' '), onclick: () => open(a.id),
      'aria-label': name(a) + ', ' + eurs(a.prix) + ', en vente depuis ' + plural(d, 'jour') },
      h('span.hang-card', a.photos?.[0] ? h('img', { src: a.photos[0], alt: '', loading: 'lazy' }) : h('span.hang-ph', { html: garment(a) }), h('b', a.majVinted?.avant > a.prix && h('s', eurs(a.majVinted.avant)), eurs(a.prix)), a.statut === 'Réservé' && h('em', 'Réservé')));
    tag.dataset.k = 'h' + a.id;
    hint(tag, () => name(a) + '. ' + (d ? plural(d, 'jour') + ' en vente' : 'Mis en vente aujourd’hui') + ', ' + (gain(a) >= 0 ? '+' : '−') + eurs(Math.abs(gain(a))) + ' à la clé');
    track.append(tag);
  });
  if (!list.length) for (let i = 0; i < 5; i++) track.append(h('button.hang.ghost', { type: 'button', onclick: add, tabindex: i ? -1 : 0, 'aria-label': 'Ajouter un article' }, h('span.hang-card', i === 0 && '+')));
  const root = h('div.rail', track);
  sway(track);
  /* À l'ouverture de l'accueil, les étiquettes arrivent le long de la barre et se calment. */
  if (firstTime('portant') && motion('portant')) [...track.children].slice(0, 16).forEach((el, i) => {
    const time = { duration: 1050, delay: hold() + i * 42, easing: 'ease-out', fill: 'backwards' };
    el.animate(el.classList.contains('hang') ? [{ transform: 'translateX(140px) rotate(-10deg)', opacity: 0 }, { transform: 'translateX(0) rotate(7deg)', opacity: 1, offset: .5 }, { transform: 'rotate(-4deg)', offset: .7 }, { transform: 'rotate(1.6deg)', offset: .87 }, { transform: 'none' }] : [{ transform: 'translateX(140px)', opacity: 0 }, { transform: 'none', opacity: 1, offset: .5 }, { transform: 'none' }], time);
  });
  return root;
}

/* Petit pendule amorti : la vitesse du pointeur pousse les étiquettes proches, puis tout s'arrête. */
function sway(track) {
  const state = new Map(); let frame = 0, lastX = null, lastT = 0;
  const step = () => {
    frame = 0;
    for (const [tag, p] of state) {
      p.v += -p.a * .05; p.v *= .93; p.a += p.v;
      if (Math.abs(p.a) < .06 && Math.abs(p.v) < .06) { tag.style.removeProperty('--a'); state.delete(tag); } else tag.style.setProperty('--a', p.a.toFixed(2) + 'deg');
    }
    if (state.size && track.isConnected) frame = requestAnimationFrame(step);
  };
  const push = (x, speed) => {
    for (const tag of track.querySelectorAll('.hang')) {
      const r = tag.getBoundingClientRect(), near = 1 - Math.abs(r.left + r.width / 2 - x) / 80; if (near <= 0) continue;
      const p = state.get(tag) || { a: 0, v: 0 }; p.v = Math.max(-2.6, Math.min(2.6, p.v - speed * near)); state.set(tag, p);
    }
    if (state.size) frame ||= requestAnimationFrame(step);
  };
  track.addEventListener('pointermove', e => {
    if (!motion('portant')) return;
    if (lastX !== null && e.timeStamp - lastT < 120) push(e.clientX, (e.clientX - lastX) * .06);
    lastX = e.clientX; lastT = e.timeStamp;
  }, { passive: true });
  let left = 0;
  track.addEventListener('scroll', () => { if (!motion('portant')) return; const d = track.scrollLeft - left; left = track.scrollLeft; for (const tag of track.querySelectorAll('.hang')) { const p = state.get(tag) || { a: 0, v: 0 }; p.v = Math.max(-2, Math.min(2, p.v + d * .02)); state.set(tag, p); } if (state.size) frame ||= requestAnimationFrame(step); }, { passive: true });
}
