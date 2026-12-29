/* Les gestes sur un article, utilisables depuis n'importe quelle page. */
import { S, article, budget, drop, names, patch, put, stock, teamWrite } from './store.js';
import { cost, gain, isSold, lowered, name, offer, parcel, PARCEL_STEPS, price, rule, size, sold, timeLeft, toggleStep, unsold, withStatus, age, roi, saleFees, measuresText, monthGoal, repriced, story } from './model.js';
import { ago, eur, eurs, fmtDay, fmtTime, h, plural, signed, up, uuid } from './util.js';
import { btn, copy, euros, field, iconBtn, input, menu, person, seg, sheet, status, thumb, toast } from '../ui/ui.js';
import { boxArt } from '../ui/icons.js';
import { buzz, firstTime, morph } from '../ui/motion.js';
import { goalMoment, saleMoment } from '../features/moments.js';
import { go } from './router.js';

/* ---- Vendre ---- */
export function sell(id, amount0) {
  const a = article(id); if (!a || isSold(a)) return;
  sheet({ title: 'Vendre', cls: 'sell', render(body, api) {
    const amount = euros({ value: amount0 > 0 ? amount0 : a.prix, required: true, data: { focus: '' } });
    const fees = { port: euros({ placeholder: '0' }), boost: euros({ placeholder: '0' }), emballage: euros({ placeholder: '0' }) };
    const out = h('div.sell-out');
    const read = () => Object.fromEntries(Object.entries(fees).map(([k, el]) => [k, Math.max(0, el.valueAsNumber || 0)]));
    const draw = () => {
      const f = read(), extra = f.port + f.boost + f.emballage, v = amount.valueAsNumber, p = v - cost(a) - extra;
      out.replaceChildren(h('span', 'Bénéfice net'), h('strong', { class: p < 0 ? 'bad' : 'ok' }, Number.isFinite(p) ? signed(p) : '—'), h('small', 'Prix de vente moins ' + eur(cost(a) + extra) + ' de coûts'));
    };
    const form = h('form', { onsubmit(e) {
      e.preventDefault(); const v = amount.valueAsNumber, now = article(id);
      if (!Number.isFinite(v) || v < 0) return;
      if (!now || isSold(now)) { api.close(); toast('Cet article vient d’être modifié ailleurs.'); return; }
      const next = sold(now, v, read()), undo = put(next); api.close(); afterSale([next], undo);
    }, oninput: draw },
      h('div.line', thumb(a), h('div', h('strong', name(a)), h('small', 'Affiché ' + eur(a.prix)))),
      field('Prix de vente final (€)', amount),
      h('details.more', h('summary', 'Ajouter des frais de vente'), h('div.g3', field('Envoi à ta charge', fees.port), field('Boost', fees.boost), field('Emballage', fees.emballage))),
      out, h('button.btn.main.big', { type: 'submit' }, h('span', 'Enregistrer la vente')));
    body.append(form); draw(); setTimeout(() => amount.select());
  } });
}
/* Après une vente : le tampon, l'objectif s'il vient d'être franchi, puis la fiche colis. */
export async function afterSale(list, undo) {
  const goal = +S.bud[S.member ? 'objectif_' + S.member : 'objectif'] || 0, won = list.reduce((t, a) => t + gain(a), 0), g = monthGoal(stock(), goal), v = list.reduce((t, a) => t + a.vendu, 0);
  await saleMoment(list);
  if (goal > 0 && g.done >= goal && g.done - won < goal) await goalMoment(goal, g.done);
  if (!article(list[0].id) || !isSold(article(list[0].id))) return;
  parcelSheet(list[0].id, true);
  toast({ text: (list.length > 1 ? 'Lot vendu ' : 'Vendu ') + eurs(v) + ', ' + signed(won) + ' de bénéfice', undo });
}
export async function cancelSale(id) {
  const a = article(id); if (!a || !isSold(a)) return;
  const list = a.lot ? S.articles.filter(x => x.lot === a.lot && isSold(x)) : [a];
  toast({ text: list.length > 1 ? 'Vente du lot annulée, ' + plural(list.length, 'article') + ' de nouveau en vente' : 'Vente annulée, l’article est de nouveau en vente', undo: put(list.map(x => unsold(x))) });
}

/* ---- Statut, prix, suppression ---- */
export function setStatus(ids, statut) {
  const list = [ids].flat().map(article).filter(a => a && !isSold(a) && a.statut !== statut); if (!list.length) return;
  const undo = put(list.map(a => withStatus(a, statut)));
  const done = { 'Réservé': 'réservé', 'En vente': 'en vente', 'En stock': 'remis en stock' }[statut];
  toast({ text: list.length > 1 ? plural(list.length, 'article') + ' : ' + done : up(done) + ' : ' + name(list[0]), undo });
}
export function lower(ids, pct = rule(S.bud, 'baisse')) {
  const now = Date.now(), list = [ids].flat().map(article).filter(a => a && !isSold(a) && lowered(a, pct) < a.prix);
  if (!list.length) return toast('Prix déjà au plancher : impossible de baisser sans vendre à perte.');
  const undo = put(list.map(a => ({ ...repriced(a, lowered(a, pct), now), baisseAuto: now, ...(a.statut !== 'En stock' && { majVinted: { avant: a.majVinted?.avant || a.prix, le: now } }) })));
  toast({ text: list.length > 1 ? plural(list.length, 'prix baissé', 'prix baissés') : name(list[0]) + ' passe à ' + eurs(lowered(list[0], pct)), undo });
}
export function vintedDone(id) { toast({ text: 'Prix noté comme à jour sur Vinted', undo: patch(id, a => { const { majVinted, ...rest } = a; return rest; }) }); }
export function remove(ids) {
  const list = [ids].flat().map(article).filter(Boolean); if (!list.length) return;
  toast({ text: list.length > 1 ? plural(list.length, 'article supprimé', 'articles supprimés') : name(list[0]) + ' supprimé', undo: drop(list.map(a => a.id)) });
}
export function duplicate(id) { go('article/copie-' + id); }

/* ---- Offre reçue ---- */
export function offerSheet(id) {
  const a = article(id); if (!a || isSold(a)) return;
  sheet({ title: 'Offre reçue', render(body, api) {
    const close = () => api.close();
    const amount = euros({ placeholder: '0', data: { focus: '' } }), out = h('div.offer', { 'aria-live': 'polite' });
    const draw = () => {
      const v = amount.valueAsNumber; if (!(v > 0)) { out.replaceChildren(h('p.note', 'Tape le montant proposé par l’acheteur.')); return; }
      const o = offer(a, v), deal = o.advice === 'accepte';
      const text = deal ? 'Bonjour, c’est d’accord pour ' + eurs(v) + ' ! Je vous l’envoie rapidement.' : 'Bonjour, merci pour votre offre ! Je peux vous le proposer à ' + eurs(o.counter) + ', envoi rapide et soigné. Bonne journée !';
      out.replaceChildren(h('p.offer-word', { class: { accepte: 'ok', contre: 'warn', refuse: 'bad' }[o.advice] }, { accepte: 'Accepte', contre: 'Propose ' + eurs(o.counter), refuse: o.profit < 0 ? 'Refuse, tu perdrais de l’argent' : 'Refuse, tu ne gagnerais rien' }[o.advice]),
        h('p.note', 'À ' + eurs(v) + ' : ' + signed(o.profit) + ' de bénéfice, ' + Math.round(o.off * 100) + ' % sous ton prix.' + (deal ? '' : ' À ' + eurs(o.counter) + ' : ' + signed(o.counter - cost(a)) + '.')),
        h('blockquote', text), h('div.row', btn('Copier la réponse', () => copy(text, 'Réponse copiée'), 'main', 'copy'), deal && btn('Vendu à ce prix', () => { close(); sell(id, v); })));
    };
    amount.addEventListener('input', draw);
    body.append(h('div.line', thumb(a), h('div', h('strong', name(a)), h('small', 'Affiché ' + eur(a.prix) + ', coût ' + eur(cost(a))))), field('Montant proposé (€)', amount), out); draw();
  } });
}

/* ---- Fiche d'un article ---- */
let photoAt = 0;
export function openArticle(id) {
  if (!article(id)) return toast('Cet article n’existe plus.');
  photoAt = 0;
  let from = window.event?.target; from = from?.closest?.('button, tr'); const pic = '.thumb, .hang-card img, .hang-ph';
  from = from?.querySelector(pic) || from?.closest('li, tr, .piece')?.querySelector(pic);
  morph(from, () => fiche(id), () => document.querySelector('dialog.fiche[open] .fiche-photo'));
}
function fiche(id) {
  sheet({ title: name(article(id)), side: true, live: true, cls: 'fiche', render(body, api) {
    const a = article(id); if (!a) { setTimeout(() => api.close()); return; }
    api.title(name(a));
    const photos = a.photos || [], v = gain(a), d = age(a), p = parcel(a, S.bud), leave = fn => () => { api.close(); fn(); };
    /* Les photos se font glisser au doigt ; la bande de vignettes suit. */
    const strip = photos.length > 1 && h('div.fiche-strip', photos.map((src, i) => h('button', { type: 'button', 'aria-label': 'Photo ' + (i + 1), 'aria-pressed': String(i === photoAt), onclick: () => main.scrollTo({ left: i * main.clientWidth, behavior: 'smooth' }) }, h('img', { src, alt: '' }))));
    const main = h('div.fiche-photo', { onscroll: () => { const i = Math.round(main.scrollLeft / Math.max(1, main.clientWidth)); if (i !== photoAt && photos[i]) { photoAt = i; [...strip.children].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i))); } } }, photos.length ? photos.map((src, i) => h('button', { type: 'button', 'aria-label': 'Voir la photo ' + (i + 1) + ' en grand', onclick: () => viewer(photos, i) }, h('img', { src, alt: name(a) }))) : thumb(a, 'xl'));
    if (photoAt) requestAnimationFrame(() => { main.scrollLeft = photoAt * main.clientWidth; });
    body.append(main, strip || '',
      h('div.fiche-top', h('strong.fiche-price', eurs(price(a))), status(a), h('span', { class: v < 0 ? 'bad' : 'ok' }, signed(v) + (isSold(a) ? ' gagnés' : ' à la clé'))),
      h('p.fiche-sub', up([size(a), a.couleur?.toLowerCase(), a.etat && a.etat.toLowerCase()].filter(Boolean).join(', '))));
    if (a.majVinted) body.append(h('div.callout.warn', h('p', 'Le prix a changé : ', h('b', eur(a.prix)), a.majVinted.avant ? ' au lieu de ' + eur(a.majVinted.avant) : '', '. Pense à le reporter sur Vinted.'), btn('C’est fait', () => vintedDone(id), 'small')));
    if (a.lot) { const mates = S.articles.filter(x => x.lot === a.lot && x.id !== a.id); if (mates.length) body.append(h('p.note', 'Vendu en lot avec ' + mates.map(name).join(', ') + '.')); }
    if (p) body.append(h('div.callout.kraft', h('p', h('b', { todo: 'Colis à déposer, ' + timeLeft(p.left), transit: 'Colis en route', livre: 'Colis livré' }[p.key])), btn('Fiche colis', () => parcelSheet(id), 'small')));
    const rows = [['Achat', eur(a.achat)], a.frais > 0 && ['Frais d’achat', eur(a.frais)], saleFees(a) > 0 && ['Frais de vente', eur(saleFees(a))], ['Coût total', eur(cost(a))],
      roi(a) != null && ['Marge sur le coût', Math.round(roi(a) * 100) + ' %'], !isSold(a) && a.statut !== 'En stock' && ['En vente depuis', d ? plural(d, 'jour') : 'aujourd’hui'], isSold(a) && a.vente && ['Vendu le', fmtDay(a.vente, { day: 'numeric', month: 'long', year: 'numeric' })],
      ['Ajouté le', fmtDay(a.ajout, { day: 'numeric', month: 'long', year: 'numeric' })], a.location && ['Rangé dans', h('button.link', { type: 'button', onclick: leave(() => go('stock?lieu=' + encodeURIComponent(a.location))) }, a.location)], a.source && ['Acheté chez', a.source], ['À qui', a.member || 'En commun'], ['Catégorie', a.cat], a.preuve && ['Preuve d’achat', h('button.link', { type: 'button', onclick: () => viewer([a.preuve], 0) }, 'Voir')]].filter(Boolean), life = story(a);
    body.append(h('dl.facts', rows.map(([k, x]) => h('div', h('dt', k), h('dd', x)))), a.details ? h('p.fiche-text', a.details) : '', measuresText(a) ? h('p.fiche-text', measuresText(a)) : '',
      life.length > 1 ? h('section.life', h('h3', 'Son histoire'), h('ol', life.map(x => h('li', h('time', fmtDay(x.t)), h('span', h('b', x.label), x.more && h('small', x.more)))))) : '');
  }, foot(api) {
    const a = article(id); if (!a) return null;
    const leave = fn => () => { api.close(); fn(); };
    const more = iconBtn('more', 'Autres actions', e => menu(e.currentTarget, [
      !isSold(a) && ['send', 'Réponses prêtes', () => tools(m => m.repliesSheet(id))],
      ['copy', 'Dupliquer', leave(() => duplicate(id))],
      !isSold(a) && ['down2', 'Baisser de ' + rule(S.bud, 'baisse') + ' %', () => lower(id)],
      a.statut === 'En vente' && ['box', 'Remettre en stock', () => setStatus(id, 'En stock')],
      ['check', 'Créer une tâche', () => taskSheet({ article: String(id), label: '' })],
      ['send', 'Envoyer dans la messagerie', leave(() => { sessionStorage.setItem('juga-share', id); go('equipe/messages'); })],
      isSold(a) && ['undo', 'Annuler la vente', () => cancelSale(id)],
      ['trash', 'Supprimer', leave(() => remove(id)), 'danger']]));
    return [!isSold(a) && btn('Vendu', () => sell(id), 'main'), !isSold(a) && btn('Offre', () => offerSheet(id)),
      !isSold(a) && (a.statut === 'En vente' ? btn('Réserver', () => setStatus(id, 'Réservé')) : btn('Mettre en vente', () => setStatus(id, 'En vente'))),
      btn('Modifier', leave(() => go('article/' + id)), '', 'edit'), more];
  } });
}

const tools = fn => import('../features/tools.js').then(fn);
/* Photos en plein écran, à faire glisser. */
export function viewer(photos, at = 0) {
  sheet({ title: photos.length > 1 ? 'Photos' : 'Photo', cls: 'viewer', render: b => { const box = h('div.viewer-in', photos.map(src => h('img', { src, alt: '' }))); b.append(box); requestAnimationFrame(() => { box.scrollLeft = at * box.clientWidth; }); } });
}

/* ---- Colis ---- */
export function step(id, key) { const a = article(id); if (a?.envoi) { buzz(); return put(toggleStep(a, key)); } }
export function buyerMessage(a) {
  const e = a.envoi, s = e.etapes || {};
  return s.depose ? 'Bonjour, votre colis a bien été déposé' + (e.suivi ? ' (numéro de suivi : ' + e.suivi + ')' : '') + '. Merci pour votre achat et bonne journée !'
    : 'Bonjour, merci pour votre achat ! Je prépare votre colis et je le dépose très rapidement. Bonne journée !';
}
export function parcelSteps(a) {
  const s = a.envoi.etapes || {};
  return h('ol.steps', PARCEL_STEPS.map(([key, label, help], i) => h('li', { class: s[key] ? 'done' + (Date.now() - s[key] < 1500 && firstTime('pas' + a.id + key + s[key]) ? ' just' : '') : i === 0 || s[PARCEL_STEPS[i - 1][0]] ? 'next' : '' },
    h('button', { type: 'button', 'aria-pressed': String(!!s[key]), onclick: () => step(a.id, key) }, h('span.tick'), h('span', h('b', label), h('small', s[key] ? 'Fait ' + ago(s[key]) : help))))));
}
export function parcelSheet(id, fresh) {
  sheet({ title: 'Colis', live: true, cls: 'colis', render(body, api) {
    let a = article(id); if (!a || !isSold(a)) { setTimeout(() => api.close()); return; }
    if (!a.envoi) { put({ ...a, envoi: { cree: Date.now(), etapes: {}, suivi: '', acheteur: '' } }); a = article(id); }
    const p = parcel(a, S.bud), set = k => e => patch(id, x => ({ ...x, envoi: { ...x.envoi, [k]: e.target.value.trim() } }));
    body.append(h('div.line', thumb(a), h('div', h('strong', name(a)), h('small', eurs(a.vendu) + (a.location ? ', rangé dans ' + a.location : '')))),
      p.key === 'todo' && h('p.due', { class: p.late ? 'bad' : p.soon ? 'warn' : '' }, fresh ? 'À déposer avant ' + fmtDay(p.due, { weekday: 'long', day: 'numeric', month: 'long' }) + ' à ' + fmtTime(p.due) : up(timeLeft(p.left))) || '',
      a.envoi.avec?.length > 0 && h('p.note', 'Dans le même colis : ' + a.envoi.avec.map(article).filter(Boolean).map(x => name(x) + (x.location ? ' (' + x.location + ')' : '')).join(', ') + '.') || '',
      h('div.parcel-two', boxArt(a.envoi.etapes || {}, a), parcelSteps(a)), h('div.g2', field('Acheteur', input({ value: a.envoi.acheteur || '', placeholder: 'Pseudo Vinted', onchange: set('acheteur') })), field('Numéro de suivi', input({ value: a.envoi.suivi || '', placeholder: 'Facultatif', onchange: set('suivi') }))));
  }, foot: api => { const a = article(id); return a?.envoi && [btn('Message', () => copy(buyerMessage(a), 'Message copié'), '', 'copy'), btn('Étiquette', async () => (await import('../features/labels.js')).printParcel(article(id)), '', 'print'), btn('Ne plus suivre', () => { const old = article(id); api.close(); toast({ text: 'Colis retiré du suivi, la vente reste enregistrée', undo: patch(id, x => { const { envoi, ...r } = x; return r; }) }); }, 'ghost'), btn('Terminé', () => api.close(), 'main')]; } });
}

/* ---- Tâches, apports, dépenses, événements ---- */
export function taskSheet(preset = {}) {
  sheet({ title: 'Nouvelle tâche', render(body, api) {
    const label = input({ value: preset.label || '', maxLength: 180, required: true, placeholder: 'Photographier les polos', data: { focus: '' } });
    const owner = person(names(), preset.member ?? S.member);
    const art = h('select', h('option', { value: '' }, 'Aucun'), S.articles.filter(a => !isSold(a) || String(a.id) === preset.article).sort((x, y) => y.ajout - x.ajout).map(a => h('option', { value: a.id }, name(a)))); art.value = preset.article || '';
    body.append(h('form', { async onsubmit(e) { e.preventDefault(); if (!label.value.trim()) return; if (await teamWrite('insert', { id: uuid(), kind: 'task', label: label.value.trim(), member: owner.value, article: art.value })) { api.close(); toast('Tâche ajoutée'); } } },
      field('Quoi', label), h('div.g2', field('Pour qui', owner), field('Article lié', art)), h('button.btn.main.big', { type: 'submit' }, h('span', 'Ajouter la tâche'))));
  } });
}
export function moneySheet(preset = {}) {
  sheet({ title: 'Ajouter un apport', render(body, api) {
    const amount = euros({ value: preset.montant || '', required: true, min: 0.01, data: { focus: '' } }), label = input({ value: preset.label || '', maxLength: 180, placeholder: 'Apport' }), owner = person(names(), preset.member ?? S.member);
    body.append(h('form', { async onsubmit(e) { e.preventDefault(); const cents = Math.round(amount.valueAsNumber * 100); if (!(cents > 0 && cents < 1e10)) return; if (await teamWrite('insert', { id: uuid(), kind: 'money', label: label.value.trim() || 'Apport', member: owner.value, cents })) { api.close(); toast('Apport ajouté : ' + eurs(cents / 100)); } } },
      field('Montant (€)', amount), h('div.g2', field('De qui', owner), field('Libellé', label)), h('button.btn.main.big', { type: 'submit' }, h('span', 'Ajouter l’apport'))));
  } });
}
export function expenseSheet(preset = {}) {
  sheet({ title: preset.id ? 'Modifier la dépense' : 'Nouvelle dépense', render(body, api) {
    let st = preset.statut || 'Envie';
    const label = input({ value: preset.label || '', required: true, placeholder: 'Lot de 5 jeans', data: { focus: '' } }), amount = euros({ value: preset.montant || '', required: true, min: 0.01 });
    const owner = person(names(), preset.member ?? S.member), plat = input({ value: preset.plat || '', placeholder: 'Vinted, friperie…' }), when = input({ type: 'date', value: preset.livraison || '' }), pick = h('div');
    const draw = () => pick.replaceChildren(seg([['Envie', 'J’en ai envie'], ['En route', 'Payé, en route'], ['Reçu', 'Reçu']], st, v => { st = v; draw(); }, 'Où en est l’achat'));
    draw();
    body.append(h('form', { onsubmit(e) { e.preventDefault(); const montant = amount.valueAsNumber; if (!label.value.trim() || !(montant > 0)) return;
      const f = { member: owner.value, label: label.value.trim(), montant, plat: plat.value.trim(), statut: st, livraison: when.value };
      if (budget(b => { const x = b.depenses.find(d => d.id === preset.id); if (x) Object.assign(x, f); else { let id = Date.now(); while (b.depenses.some(d => d.id === id)) id++; b.depenses.push({ id, date: Date.now(), ...f }); } })) { api.close(); toast(preset.id ? 'Dépense modifiée' : 'Dépense ajoutée'); } } },
      field('Quoi', label), field('Montant (€)', amount), h('div.field', h('span', 'Où en est l’achat'), pick), h('div.g2', field('Pour qui', owner), field('Acheté chez', plat)), field('Livraison prévue', when), h('button.btn.main.big', { type: 'submit' }, h('span', preset.id ? 'Enregistrer' : 'Ajouter la dépense'))));
  } });
}
export function goalSheet() {
  const key = S.member ? 'objectif_' + S.member : 'objectif';
  sheet({ title: 'Objectif du mois', render(body, api) {
    const v = euros({ value: S.bud[key] || '', step: 1, placeholder: '500', data: { focus: '' } });
    body.append(h('form', { onsubmit(e) { e.preventDefault(); if (budget(b => { b[key] = Math.max(0, v.valueAsNumber || 0); })) { api.close(); toast('Objectif enregistré'); } } },
      field('Bénéfice visé par mois (€)', v, S.member ? 'Objectif de l’espace ' + S.member + '.' : 'Objectif de l’équipe. Laisse vide pour ne pas en avoir.'), h('button.btn.main.big', { type: 'submit' }, h('span', 'Enregistrer l’objectif'))));
  } });
}
