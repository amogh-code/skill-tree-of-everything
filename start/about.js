// @ts-check
import { frame, motif, INK } from '../app/motifs.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Drag across the tree: everything on one side, what you need on the other.
const wipe = document.getElementById('wipe'), bar = /** @type {HTMLInputElement} */(wipe.querySelector('input')); let touched = false;
const set = v => { bar.value = String(v); wipe.style.setProperty('--x', v + '%'); wipe.classList.toggle('allof', v > 88); wipe.classList.toggle('fewof', v < 12); };
bar.addEventListener('input', () => { touched = true; set(+bar.value); });
const at = e => { const q = wipe.getBoundingClientRect(); set(Math.max(0, Math.min(100, (e.clientX - q.left) / q.width * 100))); }; let held = false;
wipe.addEventListener('mousedown', e => e.preventDefault()); wipe.addEventListener('pointerdown', e => { held = touched = true; wipe.setPointerCapture(e.pointerId); at(e); bar.focus({ preventScroll: true }); }); wipe.addEventListener('pointermove', e => { if (held) at(e); }); for (const k of ['pointerup', 'pointercancel']) wipe.addEventListener(k, () => { held = false; });
if (!calm) { let t0 = 0; const show = now => { if (touched) return; t0 ||= now; const t = (now - t0) / 1000; set(+(50 + 38 * Math.sin(t * 1.5) * Math.min(1, t)).toFixed(2)); if (t < 4.189) requestAnimationFrame(show); else set(50); }; new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { io.disconnect(); setTimeout(() => requestAnimationFrame(show), 700); } }, { threshold: .5 }).observe(wipe); }

// Two ways to the same idea.
const NS = 'http://www.w3.org/2000/svg', put = (s, tag, a) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, String(a[k])); s.append(e); return e; };
const stamp = (s, sub, x, y, r) => { const c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.translate(100, 100); frame(g, sub, 98); motif(g, sub, 49); put(s, 'image', { href: c.toDataURL(), x: x - r, y: y - r, width: r * 2, height: r * 2 }); };
{ const s = document.querySelector('.course'); for (let i = 0; i < 54; i++) { const row = Math.floor(i / 18), k = row % 2 ? 17 - i % 18 : i % 18; put(s, 'rect', { x: 14 + k * 24.500, y: 30 + row * 58, width: 17, height: 40, rx: 3, fill: '#FFF8EE', stroke: INK, 'stroke-width': 2.500 }); } put(s, 'path', { d: 'M8 212H456', stroke: INK, 'stroke-width': 0 }); stamp(s, 2, 506, 166, 46); }
{ const s = document.querySelector('.dig'), P = [[280, 48, 44, 2], [170, 128, 24, 1], [285, 140, 24, 1], [395, 126, 24, 10], [120, 192, 20, 5], [225, 196, 20, 1], [345, 194, 20, 0], [445, 190, 20, 6]], L = [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 5], [2, 6], [3, 6], [3, 7]]; for (const [a, b] of L) put(s, 'path', { d: `M${P[a][0]} ${P[a][1]}Q${P[b][0]} ${P[a][1] + 40} ${P[b][0]} ${P[b][1]}`, fill: 'none', stroke: INK, 'stroke-width': 6, 'stroke-linecap': 'round' }); for (const [x, y, r, k] of P) stamp(s, k, x, y, r); }
