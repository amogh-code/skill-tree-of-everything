/** Matches the topic pages of The Ask to ideas in the tree: node pipeline/ask.mjs. Reads ask.txt, writes data/ask.json. */
import fs from 'node:fs'; import zlib from 'node:zlib';
const here = f => new URL(f, import.meta.url), names = zlib.gunzipSync(fs.readFileSync(here('../data/names.bin'))).toString().split('\n').map(l => l.split('\t')[0]);
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const exact = new Map(names.map((n, i) => [n, i])), loose = new Map(); names.forEach((n, i) => loose.has(plain(n)) || loose.set(plain(n), i));
const taken = new Set(), topics = [], ideas = [], lines = fs.readFileSync(here('ask.txt'), 'utf8').split('\n').filter(l => l && l[0] !== '#');
const rows = lines.map(l => { const [, other, slug, title, more = ''] = l.match(/^(!?)(\S+) = ([^|]+?)(?: \| (.*))?$/); return { slug, title, own: !other, more: more.split('; ').filter(Boolean), ids: [] }; });
const claim = (r, i) => { if (i !== undefined && !taken.has(i)) { taken.add(i); r.ids.push(i); } };
for (const r of rows) if (r.own) for (const t of [plain(r.title), plain(r.title).replace(/^the /, '')]) claim(r, loose.get(t)); // a page's own title comes first
for (const r of rows) for (const m of r.more) { if (!exact.has(m)) throw new Error('Not in the tree: ' + m); claim(r, exact.get(m)); }
for (const r of rows) if (r.ids.length) { topics.push(r.slug); ideas.push(r.ids); }
fs.writeFileSync(here('../data/ask.json'), JSON.stringify({ topics, ideas }));
console.log(`${topics.length} of ${rows.length} topic pages matched to ${taken.size} ideas`);
