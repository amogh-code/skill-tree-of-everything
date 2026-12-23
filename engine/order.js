// @ts-check
/**
 * In what order to learn a set of ideas: nothing before what it needs, and each thing as
 * soon as possible after what it needs, so that it is still fresh. We minimise the total
 * waiting time (minutes between learning something and using it, times how much it is
 * leaned on). That is scheduling with precedence, which is NP-hard, so this is a good
 * start improved by moving ideas until no single move helps.
 *
 * @param {number} n @param {number[][]} needs needs[i] = [[j, strength], ...]
 * @param {ArrayLike<number>} time
 * @returns {number[]}
 */
export function order(n, needs, time) {
  const w = new Float64Array(n), users = Array.from({ length: n }, () => []);
  for (let i = 0; i < n; i++) for (const [j, s] of needs[i]) { w[i] += s; w[j] -= s; users[j].push(i); }
  let best = null, low = Infinity;
  for (const seed of starts(n, needs, users, time)) {
    const o = improve(seed, needs, users, w, time), v = waiting(o, needs, time);
    if (v < low - 1e-9) { low = v; best = o; }
  }
  return best || [];
}

/** Total waiting time of an order. */
export function waiting(o, needs, time) {
  const end = new Float64Array(time.length); let t = 0, sum = 0;
  for (const i of o) { for (const [j, s] of needs[i]) sum += s * (t - end[j]); t += time[i]; end[i] = t; }
  return sum;
}

function* starts(n, needs, users, time) {
  // Finish one thing with everything below it, then the next.
  for (const flip of [1, -1]) {
    const seen = new Uint8Array(n), o = [];
    const tops = [...Array(n).keys()].filter(i => !users[i].length);
    const walk = (i) => {
      const stack = [[i, 0]]; seen[i] = 1; const kids = new Map();
      while (stack.length) {
        const f = stack[stack.length - 1], v = f[0];
        if (!kids.has(v)) kids.set(v, needs[v].slice().sort((a, b) => flip * (a[1] - b[1])));
        const k = kids.get(v);
        if (f[1] < k.length) { const j = k[f[1]++][0]; if (!seen[j]) { seen[j] = 1; stack.push([j, 0]); } } else { o.push(v); stack.pop(); }
      }
    };
    tops.forEach(walk); yield o;
  }
  // Always take the ready idea that uses the freshest knowledge.
  const left = needs.map(a => a.length), end = new Float64Array(n), ready = []; let t = 0; const o = [];
  for (let i = 0; i < n; i++) if (!left[i]) ready.push(i);
  while (ready.length) {
    let b = 0, bs = -Infinity;
    ready.forEach((i, k) => { let s = 0; for (const [j, q] of needs[i]) s += q / (1 + t - end[j]); for (const u of users[i]) if (left[u] === 1) s += .02; s -= time[i] * 1e-4; if (s > bs) { bs = s; b = k; } });
    const i = ready.splice(b, 1)[0]; o.push(i); t += time[i]; end[i] = t;
    for (const u of users[i]) if (!--left[u]) ready.push(u);
  }
  yield o;
}

/** Moves a run of 1 to 8 ideas past its neighbours while that shortens the waiting. */
function improve(o, needs, users, w, time) {
  const n = o.length; if (n < 3) return o;
  o = o.slice(); const pos = new Int32Array(n); o.forEach((v, k) => { pos[v] = k; });
  const rounds = n > 400 ? 3 : 40, reach = n > 400 ? 60 : n;
  for (let r = 0; r < rounds; r++) {
    let moved = false;
    for (let len = 1; len <= 8 && len < n; len++) for (let a = 0; a + len <= n; a++) {
      // Run [a, a+len). w x time decides: moving run R after block B changes the sum by W(R)T(B) - W(B)T(R).
      let W = 0, T = 0, right = n, left = -1;
      for (let k = a; k < a + len; k++) {
        const v = o[k]; W += w[v]; T += time[v];
        for (const u of users[v]) if (pos[u] >= a + len && pos[u] < right) right = pos[u];
        for (const [j] of needs[v]) if (pos[j] < a && pos[j] > left) left = pos[j];
      }
      let bw = 0, bt = 0, gain = -1e-7, to = -1;
      for (let k = a + len; k < Math.min(right, a + len + reach); k++) { bw += w[o[k]]; bt += time[o[k]]; const d = W * bt - bw * T; if (d < gain) { gain = d; to = k + 1; } }
      bw = bt = 0;
      for (let k = a - 1; k > Math.max(left, a - 1 - reach); k--) { bw += w[o[k]]; bt += time[o[k]]; const d = bw * T - W * bt; if (d < gain) { gain = d; to = k; } }
      if (to < 0) continue;
      const run = o.splice(a, len); o.splice(to > a ? to - len : to, 0, ...run);
      for (let k = Math.min(a, to); k < Math.max(a + len, to); k++) pos[o[k]] = k;
      moved = true;
    }
    if (!moved) break;
  }
  return o;
}

/**
 * Two ideas can lean on each other. Inside one route the stronger lean wins: links go in
 * from strongest to weakest, and one that would close a loop is left out.
 * @param {number} n @param {[number, number, number][]} links [idea, what it needs, strength]
 * @returns {number[][][]} needs, as `order` wants them
 */
export function untangle(n, links) {
  const needs = Array.from({ length: n }, () => []);
  const mark = new Int32Array(n).fill(-1);
  [...links].sort((a, b) => b[2] - a[2]).forEach(([i, j, s], tick) => {
    const stack = [j]; mark[j] = tick; // can j already reach i?
    while (stack.length) for (const [k] of needs[stack.pop()]) { if (k === i) return; if (mark[k] !== tick) { mark[k] = tick; stack.push(k); } }
    if (i !== j) needs[i].push([j, s]);
  });
  return needs;
}
