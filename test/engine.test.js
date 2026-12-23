import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import zlib from 'node:zlib';
import { MinCut } from '../engine/mincut.js'; import { plan, within, wander, CURIOUS } from '../engine/plan.js'; import { order, untangle, waiting } from '../engine/order.js';
import { readTree, readLinks } from '../engine/graph.js'; import { Route } from '../engine/route.js'; import { Search } from '../engine/search.js'; import { Ask } from '../engine/ask.js'; import { SUBJECTS } from '../app/motifs.js';

let seed = 7; const rnd = () => ((seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0) >>> 0) / 2 ** 32; const int = n => Math.floor(rnd() * n);

test('minimum cut equals brute force on 600 random networks', () => {
  for (let r = 0; r < 600; r++) {
    const n = 2 + int(8), arcs = []; for (let k = int(n * 4); k-- > 0;) { const u = int(n), v = int(n); if (u !== v) arcs.push([u, v, int(12), int(3) ? 0 : int(9)]); }
    const net = new MinCut(n); arcs.forEach(a => net.arc(...a)); const got = net.run(0, 1);
    const value = side => arcs.reduce((s, [u, v, c, d]) => s + (side(u) && !side(v) ? c : 0) + (side(v) && !side(u) ? d : 0), 0);
    let best = Infinity; for (let m = 0; m < 1 << n; m++) if (m & 1 && !(m & 2)) best = Math.min(best, value(v => m >> v & 1));
    assert.equal(got, best); assert.equal(value(v => !net.sinkSide(v)), best);
  }
});

const small = n => {
  const off = [0], need = [], strength = [];
  for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) if (i !== j && rnd() < .3) { need.push(j); strength.push(20 + int(236)); } off.push(need.length); }
  return { off: Uint32Array.from(off), need: Uint32Array.from(need), strength: Uint8Array.from(strength) };
};

test('every plan is the true optimum: all subsets checked on 250 random graphs', () => {
  let checked = 0;
  for (let r = 0; r < 250; r++) {
    const n = 3 + int(8), g = small(n), cost = Uint8Array.from({ length: n }, () => 8 + int(100)), p = plan(g, cost, [0]), m = p.ids.length;
    const value = (inS, L) => { let c = 0, k = 0; for (let v = 0; v < m; v++) if (inS(v)) c += p.cost[v] / 8; for (let e = 0; e < p.from.length; e++) if (inS(p.from[e]) && !inS(p.to[e])) k += p.gap[e] / 1e7; return c + L * k; };
    const prices = p.stops.map(s => s.price).filter(Number.isFinite);
    for (let k = 1; k < prices.length; k++) assert.ok(prices[k] >= prices[k - 1] - 1e-9, 'prices rise');
    for (let k = 0; k < p.stops.length; k++) {
      const a = p.stops[k].price, b = p.stops[k + 1]?.price ?? a * 2 + 1; if (!Number.isFinite(b) || !Number.isFinite(a)) continue; const L = (a + b) / 2;
      const S = new Set([0, ...p.join.slice(0, p.stops[k].count)]), mine = value(v => S.has(v), L); let best = Infinity;
      for (let q = 1; q < 1 << m; q += 2) best = Math.min(best, value(v => q >> v & 1, L));
      assert.ok(mine <= best + 1e-6, `${mine} vs ${best}`); checked++;
    }
  }
  assert.ok(checked > 800);
});

test('visits agree with really walking around', () => {
  const g = small(8), { ids, visits } = wander(g, [0], () => false), count = new Float64Array(8), N = 400000;
  for (let r = 0; r < N; r++) { let v = 0; for (;;) { count[v]++; const a = g.off[v], b = g.off[v + 1]; let sum = 0; for (let e = a; e < b; e++) sum += g.strength[e]; let x = rnd() * Math.max(sum, 255) / CURIOUS, to = -1; for (let e = a; e < b; e++) { x -= g.strength[e]; if (x < 0) { to = g.need[e]; break; } } if (to < 0) break; v = to; } }
  ids.forEach((i, k) => assert.ok(Math.abs(count[i] / N - visits[k]) < .01));
});

test('study order: never before what it needs, and close to the best of all orders', () => {
  let ratio = 0, exact = 0; const rounds = 150;
  for (let r = 0; r < rounds; r++) {
    const n = 3 + int(5), time = Array.from({ length: n }, () => 5 + int(14)), needs = Array.from({ length: n }, (_, i) => Array.from({ length: i }, (_, j) => [j, .2 + rnd() * .8]).filter(() => rnd() < .45));
    const o = order(n, needs, time), pos = []; o.forEach((v, k) => { pos[v] = k; }); assert.equal(o.length, n);
    needs.forEach((l, i) => l.forEach(([j]) => assert.ok(pos[j] < pos[i])));
    let best = Infinity; const go = (done, left) => { if (!left.length) { best = Math.min(best, waiting(done, needs, time)); return; } for (const v of left) if (needs[v].every(([j]) => done.includes(j))) go([...done, v], left.filter(x => x !== v)); }; go([], [...Array(n).keys()]);
    const got = waiting(o, needs, time); if (got < best + 1e-6) exact++; ratio += best ? got / best : 1;
  }
  assert.ok(exact / rounds > .95, `${exact}/${rounds}`); assert.ok(ratio / rounds < 1.01);
});

test('two-way links are untangled', () => {
  for (let r = 0; r < 200; r++) { const n = 6, links = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && rnd() < .5) links.push([i, j, rnd()]); assert.equal(order(n, untangle(n, links), Array(n).fill(1)).length, n); }
});

const read = f => { const b = zlib.gunzipSync(fs.readFileSync(new URL('../data/' + f, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const tree = readTree(read('tree.bin')), links = readLinks(read('links.bin'), tree.n, tree.links), names = new TextDecoder().decode(read('names.bin')).split('\n').map(l => l.split('\t'));
const id = new Map(names.map((r, i) => [r[0], i]));

test('the real data is sound', () => {
  assert.equal(tree.n, 115000); assert.equal(names.length, tree.n); assert.equal(links.off[tree.n], tree.links);
  for (let e = 0; e < tree.links; e++) if (links.need[e] >= tree.n) assert.fail('link out of range');
  for (let i = 0; i < tree.all; i++) { let v = i, k = 0; while (v >= 0 && k++ < 400) v = tree.parent[v]; assert.ok(k < 400, 'the tree has no loops'); if (i > 3000) i += 97; }
});

test('real routes hold what a teacher would expect', () => {
  const holds = (goal, hours, ...must) => { const t = performance.now(), r = new Route(links, tree.eighths, id.get(goal)), c = r.cut(hours * 60), got = c.stops.map(s => names[s.id][0]); assert.ok(performance.now() - t < 1500); assert.equal(got.at(-1), goal); assert.ok(c.minutes <= hours * 60); for (const m of must) assert.ok(got.includes(m), `${goal} without ${m}: ${got}`); };
  holds('General relativity', 3, 'Special relativity', 'Spacetime', 'Gravity'); holds('Calculus', 3, 'Derivative', 'Integral', 'Slope'); holds('DNA', 3, 'Nucleotide', 'Protein'); holds('Machine learning', 3, 'Statistics', 'Algorithm'); holds('Quantum mechanics', 3, 'Atom', 'Wave'); holds('Inflation', 3, 'Money', 'Interest rate'); holds('Photosynthesis', 3, 'Plant', 'Oxygen');
});

test('300 random goals: more time never removes an idea, and it never overruns', () => {
  for (let r = 0; r < 300; r++) { const route = new Route(links, tree.eighths, int(tree.n)); let last = new Set(); for (const m of [30, 60, 180, 420]) { const c = route.cut(m), now = new Set(c.stops.map(s => s.id)); for (const v of last) assert.ok(now.has(v)); assert.ok(c.minutes <= Math.max(m, c.stops.at(-1).minutes)); last = now; } }
});

test('search finds names, other names and typos', () => {
  const s = new Search(names), top = q => names[s.find(q)[0]?.id]?.[0];
  assert.equal(top('black hole'), 'Black hole'); assert.equal(top('quantm mechanics'), 'Quantum mechanics'); assert.equal(top('photosynthsis'), 'Photosynthesis'); assert.equal(top('genral relativ'), 'General relativity'); assert.equal(top('WW2'), 'World War II'); assert.equal(top('calcul'), 'Calculus');
  const t = performance.now(); for (const q of ['a', 'th', 'neur', 'zzzzqq', 'general theory of relativity']) s.find(q); assert.ok(performance.now() - t < 1500);
});

test('every idea leads to The Ask: its own page, a firm root, or a shelf', () => {
  const un = f => { const b = zlib.gunzipSync(fs.readFileSync(new URL('../data/' + f, import.meta.url))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const t = readTree(un('tree.bin')), l = readLinks(un('links.bin'), t.n, t.links), names = new TextDecoder().decode(un('names.bin')).split('\n').map(x => x.split('\t')[0]), at = n => names.indexOf(n);
  const data = JSON.parse(fs.readFileSync(new URL('../data/ask.json', import.meta.url), 'utf8')), lib = new Ask(data, l, t.subject), all = data.ideas.flat();
  assert.equal(new Set(all).size, all.length, 'no idea has two pages'); assert.ok(all.every(i => i >= 0 && i < t.n));
  assert.deepEqual(lib.find(at('Momentum')), { url: 'https://www.theask.club/nalanda/momentum-as-quantity-of-motion', at: at('Momentum'), shelf: '' });
  assert.equal(names[lib.find(at('Black hole')).at], 'Mass'); assert.ok(!lib.page.has(at('Flywheel')), 'the machine is not the business idea');
  const count = { own: 0, root: 0, shelf: 0, home: 0 };
  for (let i = 0; i < t.n; i++) { const r = lib.find(i); assert.match(r.url, /^https:\/\/www\.theask\.club\/nalanda(\/(domain\/)?[a-z0-9-]+)?$/); count[r.at === i ? 'own' : r.at >= 0 ? 'root' : r.shelf ? 'shelf' : 'home']++; }
  console.log(count); assert.ok(count.own > 900 && count.root > 30000);
  SUBJECTS.forEach(([n], s) => { const i = t.subject.findIndex((x, k) => x === s && lib.find(k).at < 0), want = { Maths: 'mathematics', Mind: 'psychology', Economics: 'economics', Philosophy: 'philosophy', Physics: 'physics' }[n]; if (want) assert.equal(lib.find(i).shelf, want); });
});
