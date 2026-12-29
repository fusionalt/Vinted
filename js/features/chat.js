/* Messagerie du duo : table juga_messages, temps réel, avec relecture automatique si le direct tombe. */
import { S, article, emit, names, on } from '../core/store.js';
import { gain, isSold, name, price } from '../core/model.js';
import { DAY, clean, eurs, fmtDay, fmtTime, h, signed, up, uuid } from '../core/util.js';
import { btn, empty, icon, iconBtn, input, seg, sheet, thumb, toast } from '../ui/ui.js';
import { openArticle } from '../core/actions.js';
import { go, parse } from '../core/router.js';

const C = { rows: new Map(), ready: false, older: false, live: false, author: '', unread: 0, note: '', sql: false, sending: false, retry: null, typing: '', draft: '', find: '', view: 'Tout' };
let channel = null, owner = null, cursor = 0, loading = false, typingTimer, lastTyping = 0, log = null, line = null;
export const unread = () => C.unread;
export const draft = text => { C.draft = text; };
const visible = () => !document.hidden && parse().sub === 'messages';
const problem = e => ['42P01', 'PGRST205'].includes(e?.code) ? 'Il manque les tables de la messagerie : lance messagerie.sql dans Supabase (SQL Editor).'
  : e?.code === '42501' ? 'Supabase refuse l’accès : relance messagerie.sql.' : ['PGRST301', 'PGRST303'].includes(e?.code) ? 'Ta session a expiré. Reconnecte-toi.' : 'Messagerie injoignable. Nouvel essai automatique.';

export function connect() {
  const id = S.sb && S.uid || null; if (id === owner) return;
  if (channel) { S.sb?.removeChannel(channel); channel = null; }
  owner = id; cursor = 0; C.rows = new Map(); Object.assign(C, { ready: false, older: false, live: false, unread: 0, note: '', sql: false, sending: false, retry: null, typing: '', draft: '' });
  if (!id) return;
  C.author = localStorage.getItem('juga-chat-author:' + id) || ''; sync();
  channel = S.sb.channel('juga-chat-' + id)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'juga_messages', filter: 'user_id=eq.' + id }, c => { if (owner === id) { receive(c.new, true); draw(); } })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'juga_typing', filter: 'user_id=eq.' + id }, c => {
      const r = c.new; if (owner !== id || !r?.author || r.author === C.author || Date.now() - Date.parse(r.touched_at) > 6000) return;
      C.typing = r.author + ' écrit…'; state(); clearTimeout(typingTimer); typingTimer = setTimeout(() => { C.typing = ''; state(); }, 4500);
    }).subscribe(s => { if (owner !== id) return; C.live = s === 'SUBSCRIBED'; if (C.live) sync(); });
}
function receive(row, fresh) {
  if (row.user_id !== owner || C.rows.has(row.seq)) return;
  C.rows.set(row.seq, row); cursor = Math.max(cursor, row.seq);
  if (fresh && row.author !== C.author) { C.typing = ''; if (!visible()) { C.unread++; emit('chat'); toast('Message de ' + row.author + ' : ' + row.body.slice(0, 60)); } }
}
async function sync() {
  if (loading || !owner) return; loading = true; const id = owner, first = !C.ready, before = C.rows.size;
  try {
    let from = Math.max(0, cursor - 50);       // petit recouvrement : les numéros peuvent arriver dans le désordre
    for (;;) {
      let q = S.sb.from('juga_messages').select('*').eq('user_id', id); if (!first) q = q.gt('seq', from);
      const { data, error } = await q.order('seq', { ascending: !first }).limit(50);
      if (owner !== id) return; if (error) throw error;
      data.forEach(r => receive(r, !first)); if (first) C.older = data.length === 50;
      if (first || data.length < 50) break; from = data.at(-1).seq;
    }
    const was = C.note; C.ready = true; C.note = ''; C.sql = false; if (first || before !== C.rows.size || was) draw(first); state();
  } catch (e) { if (owner === id) { C.note = problem(e); C.sql = /sql/.test(C.note); state(); } } finally { loading = false; }
}
async function older() {
  const id = owner, min = Math.min(...C.rows.keys()), { data, error } = await S.sb.from('juga_messages').select('*').eq('user_id', id).lt('seq', min).order('seq', { ascending: false }).limit(50);
  if (owner !== id) return; if (error) return toast('Historique indisponible pour l’instant.');
  const height = log?.scrollHeight || 0, top = log?.scrollTop || 0; data.forEach(r => receive(r)); C.older = data.length === 50; draw(); if (log) log.scrollTop = log.scrollHeight - height + top;
}
async function send(body) {
  const id = owner; body = body.trim(); if (!id || !body || !C.author || !C.ready || C.sending) return false;
  if (C.retry?.body !== body || C.retry.author !== C.author) C.retry = { request_id: uuid(), user_id: id, author: C.author, body };
  C.sending = true; state();
  try {
    let { data, error } = await S.sb.from('juga_messages').insert(C.retry).select().single();
    if (error?.code === '23505') ({ data, error } = await S.sb.from('juga_messages').select('*').eq('user_id', id).eq('request_id', C.retry.request_id).single());
    if (error) throw error; if (owner !== id) return false;
    receive(data); C.retry = null; C.draft = ''; C.note = ''; return true;
  } catch (e) { C.note = 'Message pas envoyé, ton texte est gardé. ' + problem(e); return false; } finally { C.sending = false; state(); draw(true); }
}

/* Fil : messages + ventes et ajouts des 14 derniers jours. */
function activity() {
  const since = Date.now() - 14 * DAY, out = [];
  for (const a of S.articles) {
    if (isSold(a) && a.vente > since) out.push({ t: a.vente, a, text: (a.member || 'L’équipe') + ' a vendu ' + name(a) + ' ' + eurs(price(a)) + ' (' + signed(gain(a)) + ')' });
    if (a.ajout > since) out.push({ t: a.ajout, a, text: (a.member || 'L’équipe') + ' a ajouté ' + name(a) });
  }
  return out;
}
function bubble(row) {
  const m = /^📎 (.+?) \[#(\d+)\](?:\n([\s\S]*))?$/.exec(row.body), a = m && article(m[2]), t = Date.parse(row.created_at);
  return h('article.msg', { class: row.author === C.author && 'mine' }, h('small', row.author + ', ' + fmtTime(t)),
    m ? [h('button.msg-art', { type: 'button', disabled: !a, onclick: () => openArticle(+m[2]) }, thumb(a || {}), h('span', h('b', a ? name(a) : m[1]), h('small', a ? a.statut + ', ' + eurs(price(a)) : 'Article retiré du stock'))), m[3] && h('p', m[3])] : h('p', row.body));
}
function draw(bottom) {
  if (!log?.isConnected && !bottom && !log) return;
  if (!log) return;
  const near = log.scrollHeight - log.scrollTop - log.clientHeight < 80, q = clean(C.find);
  const items = [...(C.view === 'Activité' ? [] : [...C.rows.values()].map(r => ({ t: Date.parse(r.created_at), r, text: r.author + ' ' + r.body }))), ...(C.view === 'Messages' ? [] : activity())].filter(x => !q || clean(x.text).includes(q)).sort((a, b) => a.t - b.t);
  const out = []; let day = '';
  if (C.older && C.view !== 'Activité') out.push(h('div.row.center', btn('Messages plus anciens', older, 'small')));
  for (const x of items) {
    const d = up(fmtDay(x.t, { weekday: 'long', day: 'numeric', month: 'long' })); if (d !== day) out.push(h('time.msg-day', day = d));
    out.push(x.r ? bubble(x.r) : h('button.msg-event', { type: 'button', onclick: () => openArticle(x.a.id) }, x.text));
  }
  if (!items.length) out.push(empty(q ? 'Aucun résultat' : 'Rien pour l’instant', q ? 'Essaie un autre mot.' : 'Écris le premier message, ou partage un article.'));
  log.replaceChildren(...out); if (bottom || near) log.scrollTop = log.scrollHeight;
}
function state() { if (!line?.isConnected) return; line.textContent = C.note || C.typing || (C.sending ? 'Envoi…' : ''); line.className = 'chat-line' + (C.note ? ' bad' : ''); }

export function renderChat(root) {
  if (S.mode === 'guest') return void root.append(empty('La messagerie a besoin d’un compte', 'Connecte-toi au compte partagé pour vous écrire.'));
  connect(); if (C.unread) { C.unread = 0; emit('chat'); } sync();
  const text = h('textarea', { rows: 1, maxLength: 2000, value: C.draft, placeholder: C.author ? 'Écris à ' + (names().find(n => n !== C.author) || 'l’équipe') : 'Choisis d’abord qui tu es', disabled: !C.author, 'aria-label': 'Message',
    oninput() { C.draft = text.value; grow(); const now = Date.now(); if (C.author && C.ready && text.value.trim() && now - lastTyping > 2000) { lastTyping = now; S.sb.from('juga_typing').upsert({ user_id: owner, author: C.author, touched_at: new Date().toISOString() }, { onConflict: 'user_id,author' }).then(() => {}, () => {}); } },
    onkeydown(e) { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) { e.preventDefault(); form.requestSubmit(); } } });
  const grow = () => { text.style.height = 'auto'; text.style.height = Math.min(140, text.scrollHeight + 2) + 'px'; };
  const form = h('form.chat-form', { async onsubmit(e) { e.preventDefault(); if (await send(text.value)) { text.value = ''; grow(); } text.focus(); } },
    iconBtn('clip', 'Joindre un article', () => attach(text.value)), text, h('button.ib.main', { type: 'submit', 'aria-label': 'Envoyer' }, icon('send')));
  const find = input({ type: 'search', value: C.find, placeholder: 'Chercher', 'aria-label': 'Chercher dans les messages', oninput: () => { C.find = find.value; draw(); } });
  const again = () => { root.replaceChildren(); renderChat(root); };
  log = h('div.chat-log', { role: 'log', 'aria-label': 'Conversation' }); line = h('p.chat-line', { role: 'status' });
  root.append(h('section.chat.sheetlike', h('div.chat-bar', h('div.row', h('span', 'J’écris en tant que'), seg(names(), C.author, n => { C.author = n; C.retry = null; localStorage.setItem('juga-chat-author:' + S.uid, n); again(); }, 'Auteur')), h('div.row', seg(['Tout', 'Messages', 'Activité'], C.view, v => { C.view = v; again(); }, 'Affichage'), h('label.search', icon('search'), find))),
    log, line, h('div.chat-quick', ['Colis déposé', 'Je m’en occupe', 'Tu valides le prix ?', 'Photos faites'].map(q => h('button.chip', { type: 'button', disabled: !C.author, onclick: () => { text.value = (text.value.trim() ? text.value.trim() + ' ' : '') + q; C.draft = text.value; text.focus(); } }, q))), form));
  draw(true); state(); requestAnimationFrame(() => { if (log) log.scrollTop = log.scrollHeight; });
  const share = sessionStorage.getItem('juga-share'); if (share) { sessionStorage.removeItem('juga-share'); if (C.author) sendArticle(article(+share), ''); else toast('Choisis qui tu es, puis joins l’article avec le trombone.'); }
}
const sendArticle = (a, note) => a && send('📎 ' + name(a) + ' · ' + eurs(price(a)) + ' [#' + a.id + ']' + (note.trim() ? '\n' + note.trim() : ''));
function attach(note) {
  if (!C.author) return toast('Choisis d’abord qui tu es.');
  sheet({ title: 'Joindre un article', render(body, api) {
    const list = h('ul.sales'), q = input({ type: 'search', placeholder: 'Nom, marque…', data: { focus: '' }, oninput: () => show() });
    const show = () => { const w = clean(q.value); list.replaceChildren(...S.articles.filter(a => clean(name(a)).includes(w)).sort((a, b) => b.ajout - a.ajout).slice(0, 12).map(a => h('li', h('button', { type: 'button', onclick: async () => { api.close(); if (await sendArticle(a, note)) go('equipe/messages'); } }, thumb(a), h('span', h('b', name(a)), h('small', a.statut)), h('span.r', eurs(price(a))))))); };
    body.append(q, list); show();
  } });
}
on('entered', connect); on('change', d => { if (d === 'enter') connect(); if (d === 'stock' && log?.isConnected) draw(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && owner) sync(); }); addEventListener('online', sync);
let lastPoll = 0; setInterval(() => { if (document.hidden || !owner) return; const wait = visible() && !C.live ? 3500 : 20000; if (Date.now() - lastPoll >= wait) { lastPoll = Date.now(); sync(); } }, 3500);
