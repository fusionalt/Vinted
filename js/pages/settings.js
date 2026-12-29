/* Réglages : une rubrique par onglet. */
import { S, budget, backups, names, renameTeam, replaceAll, signOut } from '../core/store.js';
import { digestConfig, dropConfig, rule, ruleKey, share, validBackup } from '../core/model.js';
import { VERSION } from '../core/config.js';
import { dayKey, download, fmtDay, h, plural } from '../core/util.js';
import { ask, btn, field, input, say, seg, toast, toggle } from '../ui/ui.js';
import { MOTIONS, allowed, buzz, canBuzz, motionPrefs, reveal, setMotion } from '../ui/motion.js';
import { getLook, setLook } from '../core/look.js';
import { pushBox } from '../features/push.js';
import { goalMoment, saleMoment } from '../features/moments.js';
import { shortcuts } from '../features/tools.js';
import { showAuth } from './auth.js';

export const title = 'Réglages';
export const tabs = [['', 'Apparence'], ['animations', 'Animations'], ['regles', 'Ventes et colis'], ['equipe', 'Équipe'], ['donnees', 'Données et compte']];
export function render(root, { sub }) { ({ animations, regles, equipe: team, donnees: data }[sub] || look)(root); }
const again = (root, f) => { root.replaceChildren(); f(root); }, row = (t, help, c) => h('div.set', h('div', h('b', t), help && h('small', help)), c);
const box = (t, ...k) => h('section.sheetlike.sets', t && h('h2', t), k);

const ACC = [['Bleu Juga', ''], ['Violet', '#7a4df0'], ['Prune', '#a03a86'], ['Brique', '#c2452d'], ['Ambre', '#b86a00'], ['Sapin', '#0b7a53'], ['Canard', '#0a7584'], ['Ardoise', '#47536f']];
function look(root) {
  const l = getLook(), set = p => { const e = { target: window.event?.target?.closest?.('button, input') }; reveal(() => { setLook(p); again(root, look); }, e); };
  root.append(box('', row('Thème', 'Automatique suit le réglage de ton appareil.', seg([['light', 'Clair'], ['dark', 'Sombre'], ['auto', 'Automatique']], l.mode, v => set({ mode: v }), 'Thème')),
    row('Couleur principale', 'Boutons, liens et graphiques.', h('div.swatches', ACC.map(([n, c]) => h('button', { type: 'button', style: { '--c': c || '#1546d8' }, 'aria-label': n, title: n, 'aria-pressed': String(l.acc.toLowerCase() === c), onclick: () => set({ acc: c }) })), h('input', { type: 'color', value: l.acc || '#1546d8', 'aria-label': 'Autre couleur', onchange: e => set({ acc: e.target.value }) }))),
    row('Densité', 'Compact montre plus de choses à l’écran.', seg([['aere', 'Aéré'], ['compact', 'Compact']], l.density, v => set({ density: v }), 'Densité')), h('p.note', 'Ces choix restent sur cet appareil.')));
}
function animations(root) {
  const p = motionPrefs(), set = x => { setMotion(x); again(root, animations); };
  root.append(box('', row('Animations', 'Automatique les coupe si ton appareil demande de réduire les mouvements.', seg([['auto', 'Automatique'], ['on', 'Activées'], ['off', 'Coupées']], p.mode, v => set({ mode: v }), 'Animations')),
    MOTIONS.map(([k, t, help]) => { const s = toggle(t, p[k] !== false, v => set({ [k]: v }), help); if (!allowed()) { s.classList.add('dim'); s.querySelector('input').disabled = true; } return s; }), canBuzz && toggle('Vibrations', p.vibration !== false, v => { set({ vibration: v }); buzz(20); }, 'Une petite vibration quand tu coches ou quand tu vends.'),
    allowed() && h('div.row', btn('Voir la vente', () => saleMoment([{ nom: 'Polo', marque: 'Ralph Lauren', couleur: 'vert', cat: 'Vêtements', vendu: 31, achat: 12, statut: 'Vendu' }]), 'small'), btn('Voir l’objectif atteint', () => goalMoment(500, 512), 'small')), h('p.note', allowed() ? 'Aucune animation ne tourne en boucle : elles répondent à un geste, puis s’arrêtent.' : 'Tout est coupé pour l’instant.')));
}
const num = (value, unit, min, max, save) => { const i = h('input', { type: 'number', min, max, step: 1, value, inputmode: 'numeric', 'aria-label': unit, onchange: () => { const v = Math.round(i.valueAsNumber); if (v >= min && v <= max) { save(v); toast('Réglage enregistré'); } else { i.value = value; toast('Choisis une valeur entre ' + min + ' et ' + max + '.'); } } }); return h('span.unit', i, unit); };
function regles(root) {
  const R = k => v => budget(b => { b[ruleKey(k)] = v; }), d = dropConfig(S.bud), g = digestConfig(S.bud), setD = p => budget(b => { b.baisse_auto = { ...dropConfig(b), ...p }; });
  root.append(box('Prix', row('Un article dort après', 'Il passe de l’autre côté du disque jaune sur le portant.', num(rule(S.bud, 'dorm'), 'jours', 3, 365, R('dorm'))), row('Baisse proposée', 'Jamais sous ce que l’article t’a coûté.', num(rule(S.bud, 'baisse'), '%', 1, 60, R('baisse'))),
      toggle('Baisser les prix automatiquement', d.on, v => setD({ on: v }), 'Juga ne peut pas modifier Vinted : chaque baisse arrive dans « Prix à reporter sur Vinted ».'), d.on && [row('Tous les', '', num(d.jours, 'jours', 3, 180, v => setD({ jours: v }))), row('Baisse de', '', num(d.pct, '%', 1, 60, v => setD({ pct: v })))]),
    box('Colis et notifications', row('Délai pour déposer un colis', 'Au-delà, il passe en retard.', num(rule(S.bud, 'colis'), 'heures', 6, 240, R('colis'))), h('div.set.full', h('div', h('b', 'Rappels quand Juga est fermé')), pushBox()),
      h('div.set.full', h('div', h('b', 'Bilans envoyés'), h('small', 'Sur les appareils où les rappels sont activés.')), h('div', [['jour', 'Chaque soir'], ['semaine', 'Chaque semaine'], ['mois', 'Chaque mois']].map(([k, t]) => toggle(t, g[k], v => budget(b => { b.bilans = { ...digestConfig(b), [k]: v }; })))))), h('p.note', 'Ces règles sont partagées par toute l’équipe.'));
}
function team(root) {
  const [a, b] = names(), A = input({ value: a, required: true, maxLength: 24 }), B = input({ value: b, required: true, maxLength: 24 }), msg = h('p.say', { role: 'alert' });
  const f = h('form', { async onsubmit(e) { e.preventDefault(); const n = [A, B].map(x => x.value.trim()); if (n.some(x => !x || /[_"\\]/.test(x)) || n[0].toLowerCase() === n[1].toLowerCase() || n.some(x => x.toLowerCase() === 'en commun')) return say(msg, 'Mets deux prénoms différents, sans caractère spécial.'); try { await renameTeam(n); toast('Équipe mise à jour'); } catch (x) { say(msg, x.message); } } }, h('div.g2', field('Première personne', A), field('Deuxième personne', B)), msg, h('button.btn.main', { type: 'submit' }, h('span', 'Enregistrer les prénoms')));
  const p = Math.round(share(S.bud) * 100);
  root.append(box('Prénoms', h('p.note', 'Les articles, tâches et réglages suivent le nouveau prénom.'), f), box('Partage', row('Part de ' + a + ' sur les ventes en commun', b + ' reçoit le reste, soit ' + (100 - p) + ' %.', num(p, '%', 0, 100, v => budget(x => { x.partage_commun = v; }))), row('Compte Vinted', 'Sert à surveiller le seuil fiscal DAC7.', seg([['commun', 'Un seul compte'], ['personne', 'Un par personne']], S.bud.dac7 === 'personne' ? 'personne' : 'commun', v => budget(x => { x.dac7 = v; }), 'Compte Vinted'))));
}
function data(root) {
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => { const f = file.files[0]; file.value = ''; if (!f) return; try { restore(JSON.parse(await f.text()), 'ce fichier'); } catch { toast('Ce fichier n’est pas une sauvegarde Juga.'); } } });
  async function restore(raw, from) {
    const list = Array.isArray(raw) ? raw : raw?.articles; let ok; try { ok = validBackup(list); } catch { ok = null; } if (!ok) return toast('Cette sauvegarde est abîmée ou ne vient pas de Juga.');
    const n = Array.isArray(ok) ? ok : list; if (!await ask({ title: 'Restaurer ' + from + ' ?', text: 'Ton stock actuel (' + plural(S.articles.length, 'article') + ') sera remplacé par ' + plural(n.length, 'article') + '. Tu pourras annuler juste après.', ok: 'Restaurer', danger: true })) return;
    toast({ text: 'Stock restauré', undo: replaceAll(n) });
  }
  const saved = h('div', h('p.note', S.uid ? 'Recherche…' : 'Disponible une fois connecté.'));
  if (S.uid) backups().then(L => saved.replaceChildren(L.length ? h('ul.plain', L.map(x => h('li', h('span', fmtDay(x.at, { weekday: 'long', day: 'numeric', month: 'long' })), h('small', plural(x.articles.length, 'article')), btn('Restaurer', () => restore(x.articles, 'cette sauvegarde'), 'small')))) : h('p.note', 'La première copie se fera toute seule.')));
  root.append(box('Compte', S.uid ? [h('p', 'Connecté avec ', h('b', S.user?.email || '')), h('div.row', btn('Gérer mon compte', () => showAuth('account')), btn('Se déconnecter', () => signOut().catch(e => toast(e.message))), btn('Déconnecter tous les appareils', () => signOut(true).catch(e => toast(e.message)), 'ghost'))] : [h('p', S.demo ? 'Tu explores l’exemple. Rien n’est enregistré.' : 'Mode invité : tout disparaît quand tu fermes la page.'), btn('Se connecter ou créer un compte', () => showAuth('login'), 'main')]),
    box('Sauvegardes', h('p.note', 'Juga garde une copie par semaine sur cet appareil, les quatre dernières.'), saved, h('div.row', btn('Télécharger une sauvegarde', () => download('juga-sauvegarde-' + dayKey(new Date()) + '.json', JSON.stringify(S.articles)), '', 'down2'), btn('Restaurer depuis un fichier', () => file.click()), file)),
    box('Application', h('dl.facts', [['Version', VERSION], ['Chercher ou demander', 'Ctrl K ou /'], ['Nouvel article', 'N']].map(([k, v]) => h('div', h('dt', k), h('dd', v)))), h('div.row', btn('Tous les raccourcis clavier', () => shortcuts(), 'small')), h('p.note', 'Pour installer Juga sur iPhone : Partager, puis « Sur l’écran d’accueil ». Sur ordinateur : l’icône d’installation dans la barre d’adresse.'), h('a.btn', { href: 'vitrine.html' }, h('span', 'Voir la page de présentation'))));
}
