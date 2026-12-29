/* Apparence, propre à chaque appareil : thème, couleur, densité. */
import { local } from './util.js';
const KEY = 'juga-look-v4', DEF = { mode: 'auto', acc: '', density: 'aere' }, dark = matchMedia('(prefers-color-scheme: dark)');
const old = local.get('juga-look-v3'); let look = { ...DEF, ...(old && { mode: old.mode || 'auto', acc: /^#[0-9a-f]{6}$/i.test(old.acc || '') && old.acc.toLowerCase() !== '#2f6bff' ? old.acc : '', density: old.density === 'compact' ? 'compact' : 'aere' }), ...local.get(KEY, {}) };
export const getLook = () => ({ ...look });
export const isDark = () => document.documentElement.dataset.theme === 'dark';
export const setLook = p => { look = { ...look, ...p }; local.set(KEY, look); applyLook(); };
const lum = hex => { const n = parseInt(hex.slice(1), 16), [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
export function applyLook() {
  const root = document.documentElement, d = look.mode === 'dark' || look.mode === 'auto' && dark.matches; root.dataset.theme = d ? 'dark' : 'light'; root.dataset.density = look.density;
  if (look.acc) { root.style.setProperty('--acc', look.acc); root.style.setProperty('--on-acc', 1.05 / (lum(look.acc) + .05) >= 3 ? '#fff' : '#0b0d12'); root.style.setProperty('--acc-ink', `color-mix(in oklab, ${look.acc} ${d ? '60%, white' : '80%, black'})`); } else for (const k of ['--acc', '--on-acc', '--acc-ink']) root.style.removeProperty(k);
  document.querySelector('meta[name=theme-color]').content = d ? '#070f2b' : '#e8edf8';
}
dark.addEventListener('change', applyLook);
