// Plays the real tree and takes the pictures on the product pages, at laptop and phone size.
// python3 -m http.server 8099 & node tools/pictures.mjs [name ...]    (needs playwright and ffmpeg)
import { createRequire } from 'module'; import { mkdirSync, rmSync } from 'fs'; import { execFileSync } from 'child_process';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright'), U = 'http://localhost:8099/play.html?full', OUT = 'start/shots'; mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined });
const SIZE = { laptop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.25 }, phone: { viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }, wide: { viewport: { width: 1000, height: 700 }, deviceScaleFactor: 1 }, tall: { viewport: { width: 390, height: 600 }, deviceScaleFactor: 1.6, hasTouch: true, isMobile: true } };
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(size, hash, css = '') { const c = await b.newContext({ ...SIZE[size], ignoreHTTPSErrors: true }), p = await c.newPage(); await p.route('**/signature.js', r => r.abort()); await p.goto(U + hash); if (css) await p.addStyleTag({ content: css }); return p; }
/** Waits until every bloom has its picture, or for half a minute. */
async function ripe(p) { await wait(5000); for (let i = 0; i < 60; i++) { const left = await p.evaluate(() => [...window.vine.blooms.values()].filter(b => b.pic && !b.img).length); if (!left) break; await wait(700); } await wait(900); return p.evaluate(() => [...window.vine.blooms.values()].filter(b => b.pic && !b.img).length); }
async function save(p, name, clip) { await p.screenshot({ path: `/tmp/${name}.png`, clip }); execFileSync('ffmpeg', ['-y', '-i', `/tmp/${name}.png`, '-quality', '82', `${OUT}/${name}.webp`], { stdio: 'ignore' }); rmSync(`/tmp/${name}.png`); await p.context().close(); }
const jobs = {};
for (const [slug, goal] of Object.entries({ hole: 'Black hole', dna: 'DNA', jazz: 'Jazz', revolution: 'French Revolution', monsoon: 'Monsoon', inflation: 'Inflation', impression: 'Impressionism', chain: 'Blockchain' }))
  for (const [s, size] of [['', 'wide'], ['-p', 'tall']]) jobs[slug + s] = async n => { const p = await open(size, '#' + encodeURIComponent(goal) + '/3', '#back,#keys,#keys2,#boot,#dial,#goal{visibility:hidden!important}'); const left = await ripe(p); await save(p, n, s ? { x: 0, y: 40, width: 390, height: 421 } : { x: 0, y: 24, width: 1000, height: 570 }); return left; };
for (const [s, size, goal] of [['', 'laptop', 'Black hole'], ['-p', 'phone', 'Solar System']]) { // on a phone the black hole hides behind the Solar System
  jobs['pull' + s] = async n => { const p = await open(size, ''); await wait(11000); const spot = () => p.evaluate(async name => { const { ask } = await import('./app/brain.js'), id = await ask('title', { name }), [x, y] = window.tree.at(id); for (let d = 0; d < 18; d++) for (let a = 0; a < 6.28; a += .4) { const q = [x + Math.cos(a) * d, y + Math.sin(a) * d]; if (window.tree.pick(...q, 16) === id && window.tree.pick(...q, 24) === id) return q; } }, goal);
    let at = await spot(); await p.mouse.move(...at); await wait(1200); for (let k = 0; k < 40; k++) { at = await spot(); if (!at) continue; await p.mouse.move(...at); await wait(150); if (await p.evaluate(() => document.getElementById('tag').textContent) === goal) break; } await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(at[0] + (s ? 4 : 8) * i, at[1] + (s ? 3 : 5) * i); await wait(90); } await wait(1500); await save(p, n); };
  jobs['dial' + s] = async n => { const p = await open(size, '#' + encodeURIComponent(goal) + '/6'); const left = await ripe(p); await save(p, n); return left; };
  jobs['climb' + s] = async n => { const p = await open(size, '#' + encodeURIComponent(goal) + '/3'); const left = await ripe(p); await p.evaluate(() => window.vine.open(window.vine.row[7].id)); await wait(6000); await save(p, n); return left; };
  jobs['path' + s] = async n => { const p = await open(size, '#Black%20hole/3'); const left = await ripe(p); await save(p, n); return left; };
}
for (const [n, f] of Object.entries(jobs)) if (!only.length || only.includes(n)) console.log(n, 'missing pictures:', await f(n) || 0);
await b.close();
