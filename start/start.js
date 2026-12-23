// @ts-check
import { frame, motif, SUBJECTS, INK, CLOTH, MILK } from '../app/motifs.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- in and out ----------
let been = false; try { been = !!localStorage.getItem('skill-tree-been'); } catch { }
const skip = document.getElementById('skip'); if (been) skip.textContent = 'Welcome back, skip';
addEventListener('keydown', e => {
  if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === 'Enter' && !(e.target instanceof Element && e.target.closest('a,button'))) location.href = 'play.html?first';
  if (e.key === 'Escape') location.href = 'play.html';
});
// The first picture of the tool is on its way while you read.
const warm = () => { for (const f of ['data/tree.bin', 'data/ripe.json']) { const l = document.createElement('link'); l.rel = 'prefetch'; l.href = f; document.head.append(l); } }; 'requestIdleCallback' in window ? requestIdleCallback(warm, { timeout: 3000 }) : setTimeout(warm, 1500);

// ---------- what comes first? ----------
const sort = document.getElementById('sort'), trio = sort.querySelector('.trio'), said = sort.querySelector('.said'), again = /** @type {HTMLButtonElement} */(sort.querySelector('.again')), picks = [...trio.querySelectorAll('button')]; let order = [];
for (const b of picks) b.addEventListener('click', () => {
  if (order.includes(b) || order.length === 3) return; order.push(b); b.dataset.said = String(order.length); if (order.length < 3) return;
  const right = order.every((q, i) => q.dataset.n === String(i)), was = picks.map(q => q.getBoundingClientRect().left);
  sort.classList.add('done'); picks.slice().sort((p, q) => +p.dataset.n - +q.dataset.n).forEach((q, i) => { trio.append(q); q.dataset.said = String(i + 1); });
  if (!calm) picks.forEach((q, i) => { const d = was[i] - q.getBoundingClientRect().left; if (d) q.animate([{ translate: d + 'px' }, { translate: '0' }], { duration: 800, easing: getComputedStyle(document.documentElement).getPropertyValue('--amogh-spring') || 'ease-out' }); });
  said.textContent = right ? 'Yes. Each one is easy once the last one is in.' : 'This way round, each one is easy once the last one is in.'; again.hidden = false;
});
again.addEventListener('click', () => { order = []; sort.classList.remove('done'); again.hidden = true; said.textContent = 'Calculus, in three steps.'; [2, 0, 1].forEach(n => { const b = picks.find(q => q.dataset.n === String(n)); delete b.dataset.said; trio.append(b); }); });

// ---------- three small films, drawn and not loaded ----------
const W = 640, H = 560, print = new Map();
/** A bloom, printed once. */
function bloom(s, full = 1, n = 0) {
  const k = [s, Math.round(full * 18), n].join(); let c = print.get(k); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 200; const g = c.getContext('2d'); g.translate(100, 100); frame(g, s, 88, full); motif(g, s, 44);
  if (n) { g.fillStyle = INK; g.beginPath(); g.arc(-62, -62, 27, 0, 7); g.fill(); g.fillStyle = CLOTH; g.font = '700 32px Mukta,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), -62, -59); } print.set(k, c); return c;
}
const put = (g, s, x, y, r, full, n) => { if (r > .5) g.drawImage(bloom(s, full, n), x - r * 1.136, y - r * 1.136, r * 2.272, r * 2.272); };
const ease = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), pop = t => t <= 0 ? 0 : t > 1.6 ? 1 : 1 - Math.exp(-5.5 * t) * Math.cos(11 * t), mix = (a, b, t) => a + (b - a) * t;
const vine = (g, pts, upto, w = 9) => { g.strokeStyle = INK; g.lineCap = 'round'; g.lineWidth = w; for (let i = 0; i + 1 < pts.length; i++) { const t = Math.min(1, upto - i); if (t <= 0) break; const [a, b] = [pts[i], pts[i + 1]], p = pts[i - 1] || a, q = pts[i + 2] || b; g.beginPath(); g.moveTo(...a); for (let k = 1; k <= 12; k++) { const u = k / 12 * t, m = 1 - u, c1 = [a[0] + (b[0] - p[0]) / 5, a[1] + (b[1] - p[1]) / 5], c2 = [b[0] - (q[0] - a[0]) / 5, b[1] - (q[1] - a[1]) / 5]; g.lineTo(m * m * m * a[0] + 3 * m * m * u * c1[0] + 3 * m * u * u * c2[0] + u ** 3 * b[0], m * m * m * a[1] + 3 * m * m * u * c1[1] + 3 * m * u * u * c2[1] + u ** 3 * b[1]); } g.stroke(); } };
function hand(g, x, y, shut) { g.save(); g.translate(x, y); g.scale(1.5, 1.5); g.rotate(-.35); g.fillStyle = MILK; g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); if (shut) g.roundRect(-13, -4, 28, 25, 11); else { g.moveTo(-5, 2); g.lineTo(-5, -18); g.quadraticCurveTo(0, -25, 5, -18); g.lineTo(5, -3); g.lineTo(17, 0); g.quadraticCurveTo(22, 3, 20, 12); g.lineTo(15, 28); g.lineTo(-5, 28); g.lineTo(-15, 13); g.quadraticCurveTo(-17, 5, -10, 6); g.closePath(); } g.fill(); g.stroke(); g.restore(); }

// A small tree, always the same one.
const crown = []; { let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647, dyes = [5, 3, 0, 1, 14, 10, 12]; for (let k = 0; k < 620; k++) { const a = Math.PI * r(), d = Math.sqrt(r()); const x = Math.cos(a) * d, y = Math.sin(a) * d * .92 + .08 * Math.sin(a * 9); crown.push([x, y, dyes[Math.min(6, Math.floor((1 - a / Math.PI) * 7 + (r() - .5) * .3))] ?? 5, k > 575 ? 13 : 3.5 + r() * 2]); } }
const scene = {
  pull(g, t) {
    const T = 6.4; t %= T; const hold = ease((t - .5) / .5), pull = ease((t - 1.1) / 1.1), off = t > 2.25, spring = off ? Math.exp(-(t - 2.25) * 4) * Math.cos((t - 2.25) * 16) : pull, out = ease((t - 2.4) / .7), bye = ease((t - 5.9) / .5), dx = 150 * spring, dy = 90 * spring, lift = out * (1 - bye);
    g.save(); g.translate(0, -lift * 90); g.globalAlpha = 1 - lift * .85; const cx = 250, cy = 330, S = 200; g.strokeStyle = INK; g.lineCap = 'round';
    const bend = (x, y) => { const d = Math.exp(-((x - 330) ** 2 + (y - 190) ** 2) / 11000); return [x + dx * d, y + dy * d]; };
    for (const [a, w] of [[.35, 11], [.9, 13], [1.57, 15], [2.25, 13], [2.8, 11]]) { g.lineWidth = w; g.beginPath(); g.moveTo(cx, cy + 60); const p = bend(cx + Math.cos(a) * S * .7, cy - Math.sin(a) * S * .66); g.quadraticCurveTo(cx + Math.cos(a) * 30, cy - 10, ...p); g.stroke(); }
    g.lineWidth = 27; g.beginPath(); g.moveTo(cx, cy + 40); g.quadraticCurveTo(cx - 8, cy + 120, cx, H - 40); g.stroke();
    for (const [x, y, s, r] of crown) { const [px, py] = bend(cx + x * S * 1.12, cy - y * S * 1.2); if (r > 10) { g.fillStyle = MILK; g.beginPath(); g.arc(px, py, r + 2, 0, 7); g.fill(); g.save(); g.translate(px, py); motif(g, s, r); g.restore(); } else { g.fillStyle = SUBJECTS[s][1]; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); } }
    g.restore();
    const gx = 330 + 150 * pull, gy = 190 + 90 * pull, X = mix(gx, 320, out), Y = mix(gy, 92, out), R = mix(mix(20, 40, hold), 66, out) * (1 - bye), P = [[X, Y], [150, 235], [325, 262], [505, 240], [470, 420], [285, 446], [110, 415]], go = (t - 2.9) * 3.4 * (bye ? 1 - bye : 1);
    if (off) { g.globalAlpha = 1 - bye; vine(g, P, go); g.globalAlpha = 1; [2, 3, 1, 5, 4, 0].forEach((s, i) => put(g, s, ...P[i + 1], 50 * pop(t - 3.05 - i * .3) * (1 - bye), 1, 6 - i)); }
    put(g, 1, X, Y, R); if (t < 2.6) hand(g, mix(520, gx + 12, hold), mix(470, gy + 24, hold), t > 1);
  },
  dial(g, t) {
    const T = 7; t = t % T; const a = t < 3.2 ? ease((t - .5) / 2.6) : 1 - ease((t - 4.4) / 2), v = mix(.12, .92, a), P = [[120, 340], [230, 352], [340, 338], [450, 350], [545, 290], [470, 205], [360, 220], [250, 206], [140, 214], [95, 120], [215, 96]], n = 2 + a * 8.2; g.lineCap = 'round';
    vine(g, P, Math.min(n, P.length - 1)); [5, 3, 0, 4, 9, 7, 10, 2, 15, 6, 1].forEach((s, i) => { const k = i < 2 ? 1 : Math.max(0, Math.min(1, (n - i + .25) * 2)); put(g, s, P[i][0], P[i][1] + (t > 4.4 && k < 1 && i > 1 ? (1 - k) * 90 : 0), 46 * (t > 4.4 ? k : k ? 1 - (1 - k) ** 2 * Math.cos(k * 5) : 0)); });
    put(g, 1, 440, 92, 62, .15 + a * .75); g.lineWidth = 17; g.strokeStyle = INK; g.beginPath(); g.moveTo(70, 482); g.lineTo(570, 482); g.stroke(); g.lineWidth = 11; g.strokeStyle = MILK; g.stroke(); g.strokeStyle = '#3C8D3A'; g.beginPath(); g.moveTo(70, 482); g.lineTo(70 + 500 * v, 482); g.stroke();
    const x = 70 + 500 * v; for (const [r, c] of [[34, INK], [29, '#B5172B'], [18, MILK], [8, INK]]) { g.fillStyle = c; g.beginPath(); g.arc(x, 482, r, 0, 7); g.fill(); } hand(g, x + 12, 506, t > .4 && t < 6.5);
    g.fillStyle = INK; g.font = '38px "Kumar One",serif'; g.textAlign = 'center'; g.fillText(Math.round(mix(1, 6, a)) + ' h', Math.max(80, Math.min(560, x)), 432);
  },
  climb(g, t) {
    const T = 6.6; t %= T; const P = [[110, 480], [250, 420], [410, 470], [530, 370], [380, 300], [200, 280], [320, 118]], S = [0, 3, 5, 4, 2, 7, 1], at = Math.min(6.4, Math.max(-.4, (t - .3) * 1.35)); g.globalAlpha = .25; vine(g, P, 9); g.globalAlpha = 1; vine(g, P, Math.max(0, at), 11);
    S.forEach((s, i) => { const lit = pop((at - i + .12) * .8), goal = i === 6; g.globalAlpha = Math.min(1, .32 + lit * .68); put(g, s, ...P[i], (goal ? 74 : 46) * (1 + .2 * Math.max(0, lit) * (at - i < 1 ? 1 : .4)), goal ? .1 + Math.max(0, Math.min(at / 6, 1)) * .9 : 1, goal ? 0 : i + 1); g.globalAlpha = 1; });
    if (at > 5.9) for (let k = 0; k < 14; k++) { const q = (t - 4.7) * 1.1, a = k / 14 * 6.283, d = 96 + 90 * (1 - Math.exp(-q * 3)); g.globalAlpha = Math.max(0, 1 - q); g.save(); g.translate(P[6][0] + Math.cos(a) * d, P[6][1] + Math.sin(a) * d * .8 + q * q * 40); g.rotate(a + q * 3); motif(g, [3, 9, 5, 14][k % 4], 13); g.restore(); } g.globalAlpha = 1;
  },
};
const still = { pull: 5.4, dial: 3.6, climb: 4.6 }, films = [...document.querySelectorAll('canvas[data-scene]')].map(c => ({ c, g: c.getContext('2d'), name: c.dataset.scene, seen: false, t: calm ? still[c.dataset.scene] : 0 }));
const show = f => { f.g.clearRect(0, 0, W, H); scene[f.name](f.g, f.t); }; films.forEach(show); document.fonts.ready.then(() => { print.clear(); films.forEach(show); });
if (!calm) { let last = 0, on = false; const run = now => { const dt = Math.min(.05, (now - last) / 1000); last = now; on = false; for (const f of films) if (f.seen) { f.t += dt; show(f); on = true; } if (on) requestAnimationFrame(run); }; const io = new IntersectionObserver(es => { for (const e of es) films.find(f => f.c === e.target).seen = e.isIntersecting; if (!on && films.some(f => f.seen)) { on = true; last = performance.now(); requestAnimationFrame(run); } }, { threshold: .15 }); films.forEach(f => io.observe(f.c)); }
