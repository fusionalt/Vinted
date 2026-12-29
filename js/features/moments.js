/* Deux moments plein écran, courts et qu'un geste suffit à passer : la vente et l'objectif du mois. */
import { eurs, h, signed } from '../core/util.js';
import { gain, name } from '../core/model.js';
import { thumb } from '../ui/ui.js';
import { buzz, motion } from '../ui/motion.js';

/* Au-dessus de tout, y compris des feuilles ouvertes. Se ferme seul, au toucher ou au clavier. */
function stage(cls, ms, ...kids) {
  return new Promise(done => {
    const el = h('div.moment', { class: cls, popover: 'manual', role: 'status' }, kids); document.body.append(el);
    try { el.showPopover(); } catch { /* ancien navigateur */ }
    let over = false;
    const end = () => { if (over) return; over = true; clearTimeout(timer); removeEventListener('keydown', key, true); el.classList.add('bye'); setTimeout(() => { el.remove(); done(); }, 200); };
    const key = e => { e.preventDefault(); e.stopPropagation(); end(); };
    const timer = setTimeout(end, ms); el.addEventListener('pointerdown', end); addEventListener('keydown', key, true);
  });
}
export async function saleMoment(items) {
  if (!motion('vente') || document.hidden) return;
  const list = [items].flat(), a = list[0], total = list.reduce((t, x) => t + gain(x), 0), price = list.reduce((t, x) => t + x.vendu, 0);
  setTimeout(() => buzz([12, 40, 24]), 620);
  await stage('sale', 2100, h('div.m-rail'), h('div.m-tag', h('div.m-card', thumb(a, 'cover'), h('b', eurs(price)), h('small', list.length > 1 ? 'Lot de ' + list.length + ' articles' : name(a))), h('span.m-stamp', 'Vendu')),
    h('p.m-gain', h('strong', signed(total)), ' de bénéfice'));
}
export async function goalMoment(goal, done) {
  if (!motion('objectif') || document.hidden) return;
  const cv = h('canvas', { 'aria-hidden': 'true' });
  const wait = stage('goal-hit', 4200, cv, h('div', h('p', 'Objectif du mois atteint'), h('strong', eurs(done)), h('p', 'de bénéfice pour ' + eurs(goal) + ' visés. Bien joué.')));
  buzz([20, 60, 20, 60, 40]); rain(cv); await wait;
}
/* Étiquettes et disques de taille qui tombent une fois, puis plus rien. */
function rain(cv) {
  const k = Math.min(2, devicePixelRatio || 1), W = cv.width = innerWidth * k, H = cv.height = innerHeight * k, c = cv.getContext('2d'), t0 = performance.now(), inks = ['#ffffff', '#ffcf33', '#ead3b2', '#93afff'];
  const bits = Array.from({ length: Math.min(90, Math.round(innerWidth / 9)) }, (_, i) => ({ x: Math.random() * W, y: -Math.random() * H * .9 - 40, v: (.5 + Math.random() * .5) * H / 1500, a: Math.random() * 6, w: (Math.random() - .5) * .006, s: (9 + Math.random() * 11) * k, ink: inks[i % 4], disc: i % 5 === 0 }));
  const step = now => {
    const t = now - t0; if (t > 4200 || !cv.isConnected) return; c.clearRect(0, 0, W, H); c.globalAlpha = Math.min(1, Math.max(0, (4000 - t) / 700));
    for (const b of bits) {
      const y = b.y + b.v * t; if (y < -60 || y > H + 60) continue;
      c.save(); c.translate(b.x + Math.sin(t / 420 + b.a) * 14 * k, y); c.rotate(b.a + b.w * t); c.fillStyle = b.ink; c.beginPath(); const s = b.s;
      if (b.disc) c.arc(0, 0, s * .7, 0, 7); else { c.moveTo(-s * .35, -s); c.lineTo(s * .35, -s); c.lineTo(s * .65, -s * .65); c.lineTo(s * .65, s); c.lineTo(-s * .65, s); c.lineTo(-s * .65, -s * .65); c.closePath(); }
      c.moveTo(b.disc ? s * .28 : s * .13, b.disc ? 0 : -s * .68); c.arc(0, b.disc ? 0 : -s * .68, b.disc ? s * .28 : s * .13, 0, 7, true); c.fill('evenodd'); c.restore();
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
