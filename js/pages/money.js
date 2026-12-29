/* Argent : budget, statistiques, bilan de l'année. */
import { S, budget, mine, names, option, setOption, stock, teamMoney, teamWrite } from '../core/store.js';
import { DAC7, balance, calendar, cost, dac7, gain, groupGain, isSold, name, onlineSince, price, records, roi, saleFees, sellDelay, soldBetween, sum, yearReport } from '../core/model.js';
import { MONTHS, dayKey, download, esc, eur, eurs, fmtDay, h, plural, signed, up } from '../core/util.js';
import { btn, empty, figure, iconBtn, seg, select, thumb, toast, toggle } from '../ui/ui.js';
import { bars, hint, ranking } from '../ui/charts.js';
import { fill, firstTime, motion } from '../ui/motion.js';
import { buyLot } from '../features/tools.js';
import { openRetro } from '../features/retro.js';
import { go } from '../core/router.js';
import { expenseSheet, moneySheet, openArticle } from '../core/actions.js';
import { prefill } from './article.js';
import { printPage } from '../features/labels.js';

export const title = 'Argent';
export const tabs = [['', 'Budget'], ['stats', 'Statistiques'], ['bilan', 'Bilan de l’année']];
export function render(root, { sub }) { ({ stats, bilan: year }[sub] || wallet)(root); }

/* ---- Budget ---- */
let every = false;
function moves() {
  const out = [];
  if (option('ventes', true)) for (const a of stock()) if (isSold(a) && a.vente) out.push({ t: a.vente, label: name(a), kind: 'Vente', v: price(a) - saleFees(a), open: () => openArticle(a.id) });
  for (const x of S.bud.apports.filter(mine)) out.push({ t: x.date || x.id, label: x.label || 'Apport', kind: 'Apport' + (x.member ? ' de ' + x.member : ''), v: x.montant, del: () => { budget(b => { b.apports = b.apports.filter(y => y.id !== x.id); }); toast({ text: 'Apport retiré', undo: () => budget(b => { b.apports.push(x); }) }); } });
  for (const r of S.team) if (r.kind === 'money' && mine(r)) out.push({ t: Date.parse(r.created_at) || 0, label: r.label, kind: 'Apport' + (r.member ? ' de ' + r.member : ''), v: r.cents / 100, del: async () => { if (await teamWrite('delete', r)) toast({ text: 'Apport retiré', undo: () => teamWrite('insert', { id: crypto.randomUUID(), kind: 'money', label: r.label, member: r.member, cents: r.cents }) }); } });
  for (const x of S.bud.depenses.filter(mine)) if (x.statut !== 'Envie') out.push({ t: x.date || x.id, label: x.label, kind: x.statut === 'En route' ? 'Achat en route' : 'Achat', v: -x.montant, open: () => expenseSheet(x) });
  return out.sort((a, b) => b.t - a.t);
}
function wallet(root) {
  if (S.uid && !S.budReady) return void root.append(empty('Budget indisponible', 'Il se chargera dès que la connexion revient.'));
  const b = balance(S.bud, stock(), teamMoney(S.member), S.member), cap = +option('plafond', 0) || 0, now = new Date(), D = S.bud.depenses.filter(mine);
  const spent = sum(D.filter(x => x.statut !== 'Envie' && dayKey(x.date || x.id).slice(0, 7) === dayKey(now).slice(0, 7)), x => x.montant), list = moves();
  const flow = (label, v, cls, help) => h('div', { class: cls }, h('span', label, help && h('small', help)), h('b', v < 0 ? '−' + eurs(-v) : eurs(v)));
  root.append(h('section.wallet', h('div.wallet-main', h('h2', 'Disponible' + (S.member ? ' pour ' + S.member : '')), figure('solde' + S.member, b.solde, eur, 'wallet-fig' + (b.solde < 0 ? ' bad' : '')),
      b.envies > 0 && h('p', 'Il resterait ', h('b', eurs(b.apres)), ' après tes ' + eurs(b.envies) + ' d’envies.'), h('div.row', btn('Dépense', () => expenseSheet(), 'main', 'plus'), btn('Apport', () => moneySheet(), '', 'plus'))),
      h('div.flow', flow('Apports', b.ap, 'in'), flow('Ventes', b.ve, 'in'), flow('Achats reçus', -b.recu, 'out'), flow('Achats en route', -b.route, 'out'), flow('Disponible', b.solde, 'total'))),
    h('div.split', h('section.sheetlike', h('h2', 'Achats prévus et en cours'), pipeline(D)),
      h('aside', h('section.sheetlike', h('h2', 'Plafond du mois'), capBox(cap, spent), toggle('Compter mes ventes dans le disponible', option('ventes', true), v => setOption('ventes', v))),
        h('section.sheetlike', h('h2', 'Mouvements'), list.length ? h('ul.moves', (every ? list : list.slice(0, 8)).map(m => h('li', m.open ? h('button.rows-main', { type: 'button', onclick: m.open }, h('b', m.label), h('small', m.kind + ', ' + fmtDay(m.t))) : h('span.rows-main', h('b', m.label), h('small', m.kind + ', ' + fmtDay(m.t))), h('b', { class: m.v < 0 ? '' : 'ok' }, signed(m.v)), m.del && iconBtn('x', 'Retirer', m.del)))) : h('p.note', 'Ajoute un apport ou une dépense pour commencer.'),
          list.length > 8 && btn(every ? 'Réduire' : 'Tout voir (' + list.length + ')', () => { every = !every; root.replaceChildren(); wallet(root); }, 'ghost small')))));
}
function capBox(cap, spent) {
  const el = h('input', { type: 'number', min: 0, step: 10, value: cap || '', placeholder: 'Aucun', inputmode: 'decimal', 'aria-label': 'Plafond de dépenses du mois en euros', onchange: e => setOption('plafond', Math.max(0, e.target.valueAsNumber || 0)) });
  const r = cap ? spent / cap : 0;
  return h('div.cap', h('p', h('b', eurs(spent)), ' dépensés ce mois-ci', cap ? ' sur ' : '. Plafond : ', el, ' €'), cap > 0 && h('div.meter', { class: r > 1 ? 'over' : r > .8 ? 'near' : '' }, fill(h('i'), 'plafond' + S.member, Math.min(100, r * 100))), r > 1 ? h('p.bad', 'Plafond dépassé de ' + eurs(spent - cap) + '.') : r > .8 && h('p.warn', 'Il reste ' + eurs(cap - spent) + '.'));
}
function pipeline(D) {
  if (!D.length) return empty('Aucun achat', 'Note une envie, suis un achat en route, puis transforme-le en article quand il arrive.');
  const STEP = ['Envie', 'En route', 'Reçu'], today = dayKey(new Date());
  const move = (x, st) => { const was = { ...x }; budget(b => { const y = b.depenses.find(z => z.id === x.id); y.statut = st; if (st === 'En route') y.date = Date.now(); }); toast({ text: x.label + ' : ' + { 'En route': 'payé, en route', 'Reçu': 'reçu' }[st], undo: () => budget(b => { Object.assign(b.depenses.find(z => z.id === x.id) || {}, was); }) }); };
  const late = x => { if (!x.livraison || x.statut === 'Reçu') return null; const d = Math.round((new Date(x.livraison + 'T12:00') - new Date(today + 'T12:00')) / 864e5); return h('small', { class: d < 0 && 'bad' }, d < 0 ? 'en retard de ' + -d + ' j' : d === 0 ? 'arrive aujourd’hui' : 'arrive dans ' + d + ' j'); };
  return h('div.pipe', STEP.map(st => { const L = D.filter(x => x.statut === st).sort((a, b) => (b.date || b.id) - (a.date || a.id)), shown = st === 'Reçu' ? L.slice(0, 6) : L;
    return h('div', h('h3', { Envie: 'Envies', 'En route': 'En route', 'Reçu': 'Reçus' }[st], h('small', eurs(sum(L, x => x.montant)))), shown.map(x => h('div.pipe-item', { data: { k: 'p' + x.id } }, h('button.rows-main', { type: 'button', onclick: () => expenseSheet(x) }, h('b', x.label), h('small', [eurs(x.montant), x.plat, !S.member && x.member].filter(Boolean).join(', ')), late(x)),
      st === 'Envie' ? btn('Acheté', () => move(x, 'En route'), 'small') : st === 'En route' ? btn('Reçu', () => move(x, 'Reçu'), 'small') : /\blots?\b/i.test(x.label) ? btn('Répartir le lot', () => buyLot({ total: x.montant, source: x.plat || '', member: x.member || S.member, n: +/\b(\d{1,2})\b/.exec(x.label)?.[1] || 3 }), 'small') : btn('Créer l’article', () => { prefill({ nom: x.label, achat: x.montant, source: x.plat || '', member: x.member || S.member, statut: 'En stock' }); go('article'); }, 'small'),
      iconBtn('x', 'Supprimer ' + x.label, () => { budget(b => { b.depenses = b.depenses.filter(z => z.id !== x.id); }); toast({ text: x.label + ' supprimé', undo: () => budget(b => { b.depenses.push(x); }) }); }))), !L.length && h('p.note', 'Rien ici.'), L.length > shown.length && h('p.note', 'Et ' + (L.length - shown.length) + ' plus anciens.')); }));
}

/* ---- Statistiques ---- */
const SHORT = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
let span = 12, metric = 'benef';
function stats(root) {
  const V = stock().filter(a => isSold(a) && a.vente), now = new Date();
  if (!V.length) return void root.append(empty('Pas encore de statistiques', 'Elles se dessinent à partir de ta première vente.', btn('Voir le stock', () => go('stock'))));
  const from = +new Date(now.getFullYear(), now.getMonth() - span + 1, 1), W = V.filter(a => a.vente >= from), f = metric === 'benef' ? gain : price, best = W.slice().sort((a, b) => gain(b) - gain(a)).slice(0, 6);
  const again = () => { root.replaceChildren(); stats(root); };
  const months = Array.from({ length: span }, (_, i) => { const d = new Date(now.getFullYear(), now.getMonth() - span + 1 + i, 1), M = soldBetween(V, +d, +new Date(d.getFullYear(), d.getMonth() + 1, 1)); return { label: up(MONTHS[d.getMonth()]) + ' ' + d.getFullYear(), tick: span > 12 ? MONTHS[d.getMonth()][0].toUpperCase() : SHORT[d.getMonth()], value: sum(M, f), now: i === span - 1, more: plural(M.length, 'vente') }; });
  const total = sum(W, gain), spent = sum(W, cost), delay = sellDelay(W), losses = W.filter(a => gain(a) < 0);
  const rank = (title, key, field) => { const g = groupGain(W, key).slice(0, 7); return h('section.sheetlike', h('h2', title), ranking(g.map(x => ({ k: x.k, v: x.b, text: signed(x.b) + ' en ' + plural(x.n, 'vente'), onclick: field && x.k !== 'Non précisé' && (() => go('stock?statut=Vendu&' + field + '=' + encodeURIComponent(x.k))) })))); };
  const days = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'], byDay = days.map((d, i) => ({ d, n: W.filter(a => (new Date(a.vente).getDay() + 6) % 7 === i).length }));
  const slots = [['Matin', 6, 12], ['Après-midi', 12, 18], ['Soir', 18, 24], ['Nuit', 0, 6]].map(([d, a, b]) => ({ d, n: W.filter(x => { const k = new Date(x.vente).getHours(); return k >= a && k < b; }).length }));
  const fact = (label, v, help) => h('div', h('b', v), h('span', label), help && h('small', help));
  root.append(h('div.row.spread', seg([[6, '6 mois'], [12, '12 mois'], [24, '2 ans']], span, v => { span = v; again(); }, 'Durée'), seg([['benef', 'Bénéfice'], ['ca', 'Chiffre d’affaires']], metric, v => { metric = v; again(); }, 'Mesure'), btn('Le film du mois', () => openRetro(), 'main', 'right')),
    h('section.sheetlike', h('h2', (metric === 'benef' ? 'Bénéfice' : 'Chiffre d’affaires') + ' par mois'), bars(months, eurs, { cls: 'tall', name: 'Par mois' }),
      h('div.figures', fact(plural(W.length, 'vente').replace(/^\d+ /, ''), String(W.length)), fact('de bénéfice', signed(total)), fact('par vente en moyenne', W.length ? signed(total / W.length) : '—'), fact('de marge sur le coût', spent > 0 ? Math.round(total / spent * 100) + ' %' : '—'), fact('pour vendre en moyenne', delay == null ? '—' : plural(delay, 'jour')), losses.length > 0 && fact(plural(losses.length, 'vente') + ' à perte', signed(sum(losses, gain))))),
    best3(V), regular(V),
    h('div.cols', rank('Marques qui rapportent', a => a.marque, 'marque'), rank('Où tu achètes le mieux', a => a.source, 'source'), rank('Catégories', a => a.cat, 'cat'),
      h('section.sheetlike', h('h2', 'Quand tu vends'), bars(byDay.map(x => ({ label: x.d, tick: x.d, value: x.n })), v => plural(v, 'vente'), { name: 'Ventes par jour de la semaine' }), ranking(slots.map(x => ({ k: x.d, v: x.n, text: plural(x.n, 'vente') })))),
      h('section.sheetlike', h('h2', 'Meilleures ventes'), h('ul.sales', best.map(a => h('li', h('button', { type: 'button', onclick: () => openArticle(a.id) }, thumb(a), h('span', h('b', name(a)), h('small', eurs(cost(a)) + ' vers ' + eurs(a.vendu))), h('span.r', h('b.ok', signed(gain(a)))))))))));
}

/* Records : les meilleures marques du duo, cliquables. */
function best3(V) {
  const r = records(V), days = a => Math.max(1, Math.round((a.vente - onlineSince(a)) / 864e5)), rec = (label, value, help, a) => h(a ? 'button' : 'div', { type: a ? 'button' : null, class: 'record', onclick: a ? () => openArticle(a.id) : null }, h('span', label), h('b', value), h('small', help));
  return h('section.sheetlike', h('h2', 'Tes records'), h('div.records', r.month && rec('Meilleur mois', signed(r.month.b), up(fmtDay(r.month.t, { month: 'long', year: 'numeric' }))), r.day?.n > 1 && rec('Meilleure journée', plural(r.day.n, 'vente'), up(fmtDay(r.day.t, { day: 'numeric', month: 'long', year: 'numeric' }))),
    r.sale && rec('Plus gros bénéfice', signed(gain(r.sale)), name(r.sale), r.sale), r.margin && roi(r.margin) > 0 && rec('Meilleure marge', '× ' + (roi(r.margin) + 1).toFixed(1).replace('.', ','), name(r.margin), r.margin), r.fast && rec('Vente la plus rapide', plural(days(r.fast), 'jour'), name(r.fast), r.fast), r.run > 1 && rec('Série en cours', plural(r.run, 'semaine'), 'avec au moins une vente')));
}
/* Un an de ventes, un carré par jour. */
function regular(V) {
  const C = calendar(V), top = Math.max(1, ...C.map(d => d.n)), months = [], active = C.filter(d => d.n).length;
  for (let w = 0; w < 53; w++) { const d = new Date(C[w * 7].t); if (d.getDate() <= 7) months.push(h('span', { style: { gridColumn: w + 1 } }, SHORT[d.getMonth()])); }
  const grid = h('div.cal-grid', { role: 'img', 'aria-label': plural(active, 'jour') + ' avec au moins une vente sur un an' }, C.map(d => { const el = h('i', { class: d.future ? 'none' : '', style: { '--v': d.n ? Math.ceil(d.n / top * 4) : 0 } }); return d.future ? el : hint(el, () => up(fmtDay(d.t, { weekday: 'long', day: 'numeric', month: 'long' })) + ' : ' + (d.n ? plural(d.n, 'vente') + ', ' + signed(d.b) : 'aucune vente')); }));
  const box = h('div.cal', h('div.cal-in', h('div.cal-months', { 'aria-hidden': 'true' }, months), grid)); requestAnimationFrame(() => { box.scrollLeft = box.scrollWidth; });
  if (firstTime('calendrier') && motion('graphiques')) [...grid.children].forEach((el, i) => { if (el.style.getPropertyValue('--v') !== '0') el.animate([{ transform: 'scale(0)' }, { transform: 'none' }], { duration: 300, delay: Math.floor(i / 7) * 11, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'backwards' }); });
  return h('section.sheetlike', h('header', h('h2', 'Ta régularité'), h('div.cal-key', { 'aria-hidden': 'true' }, 'Moins', [0, 1, 2, 3, 4].map(v => h('i', { style: { '--v': v } })), 'Plus')), box, h('p.note', 'Tu as vendu ' + plural(active, 'jour') + ' sur les douze derniers mois.'));
}

/* ---- Bilan de l'année ---- */
let yr = new Date().getFullYear(), whose = null;
function year(root) {
  const years = [...new Set([new Date().getFullYear(), ...S.articles.filter(a => isSold(a) && a.vente).map(a => new Date(a.vente).getFullYear())])].sort((a, b) => b - a), member = S.member || (whose === null ? null : whose);
  const r = yearReport(S.articles, yr, member), again = () => { root.replaceChildren(); year(root); }, tax = dac7(S.articles, S.bud, names(), yr);
  root.append(h('div.row.spread', h('div.row', select(years.map(String), String(yr), { 'aria-label': 'Année', onchange: e => { yr = +e.target.value; again(); } }), !S.member && select([['*', 'Toute l’équipe'], ...names(), ['', 'En commun']], whose === null ? '*' : whose, { 'aria-label': 'Espace', onchange: e => { whose = e.target.value === '*' ? null : e.target.value; again(); } })),
      h('div.row', btn('Imprimer ou PDF', () => printYear(r, member), '', 'print'), btn('Tableau des ventes (CSV)', () => csv(r), '', 'down2'))),
    h('section.sheetlike', h('div.figures.big', [['ventes', String(r.n)], ['encaissés', eur(r.ca)], ['de coûts', eur(r.cost)], ['de bénéfice', signed(r.b)]].map(([l, v]) => h('div', h('b', v), h('span', l)))),
      h('div.tablewrap', h('table', h('thead', h('tr', ['Mois', 'Ventes', 'Encaissé', 'Coûts', 'Bénéfice'].map((t, i) => h('th', { class: i && 'r' }, t)))), h('tbody', r.months.map(m => h('tr', { class: !m.n && 'dim' }, h('td', up(m.label)), h('td.r', String(m.n)), h('td.r', eur(m.ca)), h('td.r', eur(m.cost)), h('td.r', h('b', eur(m.b)))))), h('tfoot', h('tr', h('td', 'Total'), h('td.r', String(r.n)), h('td.r', eur(r.ca)), h('td.r', eur(r.cost)), h('td.r', eur(r.b))))))),
    h('section.sheetlike', h('h2', 'Seuil fiscal DAC7'), tax.map(g => h('div.taxline', h('p', h('b', g.who), ' : ' + g.n + ' sur ' + DAC7.ventes + ' ventes, ' + eurs(g.ca) + ' sur ' + eurs(DAC7.montant)), h('div.meter', { class: g.level === 'atteint' ? 'over' : g.level === 'proche' ? 'near' : '' }, fill(h('i'), 'dac7' + g.who, Math.min(100, g.ratio * 100))))),
      h('p.note', 'Dès que l’un des deux seuils est atteint, Vinted transmet le total de l’année aux impôts. Ces chiffres viennent des ventes notées dans Juga : vérifie-les avec le relevé annuel de Vinted avant toute déclaration.'), r.n > 0 && h('p.note', 'Preuves d’achat : ' + r.V.filter(a => a.preuve).length + ' sur ' + plural(r.n, 'vente') + '. Tu peux photographier un ticket depuis la fiche de chaque article.')));
}
const label = m => m == null ? 'Toute l’équipe' : m || 'En commun';
function printYear(r, member) {
  printPage(`<div class="print-year"><h1>JUGA, bilan ${yr}</h1><p>${esc(label(member))}, édité le ${new Date().toLocaleDateString('fr-FR')}</p>
    <div class="k">${[['Ventes', r.n], ['Encaissé', eur(r.ca)], ['Coûts', eur(r.cost)], ['Bénéfice', eur(r.b)]].map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`).join('')}</div>
    <table><thead><tr><th>Mois</th><th>Ventes</th><th>Encaissé</th><th>Coûts</th><th>Bénéfice</th></tr></thead><tbody>${r.months.map(m => `<tr><td>${up(m.label)}</td><td>${m.n}</td><td>${eur(m.ca)}</td><td>${eur(m.cost)}</td><td>${eur(m.b)}</td></tr>`).join('')}</tbody></table>
    <p>Chiffres issus des ventes notées dans Juga, à vérifier avec le relevé annuel de Vinted.</p></div>`, '@page{size:A4;margin:16mm}');
}
function csv(r) {
  const q = v => '"' + String(v ?? '').replace(/"/g, '""').replace(/^([=+\-@])/, "'$1") + '"', n = v => String(Math.round((+v || 0) * 100) / 100).replace('.', ',');
  const rows = r.V.slice().sort((a, b) => a.vente - b.vente).map(a => [fmtDay(a.vente, {}), a.nom, a.marque, a.taille, a.cat, a.source, a.member || 'En commun'].map(q).concat([a.achat, a.frais, saleFees(a), a.vendu, gain(a)].map(n)).join(';'));
  download('juga-ventes-' + yr + '.csv', '\ufeff' + [['Date', 'Article', 'Marque', 'Taille', 'Catégorie', 'Acheté chez', 'Espace', 'Achat', 'Frais d’achat', 'Frais de vente', 'Prix de vente', 'Bénéfice'].map(q).join(';'), ...rows].join('\r\n'), 'text/csv;charset=utf-8');
}
