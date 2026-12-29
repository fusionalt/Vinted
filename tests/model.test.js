import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/core/model.js';
import { same } from '../js/core/util.js';
import { readText } from '../js/features/scan.js';
import { demo } from '../js/features/demo.js';
const eq = assert.deepEqual, J = 864e5, H = 36e5;
const art = x => ({ id: 1, nom: 'Polo', marque: 'Lacoste', prix: 30, achat: 10, cat: 'Vêtements', statut: 'En vente', ajout: 0, ...x });

test('bénéfice réel : achat, frais et frais de vente', () => {
  const s = M.sold(art({ frais: 2 }), 28, { port: 3, boost: 1.5, emballage: 0 }, 1000);
  eq(M.cost(s), 16.5); eq(M.gain(s), 11.5); eq(s.fraisVente, { port: 3, boost: 1.5 });
  const u = M.unsold(s); eq(u.statut, 'En vente'); eq(M.gain(u), 18); assert.ok(!('envoi' in u));
});
test('une baisse ne descend jamais sous le coût', () => { eq(M.lowered(art({ prix: 11 }), 20), 10); eq(M.lowered(art(), 10), 27); eq(M.lowered(art({ prix: 5 }), 10), 5); });
test('fusion : deux appareils changent deux champs différents', () => {
  const base = art(), a = { ...base, prix: 25 }, b = { ...base, couleur: 'bleu' };
  const m = M.mergeItem(base, a, b); eq(m.prix, 25); eq(m.couleur, 'bleu');
  const { marque, ...sans } = base; assert.ok(!('marque' in M.mergeItem(base, sans, base)));
});
test('fusion du budget : ajouts, suppressions et cases cochées', () => {
  const x = id => ({ id, montant: id }), base = { ...M.newBudget(), depenses: [x(1), x(2)], today_: { date: 'd', seen: {}, checked: ['a'] } };
  const mine = { ...base, depenses: [x(2), x(3)], today_: { date: 'd', seen: {}, checked: ['b'] } }, theirs = { ...base, depenses: [x(1), x(2), x(4)], today_: { date: 'd', seen: {}, checked: ['a', 'c'] } };
  const m = M.mergeBudget(base, mine, theirs);
  eq(m.depenses.map(d => d.id), [2, 4, 3]); eq(m.today_.checked, ['c', 'b']);
});
test('same ignore l’ordre des clés', () => { assert.ok(same({ a: 1, b: { c: 2, d: 3 } }, { b: { d: 3, c: 2 }, a: 1 })); assert.ok(!same({ a: 1 }, { a: 2 })); });
test('baisse automatique : une fois par période', () => {
  const now = 100 * J, bud = { baisse_auto: { on: true, jours: 30, pct: 10 } }, a = art({ enVente: 60 * J });
  const [d] = M.autoDrops([a], bud, now); eq(d.prix, 27); eq(d.majVinted.avant, 30);
  eq(M.autoDrops([d], bud, now + J).length, 0); eq(M.autoDrops([d], bud, now + 30 * J)[0].majVinted.avant, 30); eq(M.autoDrops([a], {}, now), []);
});
test('colis : délai, retard, étapes en cascade', () => {
  const s = M.sold(art(), 30, {}, 0); eq(M.parcel(s, {}, 10 * H).late, false); eq(M.parcel(s, {}, 49 * H).late, true);
  const d = M.toggleStep(s, 'depose', 5); eq(d.envoi.etapes, { emballe: 5, bordereau: 5, depose: 5 }); eq(M.parcel(d, {}, 99 * H).key, 'transit');
  eq(M.toggleStep(d, 'bordereau').envoi.etapes, { emballe: 5, bordereau: null, depose: null, livre: null });
});
test('verdict d’achat', () => {
  const t = Date.now(), rows = [20, 22, 24, 26, 28].map(vendu => ({ vendu, vente: 11 * J, ajout: J }));
  eq(M.verdict({ asked: 10 }, rows).tone, 'achete'); eq(M.verdict({ asked: 15 }, rows).tone, 'negocie'); eq(M.verdict({ asked: 25 }, rows).tone, 'passe');
  eq(M.verdict({ asked: 10 }, []), null); eq(M.verdict({ asked: 10, resale: 40 }, []).ceiling, 20); eq(M.verdict({ asked: 10 }, rows).delay, 10);
});
test('offre reçue', () => {
  const a = art({ prix: 30 }); eq(M.offer(a, 28).advice, 'accepte'); eq(M.offer(a, 20).advice, 'contre'); eq(M.offer(a, 20).counter, 25); eq(M.offer(a, 8).advice, 'refuse');
  assert.ok(M.offer(a, 1).counter >= 13);
});
test('disponible : les frais de vente sortent de la caisse', () => {
  const b = { ...M.newBudget(), depenses: [{ montant: 10, statut: 'Reçu' }, { montant: 5, statut: 'Envie' }] };
  const r = M.balance(b, [M.sold(art(), 30, { port: 4 }, 1)], 50); eq(r.solde, 66); eq(r.apres, 61);
});
test('phrase vers planning', () => {
  const now = new Date(2026, 11, 29, 10), e = M.parseEvent('ajoute photos demain 14h30 pour Jules', ['Jules', 'Gatien'], now);
  eq(e, { title: 'Photos', date: '2026-12-30', start: '14:30', end: '', member: 'Jules', kind: 'Photos' });
  eq(M.parseEvent('brocante samedi 9h à 12h', ['Jules'], now).end, '12:00'); eq(M.parseEvent('brocante samedi', ['Jules'], now).date, '2027-01-02');
});
test('périodes : semaine du lundi au dimanche, à cheval sur l’année', () => {
  const p = M.period('semaine', new Date(2027, 0, 1, 12)); eq(new Date(p.from).getDate(), 28); eq(p.buckets.length, 7);
  eq(M.period('mois', new Date(2028, 1, 10)).days, 29);
});
test('seuil DAC7', () => {
  const V = Array.from({ length: 30 }, (_, i) => M.sold(art({ id: i }), 10, {}, +new Date(2026, 3, 1)));
  eq(M.dac7(V, {}, [], 2026)[0].level, 'atteint'); eq(M.dac7(V.slice(0, 25), {}, [], 2026)[0].level, 'proche'); eq(M.dac7(V, {}, [], 2025)[0].n, 0);
});
test('sauvegarde abîmée refusée, exemple valide', () => {
  assert.ok(M.validBackup(demo().articles)); assert.ok(!M.validBackup([art(), art()])); assert.ok(!M.validBackup([art({ photos: ['javascript:1'] })])); assert.ok(!M.validBackup({}));
});
test('annonce : pas de trou quand un champ manque', () => {
  const l = M.listing({ nom: 'polo', etat: 'Bon état', prix: 20 }, 'Vinted'); eq(l.title, 'Polo'); assert.ok(l.text.startsWith('Polo.\nÉtat : bon état.')); assert.ok(!/undefined|null|\{/.test(l.text));
});
test('lecture d’étiquette', () => { const r = readText('LACOSTE\nMADE IN FRANCE\nSIZE: M\n100% COTON', ['Lacoste']); eq(r.marque, 'Lacoste'); eq(r.taille, 'M'); });

test('partage d’un lot au centime près', () => {
  eq(M.split(10, [1, 1, 1]), [3.34, 3.33, 3.33]); eq(M.split(30, [10, 20]), [10, 20]); eq(M.split(5, [0, 0]), [2.5, 2.5]); eq(M.split(3, []), []);
  for (const [t, w] of [[47.99, [12, 7, 31, 9]], [0.05, [1, 1, 1]], [100, [33, 33, 33]]]) eq(Math.round(M.split(t, w).reduce((a, b) => a + b, 0) * 100), Math.round(t * 100));
});
test('vente en lot : un prix, un colis, une vente pour le seuil fiscal', () => {
  const L = M.soldLot([art({ id: 1, prix: 30 }), art({ id: 2, prix: 10 })], 32, { port: 4 }, 5000);
  eq(L.map(a => a.vendu), [24, 8]); eq(L.map(a => a.fraisVente.port), [3, 1]); eq(L[0].envoi.avec, [2]); assert.ok(!L[1].envoi); eq(L[0].lot, L[1].lot);
  const y = new Date().getFullYear(), t = +new Date(y, 0, 15); eq(M.dac7(L.map(a => ({ ...a, vente: t })), {}, [], y)[0].n, 1);
  assert.ok(!('lot' in M.unsold(L[0])));
});
test('historique des prix et vie de l’article', () => {
  const a = M.repriced(M.repriced(art({ ajout: 1000 }), 27, 2000), 24, 3000); eq(a.prixPasses.map(p => [p.de, p.a]), [[30, 27], [27, 24]]); eq(M.repriced(a, 24), a);
  eq(M.story(M.sold(a, 24, {}, 4000)).map(x => x.label), ['Entré en stock', 'Prix baissé', 'Prix baissé', 'Vendu']);
});
test('mesures et réponses', () => {
  const a = art({ mesures: { 'Épaules': 44, 'Longueur': 70.5, 'Manches': '' } });
  eq(M.measuresText(a), 'Mesures à plat : épaules 44 cm, longueur 70,5 cm.'); assert.ok(M.listing(a, 'Vinted').text.includes('épaules 44 cm'));
  eq(M.fillReply('Prix {prix} pour {article}. {mesures} {x}', a).replace(/[\u00a0\u202f]/g, ' '), 'Prix 30 € pour Polo Lacoste. Mesures à plat : épaules 44 cm, longueur 70,5 cm. {x}');
  assert.ok(M.measuresFor('Jean 501', 'Vêtements').includes('Entrejambe')); eq(M.measuresFor('Lampe', 'Autres'), []);
});
test('records, calendrier et film du mois', () => {
  const now = new Date(2026, 5, 17, 15), at = d => +new Date(2026, 5, d, 10), S = (id, d, v) => art({ id, statut: 'Vendu', vendu: v, vente: at(d), enVente: at(d) - 2 * J });
  const V = [S(1, 16, 20), S(2, 10, 50), S(3, 10, 12), S(4, 2, 14)], r = M.records(V, +now);
  eq(r.sale.id, 2); eq(r.day.n, 2); eq(r.run, 3); eq(M.records([], +now).run, 0);
  const C = M.calendar(V, now); eq(C.length, 371); eq(C.reduce((t, x) => t + x.n, 0), 4); eq(new Date(C[0].t).getDay(), 1); eq(C.filter(x => x.future).length, 4);
  const m = M.monthStory(V, 2026, 5); eq(m.b, 56); eq(m.hadBefore, false);
});
