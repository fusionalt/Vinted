/* Le film du mois : quelques écrans que l'on fait avancer au doigt, et une image à garder. */
import { S, stock } from '../core/store.js';
import { cost, gain, monthStory, name, onlineSince } from '../core/model.js';
import { DAY, MONTHS, download, eurs, fmtDay, h, plural, signed, up } from '../core/util.js';
import { btn, figure, icon, sheet, thumb, toast } from '../ui/ui.js';
import { motion } from '../ui/motion.js';

const DE = m => (/^[aâeéèioôuy]/i.test(MONTHS[m]) ? 'd’' : 'de ') + MONTHS[m];
/* Le mois à raconter : le dernier terminé s'il a des ventes, sinon celui en cours. */
export function monthReady(now = new Date()) {
  const p = new Date(now.getFullYear(), now.getMonth() - 1, 1), y = p.getFullYear(), m = p.getMonth();
  return monthStory(stock(), y, m).V.length >= 3 ? { y, m, label: MONTHS[m], de: DE(m) } : null;
}
export function openRetro(y, m) {
  if (y == null) { const r = monthReady(), n = new Date(); y = r ? r.y : n.getFullYear(); m = r ? r.m : n.getMonth(); }
  const s = monthStory(stock(), y, m); if (!s.V.length) return toast('Pas encore de vente en ' + MONTHS[m] + '.');
  const days = a => Math.round((a.vente - onlineSince(a)) / DAY), diff = s.b - s.before, slides = [
    ['cobalt', () => [h('p', up(s.label) + ' ' + y), h('div.r-big', figure('retro' + y + m, s.b, signed)), h('p', 'de bénéfice' + (S.member ? ' pour ' + S.member : '') + '.')]],
    ['paper', () => [h('div.r-big', String(s.V.length)), h('p', s.V.length > 1 ? 'articles vendus, ' + eurs(s.ca) + ' encaissés.' : 'article vendu, ' + eurs(s.ca) + ' encaissés.'), h('div.r-wall', s.V.slice(0, 24).map((a, i) => { const t = thumb(a); t.style.setProperty('--i', i); return t; }))]],
    s.sale && gain(s.sale) > 0 && ['kraft', () => [h('p', 'Ta meilleure vente'), h('div.r-tag', thumb(s.sale, 'cover'), h('b', eurs(s.sale.vendu))), h('h3', name(s.sale)), h('p', eurs(cost(s.sale)) + ' de coût, ' + signed(gain(s.sale)) + ' dans la poche.')]],
    s.brand && s.brand.b > 0 && ['yellow', () => [h('p', 'La marque qui a payé'), h('div.r-word', { style: { '--len': Math.max(6, s.brand.k.length) } }, s.brand.k), h('p', signed(s.brand.b) + ' en ' + plural(s.brand.n, 'vente') + '.' + (s.source && s.source.b > 0 ? ' Côté achats, c’est ' + s.source.k + ' qui rapporte le plus : ' + signed(s.source.b) + '.' : ''))]],
    s.fast && ['ink', () => [h('p', 'Le plus rapide'), h('div.r-big', days(s.fast) < 1 ? '1 jour' : plural(days(s.fast), 'jour')), h('p', 'pour vendre ' + name(s.fast) + '.'), s.day && s.day.n > 1 && h('p', 'Ton jour record : le ' + fmtDay(s.day.t, { weekday: 'long', day: 'numeric' }) + ', avec ' + plural(s.day.n, 'vente') + '.')]],
    ['cobalt', () => [h('p', s.hadBefore ? 'Par rapport à ' + MONTHS[(m + 11) % 12] : 'Et la suite'), h('div.r-big', s.hadBefore ? signed(diff) || '0 €' : up(MONTHS[(m + 1) % 12])), h('p', !s.hadBefore ? 'Le compteur repart. À toi de jouer.' : diff > 0 ? 'Tu progresses. Continue comme ça.' : diff < 0 ? 'Un mois plus calme. Le stock est là pour rebondir.' : 'Aussi bien que le mois d’avant.'), h('div.row', btn('Garder l’image', () => picture(s), 'r-save', 'down2'))]]
  ].filter(Boolean);
  let at = 0;
  sheet({ title: 'Le mois ' + DE(m), cls: 'retro', render(body, api) {
    const bars = h('div.r-steps', slides.map(() => h('i'))), page = h('div.r-page');
    const show = i => {
      if (i >= slides.length) return api.close(); at = Math.max(0, i); const [ink, make] = slides[at];
      page.replaceChildren(h('div.r-in', make())); api.el.dataset.ink = ink; [...bars.children].forEach((b, k) => b.classList.toggle('on', k <= at));
      if (motion('graphiques')) [...page.firstChild.children].forEach((c, k) => c.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 60 + k * 90, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }));
    };
    body.append(bars, page, h('nav.r-nav', { 'aria-label': 'Écrans' }, h('button', { type: 'button', 'aria-label': 'Écran précédent', onclick: () => show(at - 1) }, icon('left')), h('button', { type: 'button', 'aria-label': 'Écran suivant', data: { focus: '' }, onclick: () => show(at + 1) }, icon('right'))));
    page.addEventListener('click', e => { if (!e.target.closest('button')) { const r = page.getBoundingClientRect(); show(at + (e.clientX - r.left < r.width * .3 ? -1 : 1)); } });
    api.el.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1); } if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1); } });
    show(0);
  } });
}
/* Image verticale 1080 × 1350, dessinée sur l'appareil. */
async function picture(s) {
  const W = 1080, H = 1350, c = h('canvas', { width: W, height: H }); c.width = W; c.height = H; const g = c.getContext('2d'), logo = new Image(); logo.src = 'assets/juga-wordmark-white.png';
  try { await Promise.all([logo.decode(), document.fonts.load('800 100px Archivo'), document.fonts.load('600 40px Archivo')]); } catch { /* police ou logo absents : on dessine quand même */ }
  g.fillStyle = '#1546d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; if (logo.naturalWidth) g.drawImage(logo, 80, 84, 300, 300 * logo.naturalHeight / logo.naturalWidth);
  const font = (size, weight, wide) => { g.font = weight + ' ' + size + 'px Archivo, sans-serif'; if ('fontStretch' in g) { g.fontStretch = 'normal'; if (wide) g.fontStretch = 'expanded'; } };
  const text = (t, x, y, size, weight = 600, wide = false) => { font(size, weight, wide); g.fillText(t, x, y); return g.measureText(t).width; };
  text(up(s.label) + ' ' + s.year, 80, 330, 52); let size = 260; while (font(size, 800, true), g.measureText(signed(s.b)).width > W - 170 && size > 90) size -= 10;
  text(signed(s.b), 72, 330 + size * 1.05, size, 800, true); text('de bénéfice', 80, 330 + size * 1.05 + 74, 52);
  g.fillStyle = '#dfe7ff'; g.fillRect(0, 800, W, 14);
  s.V.slice().sort((a, b) => gain(b) - gain(a)).slice(0, 5).forEach((a, i) => { const x = 80 + i * 188, w = 168; g.strokeStyle = '#dfe7ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + w / 2, 812); g.lineTo(x + w / 2, 880); g.stroke(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 34, 866); g.lineTo(x + w - 34, 866); g.lineTo(x + w, 896); g.lineTo(x + w, 1040); g.lineTo(x, 1040); g.lineTo(x, 896); g.fill(); g.fillStyle = '#1546d8'; g.beginPath(); g.arc(x + w / 2, 884, 8, 0, 7); g.fill(); g.fillStyle = '#0a1a45'; g.textAlign = 'center'; text(eurs(a.vendu), x + w / 2, 972, 46, 800); font(24, 600, false); let b = a.marque || a.nom; while (b.length > 3 && g.measureText(b).width > w - 16) b = b.slice(0, -2).trimEnd() + '…'; g.fillText(b, x + w / 2, 1012); g.textAlign = 'left'; });
  g.fillStyle = '#fff'; text(plural(s.V.length, 'vente') + ', ' + eurs(s.ca) + ' encaissés', 80, 1160, 48, 700); if (s.brand?.b > 0) text('Meilleure marque : ' + s.brand.k, 80, 1226, 40);
  const blob = await new Promise(ok => c.toBlob(ok, 'image/png')), file = 'juga-' + s.label + '-' + s.year + '.png', f = new File([blob], file, { type: 'image/png' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  download(file, blob, 'image/png'); toast('Image enregistrée');
}
