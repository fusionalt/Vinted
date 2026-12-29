/* Colis : ce qui doit partir, trié par urgence. */
import { S, patch, stock } from '../core/store.js';
import { isSold, name, parcel, rule, timeLeft } from '../core/model.js';
import { DAY, ago, eurs, fmtDay, h, plural, up } from '../core/util.js';
import { btn, empty, seg, sheet, thumb } from '../ui/ui.js';
import { parcelSheet, parcelSteps } from '../core/actions.js';
import { go } from '../core/router.js';
import { fill, track } from '../ui/motion.js';

let tab = 'todo';
export const title = 'Colis';
export function render(root) {
  const rows = stock().filter(a => isSold(a) && a.envoi).map(a => ({ a, p: parcel(a, S.bud) })), of = k => rows.filter(r => r.p.key === k);
  const todo = of('todo').sort((x, y) => x.p.due - y.p.due), late = todo.filter(r => r.p.late).length, delay = rule(S.bud, 'colis');
  root.append(h('div.head', h('div', h('h1', 'Colis'), h('p', todo.length ? (late ? plural(late, 'colis', 'colis') + ' en retard sur ' + todo.length + ' à déposer.' : 'Prochain dépôt avant ' + fmtDay(todo[0].p.due, { weekday: 'long' }) + '. Délai réglé à ' + delay + ' h.') : 'Aucun colis à déposer.')), btn('Suivre une vente passée', past)),
    seg([['todo', 'À déposer', todo.length], ['transit', 'En route', of('transit').length], ['livre', 'Livrés', of('livre').length]], tab, v => { tab = v; const play = track(root); root.replaceChildren(); render(root); play(); }, 'État des colis'));
  if (tab === 'todo') {
    if (!todo.length) return void root.append(empty('Tout est parti', 'La prochaine vente ouvrira sa fiche colis toute seule.', btn('Voir le stock', () => go('stock'))));
    root.append(h('div.parcels', todo.map(({ a, p }) => h('article.parcel', { data: { k: 'c' + a.id }, class: p.late ? 'late' : p.soon ? 'soon' : '' },
      h('div.parcel-label', thumb(a), h('div', h('b', name(a)), h('small', [a.envoi.acheteur && 'Pour ' + a.envoi.acheteur, a.envoi.avec?.length ? 'avec ' + plural(a.envoi.avec.length, 'autre article', 'autres articles') : eurs(a.vendu)].filter(Boolean).join(', '))), h('strong.parcel-place', a.location || 'Non rangé')),
      h('div.parcel-time', h('span', up(timeLeft(p.left))), h('i', { role: 'img', 'aria-label': 'Délai consommé à ' + Math.round(p.used * 100) + ' %' }, fill(h('u'), 'delai' + a.id, p.used * 100))),
      parcelSteps(a), btn('Acheteur, suivi, message', () => parcelSheet(a.id), 'ghost small')))));
    return;
  }
  const list = of(tab).sort((x, y) => (y.a.envoi.etapes[tab === 'livre' ? 'livre' : 'depose'] || 0) - (x.a.envoi.etapes[tab === 'livre' ? 'livre' : 'depose'] || 0)).slice(0, 60);
  if (!list.length) return void root.append(empty(tab === 'transit' ? 'Rien en route' : 'Aucun colis livré', 'Coche les étapes d’un colis pour le faire avancer.'));
  root.append(h('ul.rows.sheetlike', list.map(({ a }) => { const e = a.envoi, at = e.etapes[tab === 'livre' ? 'livre' : 'depose'], long = tab === 'transit' && Date.now() - at > 10 * DAY;
    return h('li', { data: { k: 'c' + a.id } }, thumb(a), h('button.rows-main', { type: 'button', onclick: () => parcelSheet(a.id) }, h('b', name(a)), h('small', [e.acheteur && 'Pour ' + e.acheteur, e.suivi && 'suivi ' + e.suivi].filter(Boolean).join(', ') || eurs(a.vendu))),
      h('span', { class: long && 'warn' }, (tab === 'livre' ? 'Livré ' : 'Déposé ') + ago(at)), tab === 'transit' && btn('Livré', () => patch(a.id, x => ({ ...x, envoi: { ...x.envoi, etapes: { ...x.envoi.etapes, livre: Date.now() } } })), 'small', 'check')); })));
}
function past() {
  const list = stock().filter(a => isSold(a) && !a.envoi).sort((x, y) => (y.vente || 0) - (x.vente || 0)).slice(0, 40);
  sheet({ title: 'Suivre une vente passée', render(b, s) { b.append(list.length ? h('ul.sales', list.map(a => h('li', h('button', { type: 'button', onclick: () => { s.close(); parcelSheet(a.id); } }, thumb(a), h('span', h('b', name(a)), h('small', 'Vendu ' + fmtDay(a.vente))), h('span.r', eurs(a.vendu)))))) : h('p.note', 'Toutes tes ventes sont déjà suivies.')); } });
}
