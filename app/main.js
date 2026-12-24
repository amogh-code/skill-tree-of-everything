// @ts-check
import { unpack, readTree } from '../engine/graph.js';
import { Tree } from './tree.js';
import { Vine } from './vine.js';
import { SUBJECTS, INK, CLOTH, MILK, frame, motif, print, WINDOW } from './motifs.js';
import { ask, about, picture, credit, morePictures } from './brain.js';

const $ = /** @type {(id:string)=>any} */(id => document.getElementById(id));
const motion = matchMedia('(prefers-reduced-motion: reduce)'), calm = motion.matches;
const data = new URL('../data/', import.meta.url);
const store = { get known() { try { return JSON.parse(localStorage.getItem('skill-tree-known') || '[]'); } catch { return []; } }, set known(v) { try { localStorage.setItem('skill-tree-known', JSON.stringify(v)); } catch { } } };

// ---------- the tree ----------
const boot = $('boot'), page = document.documentElement;
/** Two builds: a hand on glass, or a mouse and keys at a desk. */
const glass = matchMedia('(pointer: coarse), (max-width: 699px)'), wide = matchMedia('(min-width: 1000px) and (min-height: 540px)');
const sort = () => { page.classList.toggle('hand', glass.matches); page.classList.toggle('desk', !glass.matches && wide.matches); }; sort(); glass.addEventListener('change', sort); wide.addEventListener('change', sort);
const buzz = ms => { if (glass.matches && navigator.vibrate && !calm) navigator.vibrate(ms); };
async function world_() {
  for (;;) try {
    const r = await fetch(new URL('tree.bin', data)); if (!r.ok) throw new Error(String(r.status)); return readTree(await unpack(await r.arrayBuffer()));
  } catch {
    boot.classList.add('sad'); boot.querySelector('p').textContent = navigator.onLine === false ? 'You are offline. The tree needs one download.' : 'The tree did not arrive.';
    const b = boot.querySelector('button'); b.hidden = false; await new Promise(r => b.addEventListener('click', r, { once: true })); b.hidden = true; boot.classList.remove('sad'); boot.querySelector('p').textContent = 'Growing 115,000 leaves';
  }
}
const ripeList = fetch(new URL('ripe.json', data)).then(r => r.ok ? r.json() : []).catch(() => []);
const world = await world_();
const tree = new Tree($('tree'), world, calm);
const hero = $('hero'), strings = $('strings'), pen = strings.getContext('2d'); let W = 0, H = 0, small = false, floor = 0, lastEye = ''; const hand = $('hand');

function fit() {
  W = hero.clientWidth; H = hero.clientHeight; small = W < H * 1.05; hero.classList.toggle('low', H < 480); floor = 62; // the strip under the hills stays plain
  const hill = small ? 58 : 46, S = small ? Math.min(W * 1.03 / 2.62, H * .24) : Math.min(W * .76 / 2.62, (H - floor - hill - 14) / 2.02 * .97), top = small ? Math.max(H * .2, 128) : 14;
  const box = small ? { x: W / 2 - S * 1.31, y: top, w: S * 2.62, h: S * 2.02 } : { x: W - S * 2.62 - W * .035, y: H - floor - hill - S * 2.02, w: S * 2.62, h: S * 2.02 };
  tree.stem = small ? H - floor - hill - top - S * 2.02 : 0; // on a tall screen the trunk is longer
  tree.fit(W, H, box); const d = Math.min(devicePixelRatio || 1, 2); strings.width = W * d; strings.height = H * d; strings.d = d; hills(); limbs(); lastEye = ''; if (ripe.length) hang();
  $('route').hidden || resize();
}

/** The scalloped hills a palampore tree stands on, printed once. */
let ground = null;
function hills() {
  const w = small ? Math.min(W, 720) : Math.min(620, W * .5), h = 78, d = strings.d; ground = document.createElement('canvas'); ground.width = w * d; ground.height = (h + 20) * d; const c = ground.getContext('2d'); c.scale(d, d);
  const dyes = ['#3C8D3A', '#F2B705', '#B5172B', '#0E8C8C', '#D9337A', '#2B3A9B'], R = 17;
  for (let row = 0; row < 6; row++) { const y = 22 + row * 15; for (let x = (row % 2) * R - R, k = row; x < w + R; x += R * 2, k++) { const t = (x - w / 2) / (w / 2), top = h * (.06 + .84 * t * t) + 8; if (y < top || Math.abs(t) > 1) continue; for (const [r, f] of [[R, INK], [R - 2.5, dyes[(k * 5 + row * 2) % 6]], [R * .5, MILK], [R * .28, INK]]) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } } }
  c.globalCompositeOperation = 'destination-in'; c.fillRect(0, 0, w, h + 8); ground.w = w; ground.h = h + 20;
}

const NAME = { name: true }; let pulled = 0; const limbBox = $('limbs'); let limb = -1; const limbEls = SUBJECTS.map(([name, dye], s) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; b.style.setProperty('--dye', dye); b.className = [3, 6, 13, 16].includes(s) ? 'pale' : ''; 
  b.addEventListener('click', () => { if (pulled < 7) look(limb === s ? -1 : s); pulled = 0; }); // a press on a name can also be the start of a pull
  b.addEventListener('pointerdown', e => { const q = hero.getBoundingClientRect(), x = e.clientX - q.left, y = e.clientY - q.top, id = tree.pick(x, y, 40); pulled = 0; if (id >= 0) { b.setPointerCapture(e.pointerId); grab(id, x, y, NAME); } });
  limbBox.append(b); return b; });
/** Names stand outside the crown, in line with their limb. */
function limbs() {
  const S = tree.base.S, cx = tree.base.x, cy = tree.base.y - .22 * S, spots = tree.mid.map(([x, y], s) => { const a = Math.atan2(y + .55, x); return { s, a }; }).sort((p, q) => p.a - q.a);
  for (const o of spots) { const el = limbEls[o.s], [mx, my] = tree.mid[o.s];  o.x = cx + mx * S; o.y = tree.base.y - my * S; o.w = el.offsetWidth / 2 + 3; o.h = el.offsetHeight / 2 + 2; o.hx = o.x; o.hy = o.y; }
  for (let r = 0; r < 60; r++) for (const p of spots) { for (const q of spots) if (p !== q) { const dx = p.x - q.x, dy = p.y - q.y, ox = p.w + q.w - Math.abs(dx), oy = p.h + q.h - Math.abs(dy); if (ox > 0 && oy > 0) { if (oy < ox) { const m = oy / 2 * (dy < 0 || (dy === 0 && p.s < q.s) ? -1 : 1); p.y += m; q.y -= m; } else { const m = ox / 2 * (dx < 0 ? -1 : 1); p.x += m; q.x -= m; } } } p.x = Math.max(p.w, Math.min(W - p.w, p.x)); }
  for (const o of spots) { const el = limbEls[o.s]; el.wx = (o.x - tree.base.x) / S; el.wy = -(o.y - tree.base.y) / S; }
}
function look(s) { limb = s; tree.look(s); $('whole').hidden = s < 0; hero.classList.toggle('near', s >= 0); label(-1); }
$('whole').addEventListener('click', () => { look(-1); T.focus({ preventScroll: true }); });

// ---------- ripe leaves: big ones that hang low enough to grab ----------
let ripe = []; const ripeBox = $('ripe');
ripeList.then(list => {
  ripe = list.map(([id, name, pic]) => ({ id, name, pic })); hang();
});
function hang() {
  const want = small || H < 480 ? 4 : 6, S = tree.base.S, [ox, oy] = [tree.base.x, tree.base.y], R = small ? Math.min(60, W * .1) : Math.min(54, H * .066); ripeBox.replaceChildren();
  const pts = ripe.map(r => ({ r, x: world.x[r.id] * S + ox, y: -world.y[r.id] * S + oy }));
  // Under the crown, spread out: that is where fruit hangs, and where thumbs are.
  const slots = [], left = ox - S * 1.12, right = ox + S * 1.16; for (let k = 0; k < want; k++) { const e = (k + .5) / want, t = e < .5 ? e * .86 : 1 - (1 - e) * .86, x = left + (right - left) * t; const px = Math.max(R + 8, Math.min(W - R - 8, x)), low = tree.under(px) ?? oy - S * .6; slots.push({ x: px, y: Math.min(H - floor - R - (page.classList.contains('hand') && small ? 84 : 30), low + R + (small ? 22 + (k % 2) * R * 2.1 : 16 + (k % 2) * 22)) }); }
  const used = new Set(), kinds = new Set(); drops = slots.map(s => {
    let b = null, low = 1e9; for (const p of pts) { if (used.has(p.r)) continue; const d = Math.abs(p.x - s.x) * 2 + Math.abs(p.y - s.y) * .5 + (p.y > s.y - R * 1.5 ? 1e4 : 0) + pts.indexOf(p) * 2 + (kinds.has(world.subject[p.r.id]) ? 500 : 0); if (d < low) { low = d; b = p; } } used.add(b.r); kinds.add(world.subject[b.r.id]);
    const el = document.createElement('button'); el.type = 'button'; el.setAttribute('aria-label', 'Pull ' + b.r.name); el.style.width = el.style.height = R * 2 + 'px'; el.setAttribute('data-solid', ''); const c = document.createElement('canvas'); c.width = c.height = 240; const t = document.createElement('span'); t.textContent = b.r.name; el.append(c, t); ripeBox.append(el); const half = t.offsetWidth / 2 + 8; s.x = Math.max(half, Math.min(W - half, s.x));
    const g = c.getContext('2d'); g.translate(120, 120); const paint = i => { frame(g, world.subject[b.r.id], 120); g.save(); g.beginPath(); g.arc(0, 0, 120 * WINDOW, 0, 7); g.clip(); if (i) print(g, i, 240 * WINDOW, b.r.pic); else motif(g, world.subject[b.r.id], 62); g.restore(); }; paint(null); picture(b.r.pic).then(i => i && paint(i));
    const d = { id: b.r.id, name: b.r.name, el, R, hx: s.x, hy: s.y, x: s.x, y: s.y - 60, vx: 0, vy: 0, ph: Math.random() * 6 };
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); const q = hero.getBoundingClientRect(); grab(d.id, e.clientX - q.left, e.clientY - q.top, d); });
    el.addEventListener('amogh:hit', e => { d.vy += 260; d.vx += (Math.random() - .5) * 200; });
    el.addEventListener('click', e => { if (e.detail === 0) pluck(d.id, d.x, d.y); }); return d;
  });
}
/** @type {any[]} */ let drops = [];

// ---------- hands ----------
let held = null, tagId = -1; const tag = $('tag');
async function label(id, x = 0, y = 0) { if (id === tagId) return; tagId = id; if (id < 0) { tag.hidden = true; return; } const n = await ask('name', { id }); if (tagId !== id) return; tag.textContent = n; tag.style.setProperty('--dye', SUBJECTS[world.subject[id]][1]); tag.hidden = false; }
function grab(id, x, y, drop = null) { const [ax, ay] = tree.at(id); held = { id, x0: x, y0: y, x, y, t: performance.now(), drop, far: 0 }; const H_ = tree.hold; H_.on = true; H_.x = ax; H_.y = ay; H_.tx = H_.ty = 0; tag.classList.add('held'); if (!drop) label(id); }
const reach = () => Math.min(150, Math.min(W, H) * .24);
function move(x, y) {
  if (!held) return; held.x = x; held.y = y; const dx = x - held.x0, dy = y - held.y0, f = Math.hypot(dx, dy); held.far = Math.max(held.far, f);
  const k = held.drop && held.drop !== NAME ? .35 : 1; if (held.drop === NAME) { pulled = held.far; if (f > 6) label(held.id); } tree.hold.tx = dx * k; tree.hold.ty = dy * k; if (f > reach()) pluck(held.id, x, y);
}
function letGo(tap) { if (!held) return; const h = held; held = null; tree.hold.on = false; tree.hold.tx = tree.hold.ty = 0; tag.classList.remove('held'); if (h.drop === NAME) label(-1); else if (tap && h.far < 7 && performance.now() - h.t < 450) pluck(h.id, h.x, h.y); }

const T = $('tree'), local = e => { const q = hero.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; }; const fingers = new Map(); let pinch = null;
T.addEventListener('pointerdown', e => {
  const [x, y] = local(e); fingers.set(e.pointerId, [x, y]);
  if (fingers.size === 2) { letGo(false); const [a, b] = [...fingers.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), k: tree.goto.k }; return; }
  const id = tree.pick(x, y, e.pointerType === 'mouse' ? 16 : 24); if (id < 0) { label(-1); return; } e.preventDefault(); T.setPointerCapture(e.pointerId); tree.lens.to = 0; grab(id, x, y);
});
// A finger on the tree pulls it; a finger beside the tree scrolls the page.
T.addEventListener('touchstart', e => { const q = hero.getBoundingClientRect(), t = e.touches[0]; if (e.touches.length > 1 || tree.pick(t.clientX - q.left, t.clientY - q.top, 24) >= 0) e.preventDefault(); }, { passive: false });
T.addEventListener('pointermove', e => {
  const [x, y] = local(e); if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [x, y]);
  if (pinch && fingers.size === 2) { const [a, b] = [...fingers.values()]; zoom(pinch.k * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d / tree.goto.k, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
  if (held && !held.drop) return move(x, y);
  if (e.pointerType === 'mouse') { const L = tree.lens, id = tree.pick(x, y); if (id < 0) { L.to = 0; label(-1); } else { if (L.s < .05) { L.x = x; L.y = y; } L.tx = x; L.ty = y; L.to = 1; label(id); place(x, y); } }
});
const end = e => { fingers.delete(e.pointerId); if (fingers.size < 2) pinch = null; if (held && !held.drop) letGo(e.type === 'pointerup'); };
T.addEventListener('pointerup', end); T.addEventListener('pointercancel', end); T.addEventListener('pointerleave', () => { tree.lens.to = 0; if (!held) label(-1); });
addEventListener('pointermove', e => { if (held && held.drop) move(...local(e)); }); addEventListener('pointerup', e => { if (held && held.drop) letGo(true); }); addEventListener('pointercancel', () => { if (held && held.drop) letGo(false); });
function zoom(f, x, y) { const g = tree.goto, k = Math.max(1, Math.min(14, g.k * f)), b = tree.box, cx = b.x + b.w / 2, cy = b.y + b.h * .42, s = tree.base.S; if (k === 1) { look(-1); return; } g.x += (x - cx) / s * (1 / g.k - 1 / k); g.y += (y - cy) / s * (1 / g.k - 1 / k) * 1; g.k = k; limb = -2; $('whole').hidden = false; hero.classList.add('near'); }
hero.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const [x, y] = local(e); zoom(Math.exp(-e.deltaY * .01), x, y); }, { passive: false });
const place = (x, y) => { tag.style.left = Math.max(80, Math.min(W - 80, x)) + 'px'; tag.style.top = Math.max(60, y - 34) + 'px'; };

function pluck(id, x, y) {
  guide = 0; buzz(12);
  letGo(false); const h = tree.hold; if (!calm) { h.vx *= .4; h.vy *= .4; } tree.lens.to = 0; label(-1); start(id, { x, y: y + hero.getBoundingClientRect().top });
}

// ---------- the route ----------
const card = $('card'), route = $('route'), dial = $('dial'); const vine = new Vine($('vine'), $('spots'), calm, id => show(id));
let goal = -1, minutes = 180, longest = 1800, stops = [], busy = false, again = false, from = null;
const LOW = 30, toDial = m => Math.log(m / LOW) / Math.log(longest / LOW), fromDial = t => LOW * (longest / LOW) ** t;
const room = () => [innerWidth - (card.open && page.classList.contains('desk') ? 430 : 0), innerHeight], resize = () => vine.size(...room());
const note = $('note'); /** One line in the middle of the route, when there is no vine to look at. */
function tell(text, retry = false) { note.hidden = !text; if (text) note.firstElementChild.textContent = text; note.lastElementChild.hidden = !retry; }
note.lastElementChild.addEventListener('click', () => { tell('Digging for roots'); start(goal, from); });
async function start(id, at) {
  goal = id; from = at; stops = []; route.hidden = false; route.classList.remove('leaving'); page.classList.add('deep'); hero.inert = $('end').inert = true; vine.begun = false; vine.clear(); resize(); $('goal').textContent = '';
  const slow = setTimeout(() => { if (goal === id && !stops.length) tell('Digging for roots'); }, 350); tell('');
  try { const full = await ask('name', { id }); if (goal !== id) return; names.set(id, full); $('goal').textContent = full.replace(/ \(.*\)$/, ''); setHash(); await plan(); if (goal === id) $('vine').focus({ preventScroll: true }); }
  catch { if (goal === id) tell('The roots did not arrive.', true); }
  finally { clearTimeout(slow); }
}
function setHash(push = true) { const h = '#' + encodeURIComponent($('goal').textContent && names.get(goal) || goal) + '/' + (minutes / 60).toFixed(1).replace('.0', ''); if (location.hash !== h) history[push && !location.hash ? 'pushState' : 'replaceState']({ goal }, '', h); }
const names = new Map();
async function plan() {
  if (busy) { again = true; return; } busy = true;
  try { do { again = false; const g = goal, r = await ask('route', { goal: g, minutes, known: store.known }); if (g !== goal || goal < 0) continue; longest = Math.max(60, r.longest); stops = r.stops; r.stops.forEach(s => names.set(s.id, s.name)); vine.show(r, from); read(r); tell(r.alone ? 'We have not found roots for this one.' : r.stops.length === 1 ? 'Turn the dial to grow its roots.' : ''); dial.toggleAttribute('data-off', r.alone); } while (again && goal >= 0); } finally { busy = false; }
}
function read(r) {
  const h = minutes / 60, s = h < 1 ? Math.round(minutes) + ' min' : (h < 5 ? Math.round(h * 2) / 2 : Math.round(h)).toString().replace('.5', '½') + (h < 1.25 ? ' hour' : ' hours'); $('hours').textContent = s;
  const n = r.stops.length; $('count').textContent = r.alone ? '1 idea' : `${n} idea${n > 1 ? 's' : ''}, ${Math.round(r.solid * 100)} of 100 whys answered`; dial.setAttribute('aria-valuenow', Math.round(toDial(minutes) * 100)); dial.setAttribute('aria-valuetext', s + ', ' + $('count').textContent); bead.to = toDial(minutes);
  const k = store.known.length, f = $('forget'); f.hidden = !k; f.textContent = `You know ${k} ✕`; if (vine.goal) vine.goal.face = null;
}
const nudge = d => { if (!dial.hasAttribute('data-off')) setDial(bead.to + d); };
$('forget').addEventListener('click', () => { store.known = []; plan().catch(() => { }); });
const bead = { x: .5, v: 0, to: .5 };
function setDial(t) { if (dial.hasAttribute('data-off')) return; t = Math.max(0, Math.min(1, t)); minutes = fromDial(t); minutes = minutes < 60 ? Math.round(minutes / 5) * 5 : minutes < 300 ? Math.round(minutes / 30) * 30 : Math.round(minutes / 60) * 60; bead.to = t; plan().catch(() => tell('The roots did not arrive.', true)); setHash(false); }
const stem = dial.querySelector('.stem'); let turning = false; const turn = e => { const q = stem.getBoundingClientRect(); setDial((e.clientX - q.left) / q.width); };
dial.addEventListener('pointerdown', e => { turning = true; dial.setPointerCapture(e.pointerId); turn(e); }); dial.addEventListener('pointermove', e => { if (turning) turn(e); }); for (const k of ['pointerup', 'pointercancel']) dial.addEventListener(k, () => { turning = false; });
dial.addEventListener('keydown', e => { const d = { ArrowRight: .05, ArrowUp: .05, ArrowLeft: -.05, ArrowDown: -.05, PageUp: .2, PageDown: -.2, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); setDial(bead.to + d); } });
function leave(pop = false) { if (goal < 0) return; goal = -1; if (card.open) card.close(); tell(''); route.classList.add('leaving'); page.classList.remove('deep'); hero.inert = $('end').inert = false; setTimeout(() => { if (goal < 0) { route.hidden = true; vine.clear(); } }, calm ? 0 : 420); if (!pop) history.replaceState(null, '', location.pathname + location.search); if (!calm) { tree.hold.vx = 500; tree.hold.vy = -300; tree.hold.x = W / 2; tree.hold.y = H * .4; } }
$('back').addEventListener('click', () => leave()); addEventListener('popstate', () => location.hash ? open() : leave(true));
/** Keys for the desk. In the route: arrows climb, Enter opens, - and + set the hours, K knows. */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return; const el = /** @type {HTMLElement} */(e.target), typing = el.tagName === 'INPUT', onDial = el === dial;
  if (e.key === 'Escape') { if (card.open) { card.close(); return; } if (goal >= 0) leave(); else if (limb !== -1) look(-1); return; }
  if (typing) return;
  if (goal < 0) { if (e.key === '/') { e.preventDefault(); scrollTo({ top: 0 }); q.focus(); } return; }
  if (e.key === '-' || e.key === '_') nudge(-.07); else if (e.key === '+' || e.key === '=') nudge(.07);
  else if (!onDial && /^Arrow/.test(e.key) && stops.length) { e.preventDefault(); const d = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : -1; if (card.open) go(d); else { const k = stops.findIndex(s => s.id === vine.hover), n = k < 0 ? (d > 0 ? 0 : stops.length - 1) : Math.max(0, Math.min(stops.length - 1, k + d)); vine.hover = stops[n].id; vine.begun = true; $('say2').textContent = stops[n].name; } }
  else if (e.key === 'Enter' && el === $('vine') && stops.length && !card.open) { e.preventDefault(); show(vine.hover >= 0 ? vine.hover : stops[0].id); }
  else if ((e.key === 'k' || e.key === 'K') && card.open && !$('know').hidden) $('know').click();
});
async function open() { const m = decodeURIComponent(location.hash.slice(1)).match(/^(.*?)(?:\/([\d.]+))?$/); if (!m || !m[1]) return; let id = -1; try { id = await ask('title', { name: m[1] }); } catch { hint('The names did not arrive. Type to try again.'); return; } if (id < 0) { q.value = m[1]; look4(); return; } if (id >= 0) { if (m[2]) minutes = Math.max(LOW, Math.min(6000, +m[2] * 60)); names.set(id, m[1]); start(id, { x: innerWidth / 2, y: innerHeight * .4 }); } }

// ---------- one idea ----------
let shown = -1, turned = 0;
card.addEventListener('close', () => { vine.here = -1; if (goal >= 0) resize(); }); wide.addEventListener('change', () => card.close()); glass.addEventListener('change', () => card.close());
async function show(id) {
  shown = id; vine.begun = true; const k = stops.findIndex(s => s.id === id), s = stops[k]; if (!s) return; const b = vine.blooms.get(id);
  $('name').textContent = s.name.replace(/ \([^)]*\)$/, ''); readMore(id); $('prev').disabled = !k; $('next').hidden = k === stops.length - 1; $('know').hidden = id === goal; $('line').textContent = '';
  vine.here = id; if (!card.open && page.classList.contains('desk')) { card.show(); resize(); $('vine').focus({ preventScroll: true }); } else if (!card.open) { card.style.setProperty('--fx', (b ? b.x : innerWidth / 2) - innerWidth / 2 + 'px'); card.style.setProperty('--fy', (b ? b.y : innerHeight / 2) - innerHeight / 2 + 'px'); card.showModal(); } else if (!calm) card.querySelector('.bloom').animate(turned ? [{ translate: turned * 90 + 'px', opacity: .2 }, { translate: 0, opacity: 1 }] : [{ scale: .86 }, { scale: 1 }], { duration: 640, easing: getComputedStyle(card).getPropertyValue('--amogh-spring') || 'ease-out' });
  const g = $('frame').getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 720, 720); g.translate(360, 360);
  const paint = (i, pic) => { frame(g, s.subject, 358); g.save(); g.beginPath(); g.arc(0, 0, 358 * WINDOW, 0, 7); g.clip(); if (i) print(g, i, 716 * WINDOW, pic); else motif(g, s.subject, 190); g.restore(); };
  paint(b && b.img, b && b.pic); $('photo').hidden = true;
  const w = await about(id); if (shown !== id) return; $('line').textContent = w.line || w.say; const pic = w.pic || (b && b.pic) || (await morePictures([s.name])).get(s.name); if (shown !== id || !pic) return; $('photo').hidden = false; $('photo').href = credit(pic);
  const i = await picture(pic, 500); if (i && shown === id) paint(i, pic);
}
/** The Ask has a page for some ideas. For the rest, link what this idea rests on, and say so. */
async function readMore(id) {
  const a = $('read'); a.hidden = true; const r = await ask('read', { id }).catch(() => null); if (shown !== id) return;
  a.href = r ? r.url : 'https://www.theask.club/nalanda'; a.textContent = !r || (r.at < 0 && !r.shelf) ? 'Browse The Ask' : r.at === id ? 'Read it on The Ask' : r.at < 0 ? cap(r.shelf) + ' on The Ask' : `Its root on The Ask: ${r.name.replace(/ \([^)]*\)$/, '')}`; a.hidden = false;
}
const cap = s => s[0].toUpperCase() + s.slice(1);
const go = d => { const k = stops.findIndex(s => s.id === shown) + d; if (stops[k]) { turned = d; buzz(6); show(stops[k].id); turned = 0; } };
$('next').addEventListener('click', () => go(1)); $('prev').addEventListener('click', () => go(-1)); $('shut').addEventListener('click', () => card.close()); card.addEventListener('click', e => { if (e.target === card) card.close(); });

// In the hand, the card is a card: swipe it sideways to climb, or drag its grip down to put it away.
{ let a = null; const body = [card.querySelector('.bloom'), card.querySelector('.words')], lay = (x, y) => { for (const el of body) el.style.transform = x ? `translateX(${x}px) rotate(${x * .02}deg)` : ''; card.style.translate = y ? `0 ${y}px` : ''; };
  card.addEventListener('pointerdown', e => { if (!glass.matches || /** @type {Element} */(e.target).closest('a,button')) return; a = { x: e.clientX, y: e.clientY, down: e.target === $('grip'), dx: 0, dy: 0 }; card.setPointerCapture(e.pointerId); });
  card.addEventListener('pointermove', e => { if (!a) return; a.dx = e.clientX - a.x; a.dy = e.clientY - a.y; const edge = (a.dx > 0 && $('prev').disabled) || (a.dx < 0 && $('next').hidden); a.down ? lay(0, Math.max(0, a.dy)) : Math.abs(a.dx) > 8 && lay(a.dx * (edge ? .25 : 1), 0); });
  const up = e => { if (!a) return; const { dx, dy, down } = a; a = null; const ok = e.type === 'pointerup'; if (ok && down && (dy > 70 || Math.abs(dy) < 6)) card.close(); else if (ok && !down && Math.abs(dx) > 64) go(dx < 0 ? 1 : -1); else if (!calm && (dx || dy)) window.Amogh?.spring({ from: down ? Math.max(0, dy) : dx, to: 0, onUpdate: v => down ? lay(0, v) : lay(v, 0) }); if (!ok || calm || (down ? dy > 70 : Math.abs(dx) > 64)) lay(0, 0); };
  card.addEventListener('pointerup', up); card.addEventListener('pointercancel', up); card.addEventListener('close', () => lay(0, 0)); }
$('know').addEventListener('click', () => { store.known = [...new Set([...store.known, shown])]; card.close(); plan().catch(() => { }); });

// ---------- search ----------
const q = $('q'), hits = $('hits'); let found = [], on = -1, turnNo = 0;
async function look4() { const t = ++turnNo, word = q.value.trim(); let r = [], sad = ''; if (word) { const slow = setTimeout(() => { if (t === turnNo) hint('Looking'); }, 250); try { r = await ask('find', { q: word }); if (!r.length) sad = 'No leaf has that name. Try a simpler word.'; } catch { sad = 'The names did not arrive. Type again to retry.'; } clearTimeout(slow); } if (t !== turnNo) return; found = r; if (sad) { on = -1; hint(sad); return; } on = r.length ? 0 : -1; hits.replaceChildren(...r.map((h, i) => { const l = document.createElement('li'); l.role = 'option'; l.id = 'hit' + i; const c = document.createElement('canvas'); c.width = c.height = 56; const g = c.getContext('2d'); g.translate(28, 28); motif(g, h.subject, 25); const s = document.createElement('span'); s.textContent = h.name; l.append(c, s); if (h.via) { const v = document.createElement('small'); v.textContent = h.via; l.append(v); } l.addEventListener('pointerdown', e => { e.preventDefault(); choose(i); }); return l; })); mark(); }
function hint(text) { const l = document.createElement('li'); l.className = 'hint'; l.textContent = text; hits.replaceChildren(l); hits.hidden = false; }
function mark() { [...hits.children].forEach((l, i) => l.setAttribute('aria-selected', String(i === on))); hits.hidden = !found.length; q.setAttribute('aria-expanded', String(!!found.length)); q.setAttribute('aria-activedescendant', on >= 0 ? 'hit' + on : ''); }
function choose(i) { const h = found[i]; if (!h) return; names.set(h.id, h.name); q.value = ''; found = []; mark(); q.blur(); const [x, y] = tree.at(h.id); pluck(h.id, x, y); }
q.addEventListener('input', look4); q.addEventListener('blur', () => { hits.hidden = true; hero.classList.remove('typing'); }); q.addEventListener('focus', () => { hero.classList.add('typing'); if (found.length) hits.hidden = false; });
q.addEventListener('keydown', e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (found.length) { on = (on + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; mark(); } } else if (e.key === 'Escape') { q.value = ''; look4(); q.blur(); } });
$('find').addEventListener('submit', async e => { e.preventDefault(); if (!found.length && q.value.trim()) await look4(); choose(Math.max(0, on)); });

// ---------- walking the tree with keys ----------
let foot = null; const middle = () => ({ x: tree.box.x + tree.box.w / 2, y: tree.box.y + tree.box.h * .4, id: -1 });
T.addEventListener('focus', () => { if (T.matches(':focus-visible')) { foot ||= middle(); stand(); } }); T.addEventListener('blur', () => { foot = null; tree.lens.to = 0; label(-1); });
function stand() { const L = tree.lens; if (L.s < .05) { L.x = foot.x; L.y = foot.y; } L.tx = foot.x; L.ty = foot.y; L.to = 1; foot.id = tree.pick(foot.x, foot.y, 26); label(foot.id); place(foot.x, foot.y - 14); }
T.addEventListener('keydown', e => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], n = e.shiftKey ? 84 : 24;
  if (d) { e.preventDefault(); foot ||= middle(); for (let k = 1; k < 5; k++) { const x = Math.max(8, Math.min(W - 8, foot.x + d[0] * n * k)), y = Math.max(8, Math.min(H - 90, foot.y + d[1] * n * k)); if (tree.pick(x, y, 26) >= 0) { foot.x = x; foot.y = y; break; } } stand(); }
  else if (e.key === 'Enter' && foot && foot.id >= 0) { e.preventDefault(); e.stopPropagation(); pluck(foot.id, foot.x, foot.y); }
});

// ---------- the first visit: a hand shows the pull ----------
let guide = new URLSearchParams(location.search).has('first') && !location.hash ? 1 : 0; try { localStorage.setItem('skill-tree-been', '1'); } catch { }
if (guide) { history.replaceState(null, '', location.pathname); addEventListener('pointerdown', () => { guide = 0; }, { once: true, capture: true }); addEventListener('keydown', () => { guide = 0; }, { once: true }); }
/** Where the ghost hand is in its loop: pulls a ripe leaf a little way and lets go. */
function ghost(b) { const t = (tree.t - 2.6) % 3.4; if (tree.t < 2.6) return null; const k = t < .5 ? 0 : t < 1.5 ? (1 - Math.cos((t - .5) * Math.PI)) / 2 : 0, on = t >= .5 && t < 1.5; return { on, x: b.hx + (small ? 34 : 60) * k, y: b.hy + 44 * k, show: t < .5 ? t * 2 : t < 1.9 ? 1 : Math.max(0, 1 - (t - 1.9) * 3), sx: on ? b.x : b.hx + (t < .5 ? (1 - t * 2) * 60 : 0), sy: on ? b.y : b.hy + (t < .5 ? (1 - t * 2) * 60 : 0) }; }

// ---------- one clock for everything ----------
let pace = 16, late = 0, since = performance.now(); const full = new URLSearchParams(location.search).has('full'); if (full) Object.assign(window, { tree, vine }); // for the scripts in tools
/** Watches the clock. When frames keep coming late, everything is drawn with less detail, and at last the tree only moves when it is touched. */
function watch(ms, now) {
  if (full || document.hidden || ms > 1000 || now - since < 900) return; pace += (ms - pace) * .15; late = pace > 21 ? late + ms : Math.max(0, late - ms * 2); if (late < 800) return;
  const steps = pace > 60 ? 2 : 1; late = 0; pace = 16; since = now; for (let k = 0; k < steps; k++) if (goal >= 0) { if (vine.soft > .5) { vine.soft -= .25; resize(); } } else tree.lighter();
}
let last = 0, seen = true; new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; }).observe(hero);
function tick(now) {
  const ms = now - last, dt = Math.min(.034, ms / 1000 || .016); last = now; if (seen || goal >= 0) watch(ms, now);
  if (goal >= 0 || !route.hidden) { vine.step(dt); vine.draw(); if (calm) bead.x = bead.to; else for (let k = 0; k < 4; k++) { bead.v += ((bead.to - bead.x) * 260 - bead.v * 17) * dt / 4; bead.x += bead.v * dt / 4; } dial.style.setProperty('--at', Math.max(0, Math.min(1.02, bead.x)).toFixed(4)); }
  if (seen && goal < 0) { tree.step(dt); tree.draw(); paintStrings(dt); }
  requestAnimationFrame(tick);
}
function paintStrings(dt) {
  const d = strings.d; pen.setTransform(d, 0, 0, d, 0, 0); pen.clearRect(0, 0, W, H); const [ox, oy] = tree.off, near = tree.view.k;
  const gx = ox, gy = tree.S + oy; pen.save(); pen.translate(gx, gy); pen.scale(near, near); 
  const w = .0344 * tree.base.S, L = tree.stem; pen.fillStyle = INK; pen.beginPath(); pen.moveTo(-w, -2); pen.bezierCurveTo(-w, L * .5, -w * 1.3, L * .6, -w * 2.4, L + 30); pen.lineTo(w * 2.4, L + 30); pen.bezierCurveTo(w * 1.3, L * .6, w, L * .5, w, -2); if (tree.grow > .3) pen.fill();
  pen.drawImage(ground, -ground.w / 2, L - 40, ground.w, ground.h); pen.restore();
  const fade = Math.max(0, 1 - (near - 1) * 2.5); ripeBox.style.opacity = String(fade); ripeBox.style.pointerEvents = fade < .5 ? 'none' : ''; ripeBox.style.visibility = fade ? '' : 'hidden';
  pen.globalAlpha = fade * Math.max(0, Math.min(1, (tree.grow - 1.1) * 3)); pen.strokeStyle = INK; pen.lineWidth = 2;
  const lead = guide && drops.length ? drops[small ? 1 : 2] || drops[0] : null, g = lead && ghost(lead);
  for (const b of drops) {
    const [ax, ay] = tree.at(b.id); let tx = b.hx + (calm ? 0 : Math.sin(tree.t * 1.1 + b.ph) * 5), ty = b.hy, s = 60, c = 3.2; if (held && held.drop === b) { tx = held.x; ty = held.y; s = 420; c = 26; } else if (g && b === lead && g.on) { tx = g.x; ty = g.y; s = 160; c = 18; }
    if (calm) { b.x = tx; b.y = ty; } else for (let k = 0; k < 4; k++) { const h = dt / 4; b.vx += ((tx - b.x) * s - b.vx * c) * h; b.vy += ((ty - b.y) * s - b.vy * c) * h; b.x += b.vx * h; b.y += b.vy * h; }
    if (fade > 0) { pen.beginPath(); pen.moveTo(ax, ay); pen.quadraticCurveTo(ax + (b.x - ax) * .2, (ay + b.y) / 2 + 10, b.x, b.y - b.R * .9); pen.stroke(); }
    const a = Math.atan2(b.x - ax, Math.max(40, b.y - ay)) * -.35; b.el.style.transform = `translate(${b.x - b.R}px,${b.y - b.R}px) rotate(${a}rad) scale(${Math.max(0, Math.min(1, (tree.grow - 1) * 2.4))})`;
  }
  pen.globalAlpha = 1; hand.style.opacity = g ? String(g.show) : '0'; if (g) hand.style.transform = `translate(${g.sx + 4}px,${g.sy + 6}px) scale(${g.on ? .9 : 1})`;
  const eye = `${ox} ${oy} ${tree.S}`; if (eye !== lastEye) for (const el of limbEls) { el.style.transform = `translate(${el.wx * tree.S + ox}px,${-el.wy * tree.S + oy}px) translate(-50%,-50%)`; }
  lastEye = eye; if (foot && foot.id >= 0) { pen.strokeStyle = INK; pen.lineWidth = 3; pen.beginPath(); pen.arc(foot.x, foot.y, 19, 0, 7); pen.stroke(); }
  if (held && (!held.drop || (held.drop === NAME && held.far > 6))) { const [x, y] = tree.at(held.id); place(x, y - 8); pen.fillStyle = SUBJECTS[world.subject[held.id]][1]; pen.save(); pen.translate(x, y); pen.shadowColor = CLOTH; pen.shadowBlur = 6; motif(pen, world.subject[held.id], 17); pen.restore(); }
}
let slowFit = 0; addEventListener('resize', () => { if (page.classList.contains('hand') && document.activeElement === q) return; clearTimeout(slowFit); slowFit = setTimeout(fit, 60); }); document.fonts.ready.then(fit); fit(); requestAnimationFrame(tick); page.classList.add('on'); boot.classList.add('gone'); setTimeout(() => boot.remove(), 600); open();
