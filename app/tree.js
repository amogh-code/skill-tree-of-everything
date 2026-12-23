// @ts-check
/** The tree itself: 115,000 printed leaves on branches that bend when you pull. */
import { sheet, SUBJECTS, INK, COLS, CELL } from './motifs.js';

const BEND = `
uniform vec4 uV;      // scale, offset x, offset y (from the top left, in px), sway
uniform vec2 uR;      // size of the canvas in px
uniform float uT, uGrow;
uniform vec4 uG;      // where the tree is held, how far around it follows, -
uniform vec2 uD;      // how far it is pulled
uniform vec4 uL;      // lens: x, y, radius, strength
vec2 bend(vec2 w, out float big) {
  vec2 p = vec2(w.x * uV.x + uV.y, -w.y * uV.x + uV.z);
  float up = max(w.y + .7, 0.);
  p += uV.w * up * vec2(sin(uT * .9 + w.x * 2.6 + w.y * 1.7), .35 * sin(uT * 1.3 + w.x * 3.1));
  vec2 d = p - uG.xy; p += uD * exp(-dot(d, d) / (uG.z * uG.z)) * smoothstep(0., .25, w.y + 1.);
  d = p - uL.xy; float r = length(d) / uL.z; big = 1.;
  if (r < 1. && uL.w > 0.) { float k = uL.w, q = (k + 1.) / (k * r + 1.); p = uL.xy + d * q; big = mix(q * sqrt(q), 1., r * r); }
  return p;
}
vec4 clip(vec2 p) { return vec4(p.x / uR.x * 2. - 1., 1. - p.y / uR.y * 2., 0., 1.); }`;

const LEAF_V = `#version 300 es
precision highp float; in vec2 aP; in vec2 aS; uniform float uDpr, uSize; flat out float vS; flat out float vA; out float vPx;${BEND}
void main() { float b; vec2 p = bend(aP, b); gl_Position = clip(p); float s = floor(aS.y); vS = s; vA = fract(aS.y) * 6.283;
  float g = clamp((uGrow - (.35 + length(aP - vec2(0., -.6)) * .4)) * 6., 0., 1.); g *= 1. + .5 * sin(g * 3.1416);
  gl_PointSize = max(aS.x * uSize * b * g, .0) * uDpr; vPx = gl_PointSize; }`;
const LEAF_F = `#version 300 es
precision mediump float; flat in float vS; flat in float vA; in float vPx; uniform sampler2D uTex; uniform vec3 uC[17]; out vec4 o;
void main() { vec2 q = gl_PointCoord - .5; int s = int(vS + .5); vec4 flatc = vec4(uC[s], 1.) * smoothstep(.5, .38, length(q));
  float c = cos(vA), n = sin(vA); vec2 r = mat2(c, n, -n, c) * q; vec2 cell = vec2(float(s % ${COLS}), float(s / ${COLS}));
  vec4 t = texture(uTex, (cell + clamp(r * .92 + .5, .02, .98)) / vec2(${COLS}., 8.)); o = mix(flatc, t, smoothstep(5., 9., vPx)); o *= smoothstep(.5, .47, length(q)); if (o.a < .02) discard; }`;
const WOOD_V = `#version 300 es
precision highp float; in vec2 aP; in vec3 aN;${BEND}
void main() { float b; vec2 p = bend(aP, b); float g = clamp((uGrow - length(aP - vec2(0., -1.)) * .42) * 5., 0., 1.); p += vec2(aN.x, -aN.y) * aN.z * uV.x * sqrt(b) * g; gl_Position = clip(p); }`;
const WOOD_F = `#version 300 es
precision mediump float; uniform vec4 uInk; out vec4 o; void main() { o = uInk; }`;

const BEST = 130; // this many of the best known ideas of each subject are printed as whole motifs, over the branches
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

export class Tree {
  /** @param {HTMLCanvasElement} canvas @param {any} data */
  constructor(canvas, data, calm) {
    this.c = canvas; this.d = data; this.calm = calm; this.grow = calm ? 9 : 0; this.t = 0; this.ease = 0; this.still = false; this.rest = 0;
    this.view = { k: 1, x: 0, y: 0 }; this.goto = { k: 1, x: 0, y: 0 }; this.speed = { k: 0, x: 0, y: 0 };
    this.hold = { x: 0, y: 0, dx: 0, dy: 0, vx: 0, vy: 0, tx: 0, ty: 0, on: false };
    this.lens = { x: 0, y: 0, tx: 0, ty: 0, s: 0, v: 0, to: 0 };
    this.#count(); this.#grid();
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (this.gl) this.#load();
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.dirty = true; this.#load(); });
  }

  /** How many leaves hang from every node, which sets how thick it is. */
  #count() {
    const { all, parent, n, x, y } = this.d, w = new Float32Array(all).fill(0, 0, all), deg = new Int32Array(all), q = [];
    w.fill(1, 0, n); for (let i = 0; i < all; i++) if (parent[i] >= 0) deg[parent[i]]++;
    for (let i = 0; i < all; i++) if (!deg[i]) q.push(i);
    for (let k = 0; k < q.length; k++) { const p = parent[q[k]]; if (p >= 0) { w[p] += w[q[k]]; if (!--deg[p]) q.push(p); } }
    this.rank = new Int32Array(n); const c17 = new Int32Array(17); for (let i = 0; i < n; i++) this.rank[i] = c17[this.d.subject[i]]++;
    this.w = w; this.mid = SUBJECTS.map(() => [0, 0, 0]);
    for (let i = 0; i < n; i++) { const m = this.mid[this.d.subject[i]]; m[0] += x[i]; m[1] += y[i]; m[2]++; }
    this.mid = this.mid.map(([a, b, c]) => [a / c, b / c]);
    this.spread = SUBJECTS.map((_, s) => { let v = 0, c = 0; for (let i = s; i < n; i += 3) if (this.d.subject[i] === s) { v += (x[i] - this.mid[s][0]) ** 2 + (y[i] - this.mid[s][1]) ** 2; c++; } return Math.sqrt(v / c); });
  }
  #grid() {
    const G = this.G = 220, { n, x, y } = this.d, cells = this.cells = Array.from({ length: G * G }, () => /** @type {number[]} */([]));
    for (let i = 0; i < n; i++) cells[Math.floor((y[i] + 1.2) / 2.4 * G) * G + Math.floor((x[i] + 1.5) / 3 * G)].push(i);
  }

  #load() {
    const gl = this.gl, { n, all, x, y, parent, subject, fame } = this.d;
    const make = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'aP'); gl.bindAttribLocation(p, 1, 'aS'); gl.bindAttribLocation(p, 2, 'aN'); gl.linkProgram(p); const u = {}; for (let i = 0, m = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < m; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); } return { p, u }; };
    this.leaf = make(LEAF_V, LEAF_F); this.wood = make(WOOD_V, WOOD_F);
    const buffer = (a) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); return b; };
    // Leaves: the best known are printed last, on top, and larger.
    const R0 = this.rank, seq = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.min(R0[b], BEST) - Math.min(R0[a], BEST) || b - a); this.big = seq.reduce((c, i) => c + (R0[i] < BEST ? 1 : 0), 0);
    const L = new Float32Array(n * 4); for (let k = 0; k < n; k++) { const i = seq[k], f = fame[i] / 255, r = R0[i]; L.set([x[i], y[i], r < 5 ? 6.4 : r < 26 ? 4.6 : r < BEST ? 3.1 : 1 + .7 * f ** 3, subject[i] + (i * .618 % 1) * .998], k * 4); }
    this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); buffer(L);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);
    // Limbs: curved ribbons that leave a branch in the direction it was growing.
    const W = this.w, thick = v => .00008 * Math.sqrt(W[v]) + .0004, R = [], T = [], STEPS = 7;
    for (let v = 0; v < all; v++) {
      const p = parent[v]; if (p < 0) continue; if (W[v] < 10) { T.push(x[p], y[p], x[v], y[v]); continue; }
      const g = parent[p], len = Math.hypot(x[v] - x[p], y[v] - y[p]) || 1e-6; let ax = x[v] - x[p], ay = y[v] - y[p];
      if (g >= 0) { const l = Math.hypot(x[p] - x[g], y[p] - y[g]) || 1; ax = (x[p] - x[g]) / l * len; ay = (y[p] - y[g]) / l * len; } else { ax = 0; ay = len; }
      let bx = x[v] - x[p], by = y[v] - y[p]; bx = bx * 1.25 - ax * .25; by = by * 1.25 - ay * .25;
      const t0 = Math.min(thick(p), thick(v) * 1.45) * (p === all - 1 || g < 0 ? 1.25 : 1), t1 = thick(v); let last = null;
      for (let k = 0; k <= STEPS; k++) {
        const t = k / STEPS, a = 2 * t ** 3 - 3 * t * t + 1, b = t ** 3 - 2 * t * t + t, c = -2 * t ** 3 + 3 * t * t, d = t ** 3 - t * t, X = a * x[p] + b * ax + c * x[v] + d * bx, Y = a * y[p] + b * ay + c * y[v] + d * by;
        const e = 6 * t * t - 6 * t, tx = e * x[p] + (3 * t * t - 4 * t + 1) * ax - e * x[v] + (3 * t * t - 2 * t) * bx, ty = e * y[p] + (3 * t * t - 4 * t + 1) * ay - e * y[v] + (3 * t * t - 2 * t) * by, l = Math.hypot(tx, ty) || 1, h = t0 + (t1 - t0) * t;
        const now = [[X, Y, -ty / l, tx / l, h], [X, Y, ty / l, -tx / l, h]];
        if (last) R.push(...last[0], ...last[1], ...now[0], ...now[0], ...last[1], ...now[1]); last = now;
      }
    }
    const ribbon = (a) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); buffer(a); return v; };
    this.vr = ribbon(new Float32Array(R)); this.nr = R.length / 5; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 20, 8);
    this.vt = ribbon(new Float32Array(T)); this.nt = T.length / 2; gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 8, 0); gl.bindVertexArray(null);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet()); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.ink = [...hex(INK), 1]; this.dyes = new Float32Array(SUBJECTS.flatMap(s => hex(s[1])));
  }

  /** Places the tree in a box of the page: {x, y, w, h} in px, trunk on the floor of it. */
  fit(W, H, box) {
    this.W = W; this.H = H; this.dpr = Math.min(devicePixelRatio || 1, W < 700 ? 2 : 1.75) * [1, .8, .62, .5][this.ease];
    const a = Math.round(W * this.dpr), b = Math.round(H * this.dpr); if (this.c.width !== a || this.c.height !== b) { this.c.width = a; this.c.height = b; }
    const S = Math.min(box.w / 2.62, box.h / 2.02); this.base = { S, x: box.x + box.w / 2 - .03 * S, y: box.y + box.h - S }; this.box = box; this.dirty = true;
  }
  get S() { return this.base.S * this.view.k; }
  get off() { const v = this.view, b = this.base, cx = this.box.x + this.box.w / 2, cy = this.box.y + this.box.h * .42; return [cx - (cx - b.x) * v.k - v.x * this.S, cy - (cy - b.y) * v.k + v.y * this.S]; }
  /** Draws with less detail from now on: softer first, then fewer of the smallest leaves. */
  lighter() { if (this.ease > 2) { this.still = true; this.dirty = true; return; } this.ease++; this.fit(this.W, this.H, this.box); }
  /** Where a leaf is right now, on the page. */
  at(i) {
    const S = this.S, [ox, oy] = this.off, w = this.d, X = w.x[i], Y = w.y[i], up = Math.max(Y + .7, 0), A = this.sway, h = this.hold; let x = X * S + ox, y = -Y * S + oy;
    x += A * up * Math.sin(this.t * .9 + X * 2.6 + Y * 1.7); y += A * up * .35 * Math.sin(this.t * 1.3 + X * 3.1);
    const R = this.reach, e = Math.exp(-((x - h.x) ** 2 + (y - h.y) ** 2) / (R * R)); return [x + h.dx * e, y + h.dy * e];
  }
  /** The lowest leaf of the crown above a place on the floor, on the page. */
  under(px) { const X = (px - this.base.x) / this.base.S, { x, y, n } = this.d; let low = 9; for (let i = 0; i < n; i += 2) if (Math.abs(x[i] - X) < .035 && y[i] < low) low = y[i]; return low === 9 ? null : this.base.y - low * this.base.S; }
  get reach() { return Math.min(this.W, this.H) * .2; }
  get sway() { return this.calm || this.still ? 0 : 3.2; }

  /** The best known leaf near a point. */
  pick(px, py, r = 16) {
    const S = this.S, [ox, oy] = this.off, X = (px - ox) / S, Y = -(py - oy) / S, G = this.G, R = r / S; let best = -1, low = Infinity;
    const x0 = Math.max(0, Math.floor((X - R + 1.5) / 3 * G)), x1 = Math.min(G - 1, Math.floor((X + R + 1.5) / 3 * G)), y0 = Math.max(0, Math.floor((Y - R + 1.2) / 2.4 * G)), y1 = Math.min(G - 1, Math.floor((Y + R + 1.2) / 2.4 * G));
    for (let b = y0; b <= y1; b++) for (let a = x0; a <= x1; a++) for (const i of this.cells[b * G + a]) { const d = Math.hypot(this.d.x[i] - X, this.d.y[i] - Y) / R; if (d > 1) continue; const s = d * 3 + Math.log2(this.rank[i] + 2) * .9; if (s < low) { low = s; best = i; } }
    return best;
  }
  /** Moves the eye to one limb, or back to the whole tree with -1. */
  look(s) { const m = this.mid[s]; if (s < 0) this.goto = { k: 1, x: 0, y: 0 }; else { const k = Math.min(4.5, .62 / this.spread[s]), b = this.base, cx = this.box.x + this.box.w / 2, cy = this.box.y + this.box.h * .42; this.goto = { k, x: m[0] - (cx - b.x) / b.S, y: m[1] + (cy - b.y) / b.S }; } }

  step(dt) {
    if (this.calm) { Object.assign(this.view, this.goto); this.hold.dx = this.hold.tx; this.hold.dy = this.hold.ty; this.lens.s = this.lens.to; this.lens.x = this.lens.tx; this.lens.y = this.lens.ty; return; }
    this.t += dt; if (this.grow < 2) this.grow += dt * .62;
    const n = 4, h = dt / n, H = this.hold, L = this.lens;
    for (let k = 0; k < n; k++) {
      const s = H.on ? 260 : 120, c = H.on ? 22 : 7; H.vx += ((H.tx - H.dx) * s - H.vx * c) * h; H.vy += ((H.ty - H.dy) * s - H.vy * c) * h; H.dx += H.vx * h; H.dy += H.vy * h;
      L.v += ((L.to - L.s) * 160 - L.v * 17) * h; L.s = Math.max(0, L.s + L.v * h);
      for (const a of ['k', 'x', 'y']) { this.speed[a] += ((this.goto[a] - this.view[a]) * 70 - this.speed[a] * 13) * h; this.view[a] += this.speed[a] * h; }
    }
    const e = 1 - Math.exp(-dt * 18); L.x += (L.tx - L.x) * e; L.y += (L.ty - L.y) * e;
  }

  draw() {
    const gl = this.gl; if (!gl || this.lost) { if (!gl && this.dirty) this.#plain(); return; }
    const now = [this.S, ...this.off, this.hold.dx, this.hold.dy, this.lens.s, this.lens.s && this.lens.x, this.lens.s && this.lens.y, Math.min(2, this.grow)].map(q => q.toFixed(2)).join(); // a tree at rest is not printed twice
    if (this.still || this.calm) { // a slow machine moves a light tree, and gets the full one back when it rests
      const same = !this.dirty && now === this.printed; this.rest = same ? this.rest + 1 : 0; if (this.still && same && this.rest === 40) { this.ease = 0; this.fit(this.W, this.H, this.box); } else if (same) return; else if (this.still && !this.ease) { this.ease = 3; this.fit(this.W, this.H, this.box); }
    }
    this.printed = now; this.dirty = false;
    gl.viewport(0, 0, this.c.width, this.c.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const [ox, oy] = this.off, H = this.hold, L = this.lens;
    const set = u => { gl.uniform4f(u.uV, this.S, ox, oy, this.sway); gl.uniform2f(u.uR, this.W, this.H); gl.uniform1f(u.uT, this.t); gl.uniform1f(u.uGrow, this.grow); gl.uniform4f(u.uG, H.x, H.y, this.reach, 0); gl.uniform2f(u.uD, H.dx, H.dy); gl.uniform4f(u.uL, L.x, L.y, Math.min(110, this.W * .2), L.s * 2.6); };
    gl.useProgram(this.wood.p); set(this.wood.u); const [r, g, b] = this.ink, a = Math.min(.55, .22 * this.view.k);
    gl.uniform4f(this.wood.u.uInk, r * a, g * a, b * a, a); gl.bindVertexArray(this.vt); gl.vertexAttrib3f(2, 0, 0, 0); if (this.grow > 1 && this.ease < 3) gl.drawArrays(gl.LINES, 0, this.nt);
    const limbs = () => { gl.useProgram(this.wood.p); gl.uniform4f(this.wood.u.uInk, r, g, b, 1); gl.bindVertexArray(this.vr); gl.drawArrays(gl.TRIANGLES, 0, this.nr); };
    gl.useProgram(this.leaf.p); set(this.leaf.u); gl.uniform1f(this.leaf.u.uDpr, this.dpr); gl.uniform1f(this.leaf.u.uSize, Math.max(1.35, this.S * .0062)); gl.uniform3fv(this.leaf.u.uC, this.dyes); gl.bindVertexArray(this.va); const few = this.d.n - this.big, cut = Math.floor(few * [0, 0, .25, .5][this.ease]); gl.drawArrays(gl.POINTS, cut, few - cut);
    limbs(); gl.useProgram(this.leaf.p); gl.bindVertexArray(this.va); gl.drawArrays(gl.POINTS, this.d.n - this.big, this.big);
  }
  /** Without a graphics card: one still print. */
  #plain() {
    this.dirty = false; const c = this.c.getContext('2d'); if (!c) return; const { x, y, parent, subject, all, n } = this.d, S = this.S, [ox, oy] = this.off; c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); c.clearRect(0, 0, this.W, this.H); c.strokeStyle = INK; c.lineCap = 'round';
    for (let i = n - 1; i >= 0; i--) { c.fillStyle = SUBJECTS[subject[i]][1]; const r = i < 1500 ? 2 : 1; c.fillRect(x[i] * S + ox - r / 2, -y[i] * S + oy - r / 2, r, r); }
    for (let v = 0; v < all; v++) { const p = parent[v]; if (p < 0 || this.w[v] < 40) continue; c.lineWidth = Math.max(.5, .00042 * Math.sqrt(this.w[v]) * S); c.beginPath(); c.moveTo(x[p] * S + ox, -y[p] * S + oy); c.lineTo(x[v] * S + ox, -y[v] * S + oy); c.stroke(); }
  }
}
