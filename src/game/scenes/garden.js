// The garden, an English back garden (see ../scene.js), after @backyardcricketuk's: a long, narrow striped lawn between
// tall hedges, a black net strung along the right-hand side, flower borders down both sides, a green turf mat with
// white creases at the batter's end, and at the far end a clipped hedge, raised vegetable beds, a timber hutch and
// tall trees beyond. Behind the batter the lawn gives onto the patio, which fades into the white page.
import {
  bayerAt, box, castShadow, clamp, growTree, hash, KIND_GRASS, kinds, leaves, noise, plot, rampOf, rgb, setCapture,
  capture, sphere,
} from '../../engine.js';
import { BACKSTOP, BATTER, BOWL_LINE_X, BOWLER, CREASE_X, EDGE_X, PITCH_Y, STUMPS_X, STUMPS_Z } from '../constants.js';
import { bakeGround, finishBake } from './common.js';

/* ---------- layout ----------
   World axes as everywhere (x runs screen down-right, y screen down-left; the batter is at +x, the bowler at -x).
   The garden runs along the pitch. Looking down it from behind the batter, the right-hand side is -y (the screen's
   upper right): a hedge, with a black net on poles in front of it from NET_FROM to the house end. The left-hand side
   (+y, nearer the camera) is a lower hedge, so it never hides the pitch. A clipped hedge closes the far end behind the
   bowler at x = END. Each hedge is a wall; a flower border runs inside each side (BEDS) */
export const END = -13.2, SIDE = -3.9, NEAR = 4.4;             // the end hedge's face, the right and left hedges' faces
export const NET_FROM = -8.6, NET_Y = SIDE + .25;               // the net runs from NET_FROM to the house end
const END_H = 2.2, SIDE_H = 2.4, NEAR_H = 1.7, NET_H = 2.9;      // heights: the hedges and the net
const DEEP = .9;                                                // a hedge's depth behind its face
const HOUSE_END = 12.2;                                         // where the side hedges stop, at the patio
export const PATIO_X = 12.05;                                          // the lawn ends at the patio
const MAT = { x0: 5, x1: 11.9, y0: -2.05, y1: 1.6 };            // the artificial-turf mat at the batter's end
/* the flower borders, the ground areas in bounds.beds: one along each side hedge (the right-hand one under the net)
   and the two raised vegetable beds at the far end. inBed(x, y) tells whether a point is in one */
export const BEDS = [
  { id: 'left', x0: END, y0: NEAR - .85, x1: PATIO_X, y1: NEAR },
  { id: 'right', x0: END, y0: NET_Y, x1: PATIO_X, y1: NET_Y + .6 },
];
const RAISED = [
  { x0: END + .15, y0: -2.25, x1: END + 1.05, y1: -1.05, canes: true },
  { x0: END + .15, y0: .35, x1: END + 1.05, y1: 3.3, canes: false },
];
const HUTCH = { x0: END + .15, y0: -3.45, x1: END + .85, y1: -2.5, h: 1.35 };
export const SIGN = { x: -8.2, y: NET_Y + .75, h: 1.85, r: .36 };
export const inBed = (x, y) => BEDS.some(b => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1);

/* ---------- colours ---------- */
const LIGHT = [[106, 160, 66], [118, 172, 72], [130, 182, 78], [142, 190, 86]];
const DARK = [[84, 136, 56], [94, 148, 60], [106, 158, 66], [118, 168, 72]];
const BARE = [[132, 112, 78], [146, 124, 86], [160, 138, 96], [172, 152, 108]];
const TURF = [[52, 122, 84], [60, 136, 92], [68, 148, 100], [78, 158, 108]];
const SOIL = [[74, 56, 44], [86, 66, 50], [98, 76, 56], [110, 86, 62]];
const SLAB = [[176, 168, 152], [184, 176, 160], [192, 184, 168], [200, 192, 176]];
const NEIGHBOUR = [[96, 140, 62], [108, 150, 68], [120, 160, 74]];
const TUFTS = [[30, 60, 34], [50, 96, 44], [84, 136, 56], [124, 172, 74], [170, 204, 104]];
const HEDGE = [[34, 70, 42], [46, 88, 48], [60, 104, 54], [78, 120, 60]];
const PRIVET = [[56, 92, 46], [70, 110, 52], [88, 128, 60], [110, 146, 70]];
const BLOOMS = [[226, 70, 86], [244, 196, 66], [196, 120, 214], [246, 240, 228], [240, 128, 60], [120, 150, 230]];
const FOLIAGE = [[62, 104, 50], [84, 128, 58], [112, 150, 70]];
const TIMBER = [146, 110, 76], HUTCH_WOOD = [120, 84, 56], CANE = [196, 172, 112], NET = rgb(26, 28, 28), POLE = [40, 44, 42];
const SIGN_RED = [234, 88, 48], BUTT = [56, 98, 64], LINE = rgb(244, 244, 236);

/* ---------- ground ---------- */
const ramp = (r, t, ix, iy) => rgb(...r[clamp(Math.floor(t * r.length + (bayerAt(ix, iy) - .5) * .6), 0, r.length - 1)]);
// a ragged, dithered fade into the white page, d units past where it starts over a run of len
const faded = (d, len, x, y, fine) => d + (noise(x * 1.1, y * 1.1) - .5) * 1.2 > len || d > 0 && fine < d / len;
function lawn(x, y, ix, iy, i, fine) {
  // worn patches: the bowler's landing spot, a patch on a length, and a few the grass has given up on
  const bowl = ((x - (BOWL_LINE_X - .6)) / 1.6) ** 2 + ((y - PITCH_Y + .1) / .9) ** 2;
  const length = ((x - 3.6) / 1.1) ** 2 + ((y - PITCH_Y - .2) / .7) ** 2;
  const scuff = noise(x * .5 + 7, y * .5 + 2) + (noise(x * 1.8, y * 1.8) - .5) * .3;
  const worn = Math.max(1 - bowl - (noise(x * 2, y * 2) - .5) * .5, .7 - length - (noise(x * 2.4, y * 2.4) - .5) * .5, (scuff - .86) * 4);
  if (worn > .1) return ramp(BARE, .3 + worn * .5 + (fine - .5) * .3, ix, iy);
  if (worn > -.08 && fine < .5) return ramp(DARK, .2, ix, iy);
  // mowing stripes down the length of the garden, with a softer tone where the shade of the hedges falls
  const stripe = Math.floor((y + 40) / 1.15) % 2, t = .5 + (noise(x * .3, y * .3) - .5) * .5 + (fine - .5) * .16;
  if (Math.min(y - SIDE, NEAR - y, x - END) < .3 && fine < .5) kinds[i] = KIND_GRASS;
  return ramp(stripe ? LIGHT : DARK, t, ix, iy);
}
function mat(x, y, ix, iy, fine) {
  // white creases across it at the popping crease and the stumps, its seams, and the scuffs where the batter stands
  if ((Math.abs(x - CREASE_X) < .05 || Math.abs(x - STUMPS_X) < .05) && y > MAT.y0 + .25 && y < MAT.y1 - .25) return LINE;
  if (Math.abs(x - 6.05) < .03 || Math.abs(y - (PITCH_Y - .05)) < .025 && x > 6.05) return rgb(...TURF[0]);
  const edge = Math.min(x - MAT.x0, MAT.x1 - x, y - MAT.y0, MAT.y1 - y) < .08;
  const scuff = Math.hypot((x - BATTER.x) / 1.2, (y - BATTER.y) / .7) < 1 ? -.25 : 0;
  const head = x < 6.05 ? .3 : 0;                                 // the end panel is newer and brighter
  return ramp(TURF, .45 + head + scuff + (noise(x * 1.5, y * 1.5) - .5) * .45 + (fine - .5) * .2 - (edge ? .4 : 0), ix, iy);
}
function bed(x, y, ix, iy, i, fine) {
  if (fine > .82) kinds[i] = KIND_GRASS;
  return ramp(SOIL, .5 + (noise(x * 3, y * 3) - .5) * .8 + (fine - .5) * .3, ix, iy);
}
function groundColor(x, y, ix, iy, i) {
  const fine = hash(ix, iy);
  // past the patio behind the batter, the page
  if (faded(x - EDGE_X, 1.4, x, y, fine)) return 0;
  const under = Math.max(y - NEAR, SIDE - y, END - x);
  if (under >= 0) {
    // under a hedge: soil. Past it: the neighbours' lawns and the ground under the trees, fading into the page
    if (under < DEEP + .1) return ramp(SOIL, .3 + (fine - .5) * .4, ix, iy);
    const d = under - DEEP - .1, far = END - x === under;
    if (faded(d, far ? 3.4 : y > NEAR ? 1.2 : 2.4, x, y, fine)) return 0;
    kinds[i] = KIND_GRASS;
    return ramp(far ? HEDGE : NEIGHBOUR, .45 + (noise(x * .6, y * .6) - .5) * .7 + (fine - .5) * .2, ix, iy);
  }
  if (x > PATIO_X) {
    const a = (y + 40) % .9, b = (x - PATIO_X) % .9;
    if (a < .05 || b < .05) return rgb(...SLAB[0]);
    return ramp(SLAB, .5 + (hash(Math.floor((y + 40) / .9), Math.floor(x / .9)) - .5) * .5 + (fine - .5) * .2, ix, iy);
  }
  if (x > MAT.x0 && x < MAT.x1 && y > MAT.y0 && y < MAT.y1) return mat(x, y, ix, iy, fine);
  if (inBed(x, y)) return bed(x, y, ix, iy, i, fine);
  return lawn(x, y, ix, iy, i, fine);
}

/* ---------- hedges ----------
   A clipped hedge: a solid block of small leaves, its top a little uneven, its faces bulging here and there. Only the
   faces the camera sees are drawn (the top, +y and +x), each pixel in a leafy dither of the hedge's ramp */
function hedge(x0, y0, x1, y1, h, tones, seed) {
  const r = tones.map(c => rampOf(c)), step = .04;
  const top = (a, b) => h + (noise(a * 1.8 + seed, b * 1.8) - .5) * .28;
  const leaf = (a, b, z, base) => {
    const n = noise(a * 5 + seed, b * 5 + z * 5) + (hash(a * 31 + z * 7, b * 29 + seed) - .5) * .5;
    const kind = clamp(Math.floor(noise(a * .5 + seed, b * .5 + z * .3) * tones.length * 1.2), 0, tones.length - 1);
    return r[kind][clamp(Math.floor(base + (n - .5) * 2.2), 0, 4)];
  };
  for (let a = x0; a <= x1; a += step) for (let b = y0; b <= y1; b += step) plot(a, b, top(a, b), leaf(a, b, 0, 3.3));
  for (let a = x0; a <= x1; a += step) for (let z = 0; z <= top(a, y1); z += step)
    plot(a, y1 + (noise(a * 2 + seed, z * 2) - .5) * .14, z, leaf(a, y1, z, 2.2 - (z < .4 ? .6 : 0)));
  for (let b = y0; b <= y1; b += step) for (let z = 0; z <= top(x1, b); z += step)
    plot(x1 + (noise(b * 2 + seed, z * 2) - .5) * .14, b, z, leaf(x1, b, z, 1.3 - (z < .4 ? .6 : 0)));
  for (let a = x0; a <= x1; a += .45) for (let b = y0; b <= y1; b += .45) for (let z = .4; z < h; z += .6) castShadow(a, b, z, .45, 1, .6);
}
// a few loose sprigs on top of a hedge that sway in the wind, so it is not a dead block
function sprigs(x0, y0, x1, y1, h, tones, seed) {
  const n = Math.round((x1 - x0) * (y1 - y0) * 1.4);
  for (let k = 0; k < n; k++) {
    const x = x0 + hash(k, seed) * (x1 - x0), y = y0 + hash(k, seed + 1) * (y1 - y0);
    setCapture([]);
    sphere(x, y, h + .08 + hash(k, seed + 2) * .12, .1 + hash(k, seed + 3) * .06, tones[(hash(k, seed + 4) * tones.length) | 0], 'rough');
    leaves.push({ x, y, z: 3.2, k: 2 * k + 1, r: .1, pixels: capture });
    setCapture(null);
  }
}

/* ---------- the net ----------
   Black netting in a diamond mesh, hung from a line along the tops of thin dark poles: the hedge shows through it */
function net() {
  const y = NET_Y, gap = .5, poles = [];
  for (let x = NET_FROM; x <= HOUSE_END + .01; x += (HOUSE_END - NET_FROM) / 7) poles.push(x);
  for (let x = NET_FROM; x <= HOUSE_END; x += .02) {
    const sag = .12 * Math.sin(((x - NET_FROM) % ((HOUSE_END - NET_FROM) / 7)) / ((HOUSE_END - NET_FROM) / 7) * Math.PI);
    for (let z = .05; z <= NET_H - sag; z += .02) {
      const p = (x + z + 40) % gap, q = (x - z + 40) % gap;
      if ((p < .022 || q < .022) && hash(x * 50, z * 50) > .3) plot(x, y, z, NET);
    }
    for (const dz of [0, .03]) plot(x, y, NET_H - sag + dz, rgb(46, 48, 46));
  }
  for (const x of poles) {
    box(x - .05, y - .05, 0, x + .05, y + .05, NET_H + .1, POLE, x * 5 | 0);
    castShadow(x, y, NET_H * .6, .08);
  }
}

/* ---------- the far end ---------- */
// a raised vegetable bed: a frame of timber boards round a bed of soil, with leafy crops, and in one a row of bamboo
// canes tied in wigwams with runner beans climbing them
function raisedBed({ x0, y0, x1, y1, canes }, seed) {
  const h = .42, t = .08;
  box(x0, y0, 0, x1, y0 + t, h, TIMBER, seed);
  box(x0, y1 - t, 0, x1, y1, h, TIMBER, seed + 1);
  box(x0, y0, 0, x0 + t, y1, h, TIMBER, seed + 2);
  box(x1 - t, y0, 0, x1, y1, h, TIMBER, seed + 3);
  const soil = rampOf(SOIL[1]);
  for (let x = x0 + t; x < x1 - t; x += .04) for (let y = y0 + t; y < y1 - t; y += .04) plot(x, y, h - .06, soil[2 + (hash(x * 9, y * 9) > .7 ? 1 : 0)]);
  // planks between boards
  for (let y = y0; y <= y1; y += .02) plot(x1 + .005, y, h * .5, rampOf(TIMBER)[0]);
  const n = Math.round((y1 - y0) * 7);
  for (let k = 0; k < n; k++) {
    const x = x0 + .2 + hash(k, seed) * (x1 - x0 - .4), y = y0 + .2 + hash(k, seed + 1) * (y1 - y0 - .4);
    setCapture([]);
    sphere(x, y, h + .1 + hash(k, seed + 2) * .25, .12 + hash(k, seed + 3) * .08, FOLIAGE[(hash(k, seed + 4) * 3) | 0], 'rough');
    if (hash(k, seed + 5) > .7) plot(x + .08, y, h + .3, rgb(...BLOOMS[(hash(k, seed + 6) * BLOOMS.length) | 0]));
    leaves.push({ x, y, z: 3.3, k: 2 * k + 1, r: .1, pixels: capture });
    setCapture(null);
  }
  if (!canes) return;
  // wigwams: four canes leaning in to a tie at the top, beans climbing them
  const cx = (x0 + x1) / 2;
  for (let w = 0; w < 2; w++) {
    const cy = y0 + (w + .5) * (y1 - y0) / 2, top = [cx, cy, 1.95 + w * .1];
    for (const [dx, dy] of [[-.3, -.22], [.3, -.22], [-.3, .22], [.3, .22]]) {
      const from = [cx + dx, cy + dy, h - .05];
      for (let s = 0; s <= 1; s += .02) {
        const p = from.map((v, k) => v + (top[k] - v) * s);
        plot(p[0], p[1], p[2], rampOf(CANE)[s > .9 ? 4 : 3]);
        if (hash(s * 50 + dx * 7, w + dy * 3) > .72 && s < .85) {
          setCapture([]);
          sphere(p[0] + .05, p[1], p[2], .08, FOLIAGE[(hash(s * 40, dx + w) * 3) | 0], 'rough');
          leaves.push({ x: p[0], y: p[1], z: 3.3, k: (s * 50) | 0, r: .06, pixels: capture });
          setCapture(null);
        }
      }
    }
    castShadow(cx, cy, 1, .4, 1, .8);
  }
}
// the timber hutch: a cabinet on short legs with an open front of two shelves, and a sloping lid
function hutch({ x0, y0, x1, y1, h }) {
  for (const [lx, ly] of [[x1 - .06, y0 + .06], [x1 - .06, y1 - .06]]) box(lx - .04, ly - .04, 0, lx + .04, ly + .04, .3, HUTCH_WOOD, 3);
  box(x0, y0, .3, x1, y1, h, HUTCH_WOOD, 71);
  const tone = rampOf(HUTCH_WOOD);
  // the open front: dark shelves inside a frame
  for (let y = y0 + .08; y <= y1 - .08; y += .02) for (let z = .38; z <= h - .08; z += .02) {
    const shelf = Math.abs(z - (.3 + h) / 2) < .035;
    plot(x1 + .005, y, z, shelf ? tone[3] : rgb(40, 32, 28));
  }
  box(x0 - .05, y0 - .05, h, x1 + .08, y1 + .05, h + .06, [92, 64, 44], 72);
  castShadow((x0 + x1) / 2, (y0 + y1) / 2, .8, .55, 1, .8);
}
// the round orange marker sign on a pole, its face turned down the garden
function sign({ x, y, h, r }) {
  box(x - .14, y - .14, 0, x + .14, y + .14, .06, [70, 70, 72], 5);
  box(x - .025, y - .025, 0, x + .025, y + .025, h, [200, 196, 188], 6);
  const tone = rampOf(SIGN_RED);
  for (let a = 0; a < 6.283; a += .03) for (let q = 0; q <= r; q += .02)
    plot(x + .03, y + Math.cos(a) * q, h + r + Math.sin(a) * q, q > r - .05 ? tone[4] : tone[q < r * .55 && Math.sin(a) > .2 ? 3 : 2]);
  castShadow(x, y, h + r, r, 1, .6);
  castShadow(x, y, h * .5, .05);
}
// the water butt behind the stumps, where the lane has its oil drum: a ribbed green barrel with a lid and a tap
function waterButt({ x, y, r, h }) {
  const tone = rampOf(BUTT);
  for (let a = 0; a < 6.283; a += .025) for (let z = 0; z <= h; z += .04) {
    const nx = Math.cos(a), ny = Math.sin(a), rib = z % .26 < .05;
    plot(x + nx * r, y + ny * r, z, tone[clamp(Math.round(2.1 + .9 * nx + .7 * ny) + (rib ? 1 : 0), 0, 4)]);
  }
  for (let a = 0; a < 6.283; a += .05) for (let q = 0; q < r + .03; q += .04) plot(x + Math.cos(a) * q, y + Math.sin(a) * q, h + .02, tone[q > r - .06 ? 4 : 1]);
  box(x - .08 - r, y - .05, .18, x - r + .02, y + .05, .26, [180, 180, 176], 9);
  for (let z = .2; z <= h; z += .3) castShadow(x, y, z, r);
}
// a flowering plant in a border: a mound of leaves with blooms on top, swaying a little
function flowers(x, y, r, h, seed) {
  const bloom = BLOOMS[(hash(seed, 2) * BLOOMS.length) | 0];
  for (let n = 0; n < 9; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r, z = .12 + hash(n, seed + 2) * (h - .12);
    setCapture([]);
    sphere(x + Math.cos(a) * d, y + Math.sin(a) * d * .6, z, .09 + hash(n, seed + 3) * .06, FOLIAGE[(hash(n, seed + 4) * 3) | 0], 'rough');
    if (hash(n, seed + 5) > .35) plot(x + Math.cos(a) * d, y + Math.sin(a) * d * .6, z + .1, rgb(...bloom));
    if (hash(n, seed + 6) > .6) plot(x + Math.cos(a) * d + .05, y + Math.sin(a) * d * .6, z + .07, rgb(...bloom));
    leaves.push({ x, y, z: 3.3, k: 2 * n + 1, r: .08, pixels: capture });
    setCapture(null);
  }
}
function borders() {
  for (const b of BEDS) {
    const mid = (b.y0 + b.y1) / 2, w = b.y1 - b.y0;
    for (let x = b.x0 + .4, k = 0; x < b.x1 - .2; x += .55 + hash(k, b.y0) * .5, k++) {
      // keep the border by the batter low, so nothing stands between the camera and the mat
      const nearMat = x > MAT.x0 - .5 && b.id === 'left';
      flowers(x, mid + (hash(k, 3) - .5) * w * .4, .22 + hash(k, 4) * .12, nearMat ? .35 : .45 + hash(k, 5) * .3, 900 + k * 13 + (b.id === 'left' ? 0 : 500));
    }
  }
}

/* ---------- the stumps ----------
   Plastic stumps: three white stumps banded in red, with orange feet and yellow bails, drawn in place of the lane's
   bricks (see draw.js). Bowled, they kick back and splay, and the bails fly */
const STUMP_RED = rgb(222, 52, 48), STUMP_WHITE = rgb(240, 238, 230), STUMP_FOOT = rgb(240, 128, 40), BAIL = rgb(246, 218, 60);
function stumps(at, u, seed) {
  const h = STUMPS_Z + .12;
  [-.12, 0, .12].forEach((dy, k) => {
    const lean = u * (.9 + hash(k, seed) * .7), side = (hash(k, seed + 1) - .5) * u * .8;
    for (let s = 0; s <= h; s += .02) {
      const x = at.x + Math.sin(lean) * s, y = at.y + dy + side * s, z = Math.cos(lean) * s;
      const band = s < .1 ? STUMP_FOOT : (s * 7.5 | 0) % 2 ? STUMP_RED : STUMP_WHITE;
      for (const [ox, oy] of [[0, 0], [.025, 0], [0, .025], [.025, .025]]) plot(x + ox - .0125, y + oy - .0125, z, band);
    }
    castShadow(at.x, at.y + dy, h * .6, .05);
  });
  // the bails, on top or flying back
  for (const k of [0, 1]) {
    const x = at.x + u * (.5 + k * .4), y = at.y + (k ? .06 : -.06) + u * (k ? .5 : -.3), z = h + .02 + u * (1 - u) * 1.6 - (u > .9 ? (u - .9) * 6 : 0);
    for (let a = -.06; a <= .06; a += .02) plot(x, y + a, Math.max(.02, z), BAIL);
  }
}

function bake() {
  bakeGround(groundColor);
  // beyond the end hedge, tall trees; beyond the right-hand hedge, a neighbour's tree
  growTree(END - 2.6, -2.2, 1.35, 460, 120);
  growTree(END - 2.2, 2.4, 1.2, 420, 340);
  growTree(END - 4.2, .2, 1.5, 480, 560);
  growTree(-4.6, SIDE - DEEP - 1.6, 1.1, 380, 780);
  // the hedges: the far end, the right-hand side and the left (lower, nearer the camera)
  hedge(END - DEEP, SIDE - DEEP, END, NEAR + DEEP, END_H, HEDGE, 11);
  hedge(END, SIDE - DEEP, HOUSE_END, SIDE, SIDE_H, [HEDGE[0], PRIVET[1], HEDGE[2]], 23);
  hedge(END, NEAR, HOUSE_END, NEAR + DEEP, NEAR_H, [PRIVET[0], HEDGE[1], PRIVET[2]], 37);
  sprigs(END - DEEP, SIDE - DEEP, END, NEAR + DEEP, END_H, PRIVET, 41);
  sprigs(END, SIDE - DEEP, HOUSE_END, SIDE, SIDE_H, PRIVET, 43);
  sprigs(END, NEAR, HOUSE_END, NEAR + DEEP, NEAR_H, PRIVET, 47);
  net();
  borders();
  RAISED.forEach((r, k) => raisedBed(r, 50 + k * 10));
  hutch(HUTCH);
  sign(SIGN);
  waterButt(BACKSTOP);
  finishBake();
}

/* ---------- bounds and props ----------
   The hedges and the net are walls (see ../scene.js). A ball clear over a hedge or the net is gone, into a
   neighbour's garden; off any of them it comes back. bounds.beds are the flower borders (ground, not walls) */
const ALONG = [END - 1, HOUSE_END + 4];
export const GARDEN = {
  id: 'garden',
  bake,
  tufts: TUFTS,
  bounds: {
    walls: [
      { id: 'end', axis: 'x', at: END, facing: 1, top: () => END_H },
      { id: 'hedge', axis: 'y', at: SIDE, facing: 1, span: [ALONG[0], NET_FROM], top: () => SIDE_H },
      { id: 'net', axis: 'y', at: NET_Y, facing: 1, span: [NET_FROM, ALONG[1]], top: () => NET_H },
      { id: 'hedge', axis: 'y', at: NEAR, facing: -1, span: ALONG, top: () => NEAR_H },
    ],
    boundary: { x: Infinity, y: Infinity },   // no boundary line: there is no score in chill mode
    matchBoundary: { x: PATIO_X, y: Infinity }, // in a match, the patio's edge behind the batter (see garden-match.js)
    edge: { x: EDGE_X, y: Infinity },          // past the patio behind the batter
    beds: BEDS,
  },
  /* the water butt behind the stumps (the backstop), the stumps, the sign's pole, and at the far end the raised beds
     and the hutch: these have no bounce of their own, so a ball off them counts as off the end hedge behind them */
  props: [
    { x: BACKSTOP.x, y: BACKSTOP.y, r: BACKSTOP.r, h: BACKSTOP.h, bounce: .3 },
    { x0: STUMPS_X - .16, y0: PITCH_Y - .32, x1: STUMPS_X + .16, y1: PITCH_Y + .32, h: STUMPS_Z, bounce: .25 },
    { x: SIGN.x, y: SIGN.y, r: .08, h: SIGN.h + SIGN.r * 2, bounce: .35 },
    ...RAISED.map(({ x0, y0, x1, y1 }) => ({ x0, y0, x1, y1, h: .42 })),
    { x0: HUTCH.x0, y0: HUTCH.y0, x1: HUTCH.x1, y1: HUTCH.y1, h: HUTCH.h },
  ],
  spots: { batter: BATTER, bowler: BOWLER, stumps: { x: STUMPS_X, y: PITCH_Y }, backstop: BACKSTOP },
  spectators: [],
  drawStumps: stumps,
};
