// @ts-check
import { plan, within } from './plan.js';
import { order, untangle } from './order.js';

/** Plans once for a goal; `cut(minutes)` then gives the route for any time budget. */
export class Route {
  constructor(graph, cost, goal, known = () => false) {
    this.goal = goal;
    this.p = plan(graph, cost, [goal], known);
    this.cache = new Map();
  }
  /** The least time worth offering and the most: past that, the walks are too thin to say anything. */
  get longest() { const c = this.p.clock; return c[Math.min(c.length - 1, 160)]; }
  cut(minutes) {
    const { p } = this, k = Math.min(within(p, minutes), 160);
    let r = this.cache.get(k); if (r) return r;
    const set = [0, ...p.join.slice(0, k)], at = new Map(set.map((v, q) => [v, q])), links = [];
    p.from.forEach((f, e) => { const a = at.get(f), b = at.get(p.to[e]); if (a !== undefined && b > 0) links.push([a, b, p.lean[e]]); });
    const needs = untangle(set.length, links), time = set.map(v => p.cost[v] / 8);
    for (let v = 1; v < set.length; v++) if (!needs[0].some(q => q[0] === v)) needs[0].push([v, .02]); // the goal comes last
    const o = order(set.length, needs, time);
    r = {
      minutes: p.clock[k], solid: p.solid[k],
      stops: o.map(q => ({ id: p.ids[set[q]], minutes: time[q], needs: needs[q].filter(a => a[1] > .021 || q).map(([j, s]) => [p.ids[set[j]], s]) })),
    };
    this.cache.set(k, r); return r;
  }
}
