// A game's title as a pixel logo, for the link previews (make-art.js, make-freekicks-art.js).
// Pixel capitals drawn from 6×7 masks, where every mask column and row is given its own width and height in logo
// pixels: that is how a line is set broad and heavy or condensed, from the same letters. Each line is lit along the
// top of every stroke and Bayer-dithered darker towards its foot, the way the engine shades a wall, has a side
// extruded `depth` logo pixels down and to the right and an outline `edge` logo pixels thick round the lot, in `ink`,
// so the title holds over a busy scene.
import { Grid } from './png.js';

export const GLYPHS = {
  G: ['.####.', '##..##', '##....', '##.###', '##..##', '##..##', '.#####'],
  U: ['##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '######'],
  Y: ['##..##', '##..##', '##..##', '.####.', '..##..', '..##..', '..##..'],
  C: ['.####.', '##..##', '##....', '##....', '##....', '##..##', '.####.'],
  R: ['#####.', '##..##', '##..##', '#####.', '##.##.', '##..##', '##..##'],
  I: ['####', '.##.', '.##.', '.##.', '.##.', '.##.', '####'],
  K: ['##..##', '##.##.', '####..', '###...', '####..', '##.##.', '##..##'],
  E: ['######', '##....', '##....', '#####.', '##....', '##....', '######'],
  T: ['######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
  V: ['##..##', '##..##', '##..##', '##..##', '##..##', '.####.', '..##..'],
  A: ['.####.', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  N: ['##..##', '###.##', '######', '##.###', '##..##', '##..##', '##..##'],
  D: ['#####.', '##..##', '##..##', '##..##', '##..##', '##..##', '#####.'],
  F: ['######', '##....', '##....', '#####.', '##....', '##....', '##....'],
  S: ['.####.', '##..##', '##....', '.####.', '....##', '##..##', '.####.'],
};

const sum = a => a.reduce((s, v) => s + v, 0);
const edges = a => a.reduce((e, v) => (e.push(e.at(-1) + v), e), [0]);
const colsOf = (line, ch) => (ch === 'I' && line.icols) || line.cols;
export const lineWidth = line => sum([...line.text].map(ch => sum(colsOf(line, ch)))) + line.gap * (line.text.length - 1);

/* the title on a grid of `width`×`height` preview px at `px` preview px a logo pixel. lines, top to bottom:
   { text, cols, icols?, rows, gap, ramp, lit }, where cols and rows are each mask column's width and each row's
   height (icols for the narrower I), gap the logo pixels between letters, ramp the fill from top to foot and lit the
   top of every stroke. Each line's outline ends `right` preview px from the left edge (flush right), the first
   line's outline starts `top` px down, and each line sits `lead` logo px under the side of the one above. bayer is
   the engine's 4×4 matrix (engine.js BAYER) */
export function lettering(lines, { width, height, px, depth, lead, edge, ink, right, top, bayer }) {
  const w = width / px, h = height / px, fill = new Grid(w, h), at = new Grid(w, h), g = new Grid(w, h);
  const r = right / px - 1 - depth - edge;   // the last fill column: the side and the outline lie to its right
  let y0 = top / px + edge;
  for (const line of lines) {
    const ry = edges(line.rows), hgt = ry.at(-1);
    let x0 = r + 1 - lineWidth(line);
    for (const ch of line.text) {
      const cx = edges(colsOf(line, ch));
      GLYPHS[ch].forEach((row, j) => [...row].forEach((b, k) => {
        if (b === '#') for (let y = ry[j]; y < ry[j + 1]; y++) for (let x = cx[k]; x < cx[k + 1]; x++) { fill.set(x0 + x, y0 + y, 'f'); at.set(x0 + x, y0 + y, { line, t: y / (hgt - 1) }); }
      }));
      x0 += cx.at(-1) + line.gap;
    }
    y0 += hgt + depth + lead;
  }
  const isFill = (x, y) => fill.get(x, y) !== null;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (isFill(x, y)) continue;
    for (let k = 1; k <= depth; k++) if (isFill(x - k, y - k)) { g.set(x, y, ink); break; }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isFill(x, y)) continue;
    const { line, t } = at.get(x, y), n = line.ramp.length;
    g.set(x, y, !isFill(x, y - 1) ? line.lit : line.ramp[Math.max(0, Math.min(n - 1, Math.floor(t * n - .3 + (bayer[(y & 3) * 4 + (x & 3)] - .5) * 1.2)))]);
  }
  for (let k = 0; k < edge; k++) g.outline(ink, true);
  // ink any pocket the outline closes off (one sits in the E), so no speck of the scene shows through the letters
  const open = new Set(), todo = [0];
  while (todo.length) {
    const i = todo.pop();
    if (open.has(i) || g.p[i] !== null) continue;
    open.add(i);
    const x = i % w, y = (i - x) / w;
    if (x > 0) todo.push(i - 1); if (x < w - 1) todo.push(i + 1); if (y > 0) todo.push(i - w); if (y < h - 1) todo.push(i + w);
  }
  for (let i = 0; i < g.p.length; i++) if (g.p[i] === null && !open.has(i)) g.p[i] = ink;
  return g;
}

// the box of everything drawn on a logo grid, in preview pixels
export function boxOf(g, px) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.get(x, y) !== null) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0: x0 * px, y0: y0 * px, x1: (x1 + 1) * px, y1: (y1 + 1) * px };
}
