/* Accueil : les chiffres et le portant, puis ce qu'il y a à faire aujourd'hui. */
import { S, budget, names, stock, mine } from '../core/store.js';
import { METRICS, DAC7, dac7, gain, isSold, monthGoal, name, period, price, rule, soldBetween, sum, sellDelay, todayTasks } from '../core/model.js';
import { ago, dayKey, eurs, fmtDay, h, local, plural, signed, up } from '../core/util.js';
import { btn, empty, figure, iconBtn, seg, thumb } from '../ui/ui.js';
import { bars } from '../ui/charts.js';
import { rail } from '../ui/rail.js';
import { go } from '../core/router.js';
import { goalSheet, lower, openArticle, parcelSheet, setStatus, vintedDone } from '../core/actions.js';
import { eventSheet, eventRow } from './planning.js';
import { buzz, fill, firstTime, track } from '../ui/motion.js';
import { monthReady, openRetro } from '../features/retro.js';

const view = { metric: 'benef', period: 'mois', ...local.get('juga-dash-hero', {}) };
export const title = 'Accueil';
export function render(root) {
  const items = stock();
  root.append(field(items), h('div.home', h('div', todo(items)), h('aside', welcome(items), film(), taxAlert(items), agenda(), lastSales(items))));
}

function field(items) {
  const p = period(view.period), now = Date.now(), f = METRICS[view.metric];
  const cur = soldBetween(items, p.from, p.to), before = sum(soldBetween(items, p.prev.from, p.prev.to), f), total = sum(cur, f), diff = total - before;
  const fmt = view.metric === 'ventes' ? v => String(Math.round(v)) : view.metric === 'benef' ? signed : eurs;
  const pick = key => v => { view[key] = v; local.set('juga-dash-hero', view); draw(); };
  const draw = () => box.replaceWith(field(items));
  const g = monthGoal(items, S.bud[S.member ? 'objectif_' + S.member : 'objectif']), dorm = rule(S.bud, 'dorm');
  const word = { benef: 'de bénéfice', ca: 'de chiffre d’affaires', ventes: cur.length > 1 ? 'ventes' : 'vente' }[view.metric];
  const others = [view.metric !== 'ventes' && plural(cur.length, 'vente'), view.metric !== 'ca' && eurs(sum(cur, price)) + ' encaissés', view.metric !== 'benef' && signed(sum(cur, gain)) + ' de bénéfice', sellDelay(cur) != null && 'vendu en ' + plural(sellDelay(cur), 'jour') + ' en moyenne'].filter(Boolean);
  const live = items.filter(a => ['En vente', 'Réservé'].includes(a.statut));
  const sleeping = live.filter(a => a.statut === 'En vente' && Math.floor((now - (a.enVente || a.ajout)) / 864e5) >= dorm);
  const box = h('section.hero', { 'aria-label': 'Chiffres et portant' },
    h('div.hero-bar', seg([['benef', 'Bénéfice'], ['ca', 'Chiffre d’affaires'], ['ventes', 'Ventes']], view.metric, pick('metric'), 'Chiffre affiché'),
      seg([['semaine', 'Semaine'], ['mois', 'Mois'], ['annee', 'Année']], view.period, pick('period'), 'Période')),
    h('div.hero-main',
      h('div.hero-num', h('h1', p.title), h('div.hero-fig', figure('home:' + S.member + view.metric + view.period, total, fmt), h('span', word)),
        h('p', diff ? [h('b', view.metric === 'ventes' ? plural(Math.abs(diff), 'vente') : eurs(Math.abs(diff))), ' de ' + (diff > 0 ? 'plus' : 'moins') + ' que ' + p.vs + '.'] : 'Pareil que ' + p.vs + '.'),
        h('p.soft', up(others.join(', ')) + '.')),
      h('div.hero-side',
        bars(p.buckets.map(b => { const V = soldBetween(items, b.from, b.to); return { label: up(b.label), tick: b.tick, value: sum(V, f), future: b.from > now, now: now >= b.from && now < b.to, more: view.metric !== 'ventes' && V.length ? plural(V.length, 'vente') : '' }; }), fmt, { name: 'Détail de la période' }),
        h('button.goal', { type: 'button', onclick: goalSheet }, g.goal ? [
          h('span.goal-text', h('b', 'Objectif du mois : ' + g.pct + ' %'), h('span', g.done >= g.goal ? 'Atteint, bravo' : g.pace != null ? 'À ce rythme : ' + eurs(Math.round(g.pace)) + ' sur ' + eurs(g.goal) : eurs(g.done) + ' sur ' + eurs(g.goal) + ', ' + plural(g.left, 'jour') + ' restants')),
          h('span.goal-bar', fill(h('i'), 'goal' + S.member, Math.max(0, Math.min(100, g.pct))), g.pace != null && g.pace < g.goal && g.pace > 0 && h('u', { style: { left: Math.min(100, g.pace / g.goal * 100) + '%' } }))
        ] : h('span.goal-text', h('b', 'Fixer un objectif du mois'), h('span', 'Juga te dira si tu tiens le rythme'))))),
    rail(live, { dorm, open: openArticle, more: () => go('stock?statut=En vente'), add: () => go('article') }),
    h('div.hero-foot', h('p', live.length ? [h('b', plural(live.length, 'article') + ' en vente'), ', ' + eurs(sum(live, a => a.prix)) + ' affichés, ' + signed(sum(live, gain)) + ' à la clé.'] : 'Ton portant est vide. Accroche ton premier article.'),
      sleeping.length > 0 && h('div.row', h('span.sticker', plural(sleeping.length, 'article') + (sleeping.length > 1 ? ' dorment' : ' dort') + ' depuis plus de ' + dorm + ' jours'), btn('Baisser de ' + rule(S.bud, 'baisse') + ' %', () => lower(sleeping.map(a => a.id)), 'small'))));
  return box;
}

/* ---- Checklist du jour : partagée entre les appareils ---- */
const SECS = { colis: 'Colis à déposer', vinted: 'Prix à reporter sur Vinted', resa: 'Réservations à relancer', prix: 'Prix à baisser', photos: 'Photos à faire', vente: 'À mettre en vente' };
const open = new Set(); let ticked = '', tickedAt = 0;
function checklist(tasks) {
  const key = 'today_' + (S.member || 'commun'), date = dayKey(new Date()), cur = S.bud[key]?.date === date ? S.bud[key] : { date, seen: {}, checked: [] };
  const seen = { ...cur.seen }; let fresh = false;
  for (const t of tasks) if (!seen[t.key]) { seen[t.key] = { label: name(t.a), sec: t.sec }; fresh = true; }
  if (fresh && S.budReady) budget(b => { b[key] = { ...cur, seen }; }, { quiet: true });
  const live = new Set(tasks.map(t => t.key)), checked = new Set(cur.checked);
  return { seen, checked, total: Object.keys(seen).length, done: Object.keys(seen).filter(k => !live.has(k) || checked.has(k)).length,
    toggle(k) { budget(b => { const c = b[key]?.date === date ? b[key] : { date, seen, checked: [] }; b[key] = { ...c, checked: c.checked.includes(k) ? c.checked.filter(x => x !== k) : [...c.checked, k] }; }); } };
}
function todo(items) {
  const tasks = todayTasks(items, S.bud), c = checklist(tasks), left = tasks.filter(t => !c.checked.has(t.key)).length;
  const act = t => ({
    colis: ['Fiche colis', () => parcelSheet(t.a.id)], vinted: ['C’est fait', () => vintedDone(t.a.id)], resa: ['Remettre en vente', () => setStatus(t.a.id, 'En vente')],
    prix: t.next ? ['Baisser', () => lower(t.a.id)] : ['Voir', () => openArticle(t.a.id)], photos: ['Ajouter', () => go('article/' + t.a.id)], vente: ['Mettre en vente', () => setStatus(t.a.id, 'En vente')]
  }[t.sec]);
  const box = h('section.sheetlike.todo', h('header', h('h2', 'À faire aujourd’hui'), c.total > 0 && h('span.todo-count', c.done + ' sur ' + c.total), c.total > 0 && h('div.meter.day-meter', { role: 'img', 'aria-label': 'Progression du jour : ' + c.done + ' sur ' + c.total }, fill(h('i'), 'jour' + S.member, c.done / c.total * 100))));
  if (!tasks.length) { box.append(empty(c.total ? 'Tout est fait' : 'Rien ne presse', c.total ? 'Les ' + c.total + ' tâches du jour sont réglées.' : 'Les colis à déposer, les prix à baisser et les photos à faire arrivent ici tout seuls.')); return box; }
  if (!left) box.append(h('p.note.good', 'Tout est coché pour aujourd’hui.'));
  for (const [sec, label] of Object.entries(SECS)) {
    const rows = tasks.filter(t => t.sec === sec); if (!rows.length) continue;
    const all = open.has(sec), shown = all ? rows : rows.slice(0, 4);
    box.append(h('div.todo-sec', { data: { sec } }, h('h3', label, h('small', String(rows.length))), h('ul', shown.map(t => {
      const on = c.checked.has(t.key), [text, fn] = act(t);
      return h('li', { data: { k: 't' + t.key }, class: [on && 'on', on && ticked === t.key && firstTime('coche' + t.key + tickedAt) && 'just', t.bad && 'late'].filter(Boolean).join(' ') },
        h('button.tickbox', { type: 'button', role: 'checkbox', 'aria-checked': String(on), 'aria-label': name(t.a), onclick: () => { buzz(); ticked = t.key; tickedAt = Date.now(); c.toggle(t.key); } }),
        thumb(t.a), h('button.todo-name', { type: 'button', onclick: () => openArticle(t.a.id) }, h('b', name(t.a)), h('small', up(t.note))), btn(text, fn, 'small'));
    })), rows.length > 4 && btn(all ? 'Réduire' : 'Voir les ' + (rows.length - 4) + ' autres', () => { all ? open.delete(sec) : open.add(sec); const root = box.parentNode, play = track(root); box.replaceWith(todo(items)); play(); }, 'ghost small')));
  }
  return box;
}

function welcome(items) {
  if (items.length || S.member) return null;
  return h('section.sheetlike', h('h2', 'Par où commencer'), h('ol.start', h('li', h('b', 'Ajoute un article'), ' avec une photo et son prix d’achat.'), h('li', h('b', 'Quand il part'), ', touche « Vendu » : Juga calcule ton bénéfice et ouvre la fiche colis.'), h('li', h('b', 'Avant d’acheter'), ', demande un verdict : il se base sur tes ventes passées.')), h('div.row', btn('Ajouter un article', () => go('article'), 'main', 'plus')));
}
/* Les dix premiers jours du mois : le film du mois qui vient de finir. */
function film() {
  const r = monthReady(), key = 'juga-film-vu', stamp = r && r.y + '-' + r.m; if (!r || new Date().getDate() > 10 || local.get(key) === stamp) return null;
  const box = h('section.sheetlike.film', h('header', h('h2', 'Ton mois ' + r.de + ' est prêt'), iconBtn('x', 'Masquer', () => { local.set(key, stamp); box.remove(); })), h('p', 'Bénéfice, meilleure vente, marque du mois : une minute pour tout voir.'), btn('Regarder', () => { local.set(key, stamp); openRetro(r.y, r.m); }, '', 'right'));
  return box;
}
function taxAlert(items) {
  const hot = dac7(S.articles, S.bud, names()).filter(g => g.level !== 'ok'); if (!hot.length) return null;
  const over = hot.some(g => g.level === 'atteint'), key = 'juga-dac7-vu', stamp = new Date().getFullYear() + (over ? 'atteint' : 'proche');
  if (local.get(key) === stamp) return null;
  const box = h('section.sheetlike.tax', h('header', h('h2', over ? 'Seuil fiscal dépassé' : 'Seuil fiscal bientôt atteint'), iconBtn('x', 'Masquer', () => { local.set(key, stamp); box.remove(); })),
    hot.map(g => h('p', h('b', g.who), ' : ' + plural(g.n, 'vente') + ' et ' + eurs(g.ca) + ' cette année.')),
    h('p.note', 'À partir de ' + DAC7.ventes + ' ventes ou ' + eurs(DAC7.montant) + ' dans l’année, Vinted transmet le total aux impôts (règle DAC7). Ce n’est pas forcément un impôt à payer. Garde tes preuves d’achat.'), btn('Voir le bilan de l’année', () => go('argent/bilan'), 'small'));
  return box;
}
function agenda() {
  const today = dayKey(new Date()), clock = new Date().toTimeString().slice(0, 5);
  const all = S.bud.events.filter(mine).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)), now = all.filter(e => e.date === today), next = all.filter(e => e.date > today).slice(0, now.length ? 1 : 3);
  return h('section.sheetlike', h('header', h('h2', up(fmtDay(Date.now(), { weekday: 'long', day: 'numeric', month: 'long' }))), iconBtn('plus', 'Ajouter un événement', () => eventSheet({ date: today }))),
    now.length ? h('div.events', now.map(e => eventRow(e, { past: e.end < clock }))) : h('p.note', 'Rien au planning aujourd’hui.'),
    next.length > 0 && h('div.events', h('h3', 'Ensuite'), next.map(e => eventRow(e, { day: true }))));
}
function lastSales(items) {
  const V = items.filter(a => isSold(a) && a.vente).sort((a, b) => b.vente - a.vente).slice(0, 5);
  return h('section.sheetlike', h('header', h('h2', 'Dernières ventes'), V.length > 0 && btn('Toutes', () => go('stock?statut=Vendu'), 'ghost small')),
    V.length ? h('ul.sales', V.map(a => h('li', h('button', { type: 'button', onclick: () => openArticle(a.id) }, thumb(a), h('span', h('b', name(a)), h('small', up(ago(a.vente)) + (a.member && !S.member ? ', par ' + a.member : ''))), h('span.r', h('b', eurs(a.vendu)), h('small', { class: gain(a) < 0 ? 'bad' : 'ok' }, signed(gain(a)))))))) : h('p.note', 'Ta première vente apparaîtra ici.'));
}
