/* Lecture d'une étiquette de vêtement (Tesseract, téléchargé à la première utilisation). */
import { clean, loadScript } from '../core/util.js';
const BRANDS = ['Nike', 'Adidas', 'Puma', 'Lacoste', 'Levi’s', 'Zara', 'H&M', 'Uniqlo', 'Ralph Lauren', 'Tommy Hilfiger', 'Carhartt', 'The North Face', 'Champion', 'Under Armour', 'Reebok', 'Asics', 'New Balance', 'Converse', 'Vans', 'Kappa', 'Fila', 'Jordan', 'Calvin Klein', 'Diesel', 'Guess', 'Hugo Boss', 'Stone Island', 'Armani', 'Kiabi', 'Decathlon', 'Celio', 'Bershka', 'Pull&Bear', 'Mango', 'Gap', 'Eden Park', 'Petit Bateau', 'Le Coq Sportif', 'Umbro', 'Superdry', 'Napapijri', 'Patagonia', 'Columbia', 'Salomon', 'Arc’teryx', 'Dickies', 'Wrangler', 'Lee', 'Sandro', 'Maje', 'Ba&sh', 'Barbour'];
export async function readLabel(file, known) {
  await loadScript('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js');
  return readText((await window.Tesseract.recognize(file, 'eng+fra')).data.text || '', known);
}
export function readText(text, known = []) {
  const hay = ' ' + clean(text) + ' ', w = text.split(/[^\p{L}0-9.,%]+/u).filter(Boolean), isSize = s => /^(xxs|xs|s|m|l|xl|xxl|xxxl)$/i.test(s) || /^\d{2}([.,]5)?$/.test(s);
  const marque = [...new Set([...known, ...BRANDS])].filter(b => clean(b)).sort((a, b) => b.length - a.length).find(b => hay.includes(' ' + clean(b) + ' ')) || '';
  let taille = ''; for (let i = 0; i < w.length - 1 && !taille; i++) if (/^(size|taille|eu|fr|eur|t)$/i.test(w[i]) && isSize(w[i + 1])) taille = w[i + 1].toUpperCase();
  taille ||= w.find(x => ['XXS', 'XS', 'XL', 'XXL', 'XXXL'].includes(x)) || '';
  const mat = []; w.forEach((x, i) => { if (!/^\d{1,3}%?$/.test(x)) return; const sticky = x.endsWith('%'); if (!sticky && w[i + 1] !== '%') return; const m = w[i + (sticky ? 1 : 2)]; if (m && /^\p{L}{3,}$/u.test(m)) mat.push(parseInt(x) + ' % ' + m.toLowerCase()); });
  return { marque, taille, matiere: mat.join(', ') };
}
