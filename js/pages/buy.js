/* Acheter : le verdict avant d'acheter, et le panier classé selon le budget. */
import { S, budget, mine, names, stock, teamMoney } from '../core/store.js';
import { CATS, ETATS, balance, comparable, name, planBasket, verdict } from '../core/model.js';
import { eur, eurs, fmtDay, h, local, plural, signed, up, uuid } from '../core/util.js';
import { btn, combo, copy, empty, euros, field, iconBtn, input, person, remember, select, sheet, toast } from '../ui/ui.js';
import { priceRule } from '../ui/charts.js';
import { go } from '../core/router.js';
import { prefill } from './article.js';
import { fill as gauge } from '../ui/motion.js';

const V = { kind: '', brand: '', cat: '', etat: '', asked: '', fees: '', margin: local.get('juga-marge', 100), resale: '' };
export const title = 'Acheter';
export const fill = f => Object.assign(V, { kind: '', brand: '', cat: '', etat: '', asked: '', fees: '', resale: '' }, f);
const n = v => v === '' || v == null || !Number.isFinite(+v) ? null : +v;

export function render(root) {
  const values = k => [...new Set([...S.articles.map(a => a[k]), ...remember.get(k)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
  const out = h('section.verdict', { 'aria-live': 'polite' });
  const bind = (el, k) => { el.addEventListener('input', () => { V[k] = el.value; if (k === 'margin') local.set('juga-marge', +el.value || 100); draw(); }); return el; };
  const asked = bind(euros({ value: V.asked, placeholder: '0', 'aria-label': 'Prix demandé' }), 'asked');
  let tone = '';
  function draw() {
    const crit = { kind: V.kind, brand: V.brand, cat: V.cat, etat: V.etat }, rows = comparable(stock(), crit), price = n(V.asked), fees = n(V.fees) || 0, margin = n(V.margin) ?? 100, resale = n(V.resale);
    if (price == null) return out.replaceChildren(empty('Tape le prix demandé', 'Avec le type et la marque, Juga compare à tes ventes des 12 derniers mois et te dit quoi faire.'));
    const r = verdict({ asked: price, fees, margin, resale, detailed: !!(V.kind.trim() && V.brand.trim()) }, rows);
    if (!r) return out.replaceChildren(empty('Aucune vente comparable', 'Indique à combien tu penses le revendre, ou élargis en retirant la marque ou l’état.'));
    const word = { achete: 'Achète', negocie: 'Négocie', passe: 'Passe' }[r.tone], top = Math.max(r.breakEven, price, ...r.values) * 1.12 || 1, cap = Math.max(0, r.ceiling);
    const why = { achete: 'Tu atteins ta marge de ' + margin + ' %. Tu peux monter jusqu’à ' + eurs(cap) + '.', negocie: cap > 0 ? 'C’est rentable, mais sous ta marge. Vise ' + eurs(cap) + ' ou moins.' : 'C’est rentable, mais ta marge visée est hors d’atteinte.', passe: 'À ce prix, tu perdrais de l’argent en revendant ' + eurs(r.target) + '.' }[r.tone];
    const trust = { fiable: 'Avis solide : ' + plural(rows.length, 'vente') + ' à des prix proches.', indicatif: rows.length < 5 ? 'Avis fragile : seulement ' + plural(rows.length, 'vente comparable', 'ventes comparables') + '.' : 'Avis à nuancer : tes prix de vente sont dispersés' + (V.kind && V.brand ? '.' : ', précise le type et la marque.'), simulation: 'Simulation avec ta revente à ' + eurs(r.target) + '.' }[r.trust];
    const msg = 'Bonjour, seriez-vous d’accord pour ' + eurs(cap) + ' ? Merci !';
    const label = up([V.kind.trim(), V.brand.trim()].filter(Boolean).join(' ')) || 'Article repéré';
    const turned = tone !== r.tone; tone = r.tone; out.className = 'verdict ' + r.tone + (turned ? ' turned' : '');
    out.replaceChildren(h('div.verdict-top', h('strong.verdict-word', word), h('p', h('b', signed(r.profit)), ' de bénéfice estimé en revendant ' + eurs(r.target) + '.')), h('p', why),
      priceRule({ max: top, dots: r.values, zones: [cap > 0 && { from: 0, to: cap, cls: 'buy', text: 'Achète' }, r.breakEven > cap && { from: cap, to: r.breakEven, cls: 'deal', text: 'Négocie' }, { from: Math.max(0, r.breakEven), to: top, cls: 'pass', text: 'Passe' }].filter(Boolean), marks: [{ at: price, text: 'Demandé ' + eurs(price) }] }),
      h('p.note', trust + (r.delay != null ? ' Vendu en ' + plural(r.delay, 'jour') + ' en général.' : '') + (r.values.length ? ' Les points sont tes ventes passées.' : '')),
      h('div.row', btn('Mettre au panier', () => { if (budget(b => { b.viseur.push({ id: uuid(), member: S.member, label, kind: 'Toutes saisons', buy: Math.round(r.total * 100), sell: Math.round(r.target * 100) }); })) toast(label + ' ajouté au panier'); }, 'main', 'buy'),
        r.tone !== 'passe' && btn('Je l’achète', () => { prefill({ nom: V.kind.trim(), marque: V.brand.trim(), achat: price, frais: fees || '', prix: Math.round(r.target), ...(V.cat && { cat: V.cat }), ...(V.etat && { etat: V.etat }), statut: 'En stock' }); go('article'); }),
        r.tone !== 'achete' && cap > 0 && btn('Copier l’offre à ' + eurs(cap), () => copy(msg, 'Message copié'), '', 'copy')),
      rows.length > 0 && h('details.more', h('summary', 'Voir les ' + plural(rows.length, 'vente comparable', 'ventes comparables')), h('ul.plain', rows.slice().reverse().map(a => h('li', h('span', name(a) + (a.taille ? ', ' + a.taille : '')), h('b', eurs(a.vendu)), h('small', fmtDay(a.vente, { month: 'short', year: 'numeric' })))))) || '');
  }
  root.append(h('div.head', h('div', h('h1', 'Acheter'), h('p', 'Un doute devant un article ? Demande avant de payer.'))),
    h('div.buy', h('form.sheetlike', { onsubmit: e => e.preventDefault() },
      h('label.asked', h('span', 'Prix demandé'), h('span.asked-in', asked, h('i', '€'))),
      h('div.g2', field('Type d’article', combo(bind(input({ value: V.kind, placeholder: 'Polo, jean, parka…' }), 'kind'), () => values('nom'))), field('Marque', combo(bind(input({ value: V.brand, placeholder: 'Ralph Lauren' }), 'brand'), () => values('marque')))),
      h('details.more', { open: !!(V.cat || V.etat || V.resale || V.fees) }, h('summary', 'Affiner'), h('div.g2', field('Catégorie', bind(select([['', 'Toutes'], ...CATS], V.cat), 'cat')), field('État', bind(select([['', 'Tous'], ...ETATS], V.etat), 'etat')), field('Frais en plus (€)', bind(euros({ value: V.fees, placeholder: '0' }), 'fees')), field('Marge visée (%)', bind(euros({ value: V.margin, step: 5 }), 'margin')), field('Revente que tu imagines (€)', bind(euros({ value: V.resale, placeholder: 'Facultatif' }), 'resale'))))), out), basket());
  draw();
}
function basket() {
  const known = S.budReady && (S.mode === 'guest' || S.teamReady), solde = balance(S.bud, stock(), teamMoney(S.member), S.member).solde, cents = Math.round(solde * 100);
  const rows = planBasket(S.bud.viseur.filter(mine), cents), chosen = rows.filter(r => r.state === 'achete'), spend = chosen.reduce((t, r) => t + r.buy, 0), win = chosen.reduce((t, r) => t + r.gain, 0);
  const word = { achete: 'Achète', reporte: 'Plus tard', hors: 'Hors budget', sans: 'Sans bénéfice' };
  return h('section.sheetlike.basket', h('header', h('div', h('h2', 'Panier'), h('p.note', rows.length ? 'Classé du plus rentable au moins rentable, dans la limite de ton budget.' : 'Tes repérages, classés selon ce qu’ils rapportent.')), btn('Ajouter à la main', () => manual(), 'small', 'plus')),
    !rows.length ? empty('Panier vide', 'Fais un verdict puis « Mettre au panier ».') : [
      h('div.basket-sum', h('span', h('b', known ? eurs(solde) : '—'), ' disponibles'), h('span', h('b', eurs(spend / 100)), ' à dépenser'), h('span', h('b.ok', signed(win / 100)), ' attendus')),
      cents > 0 && known && h('div.meter', { role: 'img', 'aria-label': 'Budget utilisé à ' + Math.round(spend / cents * 100) + ' %' }, chosen.map(r => gauge(h('i', { title: r.label + ' : ' + eurs(r.buy / 100) }), 'panier' + r.id, r.buy / cents * 100))),
      h('ol.rows', rows.map(r => h('li', { data: { k: 'b' + r.id }, class: r.state }, h('span.rank', r.rank ? String(r.rank) : ''), h('span.rows-main', h('b', r.label), h('small', [eur(r.buy / 100) + ' vers ' + eur(r.sell / 100), !S.member && r.member].filter(Boolean).join(', '))), h('b', { class: r.gain < 0 ? 'bad' : 'ok' }, signed(r.gain / 100)), h('span.tagword', known ? word[r.state] : 'Budget en attente'),
        h('span.row', r.state !== 'sans' && btn('Acheté', () => { const old = S.bud.viseur.find(x => x.id === r.id); budget(b => { b.viseur = b.viseur.filter(x => x.id !== r.id); }); prefill({ nom: old.label, achat: r.buy / 100, prix: Math.round(r.sell / 100), member: r.member || S.member, statut: 'En stock' }); go('article'); toast({ text: r.label + ' retiré du panier', undo: () => budget(b => { b.viseur.push(old); }) }); }, 'small'),
          iconBtn('x', 'Retirer ' + r.label, () => { const old = S.bud.viseur.find(x => x.id === r.id); budget(b => { b.viseur = b.viseur.filter(x => x.id !== r.id); }); toast({ text: r.label + ' retiré', undo: () => budget(b => { b.viseur.push(old); }) }); })))))]);
}
export function manual(preset = {}) {
  sheet({ title: 'Ajouter au panier', render(b, s) {
    const label = input({ value: preset.nom || '', required: true, placeholder: 'Parka Carhartt', data: { focus: '' } }), buy = euros({ value: preset.achat ?? '', required: true }), sellAt = euros({ value: preset.prix ?? '', required: true }), owner = person(names(), preset.membre ?? S.member);
    b.append(h('form', { onsubmit(e) { e.preventDefault(); if (budget(x => { x.viseur.push({ id: uuid(), member: owner.value, label: label.value.trim(), kind: 'Toutes saisons', buy: Math.round(buy.valueAsNumber * 100), sell: Math.round(sellAt.valueAsNumber * 100) }); })) { s.close(); toast('Ajouté au panier'); } } },
      field('Article', label), h('div.g2', field('Coût total (€)', buy), field('Revente espérée (€)', sellAt)), field('Pour qui', owner), h('button.btn.main.big', { type: 'submit' }, h('span', 'Ajouter'))));
  } });
}
