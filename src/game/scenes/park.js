// The park, the chill-mode scene (see ../scene.js): dry, patchy grass inside green railings on three sides, a gate,
// three trees and a few shrubs, then a road and a ring of houses outside. The side nearest the camera is open and
// fades into the white page.
import {
  bayerAt, box, capture, castShadow, clamp, growTree, hash, KIND_GRASS, kinds, leaves, noise, plot, rampOf, rgb,
  setCapture, sphere,
} from '../../engine.js';
import { BACKSTOP, BATTER, BOWL_LINE_X, BOWLER, CREASE_X, EDGE_Y, HOUSE_D, PITCH_Y, STUMPS_X, STUMPS_Z } from '../constants.js';
import { bakeGround, finishBake } from './common.js';
import {
  brickwork, DOOR_BLUE, DOOR_WOOD, doorAt, house, paint, PLASTER_A, PLASTER_C, PLASTER_D, plaster, STONE, wallShadow,
  windowAt,
} from './houses.js';

/* ---------- layout ----------
   World axes as everywhere (x runs screen down-right, y screen down-left; the batter is at +x). The railings stand on
   three sides: FAR behind the bowler (x = FAR, screen upper left), RIGHT on the screen's upper right (y = RIGHT) with
   the gate in its middle, and BACK behind the batter (x = BACK, screen lower right). BACK is lower, so it never hides
   the batter, the bricks or the ball. The near side (+y) is open: the grass fades into the white page past EDGE_Y.
   Outside the railings, measured outwards from them: a verge, the kerb, the road, the footpath, then house fronts,
   except behind the batter, where the footpath ends at low front-garden walls so the road on that side stays in view. */
const FAR = -12.6, RIGHT = -7.6, BACK = 12.2, END = 6.4;       // END: where the side railings stop on the open side
const FENCE_H = 1.2, BACK_H = .9, GATE_X = -.2, GATE_HW = .7, GATE_H = .95, POST_GAP = 2.4;
const KERB = .5, ROAD = .65, PAVE = 2.6, FACE = 3.6;            // outward distances from the railing line
const ROW_END = 5.8;                                           // the house rows stop short of the open side
/* the garden walls behind the batter: their road face stands FACE past BACK, GW thick, GW_H to the top of the coping,
   in three runs (one per garden) split by piers, with a small gate into two of the gardens */
const GW_X = BACK + FACE, GW = .28, GW_H = 1.1, COPE = .09, GARDEN = 1.6;
const GARDENS = [[RIGHT - FACE, -4.2], [-4.2, 1], [1, ROW_END]];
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
const PLASTER_B = [178, 190, 200], PLASTER_E = [232, 214, 170], PLASTER_W = [226, 222, 208];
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

/* ---------- houses ---------- */
function houses() {
  // behind the bowler (screen upper left): faces on x = FAR - FACE, looking across the road at the park
  const far = FAR - FACE;
  house('x', far, RIGHT - FACE - HOUSE_D, -6.8, 3.6, plaster(PLASTER_A, 2), 21);
  house('x', far, -6.8, -.6, 3.2, brickwork, 23);
  house('x', far, -.6, ROW_END, 3.8, plaster(PLASTER_D, 7), 25, true);
  windowAt('x', far, -10.2, 1.35, 2.75, true); doorAt('x', far, -8.2, DOOR_WOOD, STONE);
  windowAt('x', far, -4.9, 1.5, 2.6, false); doorAt('x', far, -2.6, DOOR_BLUE, STONE);
  windowAt('x', far, 1.4, 1.35, 2.75, true); windowAt('x', far, 4, 1.35, 2.75, false);
  wallShadow('x', far, RIGHT - FACE, ROW_END, 3.6);
  // on the right: faces on y = RIGHT - FACE
  const right = RIGHT - FACE;
  house('y', right, FAR - FACE - HOUSE_D, -12, 3.9, plaster(PLASTER_C, 4), 31);
  house('y', right, -12, -5.6, 3.5, plaster(PLASTER_E, 9), 33);
  house('y', right, -5.6, .8, 3.3, brickwork, 35);
  house('y', right, .8, 7.2, 3.7, plaster(PLASTER_B, 6), 37);
  house('y', right, 7.2, BACK + FACE + HOUSE_D, 3.4, plaster(PLASTER_A, 3), 39);
  windowAt('y', right, -10.4, 1.35, 2.75, true); doorAt('y', right, -8.2, DOOR_BLUE, STONE);
  windowAt('y', right, -3.6, 1.5, 2.6, false); doorAt('y', right, -1.2, DOOR_WOOD, STONE);
  windowAt('y', right, 2.6, 1.35, 2.75, true); doorAt('y', right, 5, DOOR_WOOD, STONE);
  windowAt('y', right, 9.4, 1.35, 2.75, true); windowAt('y', right, 12.2, 1.35, 2.75, false);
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
  finishBake();
}

/* ---------- bounds and props ---------- */
const TREES = [[5.8, RIGHT + 1.2, .95], [FAR + 1.3, -4.6, 1.3], [FAR + 1.5, 3.6, 1.2]];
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
    edge: { x: Infinity, y: EDGE_Y },
  },
  // the bin behind the stumps (the backstop), the stack of bricks the batter defends, and the three tree trunks
  props: [
    { x: BACKSTOP.x, y: BACKSTOP.y, r: BACKSTOP.r, h: BACKSTOP.h, bounce: .3 },
    { x0: STUMPS_X - .16, y0: PITCH_Y - .32, x1: STUMPS_X + .16, y1: PITCH_Y + .32, h: STUMPS_Z, bounce: .25 },
    ...TREES.map(([x, y, s]) => ({ x: x + .1 * s, y, r: .34 * s, h: 2.2 * s, bounce: .35 })),
  ],
  spots: { batter: BATTER, bowler: BOWLER, stumps: { x: STUMPS_X, y: PITCH_Y }, backstop: BACKSTOP },
  spectators: [],
};
