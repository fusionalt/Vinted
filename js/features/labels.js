/* Étiquettes de rangement avec QR, au format des petites imprimantes thermiques. */
import { S } from '../core/store.js';
import { name, parcel, placeKey, places, size } from '../core/model.js';
import { fmtDay, h, loadScript, local, plural } from '../core/util.js';
import { btn, empty, field, input, select, sheet, toast } from '../ui/ui.js';
export const FORMATS = { '50x30': [50, 30, '50 × 30 mm'], '40x30': [40, 30, '40 × 30 mm'], '62x29': [62, 29, '62 × 29 mm (Brother)'], '57x32': [57, 32, '57 × 32 mm (ticket)'], a4: [50, 30, 'Feuille A4, 27 étiquettes'] };
/* Imprime un contenu sans ouvrir de fenêtre (marche aussi dans l'app installée). */
export function printPage(html, css) {
  document.getElementById('print')?.remove(); document.getElementById('print-css')?.remove();
  document.body.append(h('div#print', { html })); document.head.append(h('style#print-css', css));
  const end = () => { document.getElementById('print')?.remove(); document.getElementById('print-css')?.remove(); };
  addEventListener('afterprint', end, { once: true }); setTimeout(() => print(), 60);
}
const link = loc => location.origin + location.pathname + '#rangement=' + encodeURIComponent(loc);
const qr = text => { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return h('span', { html: `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path d="${d}"/></svg>` }).firstChild; };
export function labelNode(loc, format) {
  const [w, hh] = FORMATS[format], n = loc.length, pt = (n <= 6 ? 17 : n <= 10 ? 14 : n <= 16 ? 11 : n <= 24 ? 9 : 7.5) * (w < 45 ? .82 : w > 55 ? 1.12 : 1);
  return h('div.tag-print', { style: { width: w + 'mm', height: hh + 'mm' } }, qr(link(loc)), h('div', h('b', { style: { fontSize: pt + 'pt' } }, loc), h('small', 'Juga')));
}
export function labelSheet(only) {
  const all = places(S.articles).map(p => ({ loc: p.loc, n: p.items.length })), picked = new Map(all.filter(p => !only || placeKey(p.loc) === placeKey(only)).map(p => [p.loc, 1])); let format = local.get('juga-label-format', '50x30'); if (!FORMATS[format]) format = '50x30';
  sheet({ title: 'Étiquettes de rangement', wide: true, async render(body, api) {
    const view = h('div.tag-view'), list = h('ul.tag-list'), extra = input({ placeholder: 'Sac 12', maxLength: 40 }), pr = () => { try { const first = [...picked.keys()][0]; view.replaceChildren(first ? labelNode(first, format) : h('p.note', 'Coche au moins un rangement.')); } catch { view.replaceChildren(h('p.note', 'Aperçu indisponible hors connexion.')); } };
    const draw = () => { list.replaceChildren(...all.map(p => h('li', h('label', h('input', { type: 'checkbox', checked: picked.has(p.loc), onchange: e => { e.target.checked ? picked.set(p.loc, 1) : picked.delete(p.loc); draw(); } }), h('span', h('b', p.loc), h('small', plural(p.n, 'article')))), picked.has(p.loc) && h('input', { type: 'number', min: 1, max: 20, value: picked.get(p.loc), 'aria-label': 'Copies pour ' + p.loc, onchange: e => picked.set(p.loc, Math.max(1, Math.min(20, e.target.valueAsNumber || 1))) })))); if (!all.length) list.replaceChildren(h('li', empty('Aucun rangement', 'Donne un nom à un sac ou une boîte ci-dessous.'))); pr(); };
    body.append(h('p.note', 'Scanne le QR avec ton téléphone : Juga montre ce qu’il y a dans le sac.'), h('div.tag-two', h('div', list, h('form.row', { onsubmit: e => { e.preventDefault(); const v = extra.value.trim(); if (!v) return; if (!all.some(p => placeKey(p.loc) === placeKey(v))) all.push({ loc: v, n: 0 }); picked.set(all.find(p => placeKey(p.loc) === placeKey(v)).loc, 1); extra.value = ''; draw(); } }, extra, h('button.btn', { type: 'submit' }, h('span', 'Ajouter')))),
      h('div', field('Taille du rouleau', select(Object.entries(FORMATS).map(([k, f]) => [k, f[2]]), format, { onchange: e => { format = e.target.value; local.set('juga-label-format', format); pr(); } })), view, h('p.note', 'Dans la fenêtre d’impression : marges « Aucune », échelle 100 %.'))));
    draw(); try { await loadScript('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js'); } catch { toast('Les QR ont besoin d’internet la première fois.'); } pr();
  }, foot: api => [btn('Fermer', () => api.close(), 'ghost'), btn('Imprimer', () => {
    if (!window.qrcode) return toast('Connecte-toi à internet pour créer les QR.'); if (!picked.size) return toast('Coche au moins un rangement.');
    const [w, hh] = FORMATS[format], html = [...picked].flatMap(([loc, n]) => Array(n).fill(labelNode(loc, format).outerHTML)).join('');
    printPage(format === 'a4' ? '<div class="tag-a4">' + html + '</div>' : html, format === 'a4' ? '@page{size:A4;margin:8mm}' : `@page{size:${w}mm ${hh}mm;margin:0}.tag-print{break-after:page}.tag-print:last-child{break-after:auto}`);
  }, 'main', 'print')] });
}
/* Étiquette d'un colis fermé : savoir à qui il est et quand le déposer, sans le rouvrir. */
export function printParcel(a) {
  let f = local.get('juga-label-format', '50x30'); if (!FORMATS[f] || f === 'a4') f = '50x30';
  const [w, hh] = FORMATS[f], who = a.envoi?.acheteur || name(a), p = parcel(a, S.bud);
  const node = h('div.tag-print.tag-parcel', { style: { width: w + 'mm', height: hh + 'mm' } }, h('div', h('b', { style: { fontSize: (who.length > 18 ? 11 : who.length > 11 ? 14 : 18) + 'pt' } }, who),
    a.envoi?.acheteur && h('span', name(a)), h('span', [size(a), a.couleur?.toLowerCase()].filter(Boolean).join(', ')), h('strong', 'À déposer avant ' + fmtDay(p.due, { weekday: 'short', day: 'numeric', month: 'short' }))));
  printPage(node.outerHTML, `@page{size:${w}mm ${hh}mm;margin:0}`);
}
