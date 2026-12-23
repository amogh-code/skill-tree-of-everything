// @ts-check
/** Talks to the worker, and fetches the short words and pictures of ideas. */
const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
const waiting = new Map(); let n = 0;
worker.onmessage = ({ data }) => { const w = waiting.get(data.n); if (w) { waiting.delete(data.n); 'no' in data ? w[1](new Error(data.no)) : w[0](data.ok); } };
worker.onerror = e => { e.preventDefault(); for (const w of waiting.values()) w[1](new Error('The planner stopped')); waiting.clear(); };
export const ask = (job, args) => new Promise((yes, no) => { waiting.set(++n, [yes, no]); worker.postMessage({ n, job, ...args }); });

const shelves = new Map();
/** @returns {Promise<{say:string, line:string, pic:string}>} */
export async function about(id) {
  const s = Math.floor(id / 100);
  if (!shelves.has(s)) shelves.set(s, fetch(new URL(`../data/ideas/${s}.json`, import.meta.url)).then(r => r.json()).catch(() => { shelves.delete(s); return []; }));
  const [say = '', line = '', pic = ''] = (await shelves.get(s))[id % 100] || [];
  return { say, line: whole(line), pic };
}

/** The stored text stops after a set number of letters. Show it up to its last full sentence. */
const whole = t => { if (!t || /[.!?…)"”]$/.test(t)) return t; const cut = t.match(/^.*[.!?](?=\s)/s); return cut && cut[0].length > 50 ? cut[0] : t.replace(/\s+\S*$/, '…'); };

const COMMONS = 'https://upload.wikimedia.org/wikipedia/commons/';
export function thumb(pic, w) {
  const file = pic.split('/').pop() || '';
  if (/\.tiff?$/i.test(file)) return `${COMMONS}thumb/${pic}/lossy-page1-${w}px-${file}.jpg`;
  return `${COMMONS}thumb/${pic}/${w}px-${file}${/\.svg$/i.test(file) ? '.png' : ''}`;
}
export const credit = pic => 'https://commons.wikimedia.org/wiki/File:' + pic.split('/').pop();

const line = []; let running = 0;
/** Runs a job when it is its turn, the newest first: what was just opened matters most. */
const turn = job => new Promise(done => { const next = () => { while (running < 6 && line.length) { running++; const [j, d] = line.pop(); j().then(d).finally(() => { running--; next(); }); } }; line.push([job, done]); next(); });

const pictures = new Map();
/** Loads a picture, or null when there is none to show. */
export function picture(pic, w = 250) {
  if (!pic) return Promise.resolve(null);
  const k = w + pic; let p = pictures.get(k);
  if (!p) {
    const load = src => new Promise((yes, no) => { const i = new Image(); i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.onload = () => yes(i); i.onerror = no; i.src = src; });
    // A few at a time, and patiently: the picture server says no when it is asked for too much at once.
    p = turn(async () => { for (const wait of [0, 1500, 5000]) { if (wait) await new Promise(r => setTimeout(r, wait * (1 + Math.random()))); try { return await load(thumb(pic, w)); } catch { } } return null; })
      .then(i => i || (/\.(svg|tiff?)$/i.test(pic) ? null : load(COMMONS + pic))).catch(() => null).then(i => { if (!i) pictures.delete(k); return i; }); pictures.set(k, p);
  }
  return p;
}

const asked = new Map();
/** Some ideas came without a picture. Wikipedia may have a free one by now. */
export async function morePictures(names) {
  const want = names.filter(s => !asked.has(s)).slice(0, 50);
  if (want.length) {
    const p = fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'pageimages', piprop: 'original', pilicense: 'free', pilimit: '50', titles: want.join('|'), format: 'json', formatversion: '2', origin: '*' }))
      .then(r => r.json()).then(j => new Map((j.query?.pages || []).map(g => [g.title, (g.original?.source || '').split('/wikipedia/commons/')[1]?.replace(/^thumb\//, '').split('?')[0] || '']))).catch(() => new Map());
    want.forEach(s => asked.set(s, p.then(m => m.get(s) || '')));
  }
  return new Map(await Promise.all(names.map(async s => [s, await (asked.get(s) || '')])));
}
