/* Planning partagé : liste, semaine ou mois. */
import { S, budget, mine, names } from '../core/store.js';
import { EVENT_KINDS } from '../core/model.js';
import { dayKey, fmtDay, h, local, minutes, monday, shiftDay, timeAt, up, uuid } from '../core/util.js';
import { btn, empty, field, iconBtn, input, person, seg, select, sheet, toast } from '../ui/ui.js';

let mode = local.get('juga-plan', innerWidth < 760 ? 'liste' : 'semaine'), at = new Date();
const off = new Set();
const kindOf = e => String(Math.max(0, EVENT_KINDS.indexOf(e.kind)));
const tint = e => /^#[0-9a-f]{6}$/i.test(e.color || '') ? { '--k': e.color } : {};

export function eventRow(e, { past, day } = {}) {
  return h('button.event', { type: 'button', class: past && 'past', data: { kind: kindOf(e) }, style: tint(e), onclick: () => eventSheet(e) },
    h('time', day ? up(fmtDay(e.date + 'T12:00', { weekday: 'short', day: 'numeric' })) : e.start, h('small', day ? e.start : e.end)), h('span', h('b', e.title), h('small', e.kind + (e.member ? ', ' + e.member : ', en commun'))));
}
export function eventSheet(e = {}) {
  sheet({ title: e.id ? 'Modifier l’événement' : 'Nouvel événement', render(body, api) {
    const start0 = e.start || '09:00', title = input({ value: e.title || '', required: true, maxLength: 120, placeholder: 'Tournée des friperies', data: { focus: '' } }), date = input({ type: 'date', value: e.date || dayKey(at), required: true });
    const start = input({ type: 'time', value: start0, required: true }), end = input({ type: 'time', value: e.end || timeAt(Math.min(1439, minutes(start0) + 60)), required: true, oninput: x => x.target.setCustomValidity('') });
    start.addEventListener('change', () => { if (start.value && end.value <= start.value) end.value = timeAt(Math.min(1439, minutes(start.value) + 60)); });
    const kind = select(EVENT_KINDS, e.kind || 'Achat'), owner = person(names(), e.member ?? S.member); let color = e.color || '';
    const sw = h('div.swatches'), paint = () => sw.replaceChildren(...['', '#ce6756', '#c89532', '#39867c', '#8467a8', '#467bad'].concat(color && !['#ce6756', '#c89532', '#39867c', '#8467a8', '#467bad'].includes(color) ? [color] : []).map(c => h('button', { type: 'button', class: !c && 'auto', style: { '--c': c || 'transparent' }, 'aria-pressed': String(c === color), 'aria-label': c ? 'Couleur ' + c : 'Couleur du type', onclick: () => { color = c; paint(); } }, c ? '' : 'Auto')));
    paint();
    body.append(h('form', { onsubmit(ev) {
      ev.preventDefault(); if (end.value <= start.value) { end.setCustomValidity('La fin doit suivre le début.'); end.reportValidity(); return; }
      const f = { title: title.value.trim(), date: date.value, start: start.value, end: end.value, kind: kind.value, member: owner.value, color }; if (!f.title) return;
      if (budget(b => { const x = b.events.find(y => y.id === e.id); x ? Object.assign(x, f) : b.events.push({ id: uuid(), ...f }); })) { at = new Date(f.date + 'T12:00'); api.close(); toast(e.id ? 'Événement modifié' : 'Ajouté au planning, ' + fmtDay(at, { weekday: 'long', day: 'numeric', month: 'long' })); }
    } }, field('Quoi', title), h('div.g3', field('Jour', date), field('Début', start), field('Fin', end)), h('div.g2', field('Type', kind), field('Qui', owner)), h('div.field', h('span', 'Couleur'), sw), h('button.btn.main.big', { type: 'submit' }, h('span', e.id ? 'Enregistrer' : 'Ajouter au planning'))));
  }, foot: api => e.id && [btn('Supprimer', () => { budget(b => { b.events = b.events.filter(x => x.id !== e.id); }); api.close(); toast({ text: 'Événement supprimé', undo: () => budget(b => { b.events.push(e); }) }); }, 'danger ghost', 'trash')] });
}
export function renderPlanning(root) {
  const again = () => { root.replaceChildren(); renderPlanning(root); }, today = dayKey(new Date());
  const all = S.bud.events.filter(mine).filter(e => !off.has(e.kind || 'Autre')).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const move = n => { at = mode === 'mois' ? new Date(at.getFullYear(), at.getMonth() + n, 1, 12) : shiftDay(at, n * (mode === 'liste' ? 28 : 7)); again(); };
  const first = mode === 'mois' ? monday(new Date(at.getFullYear(), at.getMonth(), 1, 12)) : monday(at), last = mode === 'liste' ? shiftDay(first, 27) : shiftDay(first, 6);
  root.append(h('div.row.spread.plan-bar', h('div.row', iconBtn('left', 'Avant', () => move(-1)), btn('Aujourd’hui', () => { at = new Date(); again(); }, 'small'), iconBtn('right', 'Après', () => move(1)), h('h2', mode === 'mois' ? up(fmtDay(at, { month: 'long', year: 'numeric' })) : 'Du ' + fmtDay(first, { day: 'numeric', month: 'short' }) + ' au ' + fmtDay(last, { day: 'numeric', month: 'short' }))),
      h('div.row', seg([['liste', 'Liste'], ['semaine', 'Semaine'], ['mois', 'Mois']], mode, v => { mode = v; local.set('juga-plan', v); again(); }, 'Affichage'), btn('Événement', () => eventSheet({ date: dayKey(at) < today ? today : dayKey(at) }), 'main', 'plus'))),
    h('div.legend', EVENT_KINDS.map((k, i) => h('button', { type: 'button', data: { kind: String(i) }, 'aria-pressed': String(!off.has(k)), onclick: () => { off.has(k) ? off.delete(k) : off.add(k); again(); } }, h('i'), k))));
  if (mode === 'liste') {
    const list = all.filter(e => e.date >= dayKey(first) && e.date <= dayKey(last)), days = [...new Set(list.map(e => e.date))];
    root.append(days.length ? h('div.sheetlike.plan-list', days.map(d => h('section', { class: d < today ? 'past' : d === today ? 'today' : '' }, h('h3', d === today ? 'Aujourd’hui' : up(fmtDay(d + 'T12:00', { weekday: 'long', day: 'numeric', month: 'long' }))), h('div.events', list.filter(e => e.date === d).map(e => eventRow(e)))))) : empty('Rien de prévu sur ces quatre semaines', 'Note une tournée, une séance photo ou un dépôt de colis.', btn('Ajouter un événement', () => eventSheet({ date: today }), 'main', 'plus')));
  } else if (mode === 'mois') {
    const weeks = Math.ceil((((new Date(at.getFullYear(), at.getMonth(), 1).getDay() + 6) % 7) + new Date(at.getFullYear(), at.getMonth() + 1, 0).getDate()) / 7);
    root.append(h('div.month.sheetlike', ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => h('strong', d)), Array.from({ length: weeks * 7 }, (_, i) => { const d = shiftDay(first, i), k = dayKey(d), E = all.filter(e => e.date === k);
      return h('div.day', { class: [d.getMonth() !== at.getMonth() && 'out', k === today && 'today'].filter(Boolean).join(' ') }, h('button.day-n', { type: 'button', 'aria-label': 'Ajouter le ' + fmtDay(d, { day: 'numeric', month: 'long' }), onclick: () => eventSheet({ date: k }) }, String(d.getDate())), E.map(e => h('button.pill', { type: 'button', data: { kind: kindOf(e) }, style: tint(e), onclick: () => eventSheet(e), title: e.start + ' ' + e.title }, h('span', e.title)))); })));
  } else {
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(first, i)), E = all.filter(e => e.date >= dayKey(days[0]) && e.date <= dayKey(days[6]));
    const lo = Math.min(8, ...E.map(e => Math.floor(minutes(e.start) / 60))), hi = Math.max(20, ...E.map(e => Math.ceil(minutes(e.end) / 60))), H = 46, now = new Date(), clock = now.getHours() + now.getMinutes() / 60;
    root.append(h('div.week.sheetlike', h('div.week-in', h('span'), days.map(d => h('button.week-day', { type: 'button', class: dayKey(d) === today && 'today', onclick: () => eventSheet({ date: dayKey(d) }) }, h('small', up(fmtDay(d, { weekday: 'short' }).replace('.', ''))), h('b', String(d.getDate())))),
      h('div.hours', { style: { height: (hi - lo) * H + 'px' } }, Array.from({ length: hi - lo }, (_, i) => h('span', { style: { top: i * H + 'px' } }, lo + i + ' h'))),
      days.map(d => { const k = dayKey(d), L = E.filter(e => e.date === k), lanes = [], put = L.map(e => { const a = minutes(e.start), b = minutes(e.end); let l = lanes.findIndex(x => x <= a); if (l < 0) l = lanes.length; lanes[l] = b; return { e, a, b, l }; });
        return h('div.week-col', { style: { height: (hi - lo) * H + 'px', '--h': H + 'px' }, onclick: ev => { if (ev.target === ev.currentTarget) eventSheet({ date: k, start: timeAt((lo + Math.floor(ev.offsetY / H)) * 60) }); } },
          put.map(({ e, a, b, l }) => h('button.slot', { type: 'button', data: { kind: kindOf(e) }, onclick: () => eventSheet(e), style: { ...tint(e), top: (a / 60 - lo) * H + 'px', height: Math.max(24, (b - a) / 60 * H - 3) + 'px', left: l / lanes.length * 100 + '%', width: `calc(${100 / lanes.length}% - 3px)` } }, h('b', { style: b - a < 50 ? { whiteSpace: 'nowrap' } : {} }, e.title), h('small', e.start + (e.member ? ', ' + e.member : '')))),
          k === today && clock >= lo && clock < hi && h('i.clock-line', { style: { top: (clock - lo) * H + 'px' } })); }))));
  }
}
