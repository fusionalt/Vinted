/* Équipe : tâches, planning, messages et répartition du duo. */
import { S, article, mine, names, teamMoney, teamWrite } from '../core/store.js';
import { gain, isSold, name, share, sum, soldIn } from '../core/model.js';
import { ago, eurs, h, plural, signed } from '../core/util.js';
import { btn, iconBtn, menu, thumb, toast, who } from '../ui/ui.js';
import { openArticle, taskSheet } from '../core/actions.js';
import { go } from '../core/router.js';
import { renderPlanning } from './planning.js';
import { renderChat } from '../features/chat.js';

export const title = 'Équipe';
export const tabs = [['', 'Tâches'], ['planning', 'Planning'], ['messages', 'Messages']];
export function render(root, { sub }) { ({ planning: renderPlanning, messages: renderChat }[sub] || board)(root); }

const stateOf = t => t.done ? 'fait' : t.en_cours ? 'cours' : 'faire';
const COLS = [['faire', 'À faire'], ['cours', 'En cours'], ['fait', 'Terminé']];
function board(root) {
  const tasks = S.team.filter(t => t.kind === 'task' && mine(t)), locked = S.uid && !S.teamReady;
  const move = async (t, to) => { if (stateOf(t) !== to) await teamWrite('update', t, { done: to === 'fait', en_cours: to === 'cours' }); };
  const card = t => {
    const a = t.article && article(t.article), st = stateOf(t);
    return h('article.task', { draggable: !locked, data: { id: t.id, k: 'q' + t.id }, ondragstart: e => { e.dataTransfer.setData('text/plain', t.id); e.dataTransfer.effectAllowed = 'move'; } },
      h('p', t.label), a && h('button.task-art', { type: 'button', onclick: () => openArticle(a.id) }, thumb(a), h('span', name(a))),
      h('footer', who(t.member), h('small', ago(Date.parse(t.created_at))), h('span.grow'),
        st === 'faire' ? btn('Commencer', () => move(t, 'cours'), 'small') : st === 'cours' ? btn('Terminer', () => move(t, 'fait'), 'small') : btn('Rouvrir', () => move(t, 'faire'), 'small ghost'),
        iconBtn('more', 'Actions pour ' + t.label, e => menu(e.currentTarget, [...['', ...names()].filter(m => m !== (t.member || '')).map(m => ['user', m ? 'Donner à ' + m : 'Mettre en commun', () => teamWrite('update', t, { member: m })]), st !== 'faire' && ['undo', 'Remettre à faire', () => move(t, 'faire')], ['trash', 'Supprimer', async () => { if (await teamWrite('delete', t)) toast({ text: 'Tâche supprimée', undo: () => teamWrite('insert', { id: crypto.randomUUID(), kind: 'task', label: t.label, member: t.member || '', article: t.article || '' }) }); }, 'danger']]))));
  };
  root.append(h('div.split.wide-left', h('div', h('div.row.spread', h('p.note', S.teamNote || (tasks.length ? plural(tasks.filter(t => !t.done).length, 'tâche') + ' en attente.' : 'Partagez-vous le travail.')), btn('Nouvelle tâche', () => taskSheet(), 'main', 'plus')),
    h('div.board', COLS.map(([key, label]) => { const list = tasks.filter(t => stateOf(t) === key), shown = key === 'fait' ? list.slice(0, 8) : list;
      return h('section.lane', { data: { col: key }, ondragover: e => { e.preventDefault(); e.currentTarget.classList.add('over'); }, ondragleave: e => { if (!e.currentTarget.contains(e.relatedTarget)) e.currentTarget.classList.remove('over'); }, ondrop: e => { e.preventDefault(); e.currentTarget.classList.remove('over'); const t = tasks.find(x => x.id === e.dataTransfer.getData('text/plain')); if (t) move(t, key); } },
        h('h2', label, h('small', String(list.length))), shown.map(card), !list.length && h('p.note', { faire: 'Rien à faire.', cours: 'Glisse une tâche ici, ou touche « Commencer ».', fait: 'Les tâches finies arrivent ici.' }[key]), list.length > shown.length && h('p.note', 'Et ' + (list.length - shown.length) + ' plus anciennes.')); }))),
    h('aside', duo())));
}
/* Qui a gagné quoi : les ventes en commun sont réparties selon la part choisie dans les réglages. */
function duo() {
  const y = new Date().getFullYear(), V = soldIn(S.articles, y), common = sum(V.filter(a => !names().includes(a.member)), gain), p = share(S.bud), parts = names().map((n, i) => {
    const own = V.filter(a => a.member === n); return { n, own: sum(own, gain), sales: own.length, total: sum(own, gain) + common * (i ? 1 - p : p), put: teamMoney(n) + sum(S.bud.apports.filter(x => x.member === n), x => x.montant), live: S.articles.filter(a => a.member === n && !isSold(a)).length };
  }), all = sum(parts, x => Math.max(0, x.total));
  return h('section.sheetlike.duo', h('h2', 'Le duo en ' + y), all > 0 && h('div.duo-bar', { role: 'img', 'aria-label': parts.map(x => x.n + ' ' + eurs(x.total)).join(', ') }, parts.map(x => h('i', { style: { flexGrow: Math.max(.02, x.total / all) } }))),
    h('div.duo-two', parts.map(x => h('div', h('div.row', who(x.n), h('b', x.n)), h('strong', signed(x.total)), h('small', plural(x.sales, 'vente') + ', ' + eurs(x.put) + ' apportés, ' + plural(x.live, 'article') + ' en cours')))),
    h('p.note', common ? 'Dont ' + eurs(common) + ' de ventes en commun, partagées ' + Math.round(p * 100) + ' / ' + Math.round(100 - p * 100) + '. ' : 'Bénéfice de l’année par personne. ', h('button.link', { type: 'button', onclick: () => go('reglages/equipe') }, 'Changer le partage')));
}
