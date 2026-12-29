/* Règles du métier, sans affichage ni réseau : tout est testable (voir tests/). */
import { DAY, HOUR, MONTHS, clean, dayKey, same, up, eur } from './util.js';

export const CATS = ['Vêtements', 'Chaussures', 'Électronique', 'Accessoires', 'Autres'];
export const ETATS = ['Neuf avec étiquette', 'Neuf sans étiquette', 'Très bon état', 'Bon état', 'Satisfaisant'];
export const STATUTS = ['En stock', 'En vente', 'Réservé', 'Vendu'];
export const EVENT_KINDS = ['Achat', 'Photos', 'Expédition', 'Autre'];
export const DAC7 = { ventes: 30, montant: 2000 };

/* ---- Article ---- */
const n = v => Number(v) || 0;
/* Frais payés au moment de la vente (nouveau en v10) : envoi à ta charge, boost, emballage. */
export const saleFees = a => a.fraisVente ? n(a.fraisVente.port) + n(a.fraisVente.boost) + n(a.fraisVente.emballage) : 0;
export const cost = a => n(a.achat) + n(a.frais) + saleFees(a);
export const price = a => a.statut === 'Vendu' ? n(a.vendu) : n(a.prix);
export const gain = a => price(a) - cost(a);
export const roi = a => cost(a) > 0 ? gain(a) / cost(a) : null;
export const name = a => { const x = up(a.nom || 'Article'); return a.marque && !x.toLowerCase().includes(a.marque.toLowerCase()) ? x + ' ' + a.marque : x; };
export const size = a => a.taille ? (/^taille\b/i.test(a.taille) ? a.taille : 'taille ' + a.taille) : '';
export const isSold = a => a.statut === 'Vendu';
/* Un article « tourne » depuis sa mise en vente ; les fiches d'avant la v9 n'ont que la date d'ajout. */
export const onlineSince = a => a.enVente || a.ajout || Date.now();
export const age = (a, now = Date.now()) => Math.max(0, Math.floor((now - onlineSince(a)) / DAY));
export const lowered = (a, pct) => Math.min(n(a.prix), Math.max(Math.round(n(a.prix) * (1 - pct / 100)), Math.ceil(cost(a))));

export function withStatus(a, statut, now = Date.now()) {
  if (a.statut === 'Vendu' || a.statut === statut) return a;
  const next = { ...a, statut, reserve: statut === 'Réservé' ? now : null };
  if (statut === 'En vente' && a.statut !== 'Réservé') next.enVente = now;
  return next;
}
export function sold(a, amount, fees = {}, now = Date.now()) {
  const f = Object.fromEntries(['port', 'boost', 'emballage'].map(k => [k, n(fees[k])]).filter(([, v]) => v > 0));
  const next = { ...a, statut: 'Vendu', vendu: amount, vente: now, envoi: { cree: now, etapes: {}, suivi: '', acheteur: '' } };
  delete next.majVinted;
  if (Object.keys(f).length) next.fraisVente = f; else delete next.fraisVente;
  return next;
}
export function unsold(a, now = Date.now()) {
  const next = { ...a, statut: 'En vente', vendu: null, vente: null, enVente: now };
  delete next.envoi; delete next.fraisVente; delete next.lot;
  return next;
}
/* Partage un montant au centime près, selon des poids (ou à parts égales si tous les poids sont nuls). */
export function split(total, weights) {
  if (!weights.length) return [];
  const cents = Math.round(n(total) * 100), all = sum(weights, w => Math.max(0, w)), W = weights.map(w => all > 0 ? Math.max(0, n(w)) / all : 1 / weights.length);
  const parts = W.map(w => Math.floor(cents * w + 1e-7)); let rest = cents - sum(parts, x => x);
  const order = W.map((w, i) => [cents * w - parts[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let i = 0; rest > 0; i = (i + 1) % order.length, rest--) parts[order[i][1]]++;
  return parts.map(c => c / 100);
}
/* Plusieurs articles vendus ensemble : un seul prix, un seul colis, un seul achat pour le seuil fiscal. */
export function soldLot(items, total, fees = {}, now = Date.now()) {
  const w = items.map(a => n(a.prix)), prices = split(total, w), F = ['port', 'boost', 'emballage'].map(k => [k, split(fees[k], w)]);
  return items.map((a, i) => {
    const s = sold(a, prices[i], Object.fromEntries(F.map(([k, v]) => [k, v[i]])), now); s.lot = 'lot' + now;
    if (i) delete s.envoi; else s.envoi.avec = items.slice(1).map(x => x.id);
    return s;
  });
}
/* Changer un prix en gardant la trace de l'ancien. */
export const repriced = (a, prix, now = Date.now()) => a.prix === prix ? a : { ...a, prix, prixPasses: [...(a.prixPasses || []).slice(-19), { t: now, de: n(a.prix), a: prix }] };
/* La vie d'un article, du plus ancien au plus récent. */
export function story(a) {
  const e = a.envoi?.etapes || {}, out = [[a.ajout, 'Entré en stock', a.source ? 'Acheté chez ' + a.source : ''], a.enVente && a.enVente - a.ajout > 6e4 && [a.enVente, 'Mis en vente'], ...(a.prixPasses || []).map(p => [p.t, p.a < p.de ? 'Prix baissé' : 'Prix augmenté', eur(p.de) + ' puis ' + eur(p.a)]), a.statut === 'Réservé' && a.reserve && [a.reserve, 'Réservé'],
    isSold(a) && a.vente && [a.vente, 'Vendu', eur(a.vendu)], e.depose && [e.depose, 'Colis déposé'], e.livre && [e.livre, 'Colis livré']];
  return out.filter(x => x && x[0]).map(([t, label, more]) => ({ t, label, more: more || '' })).sort((x, y) => x.t - y.t);
}

/* ---- Mesures à plat, selon le type d'article ---- */
const HAUT = ['Épaules', 'Aisselle à aisselle', 'Longueur', 'Manches'], BAS = ['Taille', 'Cuisse', 'Entrejambe', 'Longueur'];
export function measuresFor(nom, cat) {
  const t = clean(nom);
  if (/jean|pantalon|chino|jogging|legging|cargo|short|bermuda/.test(t)) return BAS;
  if (/robe|combinaison/.test(t)) return ['Aisselle à aisselle', 'Taille', 'Longueur'];
  if (/jupe/.test(t)) return ['Taille', 'Longueur'];
  if (/sac|sacoche|pochette/.test(t)) return ['Largeur', 'Hauteur', 'Profondeur'];
  if (cat === 'Chaussures') return ['Semelle intérieure', 'Talon'];
  return cat === 'Vêtements' ? HAUT : [];
}
export function measuresText(a) {
  const L = Object.entries(a.mesures || {}).filter(([, v]) => n(v) > 0).map(([k, v]) => k.toLowerCase() + ' ' + String(v).replace('.', ',') + ' cm');
  return L.length ? 'Mesures à plat : ' + L.join(', ') + '.' : '';
}

/* ---- Réponses prêtes à copier ---- */
export const REPLIES = [
  { id: 'dispo', titre: 'Toujours disponible', texte: 'Bonjour ! Oui, l’article est toujours disponible. Je peux l’envoyer dès demain. N’hésitez pas si vous avez une question.' },
  { id: 'mesures', titre: 'Mesures', texte: 'Bonjour ! {mesures} N’hésitez pas à comparer avec un vêtement qui vous va bien.' },
  { id: 'ferme', titre: 'Prix ferme', texte: 'Bonjour, merci pour votre intérêt ! Le prix de {prix} est déjà étudié, je ne peux pas descendre plus bas pour le moment. Bonne journée !' },
  { id: 'lot', titre: 'Proposer un lot', texte: 'Bonjour ! Si un autre article de mon dressing vous plaît, je peux vous faire un prix pour le lot, avec un seul envoi à payer.' },
  { id: 'favori', titre: 'Relancer un favori', texte: 'Bonjour ! Vous avez mis « {article} » en favori. Il est toujours disponible, n’hésitez pas à me faire une offre. Bonne journée !' },
  { id: 'retard', titre: 'Envoi retardé', texte: 'Bonjour, petit contretemps de mon côté : je dépose votre colis demain au plus tard. Merci pour votre patience !' },
  { id: 'merci', titre: 'Remercier après la vente', texte: 'Merci beaucoup pour votre achat ! Si l’article vous plaît, une petite évaluation m’aide énormément. À bientôt !' }
];
export const replies = bud => Array.isArray(bud.reponses) && bud.reponses.length ? bud.reponses : REPLIES;
export function fillReply(text, a) {
  const v = { article: a ? name(a) : 'cet article', prix: a ? eur(price(a)).replace(',00', '') : '', taille: a ? size(a) : '', etat: a ? String(a.etat || '').toLowerCase() : '', mesures: a && measuresText(a) || 'Je vous envoie les mesures dans la journée.' };
  return text.replace(/\{(\w+)\}/g, (x, k) => v[k] ?? x).replace(/ {2,}/g, ' ').trim();
}

export function validBackup(list) {
  if (!Array.isArray(list)) return false;
  const ids = new Set();
  return list.every(x => {
    const ok = x && Number.isSafeInteger(x.id) && !ids.has(x.id) && typeof x.nom === 'string' && x.nom.trim()
      && Number.isFinite(x.prix) && Number.isFinite(x.achat) && CATS.includes(x.cat) && STATUTS.includes(x.statut)
      && (x.statut !== 'Vendu' || Number.isFinite(x.vendu))
      && ['marque', 'couleur', 'taille', 'etat', 'source', 'details', 'location'].every(f => x[f] == null || typeof x[f] === 'string')
      && (x.photos == null || Array.isArray(x.photos) && x.photos.every(p => typeof p === 'string' && /^(data:image\/|https?:)/.test(p)));
    if (ok) ids.add(x.id);
    return ok;
  });
}

/* ---- Fusion de deux versions du même article (deux appareils) ---- */
export function mergeItem(base, mine, theirs) {
  if (!base) return mine;
  const out = { ...theirs };
  for (const key of new Set([...Object.keys(mine), ...Object.keys(base)])) {
    if (same(mine[key], base[key])) continue;
    if (key in mine) out[key] = mine[key]; else delete out[key];
  }
  return out;
}

/* ---- Budget partagé ---- */
export const newBudget = () => ({ events: [], viseur: [], apports: [], depenses: [], plafond: 0, ventes: true });
const LISTS = ['apports', 'depenses', 'viseur', 'events'];
export function mergeBudget(base, mine, theirs) {
  const out = Object.assign(newBudget(), theirs);
  for (const key of new Set([...Object.keys(mine), ...Object.keys(base)])) {
    if (LISTS.includes(key) || same(mine[key], base[key])) continue;
    const r = out[key], l = mine[key];
    if (key.startsWith('today_') && r && l && r.date === l.date) {
      /* Checklist du jour : on garde ce qui est coché ailleurs, sauf ce qui est décoché ici. */
      const was = new Set((base[key]?.date === l.date ? base[key].checked : []) || []), here = new Set(l.checked || []);
      out[key] = { date: l.date, seen: { ...r.seen, ...l.seen }, checked: [...new Set([...(r.checked || []).filter(k => here.has(k) || !was.has(k)), ...here])] };
    } else if (l === undefined) delete out[key];
    else out[key] = l;
  }
  for (const key of LISTS) {
    const before = new Map((base[key] || []).map(x => [x.id, x])), after = new Map((mine[key] || []).map(x => [x.id, x]));
    const items = new Map((out[key] || []).map(x => [x.id, x]));
    for (const id of before.keys()) if (!after.has(id)) items.delete(id);
    for (const [id, item] of after) {
      if (!before.has(id)) items.set(id, item);
      else if (items.has(id)) items.set(id, mergeItem(before.get(id), item, items.get(id)));
    }
    out[key] = [...items.values()];
  }
  return out;
}
const RULES = { dorm: ['regle_dorm', 30], baisse: ['regle_baisse', 10], colis: ['regle_colis', 48] };
export const rule = (bud, key) => { const v = Number(bud[RULES[key][0]]); return Number.isFinite(v) && v > 0 ? v : RULES[key][1]; };
export const ruleKey = key => RULES[key][0];
export const scoped = (key, member) => member ? key + '_' + member : key;
export const dropConfig = bud => { const c = bud.baisse_auto || {}; return { on: !!c.on, jours: c.jours > 0 ? Math.round(c.jours) : 30, pct: c.pct > 0 ? Math.min(60, Math.round(c.pct)) : 10 }; };
export const digestConfig = bud => { const c = bud.bilans || {}; return { jour: c.jour !== false, semaine: c.semaine !== false, mois: c.mois !== false }; };
export const share = bud => { const v = Number(bud.partage_commun ?? 50); return Number.isFinite(v) && v >= 0 && v <= 100 ? v / 100 : .5; };

/* Baisse automatique : renvoie les articles à remplacer. */
export function autoDrops(articles, bud, now = Date.now()) {
  const c = dropConfig(bud), out = [];
  if (!c.on) return out;
  for (const a of articles) {
    if (a.statut !== 'En vente' || !(a.prix > 0)) continue;
    if (now - Math.max(onlineSince(a), a.baisseAuto || 0) < c.jours * DAY) continue;
    const next = lowered(a, c.pct);
    out.push(next < a.prix ? { ...repriced(a, next, now), baisseAuto: now, majVinted: { avant: a.majVinted?.avant || a.prix, le: now } } : { ...a, baisseAuto: now });
  }
  return out;
}

/* ---- Colis ---- */
export const PARCEL_STEPS = [
  ['emballe', 'Emballer', 'Protège l’article, ajoute un petit mot si tu veux.'],
  ['bordereau', 'Coller le bordereau', 'Bordereau Vinted, ou code à présenter au point relais.'],
  ['depose', 'Déposer', 'Au point relais ou au bureau de poste.'],
  ['livre', 'Livré', 'L’acheteur a reçu sa commande.']
];
export function parcel(a, bud, now = Date.now()) {
  if (!a || a.statut !== 'Vendu' || !a.envoi) return null;
  const s = a.envoi.etapes || {}, delay = rule(bud, 'colis') * HOUR, due = (a.vente || a.envoi.cree) + delay, left = due - now;
  if (s.livre) return { key: 'livre', due, left, late: false, used: 1 };
  if (s.depose) return { key: 'transit', due, left, late: false, used: 1 };
  return { key: 'todo', due, left, late: left < 0, soon: left >= 0 && left < delay / 2, used: Math.max(0, Math.min(1, 1 - left / delay)) };
}
export function timeLeft(ms) {
  const hours = Math.round(Math.abs(ms) / HOUR), t = hours > 72 ? Math.round(hours / 24) + ' j' : hours < 1 ? 'moins d’1 h' : hours + ' h';
  return ms < 0 ? 'en retard de ' + t : 'reste ' + t;
}
export function toggleStep(a, key, now = Date.now()) {
  const i = PARCEL_STEPS.findIndex(s => s[0] === key), etapes = { ...(a.envoi.etapes || {}) };
  if (etapes[key]) for (const [k] of PARCEL_STEPS.slice(i)) etapes[k] = null;
  else for (const [k] of PARCEL_STEPS.slice(0, i + 1)) etapes[k] = etapes[k] || now;
  return { ...a, envoi: { ...a.envoi, etapes } };
}

/* ---- À faire aujourd'hui (mêmes clés qu'en v9 : les cases cochées restent valables) ---- */
export function todayTasks(articles, bud, now = Date.now()) {
  const out = [], dorm = rule(bud, 'dorm'), drop = rule(bud, 'baisse');
  for (const a of articles) {
    const p = parcel(a, bud, now);
    if (p?.key === 'todo') { out.push({ sec: 'colis', key: 'colis:' + a.id, a, note: timeLeft(p.left), bad: p.late, order: p.due }); continue; }
    if (isSold(a)) continue;
    if (a.majVinted) out.push({ sec: 'vinted', key: 'vinted:' + a.id + ':' + a.prix, a, note: (a.majVinted.avant ? eur(a.majVinted.avant) + ' devient ' : '') + eur(a.prix) });
    if (a.statut === 'Réservé' && a.reserve && now - a.reserve > 3 * DAY) out.push({ sec: 'resa', key: 'resa:' + a.id, a, note: 'réservé depuis ' + Math.floor((now - a.reserve) / DAY) + ' j' });
    if (a.statut === 'En vente' && age(a, now) >= dorm && !a.majVinted && !(a.baisseAuto && now - a.baisseAuto < dorm * DAY)) {
      const next = lowered(a, drop);
      out.push({ sec: 'prix', key: 'prix:' + a.id, a, next: next < a.prix ? next : null, note: age(a, now) + ' j en vente, ' + (next < a.prix ? eur(a.prix) + ' vers ' + eur(next) : 'déjà au prix plancher') });
    }
    if (!a.photos?.length) out.push({ sec: 'photos', key: 'photos:' + a.id, a, note: a.location || 'aucune photo' });
    else if (a.statut === 'En stock') out.push({ sec: 'vente', key: 'vente:' + a.id, a, note: a.location || 'pas encore en ligne' });
  }
  const rank = ['colis', 'vinted', 'resa', 'prix', 'photos', 'vente'];
  return out.sort((x, y) => rank.indexOf(x.sec) - rank.indexOf(y.sec) || (x.order || 0) - (y.order || 0));
}

/* ---- Périodes et statistiques ---- */
export function period(kind, now = new Date()) {
  const y = now.getFullYear(), m = now.getMonth(), D = (...a) => +new Date(...a);
  if (kind === 'semaine') {
    const s = new Date(y, m, now.getDate() - (now.getDay() + 6) % 7), at = i => D(s.getFullYear(), s.getMonth(), s.getDate() + i);
    return { from: at(0), to: at(7), prev: { from: at(-7), to: +now - 7 * DAY }, vs: 'la semaine dernière au même moment', title: 'Cette semaine',
      buckets: Array.from({ length: 7 }, (_, i) => ({ from: at(i), to: at(i + 1), label: new Date(at(i)).toLocaleDateString('fr-FR', { weekday: 'long' }), tick: 'lmmjvsd'[i].toUpperCase() })) };
  }
  if (kind === 'annee') {
    const last = new Date(y - 1, m, Math.min(now.getDate(), new Date(y - 1, m + 1, 0).getDate()), now.getHours(), now.getMinutes());
    return { from: D(y, 0, 1), to: D(y + 1, 0, 1), prev: { from: D(y - 1, 0, 1), to: +last }, vs: (y - 1) + ' à la même date', title: 'En ' + y,
      buckets: MONTHS.map((label, i) => ({ from: D(y, i, 1), to: D(y, i + 1, 1), label, tick: label[0].toUpperCase() })) };
  }
  const days = new Date(y, m + 1, 0).getDate(), pd = new Date(y, m, 0).getDate();
  return { from: D(y, m, 1), to: D(y, m + 1, 1), days, prev: { from: D(y, m - 1, 1), to: D(y, m - 1, Math.min(now.getDate(), pd), now.getHours(), now.getMinutes()) },
    vs: MONTHS[(m + 11) % 12] + ' au même jour', title: 'En ' + MONTHS[m],
    buckets: Array.from({ length: days }, (_, i) => ({ from: D(y, m, i + 1), to: D(y, m, i + 2), label: (i + 1) + ' ' + MONTHS[m], tick: i === 0 || (i + 1) % 5 === 0 ? String(i + 1) : '' })) };
}
export const soldBetween = (articles, from, to) => articles.filter(a => isSold(a) && a.vente >= from && a.vente < to);
export const sum = (list, f) => list.reduce((t, x) => t + (+f(x) || 0), 0);
/* Records : ce que le duo a fait de mieux. */
export function records(V, now = Date.now()) {
  const best = (list, f) => list.reduce((m, x) => !m || f(x) > f(m) ? x : m, null), by = key => { const m = new Map(); for (const a of V) { const k = key(a.vente), g = m.get(k) || { t: a.vente, b: 0, n: 0 }; g.b += gain(a); g.n++; m.set(k, g); } return [...m.values()]; };
  const timed = V.filter(a => a.vente >= onlineSince(a)), week = t => { const d = new Date(t); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return Math.round(d.getTime() / DAY / 7); };
  /* Semaines d'affilée avec au moins une vente ; la semaine en cours ne casse pas la série. */
  const weeks = new Set(V.map(a => week(a.vente))); let w = week(now), run = 0; if (!weeks.has(w)) w--; while (weeks.has(w)) { run++; w--; }
  return { month: best(by(t => dayKey(t).slice(0, 7)), x => x.b), day: best(by(dayKey), x => x.n), sale: best(V, gain), margin: best(V.filter(a => cost(a) > 0), roi), fast: best(timed, a => onlineSince(a) - a.vente), run };
}
/* Une case par jour sur un an, en colonnes de semaines (du lundi au dimanche). */
export function calendar(V, now = new Date(), weeks = 53) {
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12), first = new Date(end); first.setDate(first.getDate() - (end.getDay() + 6) % 7 - (weeks - 1) * 7);
  const m = new Map(); for (const a of V) { const k = dayKey(a.vente), g = m.get(k) || { n: 0, b: 0 }; g.n++; g.b += gain(a); m.set(k, g); }
  return Array.from({ length: weeks * 7 }, (_, i) => { const d = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12), g = m.get(dayKey(d)) || { n: 0, b: 0 }; return { t: +d, future: d > end, ...g }; });
}
/* Le film d'un mois. */
export function monthStory(articles, y, m) {
  const from = +new Date(y, m, 1), to = +new Date(y, m + 1, 1), V = soldBetween(articles, from, to), P = soldBetween(articles, +new Date(y, m - 1, 1), from), r = records(V, to);
  return { V, label: MONTHS[m], year: y, b: sum(V, gain), ca: sum(V, price), before: sum(P, gain), hadBefore: P.length > 0, sale: r.sale, fast: r.fast, day: r.day, brand: groupGain(V, a => a.marque)[0] || null, source: groupGain(V.filter(a => a.source), a => a.source)[0] || null, bought: articles.filter(a => a.ajout >= from && a.ajout < to).length };
}
export const METRICS = { benef: gain, ca: price, ventes: () => 1 };

export function monthGoal(articles, goal, now = new Date()) {
  const p = period('mois', now), V = soldBetween(articles, p.from, p.to), done = sum(V, gain), day = now.getDate();
  /* Projection prudente : rien avant le 5 du mois ou sous 3 ventes. */
  const pace = day >= 5 && V.length >= 3 ? done / day * p.days : null;
  return { goal: +goal || 0, done, left: p.days - day, pace, pct: goal > 0 ? Math.round(done / goal * 100) : null };
}
export function groupGain(V, key) {
  const m = new Map();
  for (const a of V) { const k = key(a) || 'Non précisé', x = m.get(k) || { k, n: 0, b: 0, ca: 0 }; x.n++; x.b += gain(a); x.ca += price(a); m.set(k, x); }
  return [...m.values()].sort((x, y) => y.b - x.b);
}
export function sellDelay(V) {
  const d = V.filter(a => a.vente >= onlineSince(a)).map(a => (a.vente - onlineSince(a)) / DAY);
  return d.length ? Math.round(sum(d, x => x) / d.length) : null;
}

/* ---- Verdict d'achat ---- */
export function comparable(articles, { kind, brand, cat = '', etat = '' }, now = Date.now()) {
  const k = clean(kind), b = clean(brand);
  if (!k && !b && !cat) return [];
  return articles.filter(a => isSold(a) && a.vendu > 0 && a.vente <= now && a.vente >= now - 365 * DAY
    && (!k || clean(a.nom) === k) && (!b || clean(a.marque) === b) && (!cat || a.cat === cat) && (!etat || a.etat === etat))
    .sort((x, y) => x.vendu - y.vendu);
}
export function quantile(values, q) {
  if (!values.length) return null;
  const i = (values.length - 1) * q, l = Math.floor(i);
  return values[l] + (values[Math.ceil(i)] - values[l]) * (i - l);
}
export function verdict({ asked, fees = 0, margin = 100, resale = null, detailed = false }, rows) {
  const values = rows.map(a => a.vendu), low = quantile(values, .25), mid = quantile(values, .5), high = quantile(values, .75);
  const target = resale ?? low;
  if (target == null) return null;
  const total = asked + fees, profit = target - total, breakEven = target - fees;
  const ceiling = Math.floor((target / (1 + margin / 100) - fees) * 100 + 1e-8) / 100;
  const delays = rows.filter(a => a.vente >= onlineSince(a)).map(a => (a.vente - onlineSince(a)) / DAY).sort((x, y) => x - y);
  return { low, mid, high, target, total, profit, breakEven, ceiling, values,
    tone: profit < 0 ? 'passe' : asked > ceiling ? 'negocie' : 'achete',
    trust: resale != null ? 'simulation' : detailed && rows.length >= 5 && high - low <= mid * .5 ? 'fiable' : 'indicatif',
    delay: delays.length ? Math.round(quantile(delays, .5)) : null };
}
/* Classement du panier dans la limite du budget (montants en centimes, comme en v9). */
export function planBasket(rows, balance) {
  const ranked = rows.map(r => ({ ...r, gain: r.sell - r.buy, roi: r.buy ? (r.sell - r.buy) / r.buy : Infinity }))
    .sort((a, b) => Number(b.gain > 0 && b.buy <= balance) - Number(a.gain > 0 && a.buy <= balance) || b.roi - a.roi || b.gain - a.gain);
  let rest = balance, rank = 0;
  for (const r of ranked) {
    if (r.gain <= 0) r.state = 'sans';
    else if (r.buy > balance) r.state = 'hors';
    else if (r.buy > rest) r.state = 'reporte';
    else { rest -= r.buy; r.state = 'achete'; r.rank = ++rank; }
  }
  return ranked;
}
/* Offre reçue sur Vinted : que répondre ? */
export function offer(a, amount) {
  const profit = amount - cost(a), floor = Math.ceil(cost(a) * 1.3);
  const counter = Math.min(n(a.prix), Math.max(Math.round((amount + n(a.prix)) / 2), floor));
  const off = a.prix ? 1 - amount / a.prix : 0;
  return { profit, off, counter, advice: profit <= 0 ? 'refuse' : amount >= a.prix || off <= .12 && profit >= cost(a) * .3 ? 'accepte' : 'contre' };
}

/* ---- Argent ---- */
export function balance(bud, articles, teamMoney, member = '') {
  const mine = x => !member || (x.member || '') === member;
  const ap = teamMoney + sum(bud.apports.filter(mine), x => x.montant);
  const ve = (bud[scoped('ventes', member)] ?? true) ? sum(articles.filter(isSold), a => n(a.vendu) - saleFees(a)) : 0;
  const by = st => sum(bud.depenses.filter(x => mine(x) && x.statut === st), x => x.montant);
  const recu = by('Reçu'), route = by('En route'), envies = by('Envie'), solde = ap + ve - recu - route;
  return { ap, ve, recu, route, envies, solde, apres: solde - envies };
}

/* ---- Année et DAC7 ---- */
export const soldIn = (articles, year, member) => articles.filter(a => isSold(a) && a.vente && new Date(a.vente).getFullYear() === year && (member == null || (a.member || '') === member));
export function dac7(articles, bud, names, year = new Date().getFullYear()) {
  const groups = bud.dac7 === 'personne' ? names.map(who => [who, soldIn(articles, year, who)]) : [['Compte Vinted', soldIn(articles, year)]];
  return groups.map(([who, V]) => {
    const ca = sum(V, price), count = new Set(V.map(a => a.lot || a.id)).size, r = Math.max(count / DAC7.ventes, ca / DAC7.montant);
    return { who, n: count, ca, ratio: r, level: r >= 1 ? 'atteint' : r >= .8 ? 'proche' : 'ok' };
  });
}
export function yearReport(articles, year, member) {
  const V = soldIn(articles, year, member);
  return { V, n: V.length, ca: sum(V, price), cost: sum(V, cost), b: sum(V, gain), brands: groupGain(V, a => a.marque).slice(0, 6),
    months: MONTHS.map((label, m) => { const M = V.filter(a => new Date(a.vente).getMonth() === m); return { label, n: M.length, ca: sum(M, price), cost: sum(M, cost), b: sum(M, gain) }; }) };
}

/* ---- Annonces ---- */
export const PLATFORMS = {
  Vinted: { url: 'https://www.vinted.fr/catalog?search_text=', tpl: '{article} {marque} {couleur} {taille}.\nÉtat : {etat}.\n{details}\n\nEnvoi rapide et soigné. N’hésitez pas à poser vos questions ou à regrouper plusieurs articles pour économiser les frais de port !\n\n{hashtags}' },
  Leboncoin: { url: 'https://www.leboncoin.fr/recherche?text=', tpl: '{article} {marque} {couleur} {taille}.\nÉtat : {etat}.\n{details}\n\nRemise en main propre possible, ou envoi (frais à la charge de l’acheteur). N’hésitez pas à me contacter pour toute question.' },
  Marketplace: { url: 'https://www.facebook.com/marketplace/search/?query=', tpl: '{article} {marque} {couleur} {taille}.\nÉtat : {etat}. Prix : {prix}.\n{details}\n\nRemise en main propre ou envoi possible. Message privé pour toute question.' }
};
export function listing(a, platform, tpl) {
  const tag = s => { const t = clean(s).replace(/ /g, ''); return t ? '#' + t : ''; }, end = s => /[.!?]$/.test(s) ? s : s + '.';
  const v = { article: up(a.nom), marque: a.marque || '', couleur: a.couleur ? 'de couleur ' + a.couleur.toLowerCase() : '', taille: size(a), etat: String(a.etat || '').toLowerCase(),
    details: [a.details && end(up(a.details)), measuresText(a)].filter(Boolean).join('\n'), prix: a.prix ? eur(a.prix) : '', hashtags: [tag(a.marque), tag(a.nom)].filter(Boolean).join(' ') };
  return {
    title: [up(a.nom), a.marque, a.couleur?.toLowerCase(), size(a)].filter(Boolean).join(' ') + (platform === 'Marketplace' && a.prix ? ' - ' + eur(a.prix) : ''),
    text: (tpl || PLATFORMS[platform].tpl).replace(/\{(\w+)\}/g, (x, k) => v[k] ?? x).replace(/ +/g, ' ').replace(/ \./g, '.').replace(/\n +/g, '\n').replace(/\n{3,}/g, '\n\n').trim(),
    search: PLATFORMS[platform].url + encodeURIComponent([a.marque, a.nom, a.taille].filter(Boolean).join(' '))
  };
}

/* ---- Rangements ---- */
export const placeKey = s => String(s || '').trim().toLowerCase();
export function places(articles) {
  const m = new Map();
  for (const a of articles) {
    const loc = String(a.location || '').trim(); if (!loc) continue;
    const p = m.get(placeKey(loc)) || { loc, items: [] };
    if (!isSold(a) || a.envoi && !a.envoi.etapes?.depose && !a.envoi.etapes?.livre) p.items.push(a);
    m.set(placeKey(loc), p);
  }
  return [...m.values()].sort((x, y) => x.loc.localeCompare(y.loc, 'fr', { numeric: true }));
}

/* ---- Phrase vers événement de planning (sans IA) ---- */
export function parseEvent(text, names, now = new Date()) {
  const week = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
  let date = '', start = '', end = '', member = '';
  const at = k => dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + k, 12));
  const title = text.replace(/^(?:jugia[, ]+)?(?:ajoute[r]?|planifie[r]?|programme[r]?|prévois|note)\s+/i, '')
    .replace(/\b(?:au|dans (?:mon|le)) (?:planning|calendrier)\b/gi, '')
    .replace(/(?:après[- ]demain|demain|aujourd['’]hui|\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?: prochain)?\b)/i, m => {
      const w = m.toLowerCase().split(' ')[0], d = week.indexOf(w);
      date = at(d >= 0 ? (d - now.getDay() + 7) % 7 || 7 : /^après/i.test(m) ? 2 : w === 'demain' ? 1 : 0); return '';
    })
    .replace(/(?:\ble\s+)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?\b/, (_, d, m, y) => {
      const c = new Date(+(y || now.getFullYear()), m - 1, +d, 12); if (c.getMonth() === m - 1 && c.getDate() === +d) date = dayKey(c); return '';
    })
    .replace(/(?:\bde\s+|à\s+)?\b(\d{1,2})\s*(?:h(?:eures?)?|:)\s*(\d{2})?(?!\d)/gi, (_, hh, mm) => {
      const v = +hh < 24 && +(mm || 0) < 60 ? hh.padStart(2, '0') + ':' + (mm || '00') : ''; if (!start) start = v; else end = v; return '';
    })
    .replace(new RegExp('\\bpour (' + names.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?!\\p{L})', 'iu'), (_, who) => { member = names.find(x => x.toLowerCase() === who.toLowerCase()) || ''; return ''; })
    .replace(/^[\s,:–-]+|[\s,:–-]+$/g, '').replace(/\s{2,}/g, ' ').trim();
  return { title: up(title), date, start, end, member, kind: /photo/i.test(title) ? 'Photos' : /expédi|envoyer|colis|dépos/i.test(title) ? 'Expédition' : /achet|achat|friperie|brocante/i.test(title) ? 'Achat' : 'Autre' };
}
