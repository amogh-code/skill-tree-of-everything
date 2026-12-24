// @ts-check
import { frame, motif, print, WINDOW } from '../app/motifs.js'; import { picture } from '../app/brain.js'; import { facts } from './fence.js'; import { yard } from './yard.js';
const $ = id => document.getElementById(id), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, pile = $('pile'), box = $('yard'), count = $('count'), pull = $('pullit'), MOST = 9;
let cards = [], route = null, open = [], garden = null;

/** One page of the rabbit hole, with the words it makes you look up next. */
function page(k) {
  const d = cards[k], el = document.createElement('article'), n = open.length - 1; el.className = 'leafpage'; el.tabIndex = -1; const c = document.createElement('canvas'); c.width = c.height = 144; const g = c.getContext('2d'), paint = i => { g.setTransform(1, 0, 0, 1, 72, 72); g.clearRect(-72, -72, 144, 144); frame(g, d.subject, 71); g.save(); g.beginPath(); g.arc(0, 0, 71 * WINDOW, 0, 7); g.clip(); if (i) print(g, i, 142 * WINDOW, d.pic); else motif(g, d.subject, 36); g.restore(); }; paint(null); picture(d.pic).then(i => i && paint(i));
  const h = document.createElement('h3'); h.textContent = d.name; const p = document.createElement('p'); p.textContent = d.line; const w = document.createElement('div'); w.className = 'words3';
  const fresh = d.needs.filter(i => !open.includes(i)), three = [...fresh, ...d.needs.filter(i => open.includes(i))].slice(0, 3).sort((a, b) => d.needs.indexOf(a) - d.needs.indexOf(b));
  for (const i of three) { const b = document.createElement('button'); b.type = 'button'; b.dataset.touch = ''; b.textContent = cards[i].name + '?'; if (open.includes(i)) b.disabled = true; b.addEventListener('click', () => { b.disabled = true; add(i); }); w.append(b); }
  el.append(c, h, p, w); const s = n ? ((n * 47) % 15 - 7) : -1.5, x = n ? ((n * 61) % 9 - 4) * 5 : 0, y = n ? ((n * 37) % 7 - 3) * 6 : 0; const q = innerWidth < 821 ? .45 : 1; el.style.setProperty('--to', `translate(${x * q}px,${y * q}px) rotate(${s * q}deg)`); return el;
}
function add(k) {
  open.push(k); if (open.length > 1) for (const e of pile.children) e.inert = true; const el = page(k); pile.append(el); const n = open.length, stuck = n >= MOST || !el.querySelector('.words3 button:not(:disabled)');
  if (stuck) el.querySelectorAll('button').forEach(b => { b.disabled = true; }); count.textContent = n === 1 ? '1 page open' : stuck ? `${n} pages open, and still no black hole` : `${n} pages open`; pull.classList.toggle('now', n > 3); if (n > 1) el.querySelector('button')?.focus({ preventScroll: true });
}
function start() { open = []; pile.replaceChildren(); pile.hidden = false; box.hidden = true; garden?.clear(); pull.textContent = 'Pull the leaf'; pull.classList.remove('now'); pull.dataset.done = ''; add(0); }
pull.addEventListener('click', () => {
  if (!route) return; if (pull.dataset.done) { start(); return; } pull.dataset.done = '1';
  const swap = () => { pile.hidden = true; box.hidden = false; garden ||= yard(box, id => { const s = route.stops.find(q => q.id === id); location.href = 'play.html#' + encodeURIComponent('Black hole') + '/3'; }); garden.show(route, { x: box.clientWidth / 2, y: box.clientHeight / 2 }); };
  if (calm) swap(); else { [...pile.children].forEach((e, i, all) => e.animate([{}, { transform: 'translate(0,0) scale(0)', opacity: 0 }], { duration: 300, delay: (all.length - 1 - i) * 30, easing: 'ease-in', fill: 'forwards' })); setTimeout(swap, 280 + pile.children.length * 30); }
  count.textContent = '11 ideas, in order, then the black hole'; pull.textContent = 'Get lost again'; pull.classList.remove('now');
});
const load = () => facts().then(f => { cards = f.cards; route = f.route; pull.disabled = false; start(); }).catch(() => { pile.innerHTML = '<p class="sorry">This did not arrive. <button type="button" data-touch>Try again</button></p>'; pile.querySelector('button').addEventListener('click', load); pull.disabled = true; }); load();

const send = $('send'); send.addEventListener('click', async () => { const link = new URL('play.html#' + encodeURIComponent('Black hole') + '/3', location.href).href; try { await navigator.clipboard.writeText(link); send.textContent = 'Copied. Send it to a friend'; } catch { send.textContent = link; } setTimeout(() => { send.textContent = 'Copy its link'; }, 4000); });
