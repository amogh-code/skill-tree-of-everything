// @ts-check
/** Reads the compact data files. Ideas are numbered by how well known they are: 0 is the best known. */

/** Unpacks a gzip file, both when the server leaves it packed and when it does not. */
export async function unpack(buf) {
  const head = new Uint8Array(buf, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return buf;
  return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

/** Where every leaf and joint of the tree stands. */
export function readTree(buf) {
  const [magic, n, all, links] = new Uint32Array(buf, 0, 4);
  if (magic !== 0x33454554) throw new Error('Not a tree file');
  let at = 16;
  const X = new Uint16Array(buf, at, all); at += all * 2;
  const Y = new Uint16Array(buf, at, all); at += all * 2;
  const P = new Uint32Array(buf.slice(at, at + all * 4)); at += all * 4;
  const x = new Float32Array(all), y = new Float32Array(all), parent = new Int32Array(all);
  for (let i = 0; i < all; i++) { x[i] = X[i] / 65535 * 3 - 1.5; y[i] = Y[i] / 65535 * 2.4 - 1.2; parent[i] = P[i] - 1; }
  const bytes = () => { const a = new Uint8Array(buf, at, n); at += n; return a; };
  return { n, all, links, x, y, parent, subject: bytes(), eighths: bytes(), fame: bytes() };
}

/** Which idea needs which: `need[off[i]..off[i+1]]`, strongest first, with a strength of 1 to 255. */
export function readLinks(buf, n, links) {
  const need = new Uint32Array(buf, 0, links), deg = new Uint8Array(buf, links * 4, n), strength = new Uint8Array(buf, links * 4 + n, links);
  const off = new Uint32Array(n + 1);
  for (let i = 0; i < n; i++) off[i + 1] = off[i] + deg[i];
  return { off, need, strength };
}
