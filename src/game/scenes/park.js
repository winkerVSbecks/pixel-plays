// The park, the chill-mode scene (see ../scene.js): dry, patchy grass inside green railings on three sides, a gate,
// three trees and a few shrubs, then a road and a ring of houses outside. The side nearest the camera is open and
// fades into the white page.
import {
  bayerAt, box, capture, castShadow, clamp, growTree, H, hash, KIND_GRASS, kinds, leaves, noise, pix, plot, project, rampOf,
  rgb, setCapture, sphere, W, zb,
} from '../../engine.js';
import { BACKSTOP, BATTER, BOWL_LINE_X, BOWLER, CHALK_Y, CREASE_X, EDGE_Y, HAIR, HOUSE_D, PARAPET, PITCH_Y, SKIN, STUMPS_X, STUMPS_Z } from '../constants.js';
import { bakeGround, finishBake } from './common.js';
import { brickwork, GLASS, paint, plaster, STONE, wallShadow } from './houses.js';

/* ---------- layout ----------
   World axes as everywhere (x runs screen down-right, y screen down-left; the batter is at +x). The railings stand on
   three sides: FAR behind the bowler (x = FAR, screen upper left), RIGHT on the screen's upper right (y = RIGHT) with
   the gate in its middle, and BACK behind the batter (x = BACK, screen lower right). BACK is lower, so it never hides
   the batter, the bricks or the ball. The near side (+y) is open: the grass fades into the white page past EDGE_Y.
   Outside the railings, measured outwards from them: a verge, the kerb, the road, the footpath, then house fronts,
   except behind the batter, where the footpath ends at low front-garden walls so the road on that side stays in view. */
export const FAR = -12.6, RIGHT = -7.6, BACK = 12.2, END = 6.4; // END: where the side railings stop on the open side
/* the rope along the open side: the boundary in a match, as far out as the Compound's chalk (chill mode has none, so
   it is not drawn then). It is laid on the grass from the far railing to the back one, pegged every ROPE_PEG */
export const ROPE_Y = CHALK_Y, ROPE_PEG = 2.2;
const FENCE_H = 1.2, BACK_H = .9, GATE_X = -.2, GATE_HW = .7, GATE_H = .95, POST_GAP = 2.4;
const KERB = .5, ROAD = .65, PAVE = 2.6, FACE = 3.6;            // outward distances from the railing line
const ROW_END = 5.8;                                           // the house rows stop short of the open side
/* the garden walls behind the batter: their road face stands FACE past BACK, GW thick, GW_H to the top of the coping,
   in three runs (one per garden) split by piers, with a small gate into two of the gardens */
const GW_X = BACK + FACE, GW = .28, GW_H = 1.1, COPE = .09, GARDEN = 1.6;
const GARDENS = [[RIGHT - PAVE - .2, -4.2], [-4.2, 1], [1, ROW_END]];
const GATES = [[-6.6, .45], [3.4, .45]];                       // [centre, half width] of each garden gate

/* ---------- colours ---------- */
const STRAW = [[150, 140, 84], [166, 154, 92], [180, 166, 100], [194, 180, 112], [206, 192, 124]];
const GREENER = [[124, 132, 76], [138, 144, 82], [152, 154, 88]];
const DUST = [[164, 134, 96], [176, 146, 104], [188, 158, 114], [198, 170, 126]];
const WORN = [[192, 166, 124], [202, 178, 136], [210, 188, 146]];
const TUFTS = [[60, 64, 38], [98, 100, 52], [140, 136, 70], [178, 168, 94], [212, 198, 128]];
const ASPHALT = [[112, 108, 110], [118, 114, 115], [124, 120, 120], [130, 126, 125]];
const SLAB = [[168, 158, 142], [175, 165, 148], [182, 172, 154], [189, 179, 160]];
const KERB_C = [196, 190, 178], PAINT = rgb(232, 226, 200);
const RAIL = [58, 96, 72], BIN = [70, 112, 84], TIMBER = [170, 98, 74];
const SHRUB = [[104, 124, 66], [142, 156, 82], [182, 184, 104]];
const PLASTER_E = [232, 214, 170], PLASTER_W = [226, 222, 208];
const LAWN = [[108, 128, 70], [122, 140, 76], [136, 150, 82], [150, 160, 90]];
const SOIL = [[104, 82, 62], [118, 94, 70], [132, 106, 78]];
const BLOOM = [[196, 92, 88], [226, 190, 96], [214, 150, 190], [236, 232, 214]];
const IRON = [44, 50, 48];

/* ---------- ground ---------- */
// how far (x, y) is outside the railings, measured outwards (negative inside)
const outside = (x, y) => Math.max(FAR - x, RIGHT - y, x - BACK);
const ramp = (r, t, ix, iy) => rgb(...r[clamp(Math.floor(t * r.length + (bayerAt(ix, iy) - .5) * .6), 0, r.length - 1)]);
function inside(x, y, ix, iy, i, fine) {
  const py = Math.abs(y - PITCH_Y);
  // the strip down the pitch, worn to dust with a ragged edge, and the creases scraped into it
  const onPitch = x > BOWL_LINE_X - 1.4 && x < STUMPS_X + .9;
  const wear = onPitch ? 1 - py / (1 + (noise(x * 1.3, y * 2) - .5) * .5) : -1;
  if (wear > 0) {
    if ((Math.abs(x - CREASE_X) < .06 || Math.abs(x - BOWL_LINE_X) < .06) && py < 1 && fine > .2) return rgb(...DUST[0]);
    return ramp(WORN, wear * .8 + (noise(x * 2, y * 2) - .5) * .6 + (fine - .5) * .2, ix, iy);
  }
  // a path trodden in from the gate towards the middle
  const gx = x - GATE_X - (y - RIGHT) * -.28, along = (y - RIGHT) / 5;
  if (along > 0 && along < 1 && Math.abs(gx) < .45 * (1 - along * .6) + (noise(x * 2, y * 2) - .5) * .3) return ramp(DUST, .55 + (fine - .5) * .4, ix, iy);
  // bare patches of dust where the grass has given up
  const bare = noise(x * .42 + 3, y * .42 + 9) + (noise(x * 1.6, y * 1.6) - .5) * .25 + (onPitch ? .08 * Math.max(0, 2 - py) : 0);
  if (bare > .72) return ramp(DUST, (bare - .72) * 2.5 + (fine - .5) * .3, ix, iy);
  // long grass at the foot of the railings, and a few greener clumps that keep their tufts
  const foot = Math.min(x - FAR, y - RIGHT, BACK - x);
  const clump = noise(x * .8 + 11, y * .8 + 5);
  if (foot < .35 || clump > .7) kinds[i] = KIND_GRASS;
  if (clump > .66) return ramp(GREENER, (clump - .66) * 6 + (fine - .5) * .4, ix, iy);
  const t = .5 + (noise(x * .35, y * .35) - .5) * .6 + (fine - .5) * .16 - (bare > .6 ? (bare - .6) * 2 : 0);
  return ramp(STRAW, t, ix, iy);
}
function road(x, y, d, ix, iy, i, fine) {
  if (d < KERB) {                        // the verge outside the railings, gone to seed
    kinds[i] = KIND_GRASS;
    return ramp(STRAW, .35 + (noise(x * 1.5, y * 1.5) - .5) * .8 + (fine - .5) * .3, ix, iy);
  }
  if (d < ROAD) return rampOf(KERB_C)[d < KERB + .06 ? 2 : 3];
  if (d < PAVE) {
    // a dashed white line down the middle of each road, but not across the corners where two roads meet
    const corner = [FAR - x, RIGHT - y, x - BACK].filter(v => v > ROAD - .1).length > 1;
    const mid = (ROAD + PAVE) / 2, alongR = FAR - x === d ? y : RIGHT - y === d ? x : y;
    if (!corner && Math.abs(d - mid) < .07 && (alongR + 40) % 1.6 < .8 && fine > .12) return PAINT;
    const t = .5 + (noise(x * .4, y * .4) - .5) * .55 + (fine - .5) * .14;
    if (fine > .993) return rgb(...ASPHALT[3]);
    return ramp(ASPHALT, t, ix, iy);
  }
  // the footpath of square slabs, up to the house fronts
  const a = FAR - x === d || x - BACK === d ? y : x, joint = (a + 40) % 1.2 < .07 || Math.abs(d - PAVE) < .07;
  if (joint) return rgb(...SLAB[0]);
  return ramp(SLAB, .5 + (hash(Math.floor((a + 40) / 1.2), Math.floor(d)) - .5) * .5 + (fine - .5) * .2, ix, iy);
}
// the front gardens behind the garden walls: a bed of soil along the wall, then a scrap of lawn, fading into the page
function garden(x, y, ix, iy, i, fine) {
  const g = x - GW_X - GW, out = g - GARDEN + (noise(x * 1.2, y * 1.2) - .5) * .9;
  if (out > .4 || out > -.4 && fine < (out + .4) / 1) return 0;
  if (g < .45 + (noise(y * 1.7, 4) - .5) * .25) return ramp(SOIL, .5 + (noise(x * 3, y * 3) - .5) * .8 + (fine - .5) * .3, ix, iy);
  kinds[i] = KIND_GRASS;
  return ramp(LAWN, .5 + (noise(x * .9 + 7, y * .9) - .5) * .7 + (fine - .5) * .2, ix, iy);
}
function groundColor(x, y, ix, iy, i) {
  const d = outside(x, y);
  if (d > FACE + HOUSE_D + .05) return 0;
  const back = x - BACK === d && d > FACE + GW;                   // a front garden, behind the batter
  // the open near side dissolves into the white page with a ragged, dithered edge, as the lane's does
  const out = y - EDGE_Y + (noise(x * 1.1, y * 1.1) - .5) * 1.3, fine = hash(ix, iy);
  if (out > .9 || out > -.5 && fine < (out + .5) / 1.4) return 0;
  if (out > -1.1 && d < 0) kinds[i] = KIND_GRASS;
  return d < 0 ? inside(x, y, ix, iy, i, fine) : back ? garden(x, y, ix, iy, i, fine) : road(x, y, d, ix, iy, i, fine);
}

/* ---------- railings and the gate ---------- */
// plot along a railing: side 'x' stands on x = at (a runs along y), side 'y' on y = at (a runs along x)
const put = (side, at, a, z, c) => side === 'x' ? plot(at, a, z, c) : plot(a, at, z, c);
function railing(side, at, a0, a1, h) {
  const tone = rampOf(RAIL), lit = side === 'x' ? 2 : 3;
  for (let a = a0; a <= a1; a += .02) {
    const bar = (a - a0 + .1) % .3 < .045;
    for (let z = 0; z <= h; z += .04) {
      const rail = Math.abs(z - .14) < .045 || Math.abs(z - (h - .1)) < .045;
      if (bar || rail) put(side, at, a, z, tone[rail ? lit + 1 : lit]);
    }
  }
  // posts with caps, and their shadows
  const n = Math.max(1, Math.round((a1 - a0) / POST_GAP));
  for (let k = 0; k <= n; k++) post(side, at, a0 + (a1 - a0) * k / n, h + .1, .07);
  for (let a = a0; a <= a1; a += .3) castShadow(side === 'x' ? at : a, side === 'x' ? a : at, h * .7, .07, 1, .9);
}
function post(side, at, a, h, r) {
  const [x0, y0, x1, y1] = side === 'x' ? [at - r, a - r, at + r, a + r] : [a - r, at - r, a + r, at + r];
  box(x0, y0, 0, x1, y1, h, RAIL, a * 7 | 0);
  sphere((x0 + x1) / 2, (y0 + y1) / 2, h + .04, r + .02, RAIL, 'solid');
  castShadow((x0 + x1) / 2, (y0 + y1) / 2, h * .6, r * 1.6);
}
// the gate in the right-hand railing: a timber gate in faded red paint, lower than the railing, of upright boards with a
// rail along the top and the bottom and a brace between them, hung between two stout posts
function gate() {
  const a0 = GATE_X - GATE_HW, a1 = GATE_X + GATE_HW, tone = rampOf(TIMBER), w = a1 - a0;
  for (let a = a0; a <= a1; a += .02) for (let z = .08; z <= GATE_H; z += .035) {
    const rail = Math.abs(z - .22) < .06 || Math.abs(z - GATE_H + .14) < .06;
    const brace = Math.abs((z - .22) / (GATE_H - .36) - (a - a0) / w) < .07 && z > .22 && z < GATE_H - .14;
    const board = (a - a0) % .2, top = GATE_H - .05 * Math.abs(Math.sin((a - a0) / .2 * Math.PI));
    if (z > top) continue;
    if (rail || brace) put('y', RIGHT, a, z, tone[4]);
    else if (board > .025) put('y', RIGHT, a, z, tone[clamp(3 - (hash(Math.floor((a - a0) / .2), 3) > .6 ? 1 : 0) - (noise(a * 3, z * 6) > .75 ? 1 : 0), 0, 4)]);
  }
  plot(a1 - .16, RIGHT + .03, GATE_H * .55, rgb(64, 60, 58));   // the latch
  for (const a of [a0 - .12, a1 + .12]) post('y', RIGHT, a, FENCE_H + .2, .11);
  castShadow(GATE_X, RIGHT, .5, GATE_HW * .8, 1, .9);
}

/* ---------- trees, shrubs and the bin ---------- */
// a park tree: the engine's tree, with a drier crown, and the shadow of its trunk
function tree(x, y, scale, count, seed) {
  growTree(x, y, scale, count, seed);
  for (let z = .2; z < 2.2 * scale; z += .35) castShadow(x + .1 * scale, y, z, .3 * scale);
}
// a low, scrubby shrub inside the railing behind the batter, a little over its top, kept off the pitch's line: a few leaf clusters that sway in the wind
function shrub(x, y, r, seed) {
  for (let n = 0; n < 22; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r, z = .2 + hash(n, seed + 2) * (.85 - d * .7);
    setCapture([]);
    sphere(x + Math.cos(a) * d * .7, y + Math.sin(a) * d, z, .15 + hash(n, seed + 3) * .1, SHRUB[(hash(n, seed + 4) * 3) | 0], 'rough');
    leaves.push({ x, y, z: 3.3, k: 2 * n + 1, r: .15, pixels: capture });
    setCapture(null);
  }
  castShadow(x, y, .2, r * .9);
}
// the park's litter bin, where the lane has its oil drum: the backstop behind the stumps
function bin({ x, y, r, h }) {
  const tone = rampOf(BIN);
  for (let a = 0; a < 6.283; a += .025) for (let z = 0; z <= h; z += .04) {
    const nx = Math.cos(a), ny = Math.sin(a), slat = (a * 5.7) % 1 < .25;
    plot(x + nx * r, y + ny * r, z, tone[clamp(Math.round(2.1 + .9 * nx + .7 * ny) - (slat ? 1 : 0) + (z > h - .1 ? 1 : 0), 0, 4)]);
  }
  for (let a = 0; a < 6.283; a += .05) for (let q = 0; q < r; q += .04) plot(x + Math.cos(a) * q, y + Math.sin(a) * q, h - .08, q > r - .08 ? tone[4] : rgb(46, 44, 40));
  for (let z = .2; z <= h; z += .3) castShadow(x, y, z, r);
}

/* ---------- houses ----------
   Tidy, freshly painted homes (the park's own builders: the lane keeps its worn row houses). Each stands on a face
   line like the lane's (see ./houses.js), behind a front yard and a low compound wall along the road's outer edge */
const H1 = 3.1, H2 = 5.3, STOREY = 2.75;                       // a single-storey house, a two-storey one, the first floor
const CW_T = .2, CW_H = .95, YARD = FACE - PAVE - CW_T;          // the compound wall's thickness and height; the yard's depth
const TRIM = [238, 234, 222], CONCRETE = [204, 200, 190], GRILLE = [52, 58, 60], TILE = [178, 94, 68], TANK = [48, 52, 56];
const POT = [176, 102, 72], GATE_PAINT = [60, 92, 84], LAMP = rgb(255, 238, 176);
const HUE = {
  cream: [236, 222, 188], mint: [196, 218, 200], sky: [192, 210, 228], peach: [240, 204, 180], lilac: [212, 202, 224],
  sage: [214, 218, 182], white: [236, 234, 226],
};
const WOOD = [134, 84, 52], TEAK = [112, 70, 44], DOOR_GREEN = [70, 106, 92];

// a box, a point and a painted rectangle on a row's own axes: a along the row, d across it (the front is at larger d)
const slabOn = (side, a0, a1, d0, d1, z0, z1, c, k) => side === 'y' ? box(a0, d0, z0, a1, d1, z1, c, k) : box(d0, a0, z0, d1, a1, z1, c, k);
const plotOn = (side, a, d, z, c) => side === 'y' ? plot(a, d, z, c) : plot(d, a, z, c);
const xyOn = (side, a, d) => side === 'y' ? [a, d] : [d, a];
const lit = side => side === 'y' ? 3 : 2;                        // the base tone of a face looking +y or +x
// clean plaster: one flat coat of paint, over a grey plinth along the foot
const clean = color => (a, z, base) => z < .3 ? rampOf(CONCRETE)[clamp(base - 1, 0, 4)] : rampOf(color)[base];

// a window in a white frame, with a grille standing proud of the glass, a sill, and a sunshade over it
function framedWindow(side, face, c, z0, z1, hw = .42) {
  const t = lit(side);
  paint(side, face + .02, c - hw - .09, c + hw + .09, z0 - .09, z1 + .09, () => rampOf(TRIM)[t + 1 > 4 ? 4 : t + 1]);
  paint(side, face + .04, c - hw, c + hw, z0, z1, (a, z) => rampOf(GLASS)[Math.abs(a - c) < .025 ? 3 : (z - z0) / (z1 - z0) > .7 ? 2 : 1]);
  paint(side, face + .08, c - hw, c + hw, z0, z1, (a, z) => (a - c + hw) % .15 < .03 || Math.abs(z - (z0 + z1) / 2) < .025 ? rampOf(GRILLE)[3] : null);
  slabOn(side, c - hw - .12, c + hw + .12, face, face + .14, z0 - .17, z0 - .09, TRIM, c * 3 | 0);
  slabOn(side, c - hw - .22, c + hw + .22, face, face + .36, z1 + .14, z1 + .22, TRIM, c * 5 | 0);
}
// a panelled front door in a white frame, with a step, a small awning and a porch light beside it
function panelDoor(side, face, c, color) {
  const hw = .4, top = 2.15, r = rampOf(color), t = lit(side) - 1;
  paint(side, face + .02, c - hw - .1, c + hw + .1, 0, top + .1, () => rampOf(TRIM)[t + 1]);
  paint(side, face + .04, c - hw, c + hw, .2, top, (a, z) => {
    const u = Math.abs(a - c), pz = z > .4 && z < 1.12 ? 1 : z > 1.3 && z < top - .14 ? 2 : 0;
    const panel = pz && u > .07 && u < hw - .07, edge = panel && (u < .1 || u > hw - .1 || (pz === 1 ? z < .44 || z > 1.08 : z < 1.34 || z > top - .18));
    return r[clamp((panel ? (edge ? 1 : 2) : 3) + t - 2, 0, 4)];
  });
  plotOn(side, c + hw - .1, face + .06, 1.1, rgb(226, 194, 112));
  slabOn(side, c - hw - .22, c + hw + .22, face, face + .45, 0, .18, CONCRETE, c * 7 | 0);
  slabOn(side, c - hw - .28, c + hw + .28, face, face + .48, top + .22, top + .3, TRIM, c * 9 | 0);
  for (const z of [top - .08, top - .13]) plotOn(side, c - hw - .24, face + .08, z, LAMP);
}
// a first-floor balcony: a slab on brackets, an iron railing round it, and a glazed door onto it
function balcony(side, face, c, hw) {
  const z0 = STOREY, deep = .5, tone = rampOf(GRILLE);
  paint(side, face + .02, c - .5, c + .5, z0 + .05, z0 + 2.05, () => rampOf(TRIM)[lit(side) + 1 > 4 ? 4 : lit(side) + 1]);
  paint(side, face + .04, c - .42, c + .42, z0 + .05, z0 + 1.95, (a, z) => rampOf(GLASS)[Math.abs(a - c) < .03 || Math.abs(z - z0 - 1.4) < .03 ? 3 : 1]);
  slabOn(side, c - .62, c + .62, face, face + .34, z0 + 2.12, z0 + 2.2, TRIM, c * 11 | 0);
  slabOn(side, c - hw, c + hw, face, face + deep, z0 - .14, z0, TRIM, c * 13 | 0);
  for (let a = c - hw; a <= c + hw; a += .02) for (let z = z0; z <= z0 + .78; z += .03) {
    const bar = (a - c + hw) % .14 < .03, rail = z > z0 + .72 || Math.abs(z - z0 - .1) < .025;
    if (bar || rail) plotOn(side, a, face + deep - .03, z, tone[rail ? 3 : 2]);
  }
  for (const e of [c - hw + .01, c + hw - .01]) for (let d = face; d <= face + deep; d += .02) for (let z = z0; z <= z0 + .78; z += .03)
    if ((d - face) % .14 < .03 || z > z0 + .72) plotOn(side, e, d, z, tone[2]);
}
// a low tiled roof edge along the front, sloping out over the wall, in rows of half-round tiles
function tiledEave(side, face, a0, a1, h) {
  const tone = rampOf(TILE);
  for (let a = a0 - .12; a <= a1 + .12; a += .02) for (let s = 0; s <= 1; s += .02) {
    const groove = (a - a0 + 40) % .2 < .035, course = (s * 5) % 1 < .16;
    plotOn(side, a, face - .3 + s * .72, h + .5 - s * .52, tone[groove ? 1 : course ? 2 : s > .92 ? 4 : 3]);
  }
}
// a black plastic water tank on the roof, ribbed, on a low stand
function waterTank(x, y, z0) {
  const r = .38, h = .7, tone = rampOf(TANK);
  box(x - r, y - r, z0, x + r, y + r, z0 + .12, CONCRETE, x * 3 | 0);
  for (let a = 0; a < 6.283; a += .025) for (let z = 0; z <= h; z += .03) {
    const nx = Math.cos(a), ny = Math.sin(a), rib = z % .17 < .03;
    plot(x + nx * r, y + ny * r, z0 + .12 + z, tone[clamp(Math.round(2.1 + .9 * nx + .7 * ny) - (rib ? 1 : 0), 0, 4)]);
  }
  for (let a = 0; a < 6.283; a += .05) for (let q = 0; q < r; q += .035) plot(x + Math.cos(a) * q, y + Math.sin(a) * q, z0 + .14 + h, tone[q > r - .08 ? 4 : 3]);
}
// a potted plant in the yard, swaying a little in the wind; the taller ones show over the compound wall
function potted(side, a, d, h, seed) {
  const [x, y] = xyOn(side, a, d);
  box(x - .12, y - .12, 0, x + .12, y + .12, .26, POT, seed);
  for (let n = 0; n < 10; n++) {
    const ang = hash(n, seed) * 6.283, q = Math.sqrt(hash(n, seed + 1)) * .2, z = .35 + hash(n, seed + 2) * (h - .35);
    setCapture([]);
    sphere(x + Math.cos(ang) * q, y + Math.sin(ang) * q, z, .1 + hash(n, seed + 3) * .06, SHRUB[(hash(n, seed + 4) * 3) | 0], 'rough');
    leaves.push({ x, y, z: 3.3, k: 2 * n + 1, r: .1, pixels: capture });
    setCapture(null);
  }
}
// the compound wall in front of a house, on the road's outer edge, with a gate in line with the door between two pillars
function compound(side, face, a0, a1, gate, color, seed) {
  const d0 = face + YARD, d1 = d0 + CW_T, look = clean(color), ghw = .5, tone = rampOf(GATE_PAINT);
  const runs = gate == null ? [[a0, a1]] : [[a0, gate - ghw - .16], [gate + ghw + .16, a1]];
  for (const [p0, p1] of runs) {
    if (p1 - p0 < .05) continue;
    slabOn(side, p0, p1, d0, d1, 0, CW_H - .07, CONCRETE, seed);
    paint(side, d1 + .01, p0, p1, 0, CW_H - .07, look, lit(side));
    slabOn(side, p0, p1, d0 - .03, d1 + .03, CW_H - .07, CW_H, TRIM, seed + 1);
  }
  if (gate == null) return;
  for (const c of [gate - ghw - .08, gate + ghw + .08]) {
    slabOn(side, c - .1, c + .1, d0 - .03, d1 + .03, 0, CW_H + .2, CONCRETE, seed + 2);
    paint(side, d1 + .04, c - .1, c + .1, 0, CW_H + .2, look, lit(side));
    slabOn(side, c - .13, c + .13, d0 - .06, d1 + .06, CW_H + .2, CW_H + .27, TRIM, seed + 3);
  }
  for (let a = gate - ghw; a <= gate + ghw; a += .02) for (let z = .05; z <= CW_H - .02; z += .03) {
    const u = a - gate + ghw, bar = u % .12 < .03, rail = Math.abs(z - .15) < .03 || Math.abs(z - CW_H + .1) < .03 || Math.abs(u - ghw) < .03;
    if (bar || rail) plotOn(side, a, (d0 + d1) / 2, z, tone[rail ? 3 : 2]);
  }
}
/* a home: o = { color, two (storeys), roof ('parapet' | 'tiles'), door, doorColor, wins (ground-floor window
   centres), ups (first-floor window centres), balcony [centre, half width], tank (a along the row), end (paint the
   open end), wall [a0, a1] (the compound wall's run, if not the house's own), pots [[a, h]], seed } */
function home(side, face, a0, a1, o) {
  const h = o.two ? H2 : H1, d0 = face - HOUSE_D, t = lit(side), seed = o.seed;
  slabOn(side, a0, a1, d0, face, 0, h, CONCRETE, seed);
  paint(side, face + .01, a0, a1, 0, h, clean(o.color), t);
  if (o.end) paint(side === 'y' ? 'x' : 'y', a1 + .01, d0, face, 0, h, clean(o.color), side === 'y' ? 2 : 3);
  if (o.two) slabOn(side, a0, a1, face, face + .07, STOREY - .1, STOREY - .02, TRIM, seed + 5);
  // a parapet with a white coping all round the flat roof, or a low tiled eave along the front with a rim behind
  const rim = o.roof === 'tiles' ? .18 : .32;
  if (o.roof === 'tiles') tiledEave(side, face, a0, a1, h);
  else slabOn(side, a0, a1, face - .2, face + .05, h, h + rim, TRIM, seed + 1);
  slabOn(side, a0, a1, d0, d0 + .18, h, h + rim, TRIM, seed + 2);
  slabOn(side, a0, a0 + .18, d0, face, h, h + rim, TRIM, seed + 3);
  slabOn(side, a1 - .18, a1, d0, face, h, h + rim, TRIM, seed + 4);
  for (const c of o.wins || []) framedWindow(side, face, c, 1, 2.02);
  for (const c of o.ups || []) framedWindow(side, face, c, STOREY + .6, STOREY + 1.6);
  if (o.balcony) balcony(side, face, ...o.balcony);
  if (o.door != null) panelDoor(side, face, o.door, o.doorColor || WOOD);
  if (o.tank != null) waterTank(...xyOn(side, o.tank, d0 + .65), h);
  const [w0, w1] = o.wall || [a0, a1];
  compound(side, face, w0, w1, o.door, o.color, seed + 6);
  (o.pots || []).forEach(([a, ph], k) => potted(side, a, face + YARD - .24, ph + .2, seed + 10 + k));
  wallShadow(side, face, a0, a1, h + rim - PARAPET);
}
// the compound walls' runs along each row: they meet at the corner, and the right-hand row's runs on to the garden walls
const CAR_X = -4.6, SCOOTER_X = 9.9;                              // where the hatchback and the scooter are parked
const FAR_WALL = [RIGHT - PAVE - CW_T, ROW_END], RIGHT_WALL = [FAR - PAVE - CW_T, GW_X + GW];
function houses() {
  // behind the bowler (screen upper left): faces on x = FAR - FACE, looking across the road at the park. Single storey
  // at the top, where a tall house would leave the picture; the two-storey house's shadow stops short of the pitch
  const far = FAR - FACE;
  home('x', far, RIGHT - FACE - HOUSE_D, -6.8, { color: HUE.cream, door: -8.3, doorColor: TEAK, wins: [-10.2], wall: [FAR_WALL[0], -6.8], pots: [[-9.4, 1.15], [-7.3, .8]], seed: 21 });
  home('x', far, -6.8, -.6, { color: HUE.mint, roof: 'tiles', door: -2.4, wins: [-5.2, -3.9], pots: [[-6.2, .9], [-1.3, 1.2]], seed: 23 });
  home('x', far, -.6, ROW_END, { color: HUE.peach, two: true, door: 1, doorColor: DOOR_GREEN, wins: [3.4], ups: [.9], balcony: [3.6, 1.1], tank: 4.6, end: true, wall: [-.6, FAR_WALL[1]], pots: [[2.2, 1.25], [4.9, .9]], seed: 25 });
  // on the right: faces on y = RIGHT - FACE
  const right = RIGHT - FACE;
  home('y', right, FAR - FACE - HOUSE_D, -12, { color: HUE.sky, wins: [-14.4], door: -13, wall: [RIGHT_WALL[0], -12], seed: 31 });
  home('y', right, -12, -5.6, { color: HUE.sage, roof: 'tiles', door: -8.2, doorColor: TEAK, wins: [-10.4, -6.6], pots: [[-11.2, .8], [-7.1, 1.2]], seed: 33 });
  home('y', right, -5.6, .8, { color: HUE.white, two: true, door: -1.2, wins: [-3.8], ups: [-1.4], balcony: [-3.8, 1.1], tank: -.2, pots: [[-4.9, 1.2], [-2.3, .85], [.2, 1.05]], seed: 35 });
  home('y', right, .8, 7.2, { color: HUE.lilac, roof: 'tiles', door: 5, doorColor: DOOR_GREEN, wins: [2.4, 3.7], pots: [[1.5, 1.1], [6.4, .9]], seed: 37 });
  home('y', right, 7.2, 12.4, { color: HUE.cream, two: true, door: 8.6, wins: [11], ups: [8.6], balcony: [10.9, 1], pots: [[9.6, 1.2]], seed: 39 });
  home('y', right, 12.4, BACK + FACE + HOUSE_D, { color: HUE.mint, door: 14.2, doorColor: TEAK, wins: [16.2], wall: [12.4, RIGHT_WALL[1]], pots: [[13.2, 1.1]], seed: 41 });
}
// the parked hatchback, along x on the right-hand road, nose towards -x
function hatchback(x0, y0, color) {
  const x1 = x0 + 1.7, y1 = y0 + .78;
  box(x0, y0, .14, x1, y1, .58, color, 81);
  box(x0 + .55, y0 + .08, .58, x1 - .1, y1 - .08, .96, GLASS, 82);
  box(x0 + .58, y0 + .08, .94, x1 - .14, y1 - .08, 1.01, color, 83);
  for (const [p0, p1] of [[x0 + .55, x0 + .63], [x0 + 1.08, x0 + 1.15], [x1 - .18, x1 - .1]]) box(p0, y0 + .08, .58, p1, y1 - .08, .96, color, 84);
  for (const wx of [x0 + .34, x1 - .34]) for (let a = 0; a < 6.283; a += .05) for (let q = 0; q < .17; q += .03)
    plot(wx + Math.cos(a) * q, y1 + .01, .17 + Math.sin(a) * q, q < .07 ? rgb(170, 170, 168) : rgb(34, 34, 36));
  for (const y of [y0 + .1, y1 - .1]) { plot(x0 - .01, y, .45, rgb(250, 246, 220)); plot(x1 + .01, y, .45, rgb(200, 52, 44)); }
  for (let x = x0 + .2; x < x1; x += .4) castShadow(x, (y0 + y1) / 2, .3, .45, 1, .9);
}
// a scooter on its stand, along x
function scooter(x, y, color) {
  for (const wx of [x - .42, x + .4]) for (let a = 0; a < 6.283; a += .06) for (let q = 0; q < .13; q += .03)
    plot(wx + Math.cos(a) * q, y + .06, .13 + Math.sin(a) * q, q < .05 ? rgb(160, 160, 158) : rgb(34, 34, 36));
  box(x - .3, y - .1, .12, x + .1, y + .1, .22, color, 91);
  box(x + .05, y - .14, .12, x + .52, y + .14, .5, color, 92);
  box(x + .08, y - .12, .5, x + .48, y + .12, .58, [44, 40, 40], 93);
  box(x - .5, y - .08, .12, x - .32, y + .08, .82, color, 94);
  box(x - .5, y - .26, .8, x - .44, y + .26, .86, GRILLE, 95);
  plot(x - .52, y, .74, rgb(250, 246, 220));
  castShadow(x, y, .25, .45, 1, .9);
}

/* ---------- the garden walls behind the batter ----------
   Seen from the camera's side, so it is the garden face that shows: brick or plaster, a stone coping, piers between
   the gardens and at the gates, and a few plants in the bed behind showing over the top */
function wallRun(a0, a1, colorAt, seed) {
  box(GW_X, a0, 0, GW_X + GW, a1, GW_H - COPE, STONE, seed);
  paint('x', GW_X + GW + .01, a0, a1, 0, GW_H - COPE, colorAt, 2);
  paint('y', a1 + .01, GW_X, GW_X + GW, 0, GW_H - COPE, colorAt, 3);
  box(GW_X - .05, a0, GW_H - COPE, GW_X + GW + .05, a1, GW_H, STONE, seed + 1);
  for (let a = a0; a <= a1; a += .45) castShadow(GW_X + GW / 2, a, GW_H * .5, .25, .7, .9);
}
function pier(a, colorAt, h = GW_H + .16) {
  box(GW_X - .04, a - .2, 0, GW_X + GW + .04, a + .2, h - .08, STONE, a * 5 | 0);
  paint('x', GW_X + GW + .05, a - .2, a + .2, 0, h - .08, colorAt, 2);
  paint('y', a + .21, GW_X - .04, GW_X + GW + .04, 0, h - .08, colorAt, 3);
  box(GW_X - .08, a - .24, h - .08, GW_X + GW + .08, a + .24, h, STONE, a * 3 | 0);
}
// a low iron gate between two piers, its bars ending in points
function gardenGate(c, hw) {
  const x = GW_X + GW / 2, top = GW_H - .14, tone = rampOf(IRON);
  for (let a = c - hw; a <= c + hw; a += .02) for (let z = .06; z <= top + .06; z += .03) {
    const bar = (a - c + hw + .04) % .13 < .035, rail = Math.abs(z - .2) < .03 || Math.abs(z - (top - .1)) < .03;
    if (rail && z <= top || bar && z <= top + .06 - Math.abs((a - c + hw + .04) % .13 - .017) * 2) plot(x, a, z, tone[rail ? 3 : 2]);
  }
}
// a garden plant in the bed behind the wall, its top just over the coping, with a few flowers on some
function plant(y, r, h, seed, bloom) {
  const x = GW_X + GW + .25 + hash(seed, 9) * .15;
  for (let n = 0; n < 18; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r, z = .3 + hash(n, seed + 2) * (h - .3) * (1 - d / r * .4);
    setCapture([]);
    sphere(x + Math.cos(a) * d * .5, y + Math.sin(a) * d, z, .13 + hash(n, seed + 3) * .09, SHRUB[(hash(n, seed + 4) * 3) | 0], 'rough');
    if (bloom != null && hash(n, seed + 5) > .55) plot(x + Math.cos(a) * d * .5 + .1, y + Math.sin(a) * d, z + .12, rgb(...BLOOM[bloom]));
    leaves.push({ x, y, z: 3.3, k: 2 * n + 1, r: .12, pixels: capture });
    setCapture(null);
  }
  castShadow(x, y, h * .4, r * .6, .7, .9);
}
function gardenWalls() {
  const looks = [plaster(PLASTER_E, 5), brickwork, plaster(PLASTER_W, 8)];
  const cuts = GATES.map(([c, hw]) => [c - hw - .2, c + hw + .2]);
  GARDENS.forEach(([a0, a1], k) => {
    // the run between the piers, broken where a gate is
    let from = a0 + .2;
    for (const [g0, g1] of cuts) if (g0 > a0 && g1 < a1) { wallRun(from, g0, looks[k], 50 + k); from = g1; }
    wallRun(from, Math.min(a1, ROW_END) - (a1 >= ROW_END ? 0 : .2), looks[k], 60 + k);
    pier(a0, looks[k]);
    for (const [c, hw] of GATES) if (c > a0 && c < a1) { gardenGate(c, hw); pier(c - hw - .2, looks[k]); pier(c + hw + .2, looks[k]); }
  });
  pier(ROW_END - .2, looks[2]);
  for (const [y, r, h, seed, b] of [[-9.4, .5, 1.35, 11, 0], [-5.4, .4, 1.2, 12, null], [-2.8, .55, 1.45, 13, 1],
    [-.6, .35, 1.2, 14, null], [2.2, .45, 1.3, 15, 2], [4.8, .5, 1.4, 16, 3]]) plant(y, r, h, seed, b);
}

function bake() {
  bakeGround(groundColor);
  houses();
  gardenWalls();
  tree(5.8, RIGHT + 1.2, .95, 300, 700);
  tree(FAR + 1.3, -4.6, 1.3, 440, 100);
  tree(FAR + 1.5, 3.6, 1.2, 400, 300);
  railing('x', FAR, RIGHT, END, FENCE_H);
  railing('y', RIGHT, FAR, GATE_X - GATE_HW - .12, FENCE_H);
  railing('y', RIGHT, GATE_X + GATE_HW + .12, BACK, FENCE_H);
  gate();
  railing('x', BACK, RIGHT, END, BACK_H);
  for (const [y, r, seed] of [[-6.3, .6, 1], [-4.8, .45, 2], [-3.5, .38, 3], [2.8, .42, 4], [4.2, .55, 5], [5.6, .4, 6]]) shrub(BACK - .5, y, r, seed);
  bin(BACKSTOP);
  hatchback(CAR_X, RIGHT - PAVE + .06, [150, 42, 40]);
  scooter(SCOOTER_X, RIGHT - PAVE + .45, [90, 140, 170]);
  finishBake();
}

/* ---------- the rope (a match only) ----------
   A faded white rope laid on the grass along the open side, sagging a little between short wooden pegs, frayed and
   lost under the grass in places. It is drawn into every frame of a match (see draw.js), not baked, so the park
   looks the same as ever in chill mode. The pixels are worked out once: the projection never changes */
const ROPE = [rgb(244, 240, 222), rgb(220, 214, 192)], ROPE_UNDER = rgb(112, 100, 66), PEG = rampOf([138, 98, 62]);
let ropeDots = null;
// the rope as canvas pixels: [index, depth, colour], each with the shadow it casts on the pixel below it
function ropePixels() {
  const dots = [], x0 = FAR + .15, x1 = BACK - .15, n = Math.round((x1 - x0) / ROPE_PEG), seen = new Set();
  for (let x = x0; x <= x1; x += .03) {
    // the sag between pegs, and a gentle wander along its length
    const u = ((x - x0) / ((x1 - x0) / n)) % 1, y = ROPE_Y + Math.sin(u * Math.PI) * .07 + (noise(x * .7, 3) - .5) * .08;
    const p = project(x, y, .04), ix = p.sx | 0, iy = p.sy | 0, i = iy * W + ix;
    if (ix < 0 || iy < 0 || ix >= W || iy >= H - 1 || seen.has(i)) continue;
    seen.add(i);
    // frayed, or lost in the grass, here and there
    if (noise(x * 2.3, 8) > .74 && hash(ix, iy) > .35) continue;
    dots.push([i, p.d, ROPE[hash(ix, iy + 5) > .8 ? 1 : 0]], [i + W, p.d - .05, ROPE_UNDER]);
  }
  // the pegs: short stakes, poking up through it
  for (let k = 0; k <= n; k++) {
    const x = x0 + (x1 - x0) * k / n;
    for (let z = .02; z <= .24; z += .03) for (const [dx, t] of [[-.04, 3], [.04, 1]]) {
      const p = project(x + dx, ROPE_Y - dx, z);
      dots.push([(p.sy | 0) * W + (p.sx | 0), p.d + .01, PEG[t]]);
    }
  }
  return dots;
}
// drawn over the ground and anything baked lower than it, never over a railing or a trunk in front of it
function drawRope() {
  for (const [i, d, c] of ropeDots ||= ropePixels()) if (d > zb[i] - .06) { zb[i] = Math.max(zb[i], d); pix[i] = c; }
}

/* ---------- spectators (a match only) ----------
   Two neighbours on the verge outside the right-hand railing, just short of the gate: a man leaning on the railing
   and a girl beside him. They cheer a boundary and a win (draw.js drawKids) */
const WATCHERS = [
  { x: -1.9, y: RIGHT - .32, pose: { scale: .92, lean: .22, stance: .1, armR: .7, armL: .75 }, cheer: { scale: .92, stance: .14, armR: -2.7, armL: -2.5 }, palette: { shirt: [234, 226, 202], stripe: [234, 226, 202], legs: [64, 60, 58], skin: SKIN[2], hair: HAIR[3] } },
  { x: -1.3, y: RIGHT - .36, pose: { scale: .64, stance: .06, armR: .2, armL: .3 }, cheer: { scale: .64, stance: .1, armR: -2.8, armL: -2.9 }, palette: { shirt: [132, 200, 184], stripe: [132, 200, 184], legs: [70, 84, 120], skin: SKIN[0], hair: HAIR[2] } },
];
for (const k of WATCHERS) k.yaw = Math.atan2(BATTER.y - k.y, BATTER.x - k.x);

/* ---------- bounds and props ---------- */
export const TREES = [[5.8, RIGHT + 1.2, .95], [FAR + 1.3, -4.6, 1.3], [FAR + 1.5, 3.6, 1.2]];
/* the railings and the gate are walls (see ../scene.js), each with its span along the line. A ball clear over one
   stays in sight: it drops onto the road and comes back off the house fronts, unless it clears their roofs (far) */
const far = top => ({ at: FACE, top });
export const PARK = {
  id: 'park',
  bake,
  tufts: TUFTS,
  bounds: {
    walls: [
      { id: 'far', axis: 'x', at: FAR, facing: 1, span: [RIGHT - .5, END], top: () => FENCE_H, far: far(3.5) },
      { id: 'right', axis: 'y', at: RIGHT, facing: 1, span: [FAR - .5, GATE_X - GATE_HW], top: () => FENCE_H, far: far(3.6) },
      { id: 'gate', axis: 'y', at: RIGHT, facing: 1, span: [GATE_X - GATE_HW, GATE_X + GATE_HW], top: () => GATE_H, far: far(3.6) },
      { id: 'right', axis: 'y', at: RIGHT, facing: 1, span: [GATE_X + GATE_HW, BACK + .5], top: () => FENCE_H, far: far(3.6) },
      // behind the batter, the low garden walls across the road: a ball that clears them too is gone into the gardens
      { id: 'back', axis: 'x', at: BACK, facing: -1, span: [RIGHT - .5, END], top: () => BACK_H, far: far(GW_H) },
    ],
    boundary: { x: Infinity, y: Infinity },   // no chalk: there is no score in chill mode
    matchBoundary: { x: Infinity, y: ROPE_Y }, // in a match, the rope along the open side
    edge: { x: Infinity, y: EDGE_Y },
  },
  // the bin behind the stumps (the backstop), the stack of bricks the batter defends, and the three tree trunks
  props: [
    { x: BACKSTOP.x, y: BACKSTOP.y, r: BACKSTOP.r, h: BACKSTOP.h, bounce: .3 },
    { x0: STUMPS_X - .16, y0: PITCH_Y - .32, x1: STUMPS_X + .16, y1: PITCH_Y + .32, h: STUMPS_Z, bounce: .25 },
    ...TREES.map(([x, y, s]) => ({ x: x + .1 * s, y, r: .34 * s, h: 2.2 * s, bounce: .35 })),
    // across the roads: the compound walls along their outer edges, the hatchback and the scooter, so a ball that
    // drops onto the road comes back off them
    { x0: FAR - PAVE - CW_T, y0: FAR_WALL[0], x1: FAR - PAVE, y1: FAR_WALL[1], h: CW_H, bounce: .4 },
    { x0: RIGHT_WALL[0], y0: RIGHT - PAVE - CW_T, x1: RIGHT_WALL[1], y1: RIGHT - PAVE, h: CW_H, bounce: .4 },
    { x0: CAR_X, y0: RIGHT - PAVE + .06, x1: CAR_X + 1.7, y1: RIGHT - PAVE + .84, h: .9, bounce: .3 },
    { x0: SCOOTER_X - .5, y0: RIGHT - PAVE + .3, x1: SCOOTER_X + .52, y1: RIGHT - PAVE + .6, h: .6, bounce: .3 },
  ],
  spots: { batter: BATTER, bowler: BOWLER, stumps: { x: STUMPS_X, y: PITCH_Y }, backstop: BACKSTOP },
  spectators: WATCHERS,
  matchMarks: drawRope,
};
