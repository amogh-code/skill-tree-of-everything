// @ts-check
// A small window with the tool's own vine in it: the same drawing, springs and pictures.
import { Vine } from '../app/vine.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
/** @param {HTMLElement} box @param {(id:number)=>void} open */
export function yard(box, open) {
  const c = document.createElement('canvas'), list = document.createElement('ol'); list.className = 'spots'; box.append(c, list); const vine = new Vine(c, list, calm, open); let last = 0, on = false, seen = false;
  const LOW = 104; // the tool keeps this much free for the dial, which is not here
  const fit = () => { if (!box.clientWidth) return; const k = box.clientHeight < 215 ? 1.6 : box.clientHeight < 290 ? 1.35 : 1, w = box.clientWidth * k, h = box.clientHeight * k + LOW; vine.size(w, h); c.style.width = w / k + 'px'; c.style.height = h / k + 'px'; if (calm) { vine.step(.016); vine.draw(); } };
  const run = now => { const dt = Math.min(.034, (now - last) / 1000 || .016); last = now; if (!seen || document.hidden) { on = false; return; } vine.step(dt); vine.draw(); requestAnimationFrame(run); }, go = () => { if (!on && seen) { on = true; last = performance.now(); requestAnimationFrame(run); } };
  new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; go(); }).observe(box); new ResizeObserver(fit).observe(box); document.addEventListener('visibilitychange', go);
  return { /** @param {any} route @param {{x:number,y:number}} [from] */ show(route, from) { fit(); vine.show(route, from || { x: box.clientWidth / 2, y: box.clientHeight }); go(); }, clear() { vine.clear(); vine.draw(); } };
}
