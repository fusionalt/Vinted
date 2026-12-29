/* Outils du quotidien : acheter ou vendre en lot, réponses prêtes, contrôle d'un rangement, raccourcis. */
import { S, article, budget, names, newId, put, stock } from '../core/store.js';
import { CATS, ETATS, cost, fillReply, isSold, name, placeKey, places, replies, REPLIES, size, soldLot, split, sum } from '../core/model.js';
import { ago, eur, eurs, h, plural, signed, up, uuid } from '../core/util.js';
import { ask, btn, combo, copy, empty, euros, field, iconBtn, input, person, seg, select, sheet, thumb, toast } from '../ui/ui.js';
import { buzz } from '../ui/motion.js';
import { afterSale } from '../core/actions.js';
import { go } from '../core/router.js';

const seen = k => [...new Set(S.articles.map(a => a[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));

/* ---- Acheter un lot : un prix payé, plusieurs articles créés ---- */
export function buyLot(preset = {}) {
  let how = 'prix', rows = Array.from({ length: Math.min(30, Math.max(2, preset.n || 3)) }, () => ({ nom: preset.nom || '', marque: '', prix: '' }));
  sheet({ title: 'Acheté en lot', wide: true, cls: 'lot', render(body, api) {
    const paid = euros({ value: preset.total ?? '', placeholder: '0', required: true, data: { focus: '' }, oninput: () => count() }), extra = euros({ placeholder: '0', oninput: () => count() });
    const source = input({ value: preset.source || '', placeholder: 'Friperie, Vinted…' }), lieu = input({ placeholder: 'Sac 3', maxLength: 40 }), owner = person(names(), preset.member ?? S.member), cat = select(CATS, CATS[0]), etat = select(ETATS, ETATS[2]);
    const list = h('ol.lot-rows'), sumLine = h('p.lot-sum', { 'aria-live': 'polite' }), pick = h('div'), err = h('p.say', { role: 'alert' });
    const total = () => (paid.valueAsNumber || 0) + (extra.valueAsNumber || 0), parts = () => split(total(), rows.map(r => how === 'prix' ? +r.prix || 0 : 1));
    function count() {
      const P = parts(), sell = sum(rows, r => r.prix); [...list.children].forEach((li, i) => { li.querySelector('.lot-cost').textContent = total() ? 'coûte ' + eur(P[i]) : ''; });
      sumLine.replaceChildren(h('b', plural(rows.length, 'article')), ' pour ' + eurs(total()) + (sell ? ', revendus ' + eurs(sell) + ' au total, soit ' + signed(sell - total()) + ' à la clé.' : '.'));
    }
    function draw(focus) {
      pick.replaceChildren(seg([['prix', 'Selon le prix de vente'], ['egal', 'À parts égales']], how, v => { how = v; draw(); }, 'Répartition'));
      list.replaceChildren(...rows.map((r, i) => {
        const f = (k, el) => { el.addEventListener('input', () => { r[k] = el.value; count(); }); return el; };
        return h('li', h('span.rank', String(i + 1)), combo(f('nom', input({ value: r.nom, placeholder: 'Article', 'aria-label': 'Article ' + (i + 1) })), () => seen('nom')), combo(f('marque', input({ value: r.marque, placeholder: 'Marque', 'aria-label': 'Marque ' + (i + 1) })), () => seen('marque')),
          f('prix', euros({ value: r.prix, placeholder: 'Prix de vente', 'aria-label': 'Prix de vente ' + (i + 1) })), h('small.lot-cost'), iconBtn('x', 'Retirer la ligne ' + (i + 1), () => { if (rows.length > 1) { rows.splice(i, 1); draw(); } }));
      })); count(); if (focus) list.lastChild.querySelector('input').focus();
    }
    body.append(h('form', { onsubmit(e) {
      e.preventDefault(); const bad = rows.findIndex(r => !r.nom.trim()); if (bad >= 0) { err.textContent = 'Donne un nom à l’article ' + (bad + 1) + ', ou retire la ligne.'; list.children[bad].querySelector('input').focus(); return; }
      const P = parts(); let id = newId(); const now = Date.now(), made = rows.map((r, i) => { while (article(id)) id++; return { id: id++, nom: r.nom.trim(), marque: r.marque.trim(), taille: '', couleur: '', details: '', location: lieu.value.trim(), source: source.value.trim(), cat: cat.value, etat: etat.value, achat: P[i], frais: 0, prix: +r.prix || Math.ceil(P[i] * 2), photos: [], member: owner.value, statut: 'En stock', vendu: null, vente: null, ajout: now }; });
      const undo = put(made); api.close(); toast({ text: plural(made.length, 'article ajouté', 'articles ajoutés') + ' au stock', undo }); go('stock?statut=En stock');
    } }, h('div.g3', field('Prix payé pour le lot (€)', paid), field('Envoi et frais (€)', extra), field('Acheté chez', combo(source, () => seen('source')))),
      h('div.field', h('span', 'Répartir le coût'), pick), list, h('div.row.spread', btn('Ajouter une ligne', () => { rows.push({ nom: rows.at(-1)?.nom || '', marque: rows.at(-1)?.marque || '', prix: '' }); draw(true); }, 'small', 'plus'), sumLine),
      h('details.more', h('summary', 'Rangement, catégorie, espace'), h('div.g2', field('Rangement', combo(lieu, () => places(S.articles).map(p => p.loc))), field('À qui', owner), field('Catégorie', cat), field('État', etat))), h('p.note', 'Sans prix de vente, Juga propose le double du coût. Tu complètes photos et tailles ensuite.'), err, h('button.btn.main.big', { type: 'submit' }, h('span', 'Créer les articles'))));
    draw();
  } });
}

/* ---- Vendre plusieurs articles ensemble ---- */
export function sellLot(ids, done) {
  const items = ids.map(article).filter(a => a && !isSold(a)); if (items.length < 2) return toast('Choisis au moins deux articles à vendre.');
  sheet({ title: 'Vendre en lot', cls: 'sell', render(body, api) {
    const shown = sum(items, a => a.prix), base = sum(items, cost), amount = euros({ value: Math.round(shown * .9), required: true, data: { focus: '' }, oninput: () => draw() }), port = euros({ placeholder: '0', oninput: () => draw() }), out = h('div.sell-out'), list = h('ul.plain');
    const draw = () => {
      const v = amount.valueAsNumber || 0, P = split(v, items.map(a => a.prix)), p = v - base - (port.valueAsNumber || 0);
      out.replaceChildren(h('span', 'Bénéfice net'), h('strong', { class: p < 0 ? 'bad' : 'ok' }, signed(p)), h('small', Math.round((1 - v / (shown || 1)) * 100) + ' % sous le total affiché de ' + eurs(shown)));
      list.replaceChildren(...items.map((a, i) => h('li', h('span.line', thumb(a), name(a)), h('small', 'affiché ' + eurs(a.prix)), h('b', eur(P[i])))));
    };
    body.append(h('form', { async onsubmit(e) {
      e.preventDefault(); const now = items.map(a => article(a.id)); if (now.some(a => !a || isSold(a))) { api.close(); return toast('Un de ces articles vient d’être modifié ailleurs.'); }
      const next = soldLot(now, amount.valueAsNumber || 0, { port: port.valueAsNumber || 0 }), undo = put(next); api.close(); done?.(); afterSale(next, undo);
    } }, h('div.g2', field('Prix total du lot (€)', amount), field('Envoi à ta charge (€)', port)), list, out, h('p.note', 'Le prix est réparti selon les prix affichés. Un seul colis est créé.'), h('button.btn.main.big', { type: 'submit' }, h('span', 'Enregistrer la vente')))); draw(); setTimeout(() => amount.select());
  } });
}

/* ---- Réponses prêtes ---- */
export function repliesSheet(id) {
  let edit = null;
  sheet({ title: 'Réponses prêtes', cls: 'replies', live: true, render(body, api) {
    const a = id && article(id), list = replies(S.bud); api.live = !edit;
    if (edit) {
      const t = input({ value: edit.titre, required: true, maxLength: 60, placeholder: 'Question sur la matière', data: { focus: '' } }), x = h('textarea', { rows: 6, required: true, value: edit.texte, maxLength: 1500 });
      body.append(h('form', { onsubmit(e) { e.preventDefault(); const f = { id: edit.id || uuid(), titre: t.value.trim(), texte: x.value.trim() }; if (!f.titre || !f.texte) return; if (budget(b => { const L = replies(b).map(r => ({ ...r })), i = L.findIndex(r => r.id === f.id); i < 0 ? L.push(f) : L[i] = f; b.reponses = L; })) { edit = null; api.draw(); toast('Réponse enregistrée'); } } },
        field('Titre', t), field('Message', x, 'Mots remplacés tout seuls : {article} {prix} {taille} {etat} {mesures}'), h('div.row', btn('Retour', () => { edit = null; api.draw(); }, 'ghost'), h('button.btn.main', { type: 'submit' }, h('span', 'Enregistrer')))));
      return;
    }
    if (a) body.append(h('div.line', thumb(a), h('div', h('strong', name(a)), h('small', [eur(a.prix), size(a)].filter(Boolean).join(', ')))));
    body.append(h('ul.reply-list', list.map(r => { const text = fillReply(r.texte, a); return h('li', h('button', { type: 'button', onclick: () => { api.close(); copy(text, 'Réponse copiée'); } }, h('b', r.titre), h('span', text)), iconBtn('edit', 'Modifier « ' + r.titre + ' »', () => { edit = r; api.draw(); }), iconBtn('x', 'Supprimer « ' + r.titre + ' »', () => { const old = list; budget(b => { b.reponses = replies(b).filter(y => y.id !== r.id); }); toast({ text: 'Réponse supprimée', undo: () => budget(b => { b.reponses = old; }) }); })); })));
  }, foot: api => edit ? null : [S.bud.reponses && btn('Reprendre celles de Juga', async () => { if (await ask({ title: 'Reprendre les réponses de Juga ?', text: 'Tes réponses modifiées seront remplacées par les ' + REPLIES.length + ' réponses d’origine.', ok: 'Remplacer' })) { budget(b => { delete b.reponses; }); api.draw(); } }, 'ghost'), btn('Nouvelle réponse', () => { edit = { titre: '', texte: 'Bonjour ! ' }; api.draw(); }, 'main', 'plus')] });
}

/* ---- Vérifier un rangement : cocher ce qui est vraiment dans le sac ---- */
export function checkPlace(loc = '') {
  const found = new Set();
  sheet({ title: 'Vérifier un rangement', cls: 'check-place', render(body, api) {
    const all = places(stock()).filter(p => p.items.length), p = loc && all.find(x => placeKey(x.loc) === placeKey(loc)), when = l => S.bud.controles?.[placeKey(l)];
    if (!p) { body.append(all.length ? h('ul.rows', all.map(x => h('li', h('button.rows-main', { type: 'button', onclick: () => { loc = x.loc; api.draw(); } }, h('b', x.loc), h('small', plural(x.items.length, 'article') + ', ' + (when(x.loc) ? 'vérifié ' + ago(when(x.loc)) : 'jamais vérifié')))))) : empty('Aucun rangement', 'Indique un emplacement sur tes articles, par exemple « Sac 3 ».')); return; }
    const n = p.items.length, bar = h('i', { style: { width: '0%' } }), text = h('b');
    const count = () => { bar.style.width = found.size / n * 100 + '%'; text.textContent = found.size + ' sur ' + n; }; count();
    body.append(h('div.check-top', h('h3', p.loc), text, h('div.meter', bar)), h('p.note', 'Sors les articles un par un et touche ceux que tu as en main.'),
      h('div.check-grid', p.items.map(a => h('button', { type: 'button', 'aria-pressed': String(found.has(a.id)), onclick: e => { found.has(a.id) ? found.delete(a.id) : found.add(a.id); buzz(); e.currentTarget.setAttribute('aria-pressed', String(found.has(a.id))); count(); } }, thumb(a), h('span', h('b', name(a)), h('small', [size(a) && up(size(a)), a.couleur?.toLowerCase(), isSold(a) && 'vendu, à envoyer'].filter(Boolean).join(', ')))))));
  }, foot: api => loc && [btn('Changer de rangement', () => { loc = ''; found.clear(); api.draw(); }, 'ghost'), btn('Terminer', () => finish(api), 'main', 'check')] });
  async function finish(api) {
    const p = places(stock()).find(x => placeKey(x.loc) === placeKey(loc)); if (!p) return api.close();
    const lost = p.items.filter(a => !found.has(a.id) && article(a.id)), stamp = () => budget(b => { b.controles = { ...b.controles, [placeKey(p.loc)]: Date.now() }; });
    if (!lost.length) { stamp(); api.close(); return toast(p.loc + ' : tout y est'); }
    if (!await ask({ title: plural(lost.length, 'article manque', 'articles manquent'), text: lost.map(name).join(', ') + '. Juga peut les ranger dans « À retrouver » pour que tu les cherches.', ok: 'Mettre dans « À retrouver »', cancel: 'Continuer à chercher' })) return;
    const undo = put(lost.map(a => ({ ...a, location: 'À retrouver' }))); stamp(); api.close(); toast({ text: plural(lost.length, 'article') + ' dans « À retrouver »', undo });
  }
}

/* ---- Raccourcis clavier ---- */
export function shortcuts() {
  sheet({ title: 'Raccourcis clavier', render: b => { b.append(h('dl.keys', [['Ctrl K ou /', 'Chercher ou demander'], ['N', 'Nouvel article'], ['L', 'Acheté en lot'], ['1 à 6', 'Accueil, Stock, Colis, Acheter, Argent, Équipe'], ['T', 'Thème clair ou sombre'], ['?', 'Cette liste'], ['Échap', 'Fermer la fenêtre ouverte']].map(([k, t]) => h('div', h('dt', h('kbd', k)), h('dd', t))))); } });
}
