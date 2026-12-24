// @ts-check
// The planner's cut, drawn from its real answer for black holes: ideas stand in the order they join, so the best set is always a round patch.
import { frame, motif, SUBJECTS, INK, CLOTH, MILK } from '../app/motifs.js';
let got = null; /** @returns {Promise<any>} */
export const facts = () => got ||= fetch(new URL('facts.json', import.meta.url)).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); }).catch(e => { got = null; throw e; });

const RED = '#B5172B', calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function fence(canvas, f, { middle = false } = {}) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, R = Math.min(W, H) / 2, n = f.names.length, step = (R - 34) / Math.sqrt(n + 1.5), r = step * .74;
  const spot = f.names.map((_, k) => { const d = k ? step * Math.sqrt(k + 1.6) : 0, a = k * 2.39996 - 1.2; return [W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d]; }), face = new Map();
  const bloom = (k, on) => { const id = k + (on ? 'y' : 'n'); let c = face.get(id); if (c) return c; c = document.createElement('canvas'); c.width = c.height = 96; const q = c.getContext('2d'); q.translate(48, 48); if (on) { frame(q, f.subject[k], 47); motif(q, f.subject[k], 24); } else { q.fillStyle = CLOTH; q.strokeStyle = SUBJECTS[f.subject[k]][1]; q.lineWidth = 6; q.beginPath(); q.arc(0, 0, 34, 0, 7); q.fill(); q.stroke(); } face.set(id, c); return c; };
  let now = 0, goal = 0, raf = 0, near = -1;
  const paint = () => {
    g.clearRect(0, 0, W, H); const k = Math.round(now), ring = step * Math.sqrt(now + 2.1); g.lineCap = 'round';
    g.fillStyle = MILK; g.beginPath(); g.arc(W / 2, H / 2, ring, 0, 7); g.fill();
    for (const red of [false, true]) for (const [a, b, s] of f.threads) {
      const cut = a <= k && b > k, both = a <= k && b <= k; if (cut !== red || (near >= 0 && a !== near && b !== near && !cut)) continue; const [x, y] = spot[a], [u, v] = spot[b], mx = (x + u) / 2 - (v - y) * .12, my = (y + v) / 2 + (u - x) * .12;
      g.globalAlpha = cut ? .25 + .75 * s : both ? .3 + .4 * s : .07; g.strokeStyle = cut ? RED : INK; g.lineWidth = (cut ? 1.5 + 4 * s : 1 + 2 * s) * W / 1000; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(mx, my, u, v); g.stroke();
    }
    g.globalAlpha = 1; g.strokeStyle = INK; g.lineWidth = 7 * W / 1000; g.setLineDash([1, 17 * W / 1000]); g.beginPath(); g.arc(W / 2, H / 2, ring, 0, 7); g.stroke(); g.setLineDash([]);
    spot.forEach(([x, y], i) => { const on = i <= k, z = (i ? r * (on ? 1 : .62) : r * 1.25) * (i === near ? 1.25 : 1); g.drawImage(bloom(i, on), x - z * .62, y - z * .62, z * 1.24, z * 1.24); });
    const say = near >= 0 ? near : middle ? -1 : 0; if (say >= 0) { const [x, y] = spot[say], z = Math.round(W / 34); g.font = `700 ${z}px Mukta,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = g.measureText(f.names[say]).width / 2 + z * .7, cx = Math.max(w + 4, Math.min(W - w - 4, x)), cy = y + r * 1.25 + (say ? 0 : r * .15); g.fillStyle = INK; g.beginPath(); g.roundRect(cx - w, cy - z * .8, w * 2, z * 1.6, z * .8); g.fill(); g.fillStyle = MILK; g.fillText(f.names[say], cx, cy + z * .08); }
  };
  const run = () => { raf = 0; now += (goal - now) * .22; if (Math.abs(goal - now) < .02) now = goal; paint(); if (now !== goal) raf = requestAnimationFrame(run); };
  document.fonts.ready.then(() => paint());
  return {
    /** Moves the fence so that it holds this many ideas. */
    at(k, jump = false) { goal = k; if (calm || jump || middle) { now = k; paint(); } else raf ||= requestAnimationFrame(run); },
    /** Names the idea under a finger. */
    point(x, y) { let best = -1, low = step * .8; if (x >= 0) spot.forEach(([a, b], i) => { const d = Math.hypot(a - x, b - y); if (d < low) { low = d; best = i; } }); if (best !== near) { near = best; if (!raf) paint(); } },
    get length() { return n - 1; },
  };
}
