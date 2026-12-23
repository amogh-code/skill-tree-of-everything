// @ts-check
/**
 * Exact minimum s-t cut, written for this project.
 *
 * Highest-label push-relabel with the gap heuristic and periodic global
 * relabelling. Capacities are whole numbers held in doubles, so every result is
 * exact as long as the total stays below 2^53.
 *
 * Only the first phase is run: that is enough to know the cut, and the cut is
 * all the planner needs.
 */
export class MinCut {
  /** @param {number} n number of nodes, source and sink included */
  constructor(n) {
    this.n = n;
    this.head = new Int32Array(n).fill(-1);
    this.next = new Int32Array(64);
    this.to = new Int32Array(64);
    this.cap = new Float64Array(64);
    this.m = 0;
  }

  /** Adds an arc u->v with capacity `c` and a reverse arc with capacity `r`. */
  arc(u, v, c, r = 0) {
    if (this.m + 2 > this.to.length) this.#grow();
    const e = this.m;
    this.to[e] = v; this.cap[e] = c; this.next[e] = this.head[u]; this.head[u] = e;
    this.to[e + 1] = u; this.cap[e + 1] = r; this.next[e + 1] = this.head[v]; this.head[v] = e + 1;
    this.m += 2;
    return e;
  }

  #grow() {
    const size = this.to.length * 2;
    const next = new Int32Array(size); next.set(this.next); this.next = next;
    const to = new Int32Array(size); to.set(this.to); this.to = to;
    const cap = new Float64Array(size); cap.set(this.cap); this.cap = cap;
  }

  /**
   * Runs the solver. Afterwards `sinkSide(v)` tells which nodes can still reach
   * the sink, which gives the largest source side among all minimum cuts.
   * @returns {number} value of the minimum cut
   */
  run(s, t) {
    const { n, head, next, to, cap } = this;
    const height = new Int32Array(n);
    const excess = new Float64Array(n);
    const cur = Int32Array.from(head);
    const count = new Int32Array(2 * n + 1);
    // Buckets of active nodes by height, as singly linked lists.
    const bucket = new Int32Array(2 * n + 1).fill(-1);
    const link = new Int32Array(n);
    const queue = new Int32Array(n);
    let highest = 0;

    const activate = (v) => {
      if (v === s || v === t) return;
      const h = height[v];
      if (h >= n) return; // cannot reach the sink any more: irrelevant for the cut
      link[v] = bucket[h]; bucket[h] = v;
      if (h > highest) highest = h;
    };

    const globalRelabel = () => {
      height.fill(n); count.fill(0); bucket.fill(-1); highest = 0;
      height[t] = 0;
      let qh = 0, qt = 0; queue[qt++] = t;
      while (qh < qt) {
        const v = queue[qh++];
        for (let e = head[v]; e !== -1; e = next[e]) {
          const u = to[e];
          if (height[u] === n && u !== s && cap[e ^ 1] > 0) { height[u] = height[v] + 1; queue[qt++] = u; }
        }
      }
      for (let v = 0; v < n; v++) { count[height[v]]++; cur[v] = head[v]; }
      for (let v = 0; v < n; v++) if (excess[v] > 0) activate(v);
    };

    for (let e = head[s]; e !== -1; e = next[e]) {
      const c = cap[e];
      if (c > 0) { const v = to[e]; cap[e] = 0; cap[e ^ 1] += c; excess[v] += c; excess[s] -= c; }
    }
    globalRelabel();

    let work = 0;
    const budget = 6 * n + this.m;
    while (highest >= 0) {
      const v = bucket[highest];
      if (v === -1) { highest--; continue; }
      bucket[highest] = link[v];
      if (height[v] !== highest || excess[v] <= 0) continue;
      // Discharge v.
      while (excess[v] > 0 && height[v] < n) {
        let e = cur[v];
        while (e !== -1) {
          const u = to[e];
          if (cap[e] > 0 && height[v] === height[u] + 1) {
            const d = Math.min(excess[v], cap[e]);
            cap[e] -= d; cap[e ^ 1] += d; excess[v] -= d;
            const was = excess[u]; excess[u] += d;
            if (was === 0) activate(u);
            if (excess[v] === 0) break;
          }
          e = next[e];
        }
        cur[v] = e;
        if (e !== -1) break;
        // Relabel.
        const old = height[v];
        let best = n;
        for (let a = head[v]; a !== -1; a = next[a]) {
          if (cap[a] > 0 && height[to[a]] + 1 < best) best = height[to[a]] + 1;
          work++;
        }
        count[old]--;
        if (count[old] === 0 && old < n) {
          // Gap: nothing at this height, so everything above is cut off from t.
          for (let u = 0; u < n; u++) {
            if (u !== s && height[u] > old && height[u] < n) { count[height[u]]--; height[u] = n; count[n]++; }
          }
          best = n;
        }
        height[v] = best; count[best]++; cur[v] = head[v];
      }
      if (excess[v] > 0) activate(v);
      if (work > budget) { work = 0; globalRelabel(); }
    }

    // Which nodes still reach the sink?
    const reach = new Uint8Array(n);
    let qh = 0, qt = 0; queue[qt++] = t; reach[t] = 1;
    while (qh < qt) {
      const v = queue[qh++];
      for (let e = head[v]; e !== -1; e = next[e]) {
        const u = to[e];
        if (!reach[u] && cap[e ^ 1] > 0) { reach[u] = 1; queue[qt++] = u; }
      }
    }
    this.reach = reach;
    return excess[t];
  }

  /** True when v is on the sink side of the (source-maximal) minimum cut. */
  sinkSide(v) { return this.reach[v] === 1; }
}
