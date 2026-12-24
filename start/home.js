// @ts-check
import { fence, facts } from './fence.js';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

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

// The fence on the door to How it is made is the real one, standing still.
const c = /** @type {HTMLCanvasElement} */(document.querySelector('[data-fence]')); facts().then(f => fence(c, f.fence, { middle: true }).at(17)).catch(() => { });
