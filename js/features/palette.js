/* Ctrl K : une seule barre pour chercher, agir et demander à Jugia. */
import { S, names, setMember, stock } from '../core/store.js';
import { isSold, name, parseEvent, price, size } from '../core/model.js';
import { clean, eurs, fmtDay, h, up } from '../core/util.js';
import { btn, icon, iconBtn, sheet, thumb, toast } from '../ui/ui.js';
import { go } from '../core/router.js';
import { expenseSheet, goalSheet, moneySheet, openArticle, taskSheet } from '../core/actions.js';
import { eventSheet } from '../pages/planning.js';
import { labelSheet } from './labels.js';
import { ACTIONS, ask, perform, recap } from './jugia.js';
import { buyLot, checkPlace, repliesSheet, shortcuts } from './tools.js';
import { openRetro } from './retro.js';

const COMMANDS = [['plus', 'Ajouter un article', () => go('article'), 'nouveau vetement'], ['spark', 'Récap du jour', null, 'resume bilan'], ['buy', 'Verdict d’achat', () => go('acheter'), 'negocier acheter'], ['box', 'Colis à déposer', () => go('colis'), 'expedition envoi'], ['money', 'Nouvelle dépense', () => expenseSheet(), 'achat budget'], ['money', 'Nouvel apport', () => moneySheet(), 'argent budget'], ['check', 'Nouvelle tâche', () => taskSheet(), 'todo'], ['clock', 'Nouvel événement', () => eventSheet({}), 'planning calendrier'], ['stock', 'Acheté en lot', () => buyLot(), 'repartir plusieurs articles'], ['send', 'Réponses prêtes', () => repliesSheet(), 'message acheteur vinted copier'], ['list', 'Vérifier un rangement', () => checkPlace(), 'inventaire sac controle'], ['spark', 'Le film du mois', () => openRetro(), 'retrospective resume image'],
  ['print', 'Imprimer des étiquettes', () => labelSheet(), 'qr sac rangement'], ['tag', 'Fixer l’objectif du mois', () => goalSheet(), 'but'], ['stock', 'Articles qui dorment', () => go('stock?statut=En vente&only=dort'), 'vieux baisse'], ['camera', 'Articles sans photo', () => go('stock?statut=Actifs&only=photo'), ''], ['money', 'Statistiques', () => go('argent/stats'), 'marques graphiques'], ['money', 'Bilan de l’année', () => go('argent/bilan'), 'impots dac7 pdf csv'], ['team', 'Messages', () => go('equipe/messages'), 'chat'], ['clock', 'Planning', () => go('equipe/planning'), 'agenda'], ['gear', 'Réglages', () => go('reglages'), 'options theme animations'], ['list', 'Raccourcis clavier', () => shortcuts(), 'touches aide']];
let talk = [], scope = '';
export function openPalette(first = '') {
  const here = (S.uid || 'invité') + S.member; if (scope !== here) { talk = []; scope = here; }
  let active = 0, ticket = 0, voice = null;
  sheet({ title: 'Chercher ou demander', cls: 'palette', onclose: () => { ticket++; voice?.abort(); }, render(body, api) {
    const q = h('input', { type: 'text', value: first, placeholder: 'Un article, une action, une question…', 'aria-label': 'Chercher ou demander à Jugia', autocomplete: 'off', data: { focus: '' }, oninput: () => { active = 0; list(); }, onkeydown: key }), out = h('div.pal-out', { role: 'listbox', 'aria-label': 'Résultats' }), log = h('div.pal-log', { 'aria-live': 'polite' });
    const run = fn => () => { api.close(); fn(); };
    function rows() {
      const w = clean(q.value), words = w.split(' ').filter(Boolean), R = [];
      if (!w) return talk.length ? [] : COMMANDS.slice(0, 7).map(([i, t, fn]) => ({ i, t, fn: fn ? run(fn) : () => say('Récap du jour', { reponse: recap() }) }));
      const A = stock().map(a => ({ a, hay: clean([name(a), a.taille, a.couleur, a.location, a.source].join(' ')) })).filter(x => words.every(k => x.hay.includes(k))).sort((x, y) => isSold(x.a) - isSold(y.a) || y.a.ajout - x.a.ajout);
      for (const [i, t, fn, more] of COMMANDS) if (words.every(k => clean(t + ' ' + more).includes(k))) R.push({ i, t, fn: fn ? run(fn) : () => say('Récap du jour', { reponse: recap() }) });
      for (const m of ['', ...names()]) if (w.length > 2 && clean('espace ' + (m || 'commun')).includes(w)) R.push({ i: 'user', t: m ? 'Passer à l’espace ' + m : 'Voir toute l’équipe', fn: run(() => setMember(m)) });
      R.push(...A.slice(0, 6).map(({ a }) => ({ a, t: name(a), s: [size(a), a.location, a.statut].filter(Boolean).join(', '), r: eurs(price(a)), fn: run(() => openArticle(a.id)) })));
      if (A.length > 6) R.push({ i: 'search', t: 'Voir les ' + A.length + ' articles', fn: run(() => go('stock?statut=Tous&q=' + encodeURIComponent(q.value.trim()))) });
      const e = parseEvent(q.value, names()); if (e.date && e.title) R.unshift({ i: 'clock', t: 'Au planning : ' + e.title, s: up(fmtDay(e.date + 'T12:00', { weekday: 'long', day: 'numeric', month: 'long' })) + (e.start ? ' à ' + e.start : ''), fn: run(() => eventSheet({ title: e.title, date: e.date, start: e.start || undefined, end: e.end || undefined, member: e.member || S.member, kind: e.kind })) });
      R.push({ i: 'spark', t: 'Demander à Jugia', s: '« ' + q.value.trim() + ' »', fn: () => question(q.value.trim()), ai: true });
      return R;
    }
    let R = [];
    function list() { R = rows(); out.replaceChildren(...R.map((r, i) => h('button.pal-row', { type: 'button', role: 'option', class: r.ai && 'ai', 'aria-selected': String(i === active), onclick: r.fn, onpointermove: () => { if (active !== i) { active = i; mark(); } } }, r.a ? thumb(r.a) : h('span.pal-ic', icon(r.i)), h('span', h('b', r.t), r.s && h('small', r.s)), r.r && h('span.r', r.r)))); }
    const mark = () => [...out.children].forEach((c, i) => c.setAttribute('aria-selected', String(i === active)));
    function key(e) { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!R.length) return; active = (active + (e.key === 'ArrowDown' ? 1 : -1) + R.length) % R.length; mark(); out.children[active].scrollIntoView({ block: 'nearest' }); } if (e.key === 'Enter') { e.preventDefault(); if (/\?\s*$/.test(q.value) && active === 0) question(q.value.trim()); else R[active]?.fn(); } }
    function drawTalk() {
      log.replaceChildren(...talk.map(m => h('article.turn', { class: m.role === 'user' ? 'me' : 'ai' }, h('p', m.content), m.action && ACTIONS[m.action.type] && typeof m.action.champs === 'object' && btn(ACTIONS[m.action.type], () => { try { const { type, champs } = m.action; api.close(); perform(type, champs || {}); } catch (e) { toast(e.message); } }, 'main small'))), talk.length > 0 && btn('Effacer la conversation', () => { ticket++; talk = []; drawTalk(); list(); }, 'ghost small') || '');
      log.hidden = !talk.length; log.scrollTop = log.scrollHeight;
    }
    const say = (text, a) => { talk.push({ role: 'user', content: text }, { role: 'assistant', content: String(a.reponse || 'Voici ma proposition.').slice(0, 9000), action: a.action }); talk = talk.slice(-24); q.value = ''; drawTalk(); list(); };
    async function question(text) {
      if (!text) return; const t = ++ticket, history = talk.map(({ role, content }) => ({ role, content })); q.value = ''; talk.push({ role: 'user', content: text }, { role: 'assistant', content: 'Jugia réfléchit…' }); drawTalk(); list();
      let a; try { a = await ask(text, history); } catch { a = { reponse: 'Jugia est indisponible. Réessaie dans un instant.' }; }
      if (t !== ticket) { talk = talk.filter(m => m.content !== 'Jugia réfléchit…'); return; } talk.splice(-2); say(text, a);
    }
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const mic = Rec && iconBtn('mic', 'Dicter', () => { if (voice) return voice.stop(); voice = new Rec(); voice.lang = 'fr-FR'; mic.classList.add('on'); voice.onresult = e => { q.value = e.results[0][0].transcript; list(); }; voice.onend = voice.onerror = () => { voice = null; mic.classList.remove('on'); }; try { voice.start(); } catch { voice = null; } });
    body.append(h('div.pal-in', icon('search'), q, mic), log, out); drawTalk(); list();
  } });
}
