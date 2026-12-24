// Prints the tree twice from the real data: every idea under black holes, and the few that three hours need.
// python3 -m http.server 8099 & node tools/roots.mjs    writes start/all.webp and start/few.webp (needs playwright)
import { createRequire } from 'module'; import { writeFileSync } from 'fs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'); const b = await chromium.launch(), p = await b.newPage(); await p.goto('http://localhost:8099/made.html');
const out = await p.evaluate(async () => {
  const { unpack, readTree, readLinks } = await import('/engine/graph.js'), { SUBJECTS, INK, CLOTH, frame, motif } = await import('/app/motifs.js'); await document.fonts.load('40px "Kumar One"');
  const bin = async f => unpack(await (await fetch('/data/' + f)).arrayBuffer()), t = readTree(await bin('tree.bin')), l = readLinks(await bin('links.bin'), t.n, t.links), facts = await (await fetch('/start/facts.json')).json(), goal = facts.route.goal;
  const below = new Set([goal]), todo = [goal]; while (todo.length) { const v = todo.pop(); for (let e = l.off[v]; e < l.off[v + 1]; e++) if (!below.has(l.need[e])) { below.add(l.need[e]); todo.push(l.need[e]); } }
  const w = new Float32Array(t.all), deg = new Int32Array(t.all), q = []; w.fill(1, 0, t.n); for (let i = 0; i < t.all; i++) if (t.parent[i] >= 0) deg[t.parent[i]]++; for (let i = 0; i < t.all; i++) if (!deg[i]) q.push(i);
  for (let k = 0; k < q.length; k++) { const v = q[k], u = t.parent[v]; if (u < 0) continue; w[u] += w[v]; if (!--deg[u]) q.push(u); }
  const W = 1400, H = 1090, S = 520, ox = W / 2, oy = 575, at = i => [t.x[i] * S + ox, -t.y[i] * S + oy], pics = [];
  for (const few of [false, true]) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = CLOTH; g.fillRect(0, 0, W, H); g.lineCap = 'round';
    g.globalAlpha = few ? .16 : 1; for (let i = t.n - 1; i >= 0; i--) { const on = !few && below.has(i); if (!few) g.globalAlpha = on ? 1 : .22; g.fillStyle = SUBJECTS[t.subject[i]][1]; const r = i < 2500 ? 4.4 : on ? 2.9 : 2.2, [x, y] = at(i); g.fillRect(x - r / 2, y - r / 2, r, r); }
    const wood = document.createElement('canvas'); wood.width = W; wood.height = H; const o = wood.getContext('2d'); o.strokeStyle = INK; o.lineCap = 'round'; for (let v = 0; v < t.all; v++) { const u = t.parent[v]; if (u < 0 || w[v] < 60) continue; o.lineWidth = Math.max(.7, .00021 * Math.sqrt(w[v]) * S); o.beginPath(); o.moveTo(...at(u)); o.lineTo(...at(v)); o.stroke(); }
    g.globalAlpha = few ? .2 : 1; g.drawImage(wood, 0, 0); g.globalAlpha = 1;
    if (few) {
      const B = facts.route.stops.map(s => { const [x, y] = at(s.id); return { x, y, hx: x, hy: y, r: s.id === goal ? 74 : 40, s: s.subject }; }); // neighbours make room for each other
      for (let n = 0; n < 400; n++) for (const a of B) { a.x += (a.hx - a.x) * .02; a.y += (a.hy - a.y) * .02; for (const o of B) if (o !== a) { const dx = a.x - o.x || .1, dy = a.y - o.y || .1, d = Math.hypot(dx, dy), z = a.r + o.r + 16 - d; if (z > 0) { a.x += dx / d * z * .5; a.y += dy / d * z * .5; } } }
      g.strokeStyle = INK; g.lineWidth = 10; g.beginPath(); B.forEach((a, n) => { if (!n) g.moveTo(a.x, a.y); else { const o = B[n - 1]; g.quadraticCurveTo((a.x + o.x) / 2 + (a.y - o.y) * .15, (a.y + o.y) / 2 - (a.x - o.x) * .15, a.x, a.y); } }); g.stroke();
      B.forEach((a, n) => { g.save(); g.translate(a.x, a.y); g.scale(a.r / 100, a.r / 100); frame(g, a.s, 100); motif(g, a.s, 50); g.restore(); if (n < B.length - 1) { g.fillStyle = INK; g.beginPath(); g.arc(a.x - 30, a.y - 30, 16, 0, 7); g.fill(); g.fillStyle = CLOTH; g.font = '700 19px Mukta,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n + 1), a.x - 30, a.y - 28); } });
    }
    pics.push(c.toDataURL('image/webp', .84));
  } return pics;
});
['all', 'few'].forEach((n, i) => writeFileSync(new URL(`../start/${n}.webp`, import.meta.url), Buffer.from(out[i].split(',')[1], 'base64'))); await b.close();
