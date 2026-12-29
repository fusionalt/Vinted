/* Graphiques en HTML : barres verticales, classements, règle de prix. Une seule couleur, valeur au survol. */
import { h, eurs } from '../core/util.js';
import { fill, glide, growBars } from './motion.js';

const tip = h('div#tip', { role: 'status', hidden: true });
export function hint(el, text) {
  const show = () => {
    if (!tip.isConnected) document.body.append(tip);
    (el.closest('dialog') || document.body).append(tip);
    tip.textContent = typeof text === 'function' ? text() : text; tip.hidden = false;
    const r = el.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, r.left + r.width / 2 - tip.offsetWidth / 2)) + 'px';
    tip.style.top = Math.max(8, r.top - tip.offsetHeight - 8) + 'px';
  };
  const hide = () => { tip.hidden = true; };
  el.addEventListener('pointerenter', show); el.addEventListener('pointerleave', hide);
  el.addEventListener('focus', show); el.addEventListener('blur', hide);
  return el;
}
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true, capture: true });

/* items : [{label, tick, value, future, now}] */
export function bars(items, format = eurs, { cls = '', target, targetText, name = 'Détail' } = {}) {
  const top = Math.max(1, target || 0, ...items.map(b => b.value)), low = Math.min(0, ...items.map(b => b.value)), span = top - low;
  const zero = -low / span * 100, grow = [];
  const plot = h('div.bars-plot', items.map(b => {
    const size = Math.abs(b.value) / span * 100;
    const body = h('i', { style: { bottom: (b.value < 0 ? zero - size : zero) + '%', height: b.value ? 'max(3px,' + size + '%)' : '3px' } }); grow.push({ el: body, size, neg: b.value < 0 });
    const col = h('div.bar', { class: [b.now && 'now', b.future && 'future', b.value < 0 && 'neg'].filter(Boolean).join(' '), tabindex: b.future ? null : 0, role: 'img', 'aria-label': b.label + ' : ' + format(b.value) }, body);
    if (!b.future) hint(col, b.label + ' : ' + format(b.value) + (b.more ? ', ' + b.more : ''));
    return col;
  }), target > 0 && h('div.bars-target', { style: { bottom: zero + target / span * 100 + '%' } }, h('span', targetText)));
  growBars('bars:' + name, grow);
  return h('div.bars', { class: cls, role: 'group', 'aria-label': name }, plot, h('div.bars-ticks', { 'aria-hidden': 'true' }, items.map(b => h('span', { class: b.now && 'now' }, b.tick))));
}
/* rows : [{k, v, text, onclick}] */
export function ranking(rows) {
  const top = Math.max(1, ...rows.map(r => Math.abs(r.v)));
  return h('ol.ranking', rows.map(r => h('li', { class: r.v < 0 && 'neg' }, r.onclick ? h('button', { type: 'button', onclick: r.onclick }, r.k) : h('span', r.k), h('b', r.text), fill(h('i'), 'rank:' + r.k, Math.max(1, Math.abs(r.v) / top * 100)))));
}
/* Règle de prix du verdict : zones « acheter / négocier / passer », ventes passées en points. */
export function priceRule({ zones, dots = [], marks = [], max }) {
  const at = v => Math.max(0, Math.min(100, v / max * 100)), x = v => at(v) + '%';
  return h('div.rule', h('div.rule-zones', zones.map(z => h('span', { class: z.cls, style: { left: x(z.from), width: `calc(${x(z.to)} - ${x(z.from)})` } }, h('em', z.text)))),
    dots.length > 0 && h('div.rule-dots', { role: 'img', 'aria-label': dots.length + ' ventes passées' }, dots.map(v => hint(h('i', { style: { left: x(v) } }), 'Vendu ' + eurs(v)))),
    marks.map((m, i) => glide(h('div.rule-mark', { class: [m.cls, m.at / max > .7 && 'flip'].filter(Boolean).join(' ') }, h('b', m.text)), 'mark:' + i, at(m.at))),
    h('div.rule-ends', h('span', '0 €'), h('span', eurs(Math.round(max)))));
}
