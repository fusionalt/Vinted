/* Stock : chercher, trier, filtrer, agir sur un ou plusieurs articles. */
import { S, article, names, put, stock } from '../core/store.js';
import { CATS, ETATS, STATUTS, age, cost, gain, isSold, name, price, roi, rule, size, sum, placeKey } from '../core/model.js';
import { clean, eur, eurs, h, local, plural, signed, up } from '../core/util.js';
import { btn, empty, field, iconBtn, icon, menu, person, seg, select, sheet, status, thumb, toast } from '../ui/ui.js';
import { go } from '../core/router.js';
import { lower, offerSheet, openArticle, remove, sell, setStatus } from '../core/actions.js';
import { labelSheet } from '../features/labels.js';
import { buyLot, checkPlace, repliesSheet, sellLot } from '../features/tools.js';
import { track } from '../ui/motion.js';

const blank = () => ({ cat: '', etat: '', marque: '', lieu: '', source: '', only: '' });
const F = { q: '', statut: 'Actifs', sort: local.get('juga-stock-tri', 'recent'), view: local.get('juga-stock-vue-10', 'photos'), max: 60, ...blank() };
const picked = new Set(); let picking = false;
const SORTS = [['recent', 'Plus récents'], ['old', 'Plus anciens'], ['gain', 'Meilleur bénéfice'], ['up', 'Prix croissant'], ['down', 'Prix décroissant'], ['name', 'Nom']];
const ONLY = [['', 'Tous'], ['dort', 'Qui dorment'], ['photo', 'Sans photo'], ['lieu', 'Sans rangement'], ['perte', 'Vendus à perte']];

export const title = 'Stock';
export function enter(q) {
  picked.clear(); picking = false; F.max = 60;
  if (![...q.keys()].length) return;
  Object.assign(F, blank(), { q: '', statut: 'Actifs' });
  for (const k of ['statut', 'marque', 'cat', 'source', 'only', 'q']) if (q.has(k)) F[k] = q.get(k);
  if (q.has('lieu')) { F.lieu = q.get('lieu'); F.statut = 'Tous'; }
}
const passStatus = (a, s) => s === 'Tous' || (s === 'Actifs' ? !isSold(a) : a.statut === s);
function match(a) {
  const dorm = rule(S.bud, 'dorm');
  if (F.cat && a.cat !== F.cat || F.etat && a.etat !== F.etat || F.marque && clean(a.marque) !== clean(F.marque) || F.lieu && placeKey(a.location) !== placeKey(F.lieu) || F.source && a.source !== F.source) return false;
  if (F.only === 'dort' && !(a.statut === 'En vente' && age(a) >= dorm) || F.only === 'photo' && a.photos?.length || F.only === 'lieu' && a.location?.trim() || F.only === 'perte' && !(isSold(a) && gain(a) < 0)) return false;
  if (!F.q) return true;
  const hay = clean([name(a), a.cat, a.taille, a.couleur, a.source, a.location, a.details, a.member].join(' '));
  return clean(F.q).split(' ').every(w => hay.includes(w));
}
const when = a => a.vente || a.ajout;
const sorters = { recent: (a, b) => when(b) - when(a), old: (a, b) => when(a) - when(b), gain: (a, b) => gain(b) - gain(a), up: (a, b) => price(a) - price(b), down: (a, b) => price(b) - price(a), name: (a, b) => name(a).localeCompare(name(b), 'fr') };

export function render(root) {
  const base = stock().filter(match), count = s => base.filter(a => passStatus(a, s)).length;
  const list = base.filter(a => passStatus(a, F.statut)).sort(sorters[F.sort] || sorters.recent);
  for (const id of [...picked]) if (!article(id)) picked.delete(id);
  const again = () => { const play = track(root); root.replaceChildren(); render(root); play(); };
  const redraw = () => { const play = track(root); results.replaceWith(results = draw()); play(); };
  const active = ['cat', 'etat', 'marque', 'lieu', 'source', 'only'].filter(k => F[k]);
  const search = h('input', { type: 'search', value: F.q, placeholder: 'Nom, marque, taille, sac…', 'aria-label': 'Chercher dans le stock', oninput: e => { F.q = e.target.value; F.max = 60; redraw(); } });
  const set = (k, v) => { F[k] = v; F.max = 60; again(); };

  let results;
  const draw = () => {
    const rows = stock().filter(match).filter(a => passStatus(a, F.statut)).sort(sorters[F.sort] || sorters.recent);
    const box = h('div.stock-list');
    if (!rows.length) {
      box.append(stock().length ? empty('Aucun article ne correspond', 'Change de statut ou retire des filtres.', btn('Tout afficher', () => { Object.assign(F, blank(), { q: '', statut: 'Tous' }); again(); }))
        : empty('Ton stock est vide', 'Ajoute un premier article : une photo, un prix d’achat, un prix de vente.', btn('Ajouter un article', () => go('article'), 'main', 'plus')));
      return box;
    }
    const worth = rows.filter(a => !isSold(a)), V = rows.filter(isSold);
    box.append(h('p.stock-sum', h('b', plural(rows.length, 'article')), worth.length > 0 && ', ' + eurs(sum(worth, cost)) + ' investis, ' + eurs(sum(worth, a => a.prix)) + ' affichés', V.length > 0 && ', ' + signed(sum(V, gain)) + ' gagnés'),
      F.view === 'photos' ? h('div.racks', rows.slice(0, F.max).map(card)) : table(rows.slice(0, F.max)));
    if (rows.length > F.max) box.append(h('div.row.center', btn('Afficher la suite (' + (rows.length - F.max) + ')', () => { F.max += 60; results.replaceWith(results = draw()); })));
    return box;
  };
  const toggle = id => { picked.has(id) ? picked.delete(id) : picked.add(id); again(); };
  const press = a => picking ? toggle(a.id) : openArticle(a.id);
  const quick = a => iconBtn('more', 'Actions pour ' + name(a), e => menu(e.currentTarget, [!isSold(a) && ['check', 'Vendu', () => sell(a.id)], !isSold(a) && ['tag', 'Offre reçue', () => offerSheet(a.id)], !isSold(a) && ['send', 'Réponses prêtes', () => repliesSheet(a.id)], !isSold(a) && (a.statut === 'En vente' ? ['clock', 'Réserver', () => setStatus(a.id, 'Réservé')] : ['tag', 'Mettre en vente', () => setStatus(a.id, 'En vente')]),
    ['edit', 'Modifier', () => go('article/' + a.id)], ['copy', 'Dupliquer', () => go('article/copie-' + a.id)], ['list', 'Sélectionner', () => { picking = true; toggle(a.id); }], ['trash', 'Supprimer', () => remove(a.id), 'danger']]), 'quick');
  const dorm = rule(S.bud, 'dorm'), sleeps = a => a.statut === 'En vente' && age(a) >= dorm;
  const card = a => h('article.piece', { data: { k: 'a' + a.id }, class: [picked.has(a.id) && 'picked', isSold(a) && 'gone'].filter(Boolean).join(' ') },
    h('button.piece-hit', { type: 'button', onclick: () => press(a), 'aria-pressed': picking ? String(picked.has(a.id)) : null, 'aria-label': name(a) + ', ' + eurs(price(a)) },
      thumb(a, 'cover'), picking && h('span.pick', picked.has(a.id) && icon('check')), h('span.piece-st', status(a), sleeps(a) && h('span.sticker', age(a) + ' j')),
      h('span.piece-txt', h('b', name(a)), h('small', [size(a) && up(size(a)), a.couleur?.toLowerCase(), a.location].filter(Boolean).join(', ') || a.cat)),
      h('span.piece-num', h('b', eurs(price(a)), !isSold(a) && a.majVinted?.avant > a.prix && h('s', eurs(a.majVinted.avant))), h('span', { class: gain(a) < 0 ? 'bad' : 'ok' }, signed(gain(a))))), !picking && quick(a));
  const table = rows => h('div.tablewrap', h('table', h('thead', h('tr', ['Article', 'Statut', 'Rangement', 'Coût', 'Prix', 'Bénéfice', 'Marge', ''].map((t, i) => h('th', { class: i > 2 && i < 7 && 'r' }, t)))),
    h('tbody', rows.map(a => h('tr', { data: { k: 'a' + a.id }, class: picked.has(a.id) && 'picked', onclick: e => { if (!e.target.closest('button')) press(a); } },
      h('td', h('button.cell', { type: 'button', onclick: () => press(a) }, picking ? h('span.pick', picked.has(a.id) && icon('check')) : thumb(a), h('span', h('b', name(a)), h('small', [size(a) && up(size(a)), a.couleur, !S.member && a.member].filter(Boolean).join(', '))))),
      h('td', status(a), sleeps(a) && h('small.late', ' ' + age(a) + ' j')), h('td', a.location || ''), h('td.r', eur(cost(a))), h('td.r', h('b', eur(price(a)))), h('td.r', { class: gain(a) < 0 ? 'bad' : 'ok' }, signed(gain(a))), h('td.r', roi(a) == null ? '—' : Math.round(roi(a) * 100) + ' %'), h('td.r', !picking && quick(a)))))));

  const values = f => [...new Set(stock().map(f).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
  const filters = () => sheet({ title: 'Filtres', render(body) {
    const pick = (label, k, opts) => field(label, select(opts, F[k], { onchange: e => set(k, e.target.value) }));
    body.append(h('div.g2', pick('Catégorie', 'cat', [['', 'Toutes'], ...CATS]), pick('État', 'etat', [['', 'Tous'], ...ETATS]), pick('Marque', 'marque', [['', 'Toutes'], ...values(a => a.marque)]), pick('Rangement', 'lieu', [['', 'Tous'], ...values(a => a.location?.trim())]), pick('Acheté chez', 'source', [['', 'Partout'], ...values(a => a.source)]), pick('Seulement les articles', 'only', ONLY)));
  }, foot: s => [btn('Tout effacer', () => { Object.assign(F, blank()); again(); s.close(); }, 'ghost'), btn('Voir les articles', () => s.close(), 'main')] });

  root.append(h('div.head', h('h1', 'Stock'), h('div.row', iconBtn('more', 'Outils du stock', e => menu(e.currentTarget, [['stock', 'Acheté en lot', () => buyLot()], ['check', 'Vérifier un rangement', () => checkPlace(F.lieu)], ['print', 'Étiquettes de rangement', () => labelSheet()], ['send', 'Réponses prêtes', () => repliesSheet()]]), 'soft'), btn(picking ? 'Terminer' : 'Sélectionner', () => { picking = !picking; picked.clear(); again(); }), btn('Ajouter', () => go('article'), 'main', 'plus'))),
    h('div.tools', h('label.search', icon('search'), search), btn('Filtres' + (active.length ? ' (' + active.length + ')' : ''), filters, active.length ? 'on' : '', 'filter'),
      select(SORTS, F.sort, { 'aria-label': 'Trier', onchange: e => { local.set('juga-stock-tri', e.target.value); set('sort', e.target.value); } }),
      h('div.seg.icons', { role: 'group', 'aria-label': 'Affichage' }, [['photos', 'grid', 'Photos'], ['liste', 'list', 'Tableau']].map(([v, i, l]) => h('button', { type: 'button', 'aria-pressed': String(F.view === v), 'aria-label': l, title: l, onclick: () => { local.set('juga-stock-vue-10', v); set('view', v); } }, icon(i))))),
    seg([['Actifs', 'À vendre', count('Actifs')], ...STATUTS.map(s => [s, s, count(s)]), ['Tous', 'Tout', count('Tous')]], F.statut, v => set('statut', v), 'Statut'));
  if (active.length) root.append(h('div.chips', active.map(k => h('button.chip', { type: 'button', 'aria-label': 'Retirer le filtre', onclick: () => set(k, '') }, k === 'only' ? ONLY.find(o => o[0] === F.only)[1] : F[k], icon('x'))), F.lieu && btn('Vérifier ce rangement', () => checkPlace(F.lieu), 'small', 'check')));
  results = draw(); root.append(results);
  if (picking) root.append(bulk(list, again));
}

function bulk(list, again) {
  const ids = [...picked], n = ids.length, items = ids.map(article).filter(Boolean), done = () => { picking = false; picked.clear(); again(); };
  const edit = (title, label, control, apply) => sheet({ title, render(b, s) { b.append(h('form', { onsubmit(e) { e.preventDefault(); const v = control.value.trim(); const undo = put(items.map(a => apply(a, v))); s.close(); toast({ text: plural(n, 'article modifié', 'articles modifiés'), undo }); done(); } }, field(label, control), h('button.btn.main.big', { type: 'submit' }, h('span', 'Appliquer à ' + plural(n, 'article'))))); } });
  return h('div.bulk', { role: 'region', 'aria-label': 'Actions groupées' }, h('b', n ? plural(n, 'sélectionné') : 'Touche des articles'), btn('Tous', () => { list.forEach(a => picked.add(a.id)); again(); }, 'small'),
    n > 1 && items.some(a => !isSold(a)) && btn('Vendre en lot', () => sellLot(ids, done), 'small'), n > 0 && [btn('Baisser le prix', () => { lower(ids); done(); }, 'small'), btn('Ranger', () => edit('Ranger ensemble', 'Emplacement', h('input', { placeholder: 'Sac 3', maxLength: 40, data: { focus: '' } }), (a, v) => ({ ...a, location: v })), 'small'),
      iconBtn('more', 'Autres actions', e => menu(e.currentTarget, [['tag', 'Mettre en vente', () => { setStatus(ids, 'En vente'); done(); }], ['clock', 'Réserver', () => { setStatus(ids, 'Réservé'); done(); }], ['box', 'Remettre en stock', () => { setStatus(ids, 'En stock'); done(); }], ['user', 'Changer d’espace', () => edit('À qui sont ces articles', 'Espace', person(names(), ''), (a, v) => ({ ...a, member: v }))], ['trash', 'Supprimer', () => { remove(ids); done(); }, 'danger']]))]);
}
