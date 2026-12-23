// @ts-check
/** Where an idea can be read on The Ask (theask.club): its own page, the page of what it rests on, or its shelf. */
const HOME = 'https://www.theask.club/nalanda';
// By subject number, in the order of SUBJECTS in app/motifs.js. The rest have no shelf there yet.
const SHELF = ['mathematics', 'physics', 'physics', 'physics', '', '', '', 'engineering', 'engineering', 'psychology', '', 'economics', 'philosophy'];
const DEEP = 2, FIRM = .4; // further down or weaker than this, the link stops making sense to a reader

export class Ask {
  /** @param {{topics:string[], ideas:number[][]}} data  @param {{off:Uint32Array,need:Uint32Array,strength:Uint8Array}} links  @param {Uint8Array} subject */
  constructor(data, links, subject) {
    this.links = links; this.subject = subject; this.page = new Map();
    data.ideas.forEach((ids, t) => ids.forEach(i => this.page.set(i, data.topics[t])));
  }
  /** @returns {{url:string, at:number, shelf:string}} `at` is the idea the page is about, or -1 for a shelf. */
  find(id) {
    const { off, need, strength } = this.links, reach = new Map([[id, 1]]); let layer = [id], at = this.page.has(id) ? id : -1;
    for (let d = 0; d < DEEP && at < 0; d++) {
      const next = new Map(); let best = FIRM;
      for (const a of layer) for (let e = off[a]; e < off[a + 1]; e++) { const b = need[e], w = reach.get(a) * strength[e] / 255; if (!reach.has(b) && w > (next.get(b) || 0)) next.set(b, w); }
      for (const [b, w] of next) if (this.page.has(b) && w >= best) { best = w; at = b; }
      next.forEach((w, b) => reach.set(b, w)); layer = [...next.keys()];
    }
    if (at >= 0) return { url: `${HOME}/${this.page.get(at)}`, at, shelf: '' };
    const shelf = SHELF[this.subject[id]] || ''; return { url: shelf ? `${HOME}/domain/${shelf}` : HOME, at: -1, shelf };
  }
}
