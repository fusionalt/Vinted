/* Connexion, création de compte, mot de passe, compte. */
import { S, endRecovery, enter, enterGuest, isNewAccount, names, renameTeam } from '../core/store.js';
import { h, local } from '../core/util.js';
import { $, btn, field, input, say, sheet, toast } from '../ui/ui.js';
import { demo } from '../features/demo.js';

const T = { login: 'Connexion', signup: 'Créer un compte', forgot: 'Mot de passe oublié', reset: 'Nouveau mot de passe', offline: 'Pas de connexion' };
export function hideAuth() { $('auth').hidden = true; $('auth').replaceChildren(); $('app').inert = false; }
export function showAuth(view, message = '', good) {
  if (view === 'account') return account();
  const box = $('auth'), msg = h('p.say', { role: 'alert' }), here = location.origin + location.pathname, link = (t, v) => h('button.link', { type: 'button', onclick: () => showAuth(v) }, t);
  const mail = input({ type: 'email', autocomplete: 'email', required: true }), pass = h('input', { type: 'password', autocomplete: view === 'login' ? 'current-password' : 'new-password', required: true, minLength: view === 'login' ? 1 : 8 }), twice = h('input', { type: 'password', autocomplete: 'new-password', required: true }), user = input({ autocomplete: 'username' }), keep = h('input', { type: 'checkbox', checked: localStorage.getItem('fusiona-remember') !== '0' });
  const see = h('label.check', h('input', { type: 'checkbox', onchange: e => { pass.type = twice.type = e.target.checked ? 'text' : 'password'; } }), 'Afficher le mot de passe');
  const go = h('button.btn.main.big', { type: 'submit' }, h('span', { login: 'Se connecter', signup: 'Créer mon compte', forgot: 'Recevoir le lien', reset: 'Enregistrer' }[view]));
  async function submit(e) {
    e.preventDefault(); if (!S.sb) return say(msg, 'Le service se charge encore, réessaie dans un instant.'); go.disabled = true; say(msg, '');
    try {
      if (view === 'login') { localStorage.setItem('fusiona-remember', keep.checked ? '1' : '0'); const { error } = await S.sb.auth.signInWithPassword({ email: mail.value.trim(), password: pass.value }); if (error) say(msg, /confirm/i.test(error.message) ? 'Confirme d’abord ton adresse avec l’e-mail reçu.' : /fetch|network/i.test(error.message) ? 'Connexion impossible. Vérifie ton internet.' : 'E-mail ou mot de passe incorrect.'); else say(msg, 'Ouverture de ton stock…', true); }
      if (view === 'signup') { if (pass.value !== twice.value) return say(msg, 'Les deux mots de passe sont différents.'); const { data, error } = await S.sb.auth.signUp({ email: mail.value.trim(), password: pass.value, options: { data: { username: user.value.trim() }, emailRedirectTo: here } }); if (error) say(msg, error.message); else if (!data.session) showAuth('login', 'Compte créé. Confirme ton adresse avec l’e-mail reçu, puis connecte-toi.', true); }
      if (view === 'forgot') { await S.sb.auth.resetPasswordForEmail(mail.value.trim(), { redirectTo: here }); showAuth('login', 'Si un compte existe pour cette adresse, un lien vient de partir.', true); }
      if (view === 'reset') { const { error } = await S.sb.auth.updateUser({ password: pass.value }); if (error) return say(msg, error.message); endRecovery(); const { data } = await S.sb.auth.getUser(); await enter(data.user); hideAuth(); toast('Mot de passe changé'); }
    } catch { say(msg, 'Connexion impossible. Vérifie ton internet.'); } finally { go.disabled = false; }
  }
  const form = view === 'offline' ? h('div', h('p', 'Juga a besoin d’internet pour la première ouverture sur cet appareil.'), btn('Réessayer', () => location.reload(), 'main big'))
    : h('form', { onsubmit: submit }, view === 'signup' && field('Prénom ou pseudo (facultatif)', user), view !== 'reset' && field('Adresse e-mail', mail), view !== 'forgot' && field(view === 'login' ? 'Mot de passe' : 'Mot de passe (8 caractères minimum)', pass), view === 'signup' && field('Encore une fois', twice), view !== 'forgot' && see, view === 'login' && h('label.check', keep, 'Rester connecté'), go);
  box.replaceChildren(h('div.auth-side', h('img', { src: 'assets/juga-wordmark-white.png', alt: 'Juga', width: 640, height: 132 }), h('p', ['Ce que tu achètes,', 'ce que tu vends,', 'ce qu’il te reste.'].map(x => h('span', x, ' ')))),
    h('div.auth-main', h('div', h('h1', T[view]), msg, form, view === 'login' ? h('p.auth-links', link('Mot de passe oublié', 'forgot'), link('Créer un compte', 'signup')) : view !== 'reset' && view !== 'offline' && h('p.auth-links', link('J’ai déjà un compte', 'login')),
      view !== 'reset' && h('div.auth-guest', h('p', 'Envie de regarder d’abord ?'), h('div.row', btn('Ouvrir un exemple rempli', () => { enterGuest(demo()); hideAuth(); }), btn('Mode invité vide', () => { enterGuest(); hideAuth(); }, 'ghost'))))));
  box.hidden = false; $('app').inert = true; say(msg, message, good); if (S.mode === 'guest') box.querySelector('.auth-main > div').prepend(btn('Retour', hideAuth, 'ghost small', 'left')); box.querySelector('form input')?.focus();
}
function account() {
  sheet({ title: 'Mon compte', render(b) {
    const msg = h('p.say', { role: 'alert' }), user = input({ value: S.user?.user_metadata?.username || '' }), mail = input({ type: 'email', required: true }), pass = h('input', { type: 'password', autocomplete: 'new-password', minLength: 8, required: true });
    const f = (label, el, patch, done) => h('form.line-form', { async onsubmit(e) { e.preventDefault(); if (!S.sb) return say(msg, 'Connecte-toi à internet.'); const r = await S.sb.auth.updateUser(patch()); say(msg, r.error ? r.error.message : done, !r.error); } }, field(label, el), h('button.btn', { type: 'submit' }, h('span', 'Changer')));
    b.append(h('p.note', S.user?.email || ''), msg, f('Prénom ou pseudo', user, () => ({ data: { username: user.value.trim() } }), 'Pseudo enregistré.'), f('Nouvelle adresse e-mail', mail, () => ({ email: mail.value.trim() }), 'Un e-mail de confirmation est parti à la nouvelle adresse.'), f('Nouveau mot de passe', pass, () => ({ password: pass.value }), 'Mot de passe changé.'));
  } });
}
/* Première connexion : qui sont les deux personnes ? */
export function welcomeTeam() {
  if (!isNewAccount() || local.get('juga-accueil-' + S.uid)) return;
  sheet({ title: 'Qui utilise Juga ?', onclose: () => local.set('juga-accueil-' + S.uid, 1), render(b, s) { const [x, y] = names(), A = input({ value: x, required: true, maxLength: 24, data: { focus: '' } }), B = input({ value: y, required: true, maxLength: 24 }); b.append(h('p.note', 'Chacun a son espace. Tu pourras changer ça dans les réglages.'), h('form', { async onsubmit(e) { e.preventDefault(); const n = [A.value.trim(), B.value.trim()]; if (!n[0] || !n[1] || n[0].toLowerCase() === n[1].toLowerCase()) return; try { await renameTeam(n); s.close(); } catch (e) { toast(e.message); } } }, h('div.g2', field('Première personne', A), field('Deuxième personne', B)), h('button.btn.main.big', { type: 'submit' }, h('span', 'Commencer')))); } });
}
