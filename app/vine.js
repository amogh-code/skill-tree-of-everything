// @ts-check
/** The route as a vine: every idea is a bloom on it, and every bloom hangs on springs. */
import { frame, motif, print, SUBJECTS, INK, CLOTH, WINDOW } from './motifs.js';
import { about, picture, morePictures } from './brain.js';

const SIZE = 180; // px of a ready-made bloom
export class Vine {
  constructor(canvas, list, calm, open) { this.c = canvas; this.g = canvas.getContext('2d'); this.list = list; this.calm = calm; this.open = open; this.blooms = new Map(); this.falling = []; this.row = []; this.t = 0; this.hover = -1; this.here = -1; this.soft = 1; this.#touch(); }

  size(W, H) { this.W = W; this.H = H; this.dpr = Math.min(devicePixelRatio || 1, 2) * this.soft; this.c.width = W * this.dpr; this.c.height = H * this.dpr; if (this.row.length) this.#place(); }

  /** Shows a route. `from` is where the pulled leaf was. */
  show(route, from) {
    this.solid = route.solid; const ids = new Set(route.stops.map(s => s.id)); let near = null;
    for (const [id, b] of this.blooms) if (!ids.has(id)) { this.blooms.delete(id); b.vy = -120 - Math.random() * 160; b.vx = (Math.random() - .5) * 220; b.spin = (Math.random() - .5) * 5; b.a = 0; b.el.remove(); this.falling.push(b); }
    if (this.falling.length > 60) this.falling.splice(0, this.falling.length - 60);
    this.row = route.stops.map(s => {
      let b = this.blooms.get(s.id);
      if (!b) {
        const at = near || this.blooms.get(route.goal) || from || { x: this.W / 2, y: 90 };
        b = { id: s.id, x: at.x, y: at.y, vx: 0, vy: 0, r: 0, vr: 0, late: 0, img: null, face: null, a: 1 };
        b.el = document.createElement('li'); const k = document.createElement('button'); k.type = 'button'; b.el.append(k); k.addEventListener('click', e => { if (e.detail === 0) this.open(b.id); }); k.addEventListener('focus', () => { this.hover = b.id; }); k.addEventListener('blur', () => { if (this.hover === b.id) this.hover = -1; }); this.blooms.set(s.id, b); this.#dress(b);
      }
      Object.assign(b, { name: s.name, subject: s.subject, needs: s.needs, minutes: s.minutes }); near = b; return b;
    });
    this.goal = this.row[this.row.length - 1]; this.list.replaceChildren(...this.row.map(b => b.el));
    this.row.forEach((b, k) => { b.n = k + 1; b.el.firstChild.textContent = b.name; b.label = null; if (b.face && b === this.goal) b.face = null; });
    this.#place();
    const bare = this.row.filter(b => b.pic === '').map(b => b.name); if (bare.length) this.#find(bare);
  }
  clear() { for (const b of this.blooms.values()) b.el.remove(); this.blooms.clear(); this.row = []; this.falling = []; this.hover = this.here = -1; }

  async #dress(b) {
    const w = await about(b.id); b.say = w.say; b.line = w.line; b.pic = w.pic;
    if (w.pic) { b.img = await picture(w.pic); b.face = null; } else { clearTimeout(this.soon); this.soon = setTimeout(() => this.#find(this.row.filter(q => q.pic === '').map(q => q.name)), 120); }
  }
  async #find(names) {
    if (!names.length) return; const got = await morePictures(names.slice(0, 50));
    for (const b of this.blooms.values()) if (b.pic === '' && got.get(b.name)) { b.pic = got.get(b.name); b.img = await picture(b.pic); b.face = null; }
  }

  /** Rows that climb from the bottom to the goal at the top, turning at the ends. */
  #place() {
    const { W, H } = this, small = W < 700, n = this.row.length - 1, top = small ? 92 : 76, low = H - (small ? 172 : 128), side = small ? 14 : 44;
    this.big = Math.min(small ? 62 : 84, H * .12); this.goal.hx = W / 2; this.goal.hy = top + this.big; this.goal.hr = this.big;
    const y0 = this.goal.hy + this.big + (small ? 26 : 22), h = Math.max(low - y0, 80), w = W - side * 2;
    let best = null; for (let rows = 1; rows <= Math.max(1, n); rows++) { const cols = Math.ceil(n / rows), r = Math.min(w / cols * .42, h / rows * .36, small ? 46 : 62); if (!best || r > best.r + .2) best = { rows, cols, r }; }
    const { rows, cols, r } = best || { rows: 1, cols: 1, r: 30 }; this.r = r; this.slot = w / cols - 4; this.names = r > 21;
    for (let k = 0; k < n; k++) {
      const row = Math.floor(k / cols), inRow = row === rows - 1 ? n - cols * (rows - 1) : cols, c = k - row * cols, right = row % 2 === 0, step = w / cols, wide = inRow > 1 && row === rows - 1 && inRow < cols ? w / inRow : step;
      const x = side + (inRow < cols ? wide : step) * (c + .5), b = this.row[k]; b.hx = right ? x : W - x; b.hy = low - h / rows * (row + .5) + Math.sin(c * 1.9 + row * 2) * Math.min(r * .16, 9) - (this.names ? 8 : 0); b.hr = r;
    }
    this.row.forEach((b, k) => { b.late = b.r ? 0 : this.calm ? 0 : (this.row.length - 1 - k) * Math.min(.06, 1.1 / this.row.length); });
  }

  #touch() {
    const c = this.c, at = e => { const q = c.getBoundingClientRect(); const k = this.W / (q.width || 1); return [(e.clientX - q.left) * k, (e.clientY - q.top) * k]; };
    const pick = (x, y) => { let b = null, d = 1e9; for (const q of this.row) { const z = Math.hypot(q.x - x, q.y - y) - q.r; if (z < 10 && z < d) { d = z; b = q; } } return b; };
    c.addEventListener('pointerdown', e => { const [x, y] = at(e), b = pick(x, y); if (!b) return; c.setPointerCapture(e.pointerId); this.held = b; this.hx = x; this.hy = y; this.far = 0; this.dx = b.x - x; this.dy = b.y - y; this.hover = b.id; });
    c.addEventListener('pointermove', e => { const [x, y] = at(e); if (this.held) { this.far = Math.max(this.far, Math.hypot(x - this.hx, y - this.hy)); this.px = x + this.dx; this.py = y + this.dy; if (this.far > 5) this.drag = true; } else if (e.pointerType === 'mouse') { const b = pick(x, y); this.hover = b ? b.id : -1; c.style.cursor = b ? 'grab' : ''; } });
    const up = (e) => { const b = this.held; this.held = null; this.drag = false; if (b && this.far <= 6 && e.type === 'pointerup') this.open(b.id); if (e.pointerType !== 'mouse') this.hover = -1; };
    c.addEventListener('dblclick', e => e.preventDefault());
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('pointerleave', () => { if (!this.held) this.hover = -1; });
  }

  step(dt) {
    this.t += dt; const row = this.row, m = 4, h = dt / m;
    for (const b of row) { if (b.late > 0) b.late -= dt; }
    if (this.calm) { for (const b of row) { b.x = b.hx; b.y = b.hy; b.r = b.hr; } if (this.drag && this.held) { this.held.x = this.px; this.held.y = this.py; } this.falling = []; return; }
    for (let q = 0; q < m; q++) for (let k = 0; k < row.length; k++) {
      const b = row[k]; if (b.late > 0) continue;
      let tx = b.hx + Math.sin(this.t * .8 + k * 1.3) * 1.6, ty = b.hy + Math.sin(this.t * 1.1 + k * .9) * 1.6, s = 95, c = 9;
      if (b === this.held && this.drag) { tx = this.px; ty = this.py; s = 420; c = 26; }
      else for (const j of [k - 1, k + 1]) { const o = row[j]; if (o) { tx += (o.x - o.hx) * .3; ty += (o.y - o.hy) * .3; } }
      b.vx += ((tx - b.x) * s - b.vx * c) * h; b.vy += ((ty - b.y) * s - b.vy * c) * h; b.x += b.vx * h; b.y += b.vy * h;
      const R = b.hr * (this.hover === b.id || this.here === b.id ? 1.12 : !k && !this.begun && row.length > 1 ? 1.07 + .07 * Math.sin(this.t * 4) : 1); // the first one asks to be touched
      b.vr += ((R - b.r) * 190 - b.vr * 13) * h; b.r = Math.max(0, b.r + b.vr * h);
    }
    for (const b of this.falling) { b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; } this.falling = this.falling.filter(b => b.y < this.H + 100);
  }

  /** A bloom with its picture, printed once and then only moved. */
  #face(b) {
    if (b.face) return b.face; const goal = b === this.goal, S = goal ? SIZE * 1.9 : SIZE, a = document.createElement('canvas'); a.width = a.height = S; const c = a.getContext('2d'); c.translate(S / 2, S / 2);
    frame(c, b.subject, S / 2, goal ? .02 + this.solid : 1); c.save(); c.beginPath(); c.arc(0, 0, S / 2 * WINDOW, 0, 7); c.clip();
    if (b.img) print(c, b.img, S * WINDOW, b.pic); else motif(c, b.subject, S * .24);
    c.restore(); b.faceFor = this.solid; return b.face = a;
  }

  draw() {
    const { g, W, H, row } = this; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, W, H); if (!row.length) return;
    const P = row.filter(b => b.late <= 0 || b.r > 0);
    // Roots: thin threads from an idea to what it leans on.
    const lit = this.blooms.get(this.hover >= 0 ? this.hover : this.here) || null; g.lineCap = 'round';
    const thread = (b, id, s, on) => { const o = this.blooms.get(id); if (!o || !o.r) return; const mx = (b.x + o.x) / 2, my = (b.y + o.y) / 2, dx = o.x - b.x, dy = o.y - b.y; g.globalAlpha = on ? 1 : lit ? .1 : .16 + .25 * s; g.strokeStyle = SUBJECTS[o.subject][1]; g.lineWidth = on ? 4 : 1.5 + s; g.beginPath(); g.moveTo(b.x, b.y); g.quadraticCurveTo(mx - dy * .16, my + dx * .16, o.x, o.y); g.stroke(); };
    if (row.length < 70) for (const b of P) b.needs.slice(0, 3).forEach(([id, s]) => thread(b, id, s, false));
    if (lit && lit.needs) lit.needs.forEach(([id, s]) => thread(lit, id, s, true)); g.globalAlpha = 1;
    // The vine itself, thinner as it climbs, with a leaf at every bend.
    g.strokeStyle = INK; g.fillStyle = INK;
    for (let k = 0; k + 1 < P.length; k++) {
      const a = P[k], b = P[k + 1], p = P[k - 1] || a, q = P[k + 2] || b, c1x = a.x + (b.x - p.x) / 5, c1y = a.y + (b.y - p.y) / 5, c2x = b.x - (q.x - a.x) / 5, c2y = b.y - (q.y - a.y) / 5;
      g.lineWidth = Math.max(2, this.r * (.17 - .1 * k / P.length)); g.beginPath(); g.moveTo(a.x, a.y); g.bezierCurveTo(c1x, c1y, c2x, c2y, b.x, b.y); g.stroke();
      const mx = (a.x + 3 * c1x + 3 * c2x + b.x) / 8, my = (a.y + 3 * c1y + 3 * c2y + b.y) / 8, gap = Math.hypot(b.x - a.x, b.y - a.y) - a.r - b.r;
      if (gap > 10) { const z = Math.min(gap * .5, 20); g.save(); g.translate(mx, my); g.rotate(Math.atan2(b.y - a.y, b.x - a.x) + (k % 2 ? .75 : 2.4) + Math.sin(this.t * 1.2 + k) * .06); g.fillStyle = '#3C8D3A'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(z * .55, -z * .55, 0, -z * 1.35); g.quadraticCurveTo(-z * .55, -z * .55, 0, 0); g.fill(); g.restore(); }
    }
    const put = b => { const f = this.#face(b), r = b.r; if (r < .5) return; g.drawImage(f, b.x - r, b.y - r, r * 2, r * 2); };
    for (const b of this.falling) { if (!b.face) continue; g.save(); g.translate(b.x, b.y); g.rotate(b.a); g.drawImage(b.face, -b.r, -b.r, b.r * 2, b.r * 2); g.restore(); }
    for (const b of P) {
      if (b.id === this.here) { g.fillStyle = '#F2B705'; g.beginPath(); g.arc(b.x, b.y, b.r + 7, 0, 7); g.fill(); }
      if (lit && b !== lit) { g.fillStyle = CLOTH; g.beginPath(); g.arc(b.x, b.y, b.r * .97, 0, 7); g.fill(); g.globalAlpha = lit.needs.some(q => q[0] === b.id) ? 1 : .55; } put(b); g.globalAlpha = 1;
      if (b !== this.goal && b.r > 17) { const r = Math.max(9, b.r * .26), x = b.x - b.r * .72, y = b.y - b.r * .72; g.fillStyle = INK; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = CLOTH; g.font = `700 ${r * 1.15}px Mukta,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(b.n), x, y + r * .1); }
    }
    g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    for (const b of P) { if (b === this.goal || (!this.names && b !== lit)) continue; if (b.r > b.hr * .6) this.#label(b, b === lit); }
  }
  #label(b, on) {
    const g = this.g, most = Math.max(12, Math.min(16, this.r * .3)), wide = Math.min(Math.max(this.r * 2.25, 72), this.slot), font = q => `700 ${q}px Mukta,sans-serif`;
    if (!b.label || b.labelZ !== most || b.labelW !== wide) { // two lines at most, a long word a little smaller, and never into the neighbour
      g.font = font(most); const lines = ['']; for (const w of b.name.replace(/ \([^)]*\)$/, '').split(/(?<=[\s–-])/)) { const t = lines[lines.length - 1]; if (t && g.measureText((t + w).trim()).width > wide) lines.push(w); else lines[lines.length - 1] = t + w; }
      if (lines.length > 2) { lines.length = 2; lines[1] = lines[1].trim() + '…'; } b.label = lines.map(l => l.trim()); b.labelZ = most; b.labelW = wide;
      b.z = Math.max(10.5, Math.min(most, most * wide / Math.max(...b.label.map(l => g.measureText(l).width)))); g.font = font(b.z); b.label = b.label.map(l => { if (g.measureText(l).width <= wide) return l; while (l.length > 3 && g.measureText(l + '…').width > wide) l = l.slice(0, -1); return l.replace(/…?$/, '…'); });
    }
    const z = b.z; g.font = font(z);
    const half = Math.max(...b.label.map(l => g.measureText(l).width)) / 2 + 4, w = half * 2 + 6, h = b.label.length * z * 1.02 + 8, d = this.dpr;
    if (!b.tag || b.tagFor !== b.label || b.tagD !== d) { const c = b.tag = document.createElement('canvas'); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const q = c.getContext('2d'); q.scale(d, d); q.font = g.font; q.textAlign = 'center'; q.textBaseline = 'top'; q.lineJoin = 'round'; q.lineWidth = 5; q.strokeStyle = CLOTH; q.fillStyle = INK; b.label.forEach((l, k) => { q.strokeText(l, w / 2, 3 + k * z * 1.02); q.fillText(l, w / 2, 3 + k * z * 1.02); }); b.tagFor = b.label; b.tagD = d; b.tagHalf = half; }
    g.drawImage(b.tag, Math.max(half, Math.min(this.W - half, b.x)) - w / 2, b.y + b.r - 2, w, h);
  }
}
