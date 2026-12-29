/* Atelier photo : détourage par les bords, baguette, pinceau, nouveau fond, recadrage.
   Tout se passe sur l'appareil, aucune photo n'est envoyée ailleurs. */
import { h } from '../core/util.js';
import { btn, field, seg, sheet, toast } from '../ui/ui.js';

export async function shrink(file, side = 1000, quality = .8) {
  const url = typeof file === 'string' ? file : URL.createObjectURL(file);
  try { const img = new Image(); img.src = url; await img.decode(); const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = canvas(img.naturalWidth * k, img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', quality); }
  finally { if (typeof file !== 'string') URL.revokeObjectURL(url); }
}
const canvas = (w = 1, hh = 1) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(hh)); return c; };

/* ---- Masque ---- */
export function edgeMask(image, tolerance = 40) {
  const { width: w, height: hh, data } = image, bins = new Map();
  const sample = i => { const k = i * 4; if (data[k + 3] < 128) return; const key = (data[k] >> 5) * 64 + (data[k + 1] >> 5) * 8 + (data[k + 2] >> 5), b = bins.get(key) || [0, 0, 0, 0]; for (let c = 0; c < 3; c++) b[c] += data[k + c]; b[3]++; bins.set(key, b); };
  const seeds = []; for (let x = 0; x < w; x++) seeds.push(x, (hh - 1) * w + x); for (let y = 1; y < hh - 1; y++) seeds.push(y * w, y * w + w - 1);
  seeds.forEach(sample);
  const colors = [...bins.values()].sort((a, b) => b[3] - a[3]).slice(0, 6).filter(b => b[3] >= (w + hh) * .04).map(b => b.slice(0, 3).map(v => v / b[3]));
  const removed = flood(image, colors, tolerance, seeds); let count = 0; for (let i = 0; i < w * hh; i++) count += removed[i];
  const reliable = count < w * hh * .96 && count > w * hh * .025;
  for (let i = 0; i < w * hh; i++) { const k = i * 4; data[k] = data[k + 1] = data[k + 2] = 255; data[k + 3] = reliable && removed[i] ? 0 : 255; }
  tidy(image); return reliable;
}
function near(d, k, c, tol) { const r = d[k] - c[0], g = d[k + 1] - c[1], b = d[k + 2] - c[2], m = (d[k] + c[0]) / 2; return (2 + m / 256) * r * r + 4 * g * g + (2 + (255 - m) / 256) * b * b < tol * tol * 9; }
function flood({ width: w, height: hh, data }, colors, tol, seeds) {
  const seen = new Uint8Array(w * hh), out = new Uint8Array(w * hh), queue = new Int32Array(w * hh); let head = 0, tail = 0;
  const visit = i => { if (seen[i]) return; seen[i] = 1; const k = i * 4; if (data[k + 3] && !colors.some(c => near(data, k, c, tol))) return; queue[tail++] = i; out[i] = 1; };
  seeds.forEach(visit);
  while (head < tail) { const i = queue[head++], x = i % w; if (x) visit(i - 1); if (x < w - 1) visit(i + 1); if (i >= w) visit(i - w); if (i + w < w * hh) visit(i + w); }
  return out;
}
/* Efface les petites taches isolées, dans l'article comme dans le fond. */
function tidy({ width: w, height: hh, data }) {
  const n = w * hh, seen = new Uint8Array(n), queue = new Int32Array(n), min = Math.max(12, n * .0004);
  for (let s = 0; s < n; s++) {
    if (seen[s]) continue; const on = data[s * 4 + 3] > 127; let head = 0, tail = 0; queue[tail++] = s; seen[s] = 1;
    while (head < tail) { const i = queue[head++], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= n || seen[j] || data[j * 4 + 3] > 127 !== on) continue; seen[j] = 1; queue[tail++] = j; } }
    if (tail < min) for (let q = 0; q < tail; q++) data[queue[q] * 4 + 3] = on ? 0 : 255;
  }
}

const textures = {}, texture = async k => { if (!textures[k]) { const i = new Image(); i.src = 'assets/studio-' + k + '.webp'; await i.decode(); textures[k] = i; } };
export function openStudio(src, use) {
  const O = { bg: 'plain', color: '#ffffff', format: 'square', soft: 1, tol: 40, tool: 'wand', size: 6 };
  let source = null, small, mask, cut, layout, history = [], before = false, stroke = null, frame = 0, url = '', dead = false;
  const view = h('canvas.studio-view', { hidden: true }), video = h('video', { hidden: true, controls: true, playsInline: true, muted: true }), info = h('p.note', { 'aria-live': 'polite' }), tools = h('fieldset.studio-tools', { disabled: true });
  const mctx = () => mask.getContext('2d', { willReadFrequently: true });
  const file = h('input', { type: 'file', accept: 'image/*,video/*', hidden: true, onchange: () => { const f = file.files[0]; file.value = ''; if (!f) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(f); if (f.type.startsWith('video/')) { video.src = url; video.hidden = grab.hidden = false; view.hidden = drop.hidden = true; info.textContent = 'Arrête la vidéo sur la bonne image.'; } else load(url); } });
  const drop = h('button.studio-drop', { type: 'button', hidden: !!src, onclick: () => file.click() }, h('b', 'Choisir une photo ou une vidéo'), h('small', 'Pose l’article à plat sur un fond uni : le détourage sera net.')), grab = btn('Prendre cette image', () => { video.pause(); prepare(video, video.videoWidth, video.videoHeight); }, 'main'); grab.hidden = true;

  function load(from) { info.textContent = 'Détourage…'; const img = new Image(); img.onload = () => prepare(img, img.naturalWidth, img.naturalHeight); img.onerror = () => { info.textContent = 'Cette image ne s’ouvre pas.'; }; img.src = from; }
  async function prepare(media, w, hh) {
    if (!w || dead) return; const k = Math.min(1, 1400 / Math.max(w, hh)); source = canvas(w * k, hh * k); source.getContext('2d').drawImage(media, 0, 0, source.width, source.height); cut = canvas(source.width, source.height);
    const s = Math.min(1, 680 / Math.max(w, hh)); small = canvas(w * s, hh * s); small.getContext('2d', { willReadFrequently: true }).drawImage(source, 0, 0, small.width, small.height); mask = canvas(small.width, small.height); history = [];
    const good = detect(); await Promise.all(['oak', 'carpet'].map(t => texture(t).catch(() => {}))); if (dead) return;
    view.hidden = false; video.hidden = grab.hidden = drop.hidden = true; tools.disabled = false; undo.disabled = true; save.disabled = false; info.textContent = good ? 'Vérifie les contours. S’il reste du fond, touche-le avec la baguette.' : 'Fond difficile à isoler : monte la sensibilité, ou utilise le pinceau.'; draw();
  }
  function detect() { const px = small.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, small.width, small.height), good = edgeMask(px, O.tol); mctx().putImageData(px, 0, 0); layout = null; return good; }
  function place() {
    const flat = { w: source.width, h: source.height, s: 1, x: 0, y: 0 }; if (O.format === 'original') return flat;
    const { width: w, height: hh } = mask, d = mctx().getImageData(0, 0, w, hh).data; let x0 = w, y0 = hh, x1 = -1, y1 = -1; for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) return flat;
    const k = source.width / w, bw = (x1 - x0 + 1) * k, bh = (y1 - y0 + 1) * k, H = Math.min(1400, Math.max(source.width, source.height)), W = Math.round(H * (O.format === 'square' ? 1 : .75)), s = Math.min(W * .8 / bw, H * .8 / bh, 3); return { w: W, h: H, s, x: W / 2 - s * (x0 * k + bw / 2), y: H / 2 - s * (y0 * k + bh / 2) + H * .01 };
  }
  function draw() {
    frame = 0; if (!source) return; layout ||= place(); const L = layout, c = view.getContext('2d'); if (view.width !== L.w || view.height !== L.h) { view.width = L.w; view.height = L.h; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = before ? '#fff' : O.color; c.fillRect(0, 0, L.w, L.h); if (before) { c.setTransform(L.s, 0, 0, L.s, L.x, L.y); c.drawImage(source, 0, 0); return; }
    const img = textures[O.bg]; if (img) { const k = Math.max(L.w / img.width, L.h / img.height); c.drawImage(img, (L.w - img.width * k) / 2, (L.h - img.height * k) / 2, img.width * k, img.height * k); }
    const f = cut.getContext('2d'); f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, cut.width, cut.height); f.drawImage(source, 0, 0); f.globalCompositeOperation = 'destination-in'; f.filter = O.soft ? 'blur(' + O.soft * source.width / 1000 + 'px)' : 'none'; f.drawImage(mask, 0, 0, cut.width, cut.height); f.filter = 'none';
    c.save(); c.setTransform(L.s, 0, 0, L.s, L.x, L.y); c.shadowColor = 'rgba(20,20,30,.24)'; c.shadowBlur = Math.max(L.w, L.h) * .008; c.shadowOffsetY = Math.max(L.w, L.h) * .004; c.drawImage(cut, 0, 0); c.restore();
  }
  const paint = () => { frame ||= requestAnimationFrame(draw); }, keep = () => { history.push(mctx().getImageData(0, 0, mask.width, mask.height)); if (history.length > 12) history.shift(); undo.disabled = false; };
  const at = e => { const r = view.getBoundingClientRect(), k = mask.width / source.width; return [((e.clientX - r.left) * view.width / r.width - layout.x) / layout.s * k, ((e.clientY - r.top) * view.height / r.height - layout.y) / layout.s * k]; };
  function brush(e) { if (stroke?.id !== e.pointerId) return; const p = at(e), c = mctx(); c.save(); c.globalCompositeOperation = O.tool === 'erase' ? 'destination-out' : 'source-over'; c.lineWidth = Math.max(2, Math.min(mask.width, mask.height) * O.size / 100); c.lineCap = 'round'; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(...stroke.p); c.lineTo(p[0] + .01, p[1]); c.stroke(); c.restore(); stroke.p = p; paint(); }
  view.onpointerdown = e => {
    if (before || stroke || !source) return; keep(); if (O.tool !== 'wand') { view.setPointerCapture(e.pointerId); stroke = { id: e.pointerId, p: at(e) }; brush(e); return; }
    const [x, y] = at(e).map(Math.round), w = small.width; if (x < 0 || y < 0 || x >= w || y >= small.height) return; const px = small.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, small.height), k = (y * w + x) * 4, gone = flood(px, [[px.data[k], px.data[k + 1], px.data[k + 2]]], O.tol, [y * w + x]), m = mctx().getImageData(0, 0, w, small.height); for (let i = 0; i < gone.length; i++) if (gone[i]) m.data[i * 4 + 3] = 0; mctx().putImageData(m, 0, 0); layout = null; paint();
  };
  view.onpointermove = brush; view.onlostpointercapture = () => { stroke = null; layout = null; paint(); };
  const undo = btn('Annuler le trait', () => { const m = history.pop(); if (m) mctx().putImageData(m, 0, 0); undo.disabled = !history.length; layout = null; paint(); }, 'small', 'undo'), look = btn('Voir l’original', () => { before = !before; look.lastChild.textContent = before ? 'Voir le résultat' : 'Voir l’original'; paint(); }, 'small');
  const save = btn('Utiliser cette photo', () => { const out = jpeg(1000, .84); api.close(); use(out); toast('Photo prête'); }, 'main'); save.disabled = true;
  const jpeg = (side, q) => { before = false; draw(); const k = Math.min(1, side / Math.max(view.width, view.height)), c = canvas(view.width * k, view.height * k); c.getContext('2d').drawImage(view, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
  const pick = (key, opts, label, then = paint) => { const box = h('div'), d = () => box.replaceChildren(seg(opts, O[key], v => { O[key] = v; d(); then(); }, label)); d(); return h('div.field', h('span', label), box); }, slide = (key, label, min, max, step, then) => field(label, h('input', { type: 'range', min, max, step, value: O[key], oninput: e => { O[key] = +e.target.value; then?.(); } }));
  let timer; tools.append(pick('bg', [['plain', 'Uni'], ['oak', 'Parquet'], ['carpet', 'Moquette']], 'Fond'), field('Couleur du fond uni', h('input', { type: 'color', value: O.color, oninput: e => { O.color = e.target.value; paint(); } })), pick('format', [['square', 'Carré'], ['portrait', 'Portrait'], ['original', 'Entier']], 'Cadrage', () => { layout = null; paint(); }), pick('tool', [['wand', 'Baguette'], ['erase', 'Gommer'], ['restore', 'Remettre']], 'Retouche'), slide('size', 'Taille du pinceau', 1, 20, 1), slide('tol', 'Sensibilité du détourage', 10, 90, 2, () => { clearTimeout(timer); timer = setTimeout(() => { keep(); detect(); paint(); }, 140); }), slide('soft', 'Douceur des contours', 0, 4, .5, paint), h('div.row', undo, look));
  const api = sheet({ title: 'Atelier photo', wide: true, cls: 'studio', onclose: () => { dead = true; cancelAnimationFrame(frame); if (url) URL.revokeObjectURL(url); video.removeAttribute('src'); }, render: b => { b.append(h('div.studio-two', h('div.studio-stage', drop, video, grab, view, info, file), tools)); }, foot: () => [btn('Autre photo', () => file.click(), 'ghost'), btn('Télécharger', () => { if (source) h('a', { href: jpeg(1600, .92), download: 'juga-photo.jpg' }).click(); }), save] });
  if (src) load(src);
}
