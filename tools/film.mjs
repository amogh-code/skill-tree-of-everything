// Films the real tree, frame by frame on a clock we turn by hand, so a slow machine still gives a smooth film.
// python3 -m http.server 8099 & node tools/film.mjs    (needs playwright and ffmpeg)
import { createRequire } from 'module'; import { mkdirSync, rmSync } from 'fs'; import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const FPS = 30, OUT = process.env.FRAMES || '/tmp/film', W = 820, H = 860; rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const p = await b.newPage({ viewport: { width: W, height: H }, ignoreHTTPSErrors: true }); await p.route('**/signature.js', r => r.abort());
await p.addInitScript(() => { let now = 1000, jobs = []; performance.now = () => now; window.requestAnimationFrame = f => jobs.push(f); window.__step = ms => { now += ms; const j = jobs; jobs = []; for (const f of j) f(now); for (const a of document.getAnimations()) { a.pause(); a.currentTime = (a.currentTime || 0) + ms; } }; });
await p.goto('http://localhost:8099/play.html?full'); await p.waitForFunction(() => document.documentElement.classList.contains('on'), null, { polling: 200 });
await p.addStyleTag({ content: '#say,#find,#keys,#keys2,#back,#boot,#count{display:none!important}#route{transition:none!important}html,body{overflow:hidden!important}#film{position:fixed;left:0;top:0;width:64px;z-index:99;pointer-events:none}' });
await p.evaluate(() => { const h = document.getElementById('hand').cloneNode(true); h.id = 'film'; h.style.opacity = 1; h.style.transform = 'translate(980px,980px)'; document.body.append(h); });
const step = (ms = 1000 / FPS) => p.evaluate(ms => window.__step(ms), ms), wait = ms => new Promise(r => setTimeout(r, ms));
for (let i = 0; i < 110; i++) await step(40); await wait(4000); // grown, with its pictures
let n = 0, hx = 980, hy = 980; const hand = (x, y, s = 1) => { hx = x; hy = y; return p.evaluate(([x, y, s]) => { document.getElementById('film').style.transform = `translate(${x}px,${y}px) scale(${s})`; }, [x, y, s]); };
const shot = async () => { await step(); await p.screenshot({ path: `${OUT}/${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 95 }); };
const ease = t => t * t * (3 - 2 * t), glide = async (x, y, sec, drag = false) => { const a = hx, c = hy, k = Math.round(sec * FPS); for (let i = 1; i <= k; i++) { const e = ease(i / k), X = a + (x - a) * e, Y = c + (y - c) * e; await hand(X, Y, drag ? .88 : 1); if (drag) await p.mouse.move(X, Y); await shot(); } }, rest = async sec => { for (let i = 0; i < sec * FPS; i++) await shot(); };
const NAME = process.env.IDEA || 'Black hole', spot = async () => { // where that leaf hangs just now
  const at = await p.evaluate(async n => { const { ask } = await import('./app/brain.js'), id = await ask('title', { name: n }), [x, y] = window.tree.at(id); for (let d = 0; d < 16; d++) for (let a = 0; a < 6.28; a += .4) { const q = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (window.tree.pick(...q) === id) return q; } }, NAME);
  if (!at) throw new Error('No leaf called ' + NAME); return at;
}; let at = await spot(); await p.mouse.move(5, 5); for (let i = 0; i < 60; i++) await step(); await wait(500);
await rest(.6); await glide(at[0], at[1], .9); at = await spot(); await hand(...at); await p.mouse.move(...at); await wait(200); await rest(1); at = await spot(); await p.mouse.move(...at); await p.mouse.down(); await glide(at[0] - 130, at[1] + 150, 1, true); await rest(.15);
await p.evaluate(async () => { const { picture } = await import('./app/brain.js'), f = await (await fetch('start/facts.json')).json(); await Promise.all(f.route.stops.map(s => f.cards.find(c => c.name === s.name.replace(/ \([^)]*\)$/, ''))).filter(c => c && c.pic).map(c => picture(c.pic))); }); // every picture is in before the leaf comes off
const pull = async () => { await p.mouse.move(hx - 40, hy + 50, { steps: 3 }); await p.mouse.up(); }; await pull(); await wait(700); // the planner answers in real time
for (let i = 0; i < 3; i++) await shot(); await wait(2500); await glide(980, 980, .9); await wait(3000); await rest(1.6);
const s = await p.locator('.stem').boundingBox(), bead = await p.evaluate(() => { const q = document.querySelector('.stem').getBoundingClientRect(); return q.left + q.width * +getComputedStyle(document.getElementById('dial')).getPropertyValue('--at'); });
await glide(bead, s.y + s.height / 2, .7); await p.mouse.move(hx, hy); await p.mouse.down(); await glide(bead + s.width * .16, hy, 1.3, true); await p.mouse.up(); await wait(3500); await glide(980, 980, .8); await rest(1.6);
await p.keyboard.press('Escape'); await rest(1.2); console.log(n, 'frames', at);
await b.close();
const v = ['-y', '-framerate', String(FPS), '-i', `${OUT}/%04d.jpg`, '-vf', 'scale=720:-2:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-an'];
execFileSync('ffmpeg', [...v, '-c:v', 'libx264', '-crf', '25', '-preset', 'veryslow', '-movflags', '+faststart', 'start/pull.mp4'], { stdio: 'ignore' });
execFileSync('ffmpeg', ['-y', '-i', `${OUT}/0000.jpg`, '-vf', 'scale=720:-2', '-quality', '86', 'start/pull.webp'], { stdio: 'ignore' });
