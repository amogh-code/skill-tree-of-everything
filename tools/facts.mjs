// Works out, from the real data and the real planner, the numbers and small graphs the product pages draw.
// node tools/facts.mjs   writes start/facts.json
import { readFileSync, writeFileSync } from 'fs'; import { gunzipSync } from 'zlib';
import { readTree, readLinks } from '../engine/graph.js'; import { Route } from '../engine/route.js';
const R = new URL('..', import.meta.url), raw = f => { const b = readFileSync(new URL('data/' + f, R)), u = b[0] === 0x1f ? gunzipSync(b) : b; return u.buffer.slice(u.byteOffset, u.byteOffset + u.length); };
const tree = readTree(raw('tree.bin')), names = new TextDecoder().decode(raw('names.bin')).split('\n').map(l => l.split('\t')[0]), links = readLinks(raw('links.bin'), tree.n, tree.links);
const about = i => JSON.parse(readFileSync(new URL(`data/ideas/${Math.floor(i / 100)}.json`, R), 'utf8'))[i % 100], short = i => names[i].replace(/ \([^)]*\)$/, '');
const goal = names.indexOf('Black hole'), route = new Route(links, tree.eighths, goal), r = route.cut(180);

// Everything you can reach from it by asking why.
const below = new Set([goal]), todo = [goal]; while (todo.length) { const v = todo.pop(); for (let e = links.off[v]; e < links.off[v + 1]; e++) if (!below.has(links.need[e])) { below.add(links.need[e]); todo.push(links.need[e]); } }

// The rabbit hole: the three things each idea leans on most, three deep.
const hole = [goal], at = new Map([[goal, 0]]), needs = [];
for (let q = 0; q < hole.length; q++) { const l = []; for (let e = links.off[hole[q]]; e < links.off[hole[q] + 1] && l.length < 3; e++) { const v = links.need[e]; if (!at.has(v)) { if (hole.length >= 420) continue; at.set(v, hole.length); hole.push(v); } if (at.get(v)) l.push(at.get(v)); } needs.push(l); }
hole.forEach((i, q) => { for (let e = links.off[i]; e < links.off[i + 1] && needs[q].length < 7; e++) { const k = at.get(links.need[e]); if (k && !needs[q].includes(k)) needs[q].push(k); } }); // spares, for when the first three are open already
const cards = hole.map((i, k) => { const [say, line, pic] = about(i), full = line && /[.!?]$/.test(line) && line.length < 150 ? line : say; return { name: short(i), subject: tree.subject[i], line: full, pic, needs: needs[k] }; });

// The fence: ideas in the order they join, with every thread between them.
const p = route.p, M = 60, ids = [0, ...p.join.slice(0, M)], slot = new Map(ids.map((v, k) => [v, k])), threads = [];
p.from.forEach((f, e) => { const a = slot.get(f), b = slot.get(p.to[e]); if (a !== undefined && b !== undefined && b) threads.push([a, b, +p.lean[e].toFixed(2)]); });
const facts = {
  ideas: tree.n, links: tree.links, below: below.size - 1, looked: p.ids.length - 1,
  cards, route: { goal, solid: r.solid, minutes: r.minutes, stops: r.stops.map(s => ({ ...s, name: names[s.id], subject: tree.subject[s.id] })) },
  fence: { names: ids.map(v => short(p.ids[v])), subject: ids.map(v => tree.subject[p.ids[v]]), minutes: [...p.clock].slice(0, M + 1).map(v => +(+v).toFixed(1)), solid: [...p.solid].slice(0, M + 1).map(v => +(+v).toFixed(4)), threads },
};
writeFileSync(new URL('start/facts.json', R), JSON.stringify(facts)); console.log({ ideas: facts.ideas, links: facts.links, below: facts.below, looked: facts.looked, cards: cards.length, threads: threads.length }, r.stops.length, facts.fence.minutes.slice(0, 14), facts.fence.solid.slice(0, 14)); console.log(cards.slice(0, 14).map(c => c.name + ' :: ' + c.line + ' -> ' + c.needs.map(n => cards[n].name)).join('\n'));
