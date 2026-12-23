// @ts-check
/** The planner and the search live here, so the tree never stutters. */
import { unpack, readTree, readLinks } from '../engine/graph.js';
import { Route } from '../engine/route.js';
import { Search } from '../engine/search.js';
import { Ask } from '../engine/ask.js';

const file = async f => unpack(await (await fetch(new URL('../data/' + f, import.meta.url))).arrayBuffer());
let tree, links, names, search;
const ready = (async () => {
  const [t, n] = await Promise.all([file('tree.bin'), file('names.bin')]);
  tree = readTree(t); names = new TextDecoder().decode(n).split('\n').map(l => l.split('\t')); postMessage({ kind: 'names' });
  const l = file('links.bin'); search = new Search(names); links = readLinks(await l, tree.n, tree.links); postMessage({ kind: 'ready' });
})();
const named = (async () => { while (!names) await new Promise(r => setTimeout(r, 30)); })();

/** Knowing something means knowing what it firmly rests on, two steps down. */
function below(roots) {
  const all = new Set(roots); let layer = [...roots];
  for (let d = 0; d < 2; d++) { const next = []; for (const i of layer) for (let e = links.off[i]; e < links.off[i + 1]; e++) if (links.strength[e] >= 150 && !all.has(links.need[e])) { all.add(links.need[e]); next.push(links.need[e]); } layer = next; }
  return all;
}

let route = null, key = '', library = null;
const shelves = () => library ||= fetch(new URL('../data/ask.json', import.meta.url)).then(r => r.json()).then(d => new Ask(d, links, tree.subject)).catch(e => { library = null; throw e; });
const jobs = {
  async name({ id }) { await named; return names[id][0]; },
  async find({ q }) { await ready; return search.find(q, 7).map(h => ({ ...h, name: names[h.id][0], subject: tree.subject[h.id] })); },
  async title({ name }) { await ready; const h = names.findIndex(r => r[0] === name); return h; },
  async read({ id }) { await ready; const r = (await shelves()).find(id); return { ...r, name: r.at < 0 ? '' : names[r.at][0] }; },
  async route({ goal, minutes, known }) {
    await ready; const k = goal + '|' + known.join();
    if (k !== key) { const set = below(known.filter(i => i !== goal)); set.delete(goal); route = new Route(links, tree.eighths, goal, i => set.has(i)); key = k; }
    const r = route.cut(minutes);
    return { goal, minutes: r.minutes, solid: r.solid, longest: route.longest, stops: r.stops.map(s => ({ ...s, name: names[s.id][0], subject: tree.subject[s.id] })) };
  },
};
onmessage = async ({ data }) => { try { postMessage({ n: data.n, ok: await jobs[data.job](data) }); } catch (e) { postMessage({ n: data.n, no: String(e) }); } };
