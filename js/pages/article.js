/* Créer ou modifier un article : tout sur une page, avec l'aperçu de l'annonce à côté. */
import { S, article, names, newId, put, stock } from '../core/store.js';
import { CATS, ETATS, STATUTS, PLATFORMS, comparable, isSold, listing, measuresFor, name, quantile, repriced, withStatus, places } from '../core/model.js';
import { eurs, h, local, plural, signed } from '../core/util.js';
import { btn, combo, copy, euros, field, icon, iconBtn, input, person, remember, seg, thumb, toast } from '../ui/ui.js';
import { priceRule } from '../ui/charts.js';
import { go } from '../core/router.js';
import { openStudio, shrink } from '../features/studio.js';
import { readLabel } from '../features/scan.js';
import { writeListing } from '../features/jugia.js';
import { buyLot } from '../features/tools.js';
import { viewer } from '../core/actions.js';
import { track } from '../ui/motion.js';

let D = null, from = null;        // brouillon en cours, survit à un changement de page
export const title = 'Article';
const fresh = () => ({ nom: '', marque: '', taille: '', couleur: '', details: '', location: '', source: '', cat: CATS[0], etat: ETATS[2], achat: '', frais: '', prix: '', photos: [], member: S.member, statut: 'En vente' });
export function prefill(fields) { D = { ...fresh(), ...fields }; from = 'pre'; }

export function enter(q, sub) {
  if (from === 'pre') { from = sub || ''; return; }
  sub ||= '';
  if (sub || !D) {
    const copyOf = sub.startsWith('copie-'), a = article(sub.replace('copie-', ''));
    D = a ? { ...fresh(), ...a, frais: a.frais || '', photos: [...(a.photos || [])], mesures: { ...a.mesures } } : fresh();
    if (a && copyOf) { D.statut = 'En vente'; for (const k of ['id', 'vendu', 'vente', 'envoi', 'fraisVente', 'reserve', 'enVente', 'baisseAuto', 'majVinted', 'prixPasses', 'lot', 'preuve']) delete D[k]; }
    from = sub;
  } else if (!sub && from) { D = fresh(); from = ''; }
  for (const k of ['nom', 'marque', 'taille', 'couleur', 'details', 'location', 'source']) D[k] = D[k] ?? '';
  if (q.get('lieu')) D.location = q.get('lieu');
}
const values = k => [...new Set([...S.articles.map(a => a[k]), ...remember.get(k)].filter(Boolean))].sort((a, b) => a.localeCompare(b, 'fr'));
const num = v => v === '' || v == null ? null : Number.isFinite(+v) ? +v : null;

export function render(root, { sub }) {
  const id = sub && !sub.startsWith('copie-') ? +sub : null, old = id ? article(id) : null;
  if (id && !old) { root.append(h('div.empty', h('strong', 'Cet article n’existe plus'), btn('Retour au stock', () => go('stock'), 'main'))); return; }
  const soldNow = old && isSold(old);
  /* ---- Champs ---- */
  const text = (k, props) => { const el = input({ value: D[k] ?? '', ...props }); el.addEventListener('input', () => { D[k] = el.value; paint(); }); return el; };
  const money = (k, props) => { const el = euros({ value: D[k] ?? '', ...props }); el.addEventListener('input', () => { D[k] = el.value; paint(k); }); return el; };
  const nom = text('nom', { placeholder: 'Jean, polo, veste…', maxLength: 80 }), marque = text('marque', { placeholder: 'Levi’s' }), taille = text('taille', { placeholder: 'M, 42, W32 L32…' }), couleur = text('couleur', { placeholder: 'Bleu' });
  const details = h('textarea', { rows: 3, value: D.details || '', placeholder: 'Matière, coupe, mesures, petit défaut…', oninput: e => { D.details = e.target.value; paint(); } });
  const lieu = text('location', { placeholder: 'Sac 3', maxLength: 40 }), source = text('source', { placeholder: 'Friperie, Vinted, brocante…' });
  const achat = money('achat', { placeholder: '0' }), frais = money('frais', { placeholder: '0' }), prix = money('prix', { placeholder: '0' });
  const margin = h('input', { type: 'range', min: 0, max: 400, step: 10, 'aria-label': 'Marge visée sur le coût', oninput: e => { const c = total(); if (c > 0) { prix.value = D.prix = Math.round(c * (1 + e.target.value / 100)); paint('margin'); } } });
  const total = () => (num(D.achat) || 0) + (num(D.frais) || 0);
  const nowOut = h('div.net', { 'aria-live': 'polite' }), similar = h('div'), err = h('p.say', { role: 'alert' });

  /* ---- Photos ---- */
  const strip = h('div.shots'), scanSay = h('p.note');
  const addFiles = async files => { for (const f of files) if (f.type.startsWith('image/')) try { D.photos.push(await shrink(f)); } catch { toast('Cette image ne s’ouvre pas : ' + f.name); } shots(); };
  const pickFile = h('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: e => { addFiles([...e.target.files]); e.target.value = ''; } });
  const labelFile = h('input', { type: 'file', accept: 'image/*', capture: 'environment', hidden: true, onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    scanSay.textContent = 'Lecture de l’étiquette… La première fois, le moteur se télécharge.';
    try {
      const r = await readLabel(f, values('marque'));
      for (const [k, el, v] of [['marque', marque, r.marque], ['taille', taille, r.taille], ['details', details, r.matiere]]) if (v && !el.value) { el.value = D[k] = v; }
      scanSay.textContent = r.marque || r.taille || r.matiere ? 'Lu : ' + [r.marque, r.taille && 'taille ' + r.taille, r.matiere].filter(Boolean).join(', ') + '. Vérifie, la lecture peut se tromper.' : 'Rien de lisible sur cette photo. Rapproche-toi et évite les reflets.';
      paint();
    } catch (x) { scanSay.textContent = 'Lecture impossible : ' + x.message; }
  } });
  function shots() {
    const play = track(strip);
    strip.replaceChildren(...D.photos.map((src, i) => h('div.shot', { data: { k: 's' + src.length + src.slice(-40) } }, h('img', { src, alt: 'Photo ' + (i + 1) }), i === 0 && h('em', 'Couverture'),
      h('div.shot-act', i > 0 && iconBtn('left', 'Avancer', () => { D.photos.splice(i - 1, 0, D.photos.splice(i, 1)[0]); shots(); }), iconBtn('spark', 'Changer le fond', () => openStudio(src, out => { D.photos[i] = out; shots(); })), iconBtn('x', 'Retirer', () => { const p = D.photos.splice(i, 1)[0]; shots(); toast({ text: 'Photo retirée', undo: () => { D.photos.splice(i, 0, p); shots(); } }); })))),
      h('button.shot.add', { type: 'button', onclick: () => pickFile.click() }, icon('camera'), h('span', D.photos.length ? 'Ajouter' : 'Prendre ou choisir des photos')));
    play(); paint();
  }
  strip.addEventListener('dragover', e => { e.preventDefault(); strip.classList.add('over'); }); strip.addEventListener('dragleave', () => strip.classList.remove('over'));
  strip.addEventListener('drop', e => { e.preventDefault(); strip.classList.remove('over'); addFiles([...e.dataTransfer.files]); });

  /* ---- Prix ---- */
  function paintPrice(src) {
    const c = total(), p = num(D.prix);
    if (src !== 'margin') margin.value = c > 0 && p != null ? Math.max(0, Math.min(400, Math.round((p / c - 1) * 100))) : 100;
    margin.disabled = !(c > 0);
    nowOut.replaceChildren(...(p == null ? [h('p.note', c > 0 ? 'Fais glisser la marge ou tape un prix de vente.' : 'Le bénéfice s’affiche dès que tu as mis un prix.')]
      : [h('strong', { class: p - c < 0 ? 'bad' : 'ok' }, signed(p - c)), h('span', c > 0 ? 'de bénéfice, soit ' + Math.round((p / c - 1) * 100) + ' % de marge' : 'de bénéfice, article gratuit')]));
    const kind = (D.nom || '').trim(), brand = (D.marque || '').trim(), rows = kind || brand ? comparable(stock(), { kind, brand }) : [];
    if (!rows.length) { similar.replaceChildren(h('p.note', kind || brand ? 'Pas encore de vente « ' + [kind, brand].filter(Boolean).join(' ') + ' » sur 12 mois.' : 'Remplis l’article et la marque pour voir tes ventes comparables.')); return; }
    const v = rows.map(a => a.vendu), q = x => quantile(v, x), max = Math.max(...v, p || 0) * 1.15;
    similar.replaceChildren(h('p', h('b', plural(rows.length, 'vente comparable', 'ventes comparables')), rows.length < 5 ? ', c’est peu : prends-le comme un repère.' : ' sur 12 mois.'),
      priceRule({ max, dots: v, zones: [{ from: q(.25), to: q(.75), cls: 'mid', text: '' }], marks: p != null ? [{ at: p, text: 'Ton prix ' + eurs(p) }] : [] }),
      h('div.row', [['Vite vendu', .25], ['Au milieu', .5], ['Ambitieux', .75]].map(([t, x]) => btn(t + ' ' + eurs(Math.round(q(x))), () => { prix.value = D.prix = Math.round(q(x)); paint('prix'); }, 'small'))));
  }

  /* ---- Mesures et preuve d'achat ---- */
  const sizes = h('div.sizes'); let shape = '';
  function paintSizes() {
    const L = measuresFor(D.nom, D.cat), all = [...new Set([...L, ...Object.keys(D.mesures || {}).filter(k => D.mesures[k])])], key = all.join(); if (key === shape) return; shape = key;
    sizes.replaceChildren(all.length ? h('details.more', { open: Object.values(D.mesures || {}).some(Boolean) }, h('summary', 'Mesures à plat'), h('div.g2.size-in', all.map(k => field(k + ' (cm)', h('input', { type: 'number', min: 0, max: 300, step: .5, inputmode: 'decimal', value: D.mesures?.[k] ?? '', oninput: e => { D.mesures = { ...D.mesures, [k]: e.target.value === '' ? '' : e.target.valueAsNumber }; paintAd(); } })))), h('p.note', 'Elles s’ajoutent toutes seules à l’annonce.')) : '');
  }
  const proof = h('div.row.proof'), proofFile = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => { const f = e.target.files[0]; e.target.value = ''; if (f) try { D.preuve = await shrink(f, 900, .7); paintProof(); } catch { toast('Cette image ne s’ouvre pas.'); } } });
  function paintProof() {
    proof.replaceChildren(...(D.preuve ? [h('button.thumb', { type: 'button', 'aria-label': 'Voir la preuve d’achat', onclick: () => viewer([D.preuve]) }, h('img', { src: D.preuve, alt: '' })), h('span', 'Preuve d’achat gardée'), btn('Retirer', () => { const old = D.preuve; D.preuve = ''; paintProof(); toast({ text: 'Preuve retirée', undo: () => { D.preuve = old; paintProof(); } }); }, 'ghost small')] : [btn('Photographier le ticket', () => proofFile.click(), 'small', 'camera'), h('span.note', 'Utile en cas de question des impôts.')]));
  }
  paintProof();

  /* ---- Annonce ---- */
  let platform = local.get('juga-plateforme', 'Vinted'), own = null;
  const templates = () => local.get('fusiona-tpls', {});
  const adTitle = h('p.ad-title'), adText = h('p.ad-text'), adPrice = h('strong'), adPhoto = h('div.ad-photo'), adPick = h('div'), adLink = h('a.btn', { target: '_blank', rel: 'noopener' }, icon('link'), h('span', 'Voir les annonces similaires'));
  const tpl = h('textarea', { rows: 8, oninput: () => { const t = templates(); t[platform] = tpl.value; local.set('fusiona-tpls', t); own = null; paintAd(); } });
  const ai = btn('Rédiger avec Jugia', async () => {
    if (!D.nom.trim() || !D.marque.trim()) return toast('Remplis au moins l’article et la marque.');
    ai.disabled = true; ai.lastChild.textContent = 'Jugia écrit…';
    try { const r = await writeListing(D); own = { title: r.titre.trim(), text: r.description.trim() }; paintAd(); toast('Annonce rédigée. Relis-la avant de publier.'); } catch (e) { toast(e.message); }
    ai.disabled = false; ai.lastChild.textContent = 'Rédiger avec Jugia';
  }, 'small', 'spark');
  function paintAd() {
    const ready = D.nom.trim() || D.marque.trim(), l = listing(D, platform, templates()[platform]), v = own || l;
    adPick.replaceChildren(seg(Object.keys(PLATFORMS), platform, p => { platform = p; own = null; local.set('juga-plateforme', p); tpl.value = templates()[p] || PLATFORMS[p].tpl; paintAd(); }, 'Plateforme'));
    adPhoto.replaceChildren(thumb(D, 'cover')); adPrice.textContent = num(D.prix) != null ? eurs(num(D.prix)) : '';
    adTitle.textContent = ready ? v.title : 'Le titre s’écrit tout seul'; adText.textContent = ready ? v.text : 'La description se remplit avec ce que tu saisis à gauche.';
    adLink.href = l.search; adLink.hidden = !ready;
  }
  tpl.value = templates()[platform] || PLATFORMS[platform].tpl;
  const paint = src => { err.textContent = ''; paintPrice(src); paintSizes(); paintAd(); };

  /* ---- Enregistrer ---- */
  function save(again) {
    const miss = !D.nom.trim() ? ['Indique ce que tu vends.', nom] : !D.marque.trim() ? ['Indique la marque, ou « Sans marque ».', marque] : num(D.achat) == null || num(D.achat) < 0 ? ['Indique le prix d’achat (0 si c’est gratuit).', achat] : num(D.prix) == null || num(D.prix) < 0 ? ['Indique le prix de vente.', prix] : null;
    if (miss) { err.textContent = miss[0]; miss[1].focus(); miss[1].scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    const f = { nom: D.nom.trim(), marque: D.marque.trim(), taille: D.taille.trim(), couleur: D.couleur.trim(), details: D.details.trim(), location: D.location.trim(), source: D.source.trim(), cat: D.cat, etat: D.etat, achat: num(D.achat), frais: num(D.frais) || 0, prix: num(D.prix), photos: D.photos, member: D.member || '' };
    const mesures = Object.fromEntries(Object.entries(D.mesures || {}).filter(([, v]) => v > 0)), extra = x => { const y = { ...x }; Object.keys(mesures).length ? y.mesures = mesures : delete y.mesures; D.preuve ? y.preuve = D.preuve : delete y.preuve; return y; };
    for (const k of ['nom', 'marque', 'taille', 'couleur', 'source']) remember.add(k, f[k]);
    let next;
    if (id) { const cur = article(id); if (!cur) return toast('Cet article a été supprimé sur un autre appareil.'); next = extra(withStatus({ ...(isSold(cur) ? cur : repriced(cur, f.prix)), ...f }, D.statut)); if (cur.majVinted && f.prix !== cur.prix) { next = { ...next }; delete next.majVinted; } }
    else next = extra(withStatus({ id: newId(), vendu: null, vente: null, ajout: Date.now(), ...f, statut: '' }, D.statut));
    const undo = put(next), keep = { source: f.source, location: f.location, member: f.member, cat: f.cat };
    D = null; from = null;
    toast({ text: id ? 'Modifications enregistrées' : name(next) + ' ajouté au stock', undo });
    if (again) { prefill(keep); go('article'); } else go('stock');
  }

  const line = (k, opts) => { const box = h('div'), draw = () => box.replaceChildren(seg(opts, D[k], v => { D[k] = v; draw(); paint(); })); draw(); return box; };
  root.append(h('div.head', h('h1', id ? 'Modifier l’article' : 'Nouvel article'), h('div.row', !id && btn('Acheté en lot', () => buyLot(), '', 'stock'), btn('Annuler', () => { D = null; from = null; id ? history.back() : go('stock'); }, 'ghost'))),
    h('form.editor', { onsubmit: e => { e.preventDefault(); save(); } }, h('div.editor-main',
      h('section.sheetlike', h('h2', 'Photos'), strip, pickFile, labelFile, h('div.row', btn('Scanner l’étiquette', () => labelFile.click(), 'small', 'scan'), btn('Atelier photo', () => openStudio(null, out => { D.photos.push(out); shots(); }), 'small', 'spark')), scanSay),
      h('section.sheetlike', h('h2', 'Article'), h('div.g2', field('Article', combo(nom, () => values('nom'))), field('Marque', combo(marque, () => values('marque'))), field('Taille', combo(taille, () => values('taille'))), field('Couleur', combo(couleur, () => values('couleur')))),
        h('div.field', h('span', 'Catégorie'), line('cat', CATS)), h('div.field', h('span', 'État'), line('etat', ETATS)), field('Détails', details), sizes),
      h('section.sheetlike', h('h2', 'Prix'), h('div.g3', field('Prix d’achat (€)', achat), field('Frais (€)', frais), field('Prix de vente (€)', prix)), h('label.field', h('span', 'Marge visée'), margin), nowOut, h('div.similar', similar), proof, proofFile),
      h('section.sheetlike', h('h2', 'Rangement'), h('div.g2', field('Emplacement', combo(lieu, () => places(S.articles).map(p => p.loc))), field('Acheté chez', combo(source, () => values('source'))), field('À qui', person(names(), D.member, { disabled: !!S.member && !id, onchange: e => { D.member = e.target.value; } }))),
        !soldNow && h('div.field', h('span', 'Statut'), line('statut', STATUTS.slice(0, 3))))),
      h('aside.editor-side', h('section.sheetlike.ad', h('header', h('h2', 'Annonce'), ai), adPick, h('div.ad-card', adPhoto, h('div', adPrice, adTitle)), adText,
        h('div.row', btn('Copier le titre', () => copy(adTitle.textContent, 'Titre copié'), 'small', 'copy'), btn('Copier la description', () => copy(adText.textContent, 'Description copiée'), 'small', 'copy')), adLink,
        h('details.more', h('summary', 'Modifier le modèle'), h('p.note', 'Mots remplacés : {article} {marque} {couleur} {taille} {etat} {details} {prix} {hashtags}'), tpl, btn('Reprendre le modèle d’origine', () => { const t = templates(); delete t[platform]; local.set('fusiona-tpls', t); tpl.value = PLATFORMS[platform].tpl; paintAd(); }, 'ghost small')))),
      h('div.savebar', err, !id && btn('Enregistrer et ajouter un autre', () => save(true)), h('button.btn.main', { type: 'submit' }, h('span', id ? 'Enregistrer' : 'Ajouter au stock')))));
  shots();
}
