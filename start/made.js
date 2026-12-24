// @ts-check
import { ask } from '../app/brain.js'; import { INK, MILK, SUBJECTS } from '../app/motifs.js'; import { facts, fence } from './fence.js'; import { yard } from './yard.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- the planner, running here ----------
const clock = $('clock'), picks = [...document.querySelectorAll('.picks button')], box = $('yard'), idle = box.querySelector('.idle'), done = new Map(); let garden = null, turn = 0, now = '';
async function run(b) {
  const goal = b.dataset.goal, t = ++turn; now = goal; picks.forEach(q => q.setAttribute('aria-pressed', String(q === b))); clock.textContent = done.size ? 'Asking why' : 'Fetching 7 MB of links, once';
  try {
    let a = done.get(goal); if (!a) { const id = await ask('title', { name: goal }); await ask('read', { id }); const s = performance.now(), r = await ask('route', { goal: id, minutes: 180, known: [] }); a = { r, ms: Math.max(1, Math.round(performance.now() - s)) }; done.set(goal, a); }
    if (t !== turn) return; idle.hidden = true; garden ||= yard(box, () => { location.href = 'play.html#' + encodeURIComponent(now) + '/3'; }); garden.show(a.r); clock.innerHTML = ''; const n = document.createElement('b'); n.textContent = a.ms + ' ms'; clock.append(n, ` to weigh ${a.r.looked.toLocaleString('en')} ideas and keep ${a.r.stops.length - 1}`);
  } catch { if (t === turn) { clock.textContent = 'The links did not arrive. Press it again.'; b.setAttribute('aria-pressed', 'false'); } }
}
picks.forEach(b => b.addEventListener('click', () => run(b)));

// ---------- the fence ----------
const c = /** @type {HTMLCanvasElement} */($('fence')), dial = /** @type {HTMLInputElement} */($('fenceIn')), hrs = $('hrs'), whys = $('whys');
facts().then(f => {
  const F = fence(c, f.fence), say = jump => { const k = +dial.value, m = f.fence.minutes[k], h = Math.round(m / 30) / 2, s = m < 45 ? Math.round(m) + ' minutes' : h + (h === 1 ? ' hour' : ' hours'); hrs.textContent = s; dial.setAttribute('aria-valuetext', `${s}, ${k} ideas`); whys.textContent = String(Math.round(f.fence.solid[k] * 100)); dial.style.setProperty('--at', (k - 1) / 59 * 100 + '%'); F.at(k, jump); };
  dial.addEventListener('input', () => say(false)); say(true); const at = e => { const q = c.getBoundingClientRect(); F.point((e.clientX - q.left) / q.width * c.width, (e.clientY - q.top) / q.height * c.height); }; c.addEventListener('pointermove', at); c.addEventListener('pointerdown', at); c.addEventListener('pointerleave', () => F.point(-1, -1));
}).catch(() => { c.replaceWith(Object.assign(document.createElement('p'), { className: 'sorry', textContent: 'The fence did not arrive. Reload to try again.' })); });

// ---------- threads and textbooks, drawn ----------
{ const w = /** @type {HTMLCanvasElement} */($('web')), g = w.getContext('2d'); let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, P = Array.from({ length: 90 }, (_, i) => { const a = i * 2.39996, d = Math.sqrt(i / 90) * 250; return [280 + Math.cos(a) * d, 280 + Math.sin(a) * d, i % 17]; }); g.lineWidth = 1.500; g.strokeStyle = INK; g.globalAlpha = .45; for (const p of P) for (let k = 0; k < 4; k++) { const q = P[Math.floor(r() ** 2 * 90)]; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo((p[0] + q[0]) / 2 + 20, (p[1] + q[1]) / 2 - 20, q[0], q[1]); g.stroke(); } g.globalAlpha = 1; for (const [x, y, k] of P) { g.fillStyle = MILK; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.fillStyle = SUBJECTS[k][1]; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } }
{ const s = document.querySelector('.shelf'), NS = 'http://www.w3.org/2000/svg', put = (t, a, x) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, String(a[k])); if (x) e.textContent = x; s.append(e); return e; };
  for (let i = 0; i < 24; i++) { const x = 20 + i * 36, on = i === 4 ? '#F2B705' : i === 17 ? '#F6CFC8' : MILK; put('rect', { x, y: 92, width: 28, height: 128, rx: 4, fill: on, stroke: INK, 'stroke-width': 3 }); for (let l = 0; l < 6; l++) put('path', { d: `M${x + 6} ${110 + l * 17}h${l % 3 === 2 ? 9 : 16}`, stroke: INK, 'stroke-width': 2, opacity: .4 }); }
  put('path', { d: 'M178 40C300 -22 520 -22 636 34', fill: 'none', stroke: '#B5172B', 'stroke-width': 6, 'stroke-linecap': 'round' }); put('path', { d: 'M618 14l20 22-29 4', fill: 'none', stroke: '#B5172B', 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }); put('text', { x: 178, y: 84, 'text-anchor': 'middle', class: 'w' }, 'slope'); put('text', { x: 646, y: 84, 'text-anchor': 'middle', class: 'w' }, 'derivative'); }
