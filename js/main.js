/* Démarrage de Juga : cadre de l'app, navigation, affichage des pages. */
import { S, names, on, put, setMember, start, enterGuest, emit } from './core/store.js';
import { parcel, placeKey, places } from './core/model.js';
import { h, plural } from './core/util.js';
import { applyLook, isDark, setLook } from './core/look.js';
import { go, parse } from './core/router.js';
import { $, btn, closeSheets, forgetFigures, icon, iconBtn, menu, refreshSheets, seg, sheet, sheetOpen, toast, typing, ask } from './ui/ui.js';
import { applyMotion, buzz, launch, reveal, slidePill, swap, track } from './ui/motion.js';
import { buyLot, shortcuts } from './features/tools.js';
import { expenseSheet } from './core/actions.js';
import { eventSheet } from './pages/planning.js';
import { openPalette } from './features/palette.js';
import { unread } from './features/chat.js';
import { hideAuth, showAuth, welcomeTeam } from './pages/auth.js';
import * as home from './pages/home.js';
import * as stockPage from './pages/stock.js';
import * as articlePage from './pages/article.js';
import * as parcels from './pages/parcels.js';
import * as buy from './pages/buy.js';
import * as money from './pages/money.js';
import * as team from './pages/team.js';
import * as settings from './pages/settings.js';

const PAGES = { accueil: home, stock: stockPage, article: articlePage, colis: parcels, acheter: buy, argent: money, equipe: team, reglages: settings };
const NAV = [['accueil', 'home', 'Accueil'], ['stock', 'stock', 'Stock'], ['colis', 'box', 'Colis'], ['acheter', 'buy', 'Acheter'], ['argent', 'money', 'Argent'], ['equipe', 'team', 'Équipe']];
applyLook(); applyMotion();
const opening = launch();

/* ---- Cadre ---- */
const navLink = ([page, ico, label], cls = '') => h('a.nav-a', { href: '#/' + (page === 'accueil' ? '' : page), class: cls, data: { page } }, icon(ico), h('span', label), h('em', { data: { badge: page }, hidden: true }));
const spaceBox = h('div#space'), syncBox = h('p#sync', { role: 'status' }), view = h('main#view', { tabindex: -1 });
const logo = () => h('a.logo', { href: '#/', 'aria-label': 'Juga, accueil' }, h('span.wordmark', { 'aria-hidden': 'true' }));
$('app').append(h('aside#side', logo(), h('button.side-search', { type: 'button', onclick: () => openPalette() }, icon('search'), h('span', 'Chercher, demander'), h('kbd', 'Ctrl K')), h('nav', { 'aria-label': 'Pages' }, NAV.map(n => navLink(n))), btn('Ajouter un article', () => go('article'), 'main side-add', 'plus'), h('span.grow'), spaceBox, syncBox, navLink(['reglages', 'gear', 'Réglages'])),
  h('header#top', logo(), h('span.grow'), h('button#top-space', { type: 'button', onclick: pickSpace }), iconBtn('search', 'Chercher ou demander', () => openPalette())), view,
  h('nav#tabs', { 'aria-label': 'Onglets' }, navLink(NAV[0]), navLink(NAV[1]), h('a.tab-add', { href: '#/article', 'aria-label': 'Ajouter un article' }, icon('plus')), navLink(NAV[2]), h('button.nav-a', { type: 'button', id: 'tab-menu', onclick: more }, icon('menu'), h('span', 'Menu'), h('em', { data: { badge: 'equipe' }, hidden: true }))));
/* Appui long sur « + » : les autres ajouts. */
{
  const plus = document.querySelector('.tab-add'); let timer = 0, long = false;
  const open = () => { long = true; buzz(15); menu(plus, [['tag', 'Un article', () => go('article')], ['stock', 'Un lot', () => buyLot()], ['money', 'Une dépense', () => expenseSheet()], ['clock', 'Un événement', () => eventSheet({})]]); };
  plus.addEventListener('pointerdown', () => { long = false; clearTimeout(timer); timer = setTimeout(open, 450); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) plus.addEventListener(t, () => clearTimeout(timer));
  plus.addEventListener('contextmenu', e => e.preventDefault()); plus.addEventListener('click', e => { if (long) { e.preventDefault(); long = false; } });
}
function more() {
  sheet({ title: 'Menu', cls: 'more-menu', render: (b, s) => { b.append(h('div.more-grid', [...NAV.slice(3), ['equipe/planning', 'clock', 'Planning'], ['equipe/messages', 'send', 'Messages'], ['reglages', 'gear', 'Réglages']].map(n => { const a = navLink(n); a.addEventListener('click', () => s.close()); return a; })), h('div.field', h('span', 'Espace affiché'), spaces(m => { setMember(m); s.close(); })), h('p.note', S.sync.text)); badges(b); } });
}
const spaces = pick => seg([['', 'Commun'], ...names()], S.member, pick, 'Espace affiché');
function pickSpace() { const L = ['', ...names()]; setMember(L[(L.indexOf(S.member) + 1) % L.length]); toast(S.member ? 'Espace de ' + S.member : 'Toute l’équipe'); }
function frame() {
  spaceBox.replaceChildren(spaces(setMember)); $('top-space').textContent = S.member || 'Commun'; $('top-space').setAttribute('aria-label', 'Espace affiché : ' + (S.member || 'Commun') + '. Toucher pour changer.');
  syncBox.textContent = S.sync.text; syncBox.dataset.state = S.sync.state; $('top').dataset.state = S.sync.state;
  const r = parse(), page = r.page === 'article' ? 'stock' : r.page, bars = [$('side'), $('tabs')], was = bars.map(b => { const a = b.querySelector('.nav-a[aria-current], [data-on]'); return a && [a, a.getBoundingClientRect()]; });
  for (const a of document.querySelectorAll('.nav-a[data-page]')) a.dataset.page.split('/')[0] === page && !a.dataset.page.includes('/') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  $('tab-menu').toggleAttribute('data-on', ['acheter', 'argent', 'equipe', 'reglages'].includes(page)); badges(document);
  bars.forEach((b, i) => { const a = b.querySelector('.nav-a[aria-current], [data-on]'); if (a && was[i] && was[i][0] !== a) slidePill(a, was[i][1]); });
}
function badges(root) {
  const todo = S.articles.map(a => parcel(a, S.bud)).filter(p => p?.key === 'todo'), late = todo.some(p => p.late), set = (k, n, bad) => { for (const e of root.querySelectorAll(`[data-badge="${k}"]`)) { e.hidden = !n; e.textContent = n; e.classList.toggle('late', !!bad); } };
  set('colis', todo.length, late); set('equipe', unread()); set('equipe/messages', unread());
  if (root === document && S.mode === 'user') { if (todo.length) navigator.setAppBadge?.(todo.length).catch(() => {}); else navigator.clearAppBadge?.().catch(() => {}); }
}

/* ---- Pages ---- */
let shown = '', stale = false;
function draw() {
  const r = parse(), mod = PAGES[r.page] || home, root = h('div.page', { class: 'p-' + (PAGES[r.page] ? r.page : 'accueil') });
  let body = root;
  if (mod.tabs) { const base = r.page; root.append(h('div.head', h('h1', mod.title)), h('nav.subnav', { 'aria-label': mod.title }, mod.tabs.map(([k, l]) => h('a', { href: '#/' + base + (k ? '/' + k : ''), 'aria-current': k === r.sub ? 'page' : null }, l, base === 'equipe' && k === 'messages' && unread() > 0 && h('em', String(unread())))))); body = h('div.sub'); root.append(body); }
  try { mod.render(body, r); } catch (e) { console.error(e); body.replaceChildren(h('div.empty', h('strong', 'Cette page n’a pas pu s’afficher'), h('p', e.message), btn('Recharger', () => location.reload(), 'main'))); }
  return { root, mod, r };
}
function route() {
  if (S.mode === 'boot' || S.mode === 'out') return;
  const r = parse(), key = r.page + '/' + r.sub, mod = PAGES[r.page] || home, moved = key !== shown;
  stale = false; mod.enter?.(r.query, r.sub); if (moved) forgetFigures();
  const show = () => { const { root } = draw(); view.replaceChildren(root); shown = key; frame(); document.title = (r.page === 'accueil' ? '' : mod.title + ', ') + 'Juga'; if (moved) scrollTo(0, 0); };
  moved && shown ? swap(show) : show();
}
/* Les données changent : on redessine en gardant défilement et focus, sauf pendant une saisie. */
let queued = 0;
function refresh() {
  if (queued) return; queued = requestAnimationFrame(paint); if (document.hidden) setTimeout(() => { if (queued) { cancelAnimationFrame(queued); paint(); } }, 60);
}
function paint() {
  queued = 0; frame(); refreshSheets(); if (S.mode === 'boot' || S.mode === 'out') return;
  const page = parse().page; if (page === 'article' || parse().sub === 'messages') return;
  if (typing(view)) { stale = true; return; }
  const act = view.contains(document.activeElement) && document.activeElement, at = act && [act.tagName, act.getAttribute('aria-label') || act.textContent], y = scrollY, scrolled = [...view.querySelectorAll('.rail-track,.tablewrap,.week,.seg')].map(e => e.scrollLeft);
  const play = track(view); view.replaceChildren(draw().root); [...view.querySelectorAll('.rail-track,.tablewrap,.week,.seg')].forEach((e, i) => { if (scrolled[i]) e.scrollLeft = scrolled[i]; }); scrollTo(0, y); play();
  if (at) [...view.querySelectorAll(at[0].toLowerCase())].find(e => (e.getAttribute('aria-label') || e.textContent) === at[1])?.focus({ preventScroll: true });
}
view.addEventListener('focusout', () => setTimeout(() => { if (stale && !typing(view)) { stale = false; refresh(); } }, 200));
on('change', d => { if (d === 'enter' || d === 'member') { forgetFigures(); if (d === 'enter') { closeSheets(); shown = ''; route(); return; } } refresh(); });
on('sync', frame); on('chat', frame);
addEventListener('hashchange', () => { if (legacy()) return; if (/access_token|type=/.test(location.hash)) return; closeSheets(); route(); });

/* Liens d'avant la v10 : notifications (#colis), QR des sacs (#rangement=…), page de présentation (#inscription). */
let wants = '';
function legacy() {
  const q = /^#rangement=(.*)$/.exec(location.hash); let to = '';
  if (location.hash === '#colis') to = 'colis';
  if (q) { let loc = q[1]; try { loc = decodeURIComponent(loc); } catch { /* lien abîmé */ } to = 'stock?lieu=' + encodeURIComponent(places(S.articles).find(p => placeKey(p.loc) === placeKey(loc))?.loc || loc); }
  if (location.hash === '#inscription' || location.hash === '#exemple') { wants = location.hash === '#exemple' ? 'demo' : 'signup'; to = ''; history.replaceState(null, '', location.pathname); if (S.mode === 'out') emit('auth', { view: 'login' }); return false; }
  if (!to) return false; history.replaceState(null, '', '#/' + to); route(); return true;
}

/* ---- Connexion ---- */
on('auth', a => { opening?.ready(); if (!a) return hideAuth(); if (wants === 'demo') { wants = ''; if (a.view === 'login') return void import('./features/demo.js').then(m => enterGuest(m.demo())); } closeSheets(); shown = ''; showAuth(a.view === 'login' && wants ? wants : a.view, a.message || ''); wants = ''; });
on('entered', async ({ guest }) => {
  if (guest?.length && await ask({ title: 'Garder tes articles ?', text: 'Tu as ajouté ' + plural(guest.length, 'article') + ' en mode invité. Tu veux les mettre dans ton compte ?', ok: 'Les garder', cancel: 'Non merci' })) put(guest.filter(a => !S.articles.some(b => b.id === a.id)));
  welcomeTeam();
});

/* ---- Clavier, hors ligne, notifications ---- */
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!sheetOpen() && $('auth').hidden) openPalette(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey || sheetOpen() || !$('auth').hidden || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === '/') { e.preventDefault(); openPalette(); } const k = e.key.toLowerCase(); if (k === 'n') { e.preventDefault(); go('article'); } if (k === 'l') { e.preventDefault(); buyLot(); } if (k === '?') shortcuts(); if (k === 't') reveal(() => setLook({ mode: isDark() ? 'light' : 'dark' }));
  const n = /^(?:Digit|Numpad)([1-6])$/.exec(e.code); if (n && !e.shiftKey) { const p = NAV[n[1] - 1][0]; go(p === 'accueil' ? '' : p); }
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
  navigator.serviceWorker.addEventListener('message', e => { if (e.data?.juga === 'go' && e.data.page) go(e.data.page === 'colis' ? 'colis' : ''); });
}
legacy(); start(); setTimeout(() => opening?.ready(), 6000);
