// @ts-check
/** Finds an idea by name, other name, or a misspelling of either. */
export const fold = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export class Search {
  /** @param {string[][]} names names[i] = [title, other name, ...], best known idea first */
  constructor(names) {
    this.names = names; const keys = [], owner = [];
    names.forEach((row, i) => row.forEach((s, k) => { const f = fold(k ? s : s.replace(/ \(.*\)$/, '')); if (f) { keys.push(f); owner.push(k ? -i - 1 : i); } }));
    this.owner = Int32Array.from(owner); this.start = new Int32Array(keys.length + 1);
    let at = 0; keys.forEach((k, i) => { this.start[i] = at; at += k.length + 2; }); this.start[keys.length] = at;
    this.text = '\n' + keys.join(' \n') + ' \n'; // every key sits between "\n" and " \n"
    this.keys = keys;
  }
  #key(pos) { let a = 0, b = this.keys.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.start[m] + 1 <= pos) a = m; else b = m - 1; } return a; }
  /** @returns {{id:number, via:string}[]} */
  find(query, most = 8) {
    const q = fold(query); if (!q) return [];
    const best = new Map(), n = this.names.length;
    const offer = (k, score) => {
      const o = this.owner[k], id = o < 0 ? -o - 1 : o;
      score -= (o < 0 ? .35 : 0) + Math.log2(2 + id) * .11 + Math.min(this.keys[k].length - q.length, 30) * .012;
      const old = best.get(id); if (!old || score > old.score) best.set(id, { id, score, via: o < 0 ? this.names[id].find((s, i) => i && fold(s) === this.keys[k]) || '' : '' });
    };
    const scan = (needle, score, cap) => { let p = -1, c = 0; while (c++ < cap && (p = this.text.indexOf(needle, p + 1)) >= 0) offer(this.#key(p + 1), score); };
    scan('\n' + q + ' \n', 4, 60); scan('\n' + q, 3, 4000); if (q.length > 1) scan(' ' + q, 2.2, 3000); if (q.length > 3) scan(q, 1.6, 1500);
    const words = q.split(' ');
    if (best.size < most && words.length > 1) { // all words, any order
      const long = words.reduce((a, b) => b.length > a.length ? b : a); let p = -1, c = 0;
      while (c++ < 4000 && (p = this.text.indexOf(long, p + 1)) >= 0) { const k = this.#key(p + 1), s = ' ' + this.keys[k]; if (words.every(w => s.includes(' ' + w))) offer(k, 1.8); }
    }
    if (q.length > 3 && ![...best.values()].some(b => b.score > .6)) this.#typo(q, offer);
    return [...best.values()].sort((a, b) => b.score - a.score).slice(0, most).map(({ id, via }) => ({ id, via }));
  }
  #typo(q, offer) {
    const room = q.length > 7 ? 2 : 1, m = q.length;
    for (let k = 0; k < this.keys.length; k++) {
      const s = this.keys[k]; if (s.length < m - room || (s[0] !== q[0] && s[1] !== q[1])) continue;
      let prev = [], cur = []; for (let j = 0; j <= m; j++) cur[j] = j;
      let two = null, over = false, least = 9; // the typed part may stop before the name does
      for (let i = 1; i <= s.length && !over; i++) {
        two = prev; prev = cur; cur = [i]; let low = i;
        for (let j = 1; j <= m; j++) {
          let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (s[i - 1] === q[j - 1] ? 0 : 1));
          if (i > 1 && j > 1 && s[i - 1] === q[j - 2] && s[i - 2] === q[j - 1]) v = Math.min(v, two[j - 2] + 1);
          cur[j] = v; if (v < low) low = v;
        }
        if (cur[m] < least) least = cur[m]; over = low > room;
      }
      if (least <= room) offer(k, 2.4 - least * .5);
    }
  }
}
