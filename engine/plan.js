// @ts-check
/**
 * The route planner.
 *
 * Picture someone who keeps asking "but why?". They start at the goal and walk to one of
 * the ideas it leans on, then to one of the ideas that leans on, and so on. The more an
 * idea is leaned on, the likelier the step. After each step they are satisfied with
 * probability 1 - CURIOUS, and stop.
 *
 * Every time such a walk goes from something you learned to something you did not, you are
 * stuck. For a set S of ideas to learn we count minutes(S), and stuck(S), the expected
 * number of those moments. The planner minimises
 *
 *     minutes(S)  +  L x stuck(S)
 *
 * For one L that is a minimum cut, so the answer is exact and not a guess. Raising L only
 * ever adds ideas (the best sets are nested), so all of them together give one single
 * order in which ideas join the route: for each level of understanding, the least time.
 * A time budget is then just a cut-off point in that order.
 */
import { MinCut } from './mincut.js';

export const CURIOUS = 0.7;
const FINE = 1e7;  // stuck moments are counted in whole ten-millionths, so sums are exact
const FAR = 2e-5;  // walks rarer than this are not followed any further

/**
 * How often a curious walk from the goals visits each idea (a local "push" of visits).
 * @returns {{ids:number[], visits:number[]}} goals first
 */
export function wander(g, goals, known, limit = 4000) {
  const at = new Map(), ids = [], visits = [], owed = [];
  const slot = i => { let k = at.get(i); if (k === undefined) { k = ids.length; at.set(i, k); ids.push(i); visits.push(0); owed.push(0); } return k; };
  for (const i of goals) owed[slot(i)] = 1;
  const queue = [...ids.keys()], waiting = new Set(queue);
  for (let q = 0; q < queue.length; q++) {
    const k = queue[q], r = owed[k]; waiting.delete(k); owed[k] = 0; visits[k] += r;
    const a = g.off[ids[k]], b = g.off[ids[k] + 1]; let sum = 0; for (let e = a; e < b; e++) sum += g.strength[e];
    const each = r * CURIOUS / Math.max(sum, 255);
    for (let e = a; e < b; e++) {
      if (known(g.need[e]) || (ids.length >= limit && !at.has(g.need[e]))) continue;
      const j = slot(g.need[e]); owed[j] += each * g.strength[e];
      if (owed[j] > FAR && !waiting.has(j)) { waiting.add(j); queue.push(j); }
    }
  }
  for (let k = 0; k < ids.length; k++) visits[k] += owed[k];
  return { ids, visits };
}

/**
 * @param {{off:Uint32Array, need:Uint32Array, strength:Uint8Array}} g
 * @param {Uint8Array} cost minutes of every idea, in eighths
 * @param {number[]} goals
 * @param {(i:number)=>boolean} [known] ideas that cost nothing because they are known
 */
export function plan(g, cost, goals, known = () => false) {
  goals = [...new Set(goals)];
  const { ids, visits } = wander(g, goals, known), roots = goals.length;
  const at = new Map(ids.map((i, k) => [i, k]));
  const n = ids.length, c = Float64Array.from(ids, i => cost[i]);
  const from = [], to = [], gap = [], lean = [];
  for (let a = 0; a < n; a++) {
    let sum = 0; for (let e = g.off[ids[a]]; e < g.off[ids[a] + 1]; e++) sum += g.strength[e];
    for (let e = g.off[ids[a]]; e < g.off[ids[a] + 1]; e++) {
      const b = at.get(g.need[e]); if (b === undefined) continue;
      from.push(a); to.push(b); lean.push(g.strength[e] / 255);
      gap.push(Math.max(1, Math.round(FINE * visits[a] * CURIOUS * g.strength[e] / Math.max(sum, 255))));
    }
  }
  const m = from.length;
  // Arcs in both directions, for walking.
  const list = (key) => { const o = new Int32Array(n + 1); for (let e = 0; e < m; e++) o[key[e] + 1]++; for (let i = 0; i < n; i++) o[i + 1] += o[i]; const at = o.slice(), l = new Int32Array(m); for (let e = 0; e < m; e++) l[at[key[e]]++] = e; return { o, l }; };
  const out = list(from), into = list(to);

  // level[v]: the first step whose set holds v. Steps are found by divide and conquer.
  const inLo = new Uint8Array(n), slot = new Int32Array(n).fill(-1);
  const steps = []; // {price:[p,q], add:number[]}
  /** Splits: ideas in `lo` are certainly in, `mid` are open, all others are out. */
  const split = (mid) => {
    if (!mid.length) return;
    let dC = 0, dG = 0; // C(hi)-C(lo), G(lo)-G(hi)
    mid.forEach((v, k) => { slot[v] = k; });
    for (const v of mid) {
      dC += c[v];
      for (let k = into.o[v]; k < into.o[v + 1]; k++) { const e = into.l[k]; if (inLo[from[e]]) dG += gap[e]; }
      for (let k = out.o[v]; k < out.o[v + 1]; k++) { const e = out.l[k]; if (!inLo[to[e]] && slot[to[e]] < 0) dG -= gap[e]; }
    }
    let part = null;
    if (dG > 0 && mid.length > 1) {
      const p = dC, q = dG, s = mid.length, t = s + 1, net = new MinCut(s + 2);
      for (let k = 0; k < s; k++) {
        const v = mid[k]; let pull = 0, push = q * c[v];
        for (let a = into.o[v]; a < into.o[v + 1]; a++) { const e = into.l[a]; if (inLo[from[e]]) pull += p * gap[e]; }
        for (let a = out.o[v]; a < out.o[v + 1]; a++) { const e = out.l[a], b = to[e]; if (slot[b] >= 0) net.arc(k, slot[b], p * gap[e]); else if (!inLo[b]) push += p * gap[e]; }
        const both = Math.min(pull, push); // the shared part never changes which side wins
        if (pull > both) net.arc(s, k, pull - both); if (push > both) net.arc(k, t, push - both);
      }
      net.run(s, t);
      const take = [], rest = [];
      for (let k = 0; k < s; k++) (net.sinkSide(k) ? rest : take).push(mid[k]);
      if (take.length && rest.length && better(take, p, q)) part = [take, rest];
    }
    for (const v of mid) slot[v] = -1;
    if (!part) { steps.push({ price: dG > 0 ? dC / 8 / dG * FINE : Infinity, add: mid }); for (const v of mid) inLo[v] = 1; return; }
    const [take, rest] = part;
    // `rest` counts as out while the lower half is solved, and `take` as in for the upper half.
    split(take); split(rest);
  };
  /** Is lo+take strictly better than lo at price p/q? (Both ends tie by construction.) */
  const better = (take, p, q) => {
    let dc = 0, dg = 0; const T = new Set(take);
    for (const v of take) {
      dc += c[v];
      for (let k = into.o[v]; k < into.o[v + 1]; k++) if (inLo[from[into.l[k]]]) dg += gap[into.l[k]];
      for (let k = out.o[v]; k < out.o[v + 1]; k++) { const b = to[out.l[k]]; if (!inLo[b] && !T.has(b)) dg -= gap[out.l[k]]; }
    }
    return q * dc - p * dg < 0;
  };
  for (let v = 0; v < roots; v++) inLo[v] = 1;
  const mid = []; for (let v = roots; v < n; v++) mid.push(v);
  split(mid);

  // One joining order. Inside a step the best value for its minutes joins first.
  const join = [], solid = [], joined = new Uint8Array(n); let minutes = 0, gaps = 0;
  const enter = v => {
    joined[v] = 1; minutes += c[v];
    for (let k = into.o[v]; k < into.o[v + 1]; k++) if (joined[from[into.l[k]]]) gaps -= gap[into.l[k]];
    for (let k = out.o[v]; k < out.o[v + 1]; k++) if (!joined[to[out.l[k]]]) gaps += gap[out.l[k]];
  };
  for (let v = 0; v < roots; v++) enter(v);
  const none = gaps, stops = []; solid.push(none ? 0 : 1);
  const mark = (price) => stops.push({ count: join.length, minutes: minutes / 8, solid: none ? 1 - gaps / none : 1, price });
  mark(0);
  for (const { price, add } of steps) {
    const gain = new Map(add.map(v => { let w = 0; for (let k = into.o[v]; k < into.o[v + 1]; k++) if (joined[from[into.l[k]]]) w += gap[into.l[k]]; return [v, w]; }));
    while (gain.size) {
      let best = -1, top = -1; for (const [v, w] of gain) { const r = w / c[v]; if (r > top) { top = r; best = v; } }
      gain.delete(best); enter(best); join.push(best); solid.push(1 - gaps / none);
      for (let k = out.o[best]; k < out.o[best + 1]; k++) { const b = to[out.l[k]]; if (gain.has(b)) gain.set(b, gain.get(b) + gap[out.l[k]]); }
    }
    mark(price);
  }
  let sum = 0; for (let v = 0; v < roots; v++) sum += c[v];
  const clock = [sum / 8]; for (const v of join) { sum += c[v]; clock.push(sum / 8); }
  return { ids, roots, from, to, lean, gap, cost: c, join, clock, solid, stops };
}

/** How many ideas join within a budget of minutes. */
export function within(p, minutes) {
  let lo = 0, hi = p.join.length;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (p.clock[m] <= minutes) lo = m; else hi = m - 1; }
  return lo;
}
