/* Icônes au trait (24 × 24) et silhouettes de vêtements pour les articles sans photo. */
import { h } from '../core/util.js';
const P = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  stock: 'M12 7a2 2 0 1 1 2-2M12 7v2l9 6.5c1 .8.5 2.5-.9 2.5H3.900c-1.400 0-1.900-1.700-.900-2.500L12 9',
  box: 'M3 8l9-5 9 5v9l-9 5-9-5zM3 8l9 5 9-5M12 13v9M7.500 5.500l9 5',
  buy: 'M6 8h12l1.500 12h-15zM9 8V7a3 3 0 0 1 6 0v1M9 14l2 2 4-4',
  money: 'M3 7h18v12H3zM3 11h18M7 15h3',
  team: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.500 2.800-6 6.500-6s6.500 2.500 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.200M18 14.500c2.100.800 3.500 2.900 3.500 5.500',
  gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l5 5',
  menu: 'M4 7h16M4 12h16M4 17h16', more: 'M4.500 12h1M11.500 12h1M18.500 12h1',
  left: 'M14.500 5l-7 7 7 7', right: 'M9.500 5l7 7-7 7', down: 'M5 9.500l7 7 7-7',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M7 12h10',
  spark: 'M12 3c.800 5 3.500 8 9 9-5.500 1-8.200 4-9 9-.800-5-3.500-8-9-9 5.500-1 8.200-4 9-9z',
  edit: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5',
  tag: 'M3 12V4h8l10 10-8 7zM7.500 8.500h.010', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2',
  send: 'M4 12l16-8-5 16-3.500-6.500zM11.500 13.500L20 4', clip: 'M19 11l-7.500 7.500a4.500 4.500 0 0 1-6.400-6.400L13 4.300a3 3 0 0 1 4.200 4.200l-7.700 7.700a1.500 1.500 0 0 1-2.100-2.100L14 7.500',
  filter: 'M4 6h16M7 12h10M10 18h4', grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.010M4.500 12h.010M4.500 18h.010',
  mic: 'M12 15a3.500 3.500 0 0 0 3.500-3.500v-5a3.500 3.500 0 0 0-7 0v5A3.500 3.500 0 0 0 12 15zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3',
  print: 'M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z', down2: 'M12 4v11M7 10.500l5 5 5-5M4 20h16', bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15zM10 21h4',
  undo: 'M8 5L4 9l4 4M4 9h10a6 6 0 0 1 0 12h-4', user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21c0-4 3.300-7 7.500-7s7.500 3 7.500 7', link: 'M14 4h6v6M20 4l-9 9M18 14v6H4V6h6'
};
export function icon(name, cls = '') {
  return h('span.i', { class: cls, 'aria-hidden': 'true', html: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="${P[name] || P.tag}"/></svg>` });
}
/* Silhouettes : [mots reconnus dans le nom, contour, détails]. */
const TEE = 'M22 11c3 5 17 5 20 0l14 7-6 13-7-3v26H21V28l-7 3-6-13z', LONG = 'M23 11c3 5 15 5 18 0l9 5 7 34-8 2-6-22v24H21V30l-6 22-8-2 7-34z';
const SHAPES = [
  [/jean|pantalon|chino|jogging|legging|cargo/, 'M20 9h24l5 46H37l-5-29-5 29H15z', 'M20 15h24M32 15v9'], [/short|bermuda/, 'M18 16h28l6 30H36l-4-13-4 13H12z', 'M18 22h28'], [/robe/, 'M24 9l4 7h8l4-7 3 3-4 16 11 27H14l11-27-4-16z', 'M25 28h14'], [/jupe/, 'M21 16h22l9 34H12z', 'M21 22h22'],
  [/polo/, TEE, 'M23 12l6 8 3-4 3 4 6-8M32 17v11'], [/chemise|surchemise|blouse/, LONG, 'M24 12l5 7 3-4 3 4 5-7M32 16v38M32 24h.010M32 33h.010M32 42h.010'], [/doudoune|parka|anorak|k-way/, LONG, 'M32 16v38M21 27h22M21 36h22M21 45h22'], [/veste|blouson|manteau|blazer|trench|coupe.vent|polaire/, LONG, 'M32 16v38M25 13l7 9 7-9M24 40h5M35 40h5'], [/capuche|hoodie/, 'M22 14c0-8 20-8 20 0l8 3 7 33-8 2-6-22v24H21V30l-6 22-8-2 7-33z', 'M24 15c2 8 14 8 16 0M25 42h14v8H25z'], [/pull|sweat|gilet|maille|cardigan/, LONG, 'M23 13c3 7 15 7 18 0M21 49h22'],
  [/casquette|bob|chapeau|bonnet/, 'M12 42c0-28 40-28 40 0l6 6c-14 5-38 5-52 0z', 'M12 42c12 4 28 4 40 0'], [/sac|sacoche|pochette/, 'M10 25h44l4 29H6z', 'M22 25c0-17 20-17 20 0'], [/ceinture/, 'M4 26h56v12H4z', 'M14 23h12v18H14z'], [/montre/, 'M24 6h16l2 14v24l-2 14H24l-2-14V20z', 'M32 25v8l5 3'], [/lunettes/, 'M6 26h20v14H10zM38 26h20l-4 14H38z', 'M26 30h12']];
const BY_CAT = { 'Vêtements': [TEE, ''], 'Chaussures': ['M6 24c8 5 13 2 17-3 6 9 15 13 28 15 7 1 8 5 7 11H6z', 'M6 41h52M29 28l4-4M35 32l3-4'], 'Électronique': ['M20 8h24v48H20z', 'M29 50h6'], 'Accessoires': ['M10 25h44l4 29H6z', 'M22 25c0-17 20-17 20 0'], 'Autres': ['M8 22l24-12 24 12v24L32 58 8 46z', 'M8 22l24 12 24-12M32 34v24'] };
/* La silhouette prend la couleur notée sur la fiche. */
const DYES = [[/marine|navy/, '#22386f'], [/bleu/, '#3f74d9'], [/noir/, '#2b3040'], [/blanc/, '#ffffff'], [/ecru|creme|ivoire|beige/, '#e7d9bd'], [/gris|argent/, '#9aa3b5'], [/bordeaux|prune/, '#7d2742'], [/rouge/, '#cc3a35'], [/rose/, '#e79ab4'], [/kaki|olive/, '#74794a'], [/vert/, '#3b7d5b'], [/marron|camel|cognac/, '#8f5d35'], [/jaune|moutarde|dore/, '#e3b53c'], [/orange/, '#e07b35'], [/violet|lilas/, '#7b5bb5'], [/turquoise/, '#38a3a5']];
const plain = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function garment(a) {
  const n = plain(a.nom), hit = SHAPES.find(x => x[0].test(n)), [body, lines] = hit ? hit.slice(1) : BY_CAT[a.cat] || BY_CAT.Autres, dye = DYES.find(x => x[0].test(plain(a.couleur)))?.[1];
  return `<svg viewBox="0 0 64 64" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round" class="${dye ? 'dyed' : ''}"${dye ? ` style="--dye:${dye}"` : ''}><path class="g" d="${body}"/><path class="l" d="${lines}"/></svg>`;
}
/* Le carton se ferme, reçoit son bordereau, puis son tampon, au fil des étapes du colis. */
let boxed = {};
export function boxArt(e, a) {
  const was = boxed.id === a.id ? boxed.at : e, now = k => e[k] && !was[k] ? ' just' : ''; boxed = { id: a.id, at: { ...e } };
  const art = garment(a).replace('<svg ', '<svg x="38" y="' + (e.emballe ? 30 : 4) + '" width="64" height="64" ');
  return h('div.box-art', { 'aria-hidden': 'true', html: `<svg viewBox="0 0 140 124">
    ${e.emballe ? '' : `<path class="k2" d="M14 50 4 32h50l10 18z"/><path class="k2" d="M126 50l10-18H86L76 50z"/><g>${art}</g>`}
    <path class="k1" d="M14 50h112v66a4 4 0 0 1-4 4H18a4 4 0 0 1-4-4z"/>
    ${e.emballe ? `<g class="lid${now('emballe')}"><path class="k2" d="M14 50l12-16h88l12 16z"/><path class="tape" d="M62 34h16l3 16v18H59V50z"/></g>` : ''}
    ${e.bordereau ? `<g class="slip${now('bordereau')}"><path fill="#fff" d="M24 76h48v32H24z"/><path stroke="#0a1a45" stroke-width="2.500" d="M29 82h24M29 88h16"/><path stroke="#0a1a45" stroke-width="2" d="M30 95v8M34 95v8M37 95v8M42 95v8M45 95v8M50 95v8M54 95v8M57 95v8M62 95v8M66 95v8"/></g>` : ''}
    ${e.depose && !e.livre ? `<g class="mark${now('depose')}"><rect x="80" y="80" width="40" height="22" rx="3" fill="none" stroke="#1546d8" stroke-width="2.500"/><path d="M87 91h20M101 85l6 6-6 6" fill="none" stroke="#1546d8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>` : ''}
    ${e.livre ? `<g class="mark${now('livre')}"><circle cx="101" cy="90" r="17" fill="#0b7a53"/><path d="M93 90l6 6 11-12" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>` : ''}</svg>` });
}
/* Cintre vide, pour les listes sans contenu. */
export const hanger = () => h('div.hanger', { 'aria-hidden': 'true', html: '<svg viewBox="0 0 96 60" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M48 24v-6a7 7 0 1 0-7-7M48 24l38 24c4 3 2 8-3 8H13c-5 0-7-5-3-8z"/></svg>' });
