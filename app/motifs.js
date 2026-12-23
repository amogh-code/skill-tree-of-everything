// @ts-check
/** The block-print motifs: one shape and one dye for each subject. */
export const INK = '#232C74', CLOTH = '#F6CFC8', MILK = '#FFF8EE';
export const SUBJECTS = [
  ['Maths', '#B5172B'], ['Physics', '#2B3A9B'], ['Space', '#5B2F91'], ['Chemistry', '#F2B705'], ['Earth', '#8A4B2A'], ['Life', '#3C8D3A'],
  ['Medicine', '#FFF8EE'], ['Computing', '#0E8C8C'], ['Engineering', '#51607A'], ['Mind', '#D9337A'], ['Society', '#4C9BD0'], ['Economics', '#97A01B'],
  ['Philosophy', '#8C2F6B'], ['Language', '#74C5A2'], ['Arts', '#F0638C'], ['History', '#6B1D2A'], ['Everyday', '#FBE08A'],
];
const pale = s => [3, 6, 16, 13].includes(s);

/** Petals around a middle. `f(t)` is the half-width along a petal of length 1. */
function petals(c, n, r, w, fill, spin = 0, tip = .5) {
  c.fillStyle = fill;
  for (let k = 0; k < n; k++) {
    c.save(); c.rotate(spin + k / n * Math.PI * 2); c.beginPath(); c.moveTo(0, 0);
    c.bezierCurveTo(w, -r * .3, w, -r * (1 - .2 * tip), 0, -r); c.bezierCurveTo(-w, -r * (1 - .2 * tip), -w, -r * .3, 0, 0); c.fill(); c.restore();
  }
}
const disc = (c, x, y, r, fill) => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };

/** Draws a motif of radius r around 0,0. */
export function motif(c, s, r) {
  const d = SUBJECTS[s][1], hi = pale(s) ? '#B5172B' : MILK, lo = pale(s) ? INK : '#F2B705';
  c.save(); c.lineJoin = c.lineCap = 'round';
  switch (s) {
    case 0: petals(c, 8, r, r * .3, d); petals(c, 8, r * .62, r * .16, hi, Math.PI / 8); disc(c, 0, 0, r * .2, lo); break;
    case 1: for (let k = 0; k < 9; k++) { c.save(); c.rotate(k / 9 * Math.PI * 2); c.fillStyle = k % 3 ? d : hi; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(r * .7, -r * .25, r * .25, -r * .97); c.quadraticCurveTo(-r * .1, -r * .5, 0, 0); c.fill(); c.restore(); } disc(c, 0, 0, r * .22, lo); break;
    case 2: petals(c, 6, r, r * .17, d); petals(c, 6, r * .7, r * .15, d, Math.PI / 6); disc(c, 0, 0, r * .36, d); disc(c, 0, 0, r * .22, hi); break;
    case 3: disc(c, 0, r * .12, r * .78, d); c.fillStyle = d; c.beginPath(); c.moveTo(-r * .3, -r * .5); c.lineTo(-r * .42, -r); c.lineTo(0, -r * .72); c.lineTo(r * .42, -r); c.lineTo(r * .3, -r * .5); c.fill(); for (const [x, y] of [[0, .12], [-.32, 0], [.32, 0], [-.2, .42], [.2, .42]]) disc(c, x * r, y * r, r * .14, hi); break;
    case 4: c.fillStyle = d; c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(-r * 1.1, r * .6, -r, -r * .3, -r * .62, -r * .85); c.lineTo(-r * .25, -r * .35); c.lineTo(0, -r); c.lineTo(r * .25, -r * .35); c.lineTo(r * .62, -r * .85); c.bezierCurveTo(r, -r * .3, r * 1.1, r * .6, 0, r); c.fill(); petals(c, 1, r * .1, r * .3, hi); c.fillStyle = hi; c.beginPath(); c.ellipse(0, r * .25, r * .2, r * .42, 0, 0, 7); c.fill(); break;
    case 5: c.fillStyle = d; c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(-r * 1.05, r * .3, -r * .6, -r * .7, 0, -r); c.bezierCurveTo(r * .6, -r * .7, r * 1.05, r * .3, 0, r); c.fill(); c.strokeStyle = hi; c.lineWidth = r * .09; c.beginPath(); c.moveTo(0, r * .8); c.lineTo(0, -r * .65); for (const y of [.45, .1, -.25]) { c.moveTo(0, y * r); c.lineTo(-r * .38, y * r - r * .25); c.moveTo(0, y * r); c.lineTo(r * .38, y * r - r * .25); } c.stroke(); break;
    case 6: for (const [a, w] of [[-1.15, .26], [1.15, .26], [-.6, .3], [.6, .3], [0, .34]]) { c.save(); c.translate(0, r * .55); c.rotate(a); petals(c, 1, r * 1.5, r * w, '#F0638C'); petals(c, 1, r * 1.3, r * w * .72, d); c.restore(); } break;
    case 7: c.fillStyle = d; for (let k = 0; k < 4; k++) { c.save(); c.rotate(k * Math.PI / 2); c.beginPath(); c.roundRect(r * .06, r * .06, r * .78, r * .78, [r * .1, r * .45, r * .1, r * .45]); c.fill(); c.restore(); } for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; disc(c, Math.cos(a) * r * .62, Math.sin(a) * r * .62, r * .16, hi); } disc(c, 0, 0, r * .16, lo); break;
    case 8: petals(c, 12, r, r * .2, d, 0, 2.6); disc(c, 0, 0, r * .62, hi); disc(c, 0, 0, r * .46, d); disc(c, 0, 0, r * .18, lo); break;
    case 9: c.fillStyle = d; c.beginPath(); c.moveTo(r * .55, -r * .95); c.bezierCurveTo(-r * .2, -r * .9, -r * .95, -r * .3, -r * .8, r * .35); c.bezierCurveTo(-r * .6, r * 1.1, r * .6, r * 1.15, r * .78, r * .3); c.bezierCurveTo(r * .9, -r * .3, r * .1, -r * .35, r * .55, -r * .95); c.fill(); disc(c, 0, r * .3, r * .42, hi); disc(c, 0, r * .3, r * .22, d); break;
    case 10: for (const [x, y] of [[0, -.5], [-.46, .3], [.46, .3]]) { disc(c, x * r, y * r, r * .47, d); disc(c, x * r, y * r, r * .2, hi); } break;
    case 11: petals(c, 16, r, r * .13, d, 0, 2); disc(c, 0, 0, r * .55, d); c.strokeStyle = hi; c.lineWidth = r * .09; c.beginPath(); c.arc(0, 0, r * .42, 0, 7); c.stroke(); disc(c, 0, 0, r * .2, hi); break;
    case 12: c.fillStyle = d; c.beginPath(); c.moveTo(0, -r); c.bezierCurveTo(r * .85, -r * .2, r * .7, r * .6, 0, r * .75); c.bezierCurveTo(-r * .7, r * .6, -r * .85, -r * .2, 0, -r); c.fill(); c.fillStyle = hi; c.beginPath(); c.moveTo(0, -r * .5); c.quadraticCurveTo(r * .35, r * .1, 0, r * .45); c.quadraticCurveTo(-r * .35, r * .1, 0, -r * .5); c.fill(); c.fillStyle = '#3C8D3A'; for (const m of [-1, 1]) { c.beginPath(); c.moveTo(0, r * .98); c.quadraticCurveTo(m * r * .9, r * .9, m * r * .75, r * .2); c.quadraticCurveTo(m * r * .4, r * .75, 0, r * .98); c.fill(); } break;
    case 13: c.fillStyle = d; c.beginPath(); c.moveTo(-r * .2, -r * .9); c.bezierCurveTo(-r * .7, -r * .2, -r * .5, r * .3, -r * .95, r * .7); c.quadraticCurveTo(-r * .6, r * .6, -r * .45, r * .95); c.quadraticCurveTo(-r * .2, r * .62, 0, r * .95); c.quadraticCurveTo(r * .2, r * .62, r * .45, r * .95); c.quadraticCurveTo(r * .6, r * .6, r * .95, r * .7); c.bezierCurveTo(r * .5, r * .3, r * .7, -r * .2, r * .2, -r * .9); c.fill(); for (const x of [-.25, 0, .25]) disc(c, x * r, r * (.35 - Math.abs(x) * .6), r * .09, hi); break;
    case 14: for (let k = -3; k <= 3; k++) { c.save(); c.translate(0, r * .7); c.rotate(k * .36); petals(c, 1, r * 1.6, r * .26, k % 2 ? d : hi, 0, 2.4); c.restore(); } c.fillStyle = '#3C8D3A'; c.beginPath(); c.moveTo(-r * .3, r * .35); c.lineTo(r * .3, r * .35); c.lineTo(0, r); c.fill(); break;
    case 15: petals(c, 5, r, r * .42, d, 0, 2); petals(c, 5, r * .66, r * .2, hi, 0, 1); disc(c, 0, 0, r * .2, lo); break;
    default: c.fillStyle = d; c.beginPath(); c.moveTo(-r * .1, -r * .85); c.bezierCurveTo(r * 1.1, -r * .9, r * 1.05, r * .9, -r * .1, r * .9); c.bezierCurveTo(-r * .95, r * .8, -r * .7, -r * .4, -r * .1, -r * .85); c.fill(); c.fillStyle = '#3C8D3A'; c.beginPath(); c.ellipse(-r * .3, -r * .78, r * .42, r * .16, -.5, 0, 7); c.fill(); disc(c, r * .15, r * .1, r * .16, hi);
  }
  c.restore();
}

/** A round frame of petals with a window in the middle of radius .74 r. `full` of 1 colours every petal. */
export function frame(c, s, r, full = 1) {
  const d = SUBJECTS[s][1], n = r > 90 ? 28 : 18, on = Math.round(full * n);
  for (let k = 0; k < n; k++) {
    c.save(); c.rotate((k + .5) / n * Math.PI * 2); disc(c, 0, -r * .84, r * Math.PI / n * .84 * 1.12, k < on ? d : MILK);
    if (k >= on) { c.strokeStyle = d; c.lineWidth = Math.max(1, r * .012); c.stroke(); } else disc(c, 0, -r * .88, r * .034, pale(s) ? '#B5172B' : MILK);
    c.restore();
  }
  disc(c, 0, 0, r * .8, INK); disc(c, 0, 0, r * .765, MILK);
}
export const WINDOW = .735;

export const CELL = 128, COLS = 4;
/** All motifs on one sheet, for the graphics card. */
export function sheet() {
  const a = document.createElement('canvas'); a.width = CELL * COLS; a.height = CELL * 8; const c = a.getContext('2d');
  for (let s = 0; s < SUBJECTS.length; s++) { c.save(); c.translate((s % COLS + .5) * CELL, (Math.floor(s / COLS) + .5) * CELL); disc(c, 0, 0, CELL * .49, MILK); motif(c, s, CELL * .38); c.restore(); }
  return a;
}

/** Prints a picture into a round window of diameter d: photos fill it, drawings fit in it. */
export function print(c, i, d, pic) {
  const w = i.naturalWidth, h = i.naturalHeight, whole = !/\.jpe?g$/i.test(pic), z = whole ? d / Math.hypot(w, h) * 1.06 : d / Math.min(w, h);
  c.drawImage(i, -w * z / 2, -h * z * (!whole && h > w ? .38 : .5), w * z, h * z);
}
