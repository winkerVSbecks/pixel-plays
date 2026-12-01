// The lane, the first scene (see ../scene.js): its art baked once into the target's background buffers (ground,
// houses, props, trees and grass), its walls and chalk for the loose ball, its props, and where everyone stands.
import {
  bayerAt, box, capsule, capture, castShadow, clamp, GRASS, growTree, hash, KIND_GRASS, kinds, leaves, lerp, noise,
  plot, rampOf, rgb, setCapture, sphere,
} from '../../engine.js';
import {
  BACKSTOP, BATTER, BOWL_LINE_X, BOWLER, BRICK, BRICK_X, BRICKWORK, CHALK_X, CHALK_Y, CREASE_X, EDGE_X, EDGE_Y,
  HAIR, HOUSE_D, PARAPET, PATH_W, PITCH_Y, SKIN, STUMPS_X, STUMPS_Z, WALL_H_BACK, WALL_H_LEFT, WALL_X, WALL_Y,
} from '../constants.js';
import { bakeGround, finishBake } from './common.js';
import { brickwork, DOOR_BLUE, DOOR_WOOD, doorAt, house, paint, PLASTER_A, PLASTER_C, PLASTER_D, plaster, STONE, wallShadow, windowAt } from './houses.js';

/* ---------- colours ---------- */
const ASPHALT = [[118, 112, 112], [124, 118, 117], [130, 124, 122], [136, 130, 127]];
const PATCH = [[102, 98, 102], [107, 103, 106], [112, 108, 110], [117, 113, 114]];
const SLAB = [[168, 158, 142], [175, 165, 148], [182, 172, 154], [189, 179, 160]];
const EARTH = [138, 112, 84], CHALK = rgb(246, 244, 236), CHALK_DIM = rgb(214, 210, 204);
const POT = [176, 92, 62], POT_LEAF = [[64, 108, 60], [92, 132, 70], [124, 156, 82]];
const KIND_ROAD = 1, KIND_PATH = 2;

/* ---------- bake ---------- */
function chalky(i, fine) { return fine > .16 ? (fine > .8 ? CHALK_DIM : CHALK) : 0; }
function groundColor(x, y, ix, iy, i) {
  if (x < WALL_X || y < WALL_Y) return 0;
  // only the two near sides dissolve: a ragged, dithered edge into the white page
  const out = Math.max(x - EDGE_X, y - EDGE_Y) + (noise(x * 1.1, y * 1.1) - .5) * 1.3;
  const fine = hash(ix, iy);
  if (out > .9) return 0;
  if (out > -.5 && fine < (out + .5) / 1.4) return 0;
  if (out > -1.1) {
    // a crumbling verge of earth and weeds where the paving gives out
    kinds[i] = KIND_GRASS;
    const t = noise(x * 2, y * 2) * .9 + (fine - .5) * .4;
    if (t > .55) return rgb(...GRASS[clamp(Math.floor(t * 3), 1, 3)]);
    return rampOf(EARTH)[clamp(Math.floor(2 + t * 2 + (bayerAt(ix, iy) - .5) * .8), 1, 3)];
  }
  const ax = x - WALL_X, ay = y - WALL_Y;
  if (ax < PATH_W || ay < PATH_W) {
    kinds[i] = KIND_PATH;
    if (ax < .22 || ay < .22) {
      // weeds at the foot of the walls
      if (noise(x * 1.7, y * 1.7) > .5) kinds[i] = KIND_GRASS;
      return rgb(...SLAB[0]);
    }
    if (Math.abs(ax - PATH_W) < .08 && ay > PATH_W - .08 || Math.abs(ay - PATH_W) < .08 && ax > PATH_W - .08) return rgb(...PATCH[1]); // kerb edge
    const along = ax < PATH_W ? y : x, joint = (along + 40) % 1.4 < .07;
    if (joint) return rgb(...SLAB[0]);
    const t = .5 + (hash(Math.floor((along + 40) / 1.4), ax < PATH_W ? 1 : 2) - .5) * .5 + (noise(x * 1.4, y * 1.4) - .5) * .35;
    return rgb(...SLAB[clamp(Math.floor(t * 4 + (bayerAt(ix, iy) - .5) * .5), 0, 3)]);
  }
  kinds[i] = KIND_ROAD;
  // chalk: the batter's crease, the bowler's line, and the boundary along the open sides
  const py = Math.abs(y - PITCH_Y);
  if (Math.abs(x - CREASE_X) < .085 && py < 1.6) { const c = chalky(i, fine); if (c) return c; }
  if (Math.abs(x - BOWL_LINE_X) < .085 && py < 1.3) { const c = chalky(i, fine); if (c) return c; }
  if (Math.abs(x - CHALK_X) < .085 && y < CHALK_Y + .05 || Math.abs(y - CHALK_Y) < .085 && x < CHALK_X + .05) {
    const c = chalky(i, fine * (noise(x * 3, y * 3) > .2 ? 1 : .3)); if (c) return c;
  }
  // a scrawled hopscotch-style score box beside the drain
  const dx = x - 1.6, dy = y - 4.6;
  if (Math.abs(dx) < .6 && Math.abs(dy) < .6 && (Math.abs(Math.abs(dx) - .55) < .07 || Math.abs(Math.abs(dy) - .55) < .07)) return null;
  // iron drain cover
  if (Math.abs(dx) < .45 && Math.abs(dy) < .45) {
    const rim = Math.abs(dx) > .36 || Math.abs(dy) > .36, slot = (dx + 40) % .18 < .07;
    return rampOf([84, 80, 86])[rim ? 3 : slot ? 0 : 2];
  }
  // a chalk hopscotch grid off to the side of the bowler's end
  const hx = x + 9.6, hy = y - 3.6;
  if (hx > -.5 && hx < 3.1 && Math.abs(hy) < .5) {
    const cell = (hx + .5) / .9, edge = Math.abs(cell - Math.round(cell)) * .9 < .06 || Math.abs(Math.abs(hy) - .45) < .06;
    if (edge && fine > .25) return CHALK_DIM;
  }
  // a few fallen leaves blown in from the trees
  if (hash(ix * 5 + 1, iy * 3) > .996 && (x < -6 || y < -5)) return rgb(...(fine > .5 ? [168, 132, 62] : [120, 128, 64]));
  // cracks with weeds growing in them
  const crack = Math.abs(noise(x * .45 + 11, y * .45 + 3) - .5);
  if (crack < .014 && noise(x * .3 + 5, y * .3) > .42) {
    if (fine < .2) kinds[i] = KIND_GRASS;
    return rgb(...PATCH[0]);
  }
  // patches of newer, darker tarmac in a few cells
  const cx = Math.floor((x + 40) / 3.2), cy = Math.floor((y + 40) / 2.6);
  const fx = (x + 40) / 3.2 - cx, fy = (y + 40) / 2.6 - cy;
  const patched = hash(cx, cy) > .76 && fx > .15 && fx < .15 + hash(cx, cy + 9) * .7 && fy > .2 && fy < .85;
  // the strip down the pitch is worn smooth and pale
  const wear = Math.max(0, 1 - py / 1.3) * (x > BOWL_LINE_X - 1 && x < STUMPS_X + .5 ? .45 : 0);
  const t = .48 + (noise(x * .35, y * .35) - .5) * .55 + (fine - .5) * .14 + wear;
  if (fine > .992) return rgb(...ASPHALT[3]);
  return rgb(...(patched ? PATCH : ASPHALT)[clamp(Math.floor(t * 4 + (bayerAt(ix, iy) - .5) * .5), 0, 3)]);
}
function buildHouses() {
  // left side on screen: one pale green house with a shuttered window, a door and a chalked tally
  house('x', WALL_X, WALL_Y - HOUSE_D, 6.6, WALL_H_LEFT, plaster(PLASTER_D, 7), 1, true);
  windowAt('x', WALL_X, -3.6, 1.35, 2.75, true);
  doorAt('x', WALL_X, 2.6, DOOR_WOOD, STONE);
  paint('x', WALL_X + .07, -1.5, -.5, 1.2, 1.7, (a, z) => {
    const mark = (a + 1.5) % .16 < .05 || (Math.abs((z - 1.2) - (a + 1.5) * .45) < .04 && a < -.85);
    return mark && hash(a * 40 | 0, z * 40 | 0) > .2 ? CHALK : null;
  });
  // right side on screen: an ochre house, a bare brick house and a pink one
  house('y', WALL_Y, WALL_X, -1.4, WALL_H_BACK, plaster(PLASTER_A, 2), 3);
  house('y', WALL_Y, -1.4, 5.4, WALL_H_BACK - .3, brickwork, 5);
  house('y', WALL_Y, 5.4, 12.8, WALL_H_BACK + .2, plaster(PLASTER_C, 4), 7, true);
  windowAt('y', WALL_Y, -8.4, 1.35, 2.75, true);
  doorAt('y', WALL_Y, -4, DOOR_BLUE, STONE);
  windowAt('y', WALL_Y, 1.4, 1.5, 2.6, false);
  windowAt('y', WALL_Y, 3.8, 1.5, 2.6, false);
  doorAt('y', WALL_Y, 7.2, DOOR_WOOD, STONE);
  windowAt('y', WALL_Y, 10.2, 1.35, 2.75, true);
  // a black water tank on the pink house's roof and a meter box on the brick
  for (let a = 0; a < 6.283; a += .03) for (let z = WALL_H_BACK + .55; z <= WALL_H_BACK + 1.5; z += .04) {
    const nx = Math.cos(a), ny = Math.sin(a), lit = clamp(Math.round(2.4 - .7 * nx + .9 * ny), 0, 4);
    plot(9.4 + nx * .6, -8.6 + ny * .6, z, rampOf([58, 60, 66])[lit]);
  }
  for (let a = 0; a < 6.283; a += .05) for (let q = 0; q < .6; q += .04) plot(9.4 + Math.cos(a) * q, -8.6 + Math.sin(a) * q, WALL_H_BACK + 1.5, rampOf([58, 60, 66])[3]);
  castShadow(9.4, -8.6, WALL_H_BACK + 1, .65);
  box(.1, WALL_Y, 1.9, .6, WALL_Y + .2, 2.6, [200, 196, 186], 11);
  wallShadow('x', WALL_X, WALL_Y, 6.6, WALL_H_LEFT);
  wallShadow('y', WALL_Y, WALL_X, 12.8, WALL_H_BACK);
}
// a terracotta pot whose leaves sway with the wind (their sway height is lifted so low pots still move)
function potPlant(x, y, r, seed) {
  box(x - r * .75, y - r * .75, 0, x + r * .75, y + r * .75, r * 1.3, POT, seed);
  castShadow(x, y, r * .7, r * .9);
  for (let n = 0; n < 16; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r * 1.05, z = r * 1.55 + hash(n, seed + 2) * r * 1.2;
    setCapture([]);
    sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, z, .17 + hash(n, seed + 3) * .1, POT_LEAF[(hash(n, seed + 4) * 3) | 0], 'rough');
    leaves.push({ x, y, z: 4.4, k: 2 * n + 1, r: .2, pixels: capture });
    setCapture(null);
    castShadow(x + Math.cos(a) * d, y + Math.sin(a) * d, z, .2);
  }
}
function drum(x, y, r, h, color, ribs) {
  const ramp = rampOf(color), step = .04;
  for (let a = 0; a < 6.283; a += .025) for (let z = 0; z <= h; z += step) {
    const nx = Math.cos(a), ny = Math.sin(a);
    let tone = Math.round(2.3 + .9 * nx + .7 * ny - .4);
    if (ribs && ribs.some(rz => Math.abs(z - rz) < .045)) tone += 1;
    plot(x + nx * r, y + ny * r, z, ramp[clamp(tone, 0, 4)]);
  }
  for (let a = 0; a < 6.283; a += .05) for (let q = 0; q < r; q += step) plot(x + Math.cos(a) * q, y + Math.sin(a) * q, h, ramp[q > r - .08 ? 4 : 3]);
  for (let z = .2; z <= h; z += .3) castShadow(x, y, z, r);
}
function scooter(x, y) {
  const body = [190, 64, 52], dark = [44, 42, 48], chrome = [206, 206, 200];
  for (const wx of [x - .55, x + .62]) capsule([wx, y - .1, .24], [wx, y + .1, .24], .24, .24, () => dark, 'solid');
  capsule([x - .65, y, .55], [x + .2, y, .5], .3, .26, () => body, 'solid');
  box(x - .75, y - .2, .78, x - .05, y + .2, .9, [52, 46, 44], 21);
  capsule([x + .2, y, .28], [x + .5, y, .3], .2, .2, () => body, 'solid');
  capsule([x + .62, y, .3], [x + .72, y, 1.15], .16, .12, () => body, 'solid');
  capsule([x + .74, y - .38, 1.22], [x + .74, y + .38, 1.22], .05, .05, () => chrome, 'solid');
  sphere(x + .82, y, 1.12, .1, [250, 238, 196], 'gloss');
  for (let k = -.7; k <= .8; k += .25) castShadow(x + k, y, .55, .35);
  castShadow(x + .72, y, 1, .2);
}
// a stray asleep against the brick house, curled up out of the way
function dog(x, y) {
  const coat = () => [196, 150, 96];
  capsule([x - .45, y, .26], [x + .3, y + .05, .24], .26, .22, coat, 'solid');
  sphere(x + .55, y + .16, .22, .17, [196, 150, 96], 'solid');
  capsule([x + .62, y + .26, .2], [x + .78, y + .3, .16], .07, .06, () => [150, 108, 70], 'solid');
  capsule([x - .6, y + .05, .16], [x - .5, y + .4, .08], .06, .05, coat, 'solid');
  for (let k = -.5; k <= .5; k += .25) castShadow(x + k, y, .25, .28);
}
function bicycle(y, lean) {
  const steel = rgb(226, 82, 64), tyre = rgb(40, 38, 44), x0 = WALL_X + .3;
  const X = z => x0 + (1.1 - z) * lean;
  const ring = (cy) => {
    for (let a = 0; a < 6.283; a += .02) {
      const z = .38 + Math.sin(a) * .38;
      plot(X(z), cy + Math.cos(a) * .38, z, tyre);
    }
  };
  ring(y - .58); ring(y + .58);
  const line = (y0, z0, y1, z1) => { for (let t = 0; t <= 1; t += .015) { const z = lerp(z0, z1, t); plot(X(z), lerp(y0, y1, t), z, steel); plot(X(z), lerp(y0, y1, t), z + .04, steel); } };
  line(y - .58, .38, y - .05, .38); line(y - .05, .38, y + .3, .95); line(y + .3, .95, y - .3, .95); line(y - .3, .95, y - .05, .38);
  line(y - .3, .95, y - .58, .38); line(y + .3, .95, y + .58, .38); line(y + .3, .95, y + .32, 1.18);
  line(y + .2, 1.18, y + .45, 1.18); line(y - .4, 1.05, y - .15, 1.05);
  for (let k = -.8; k <= .8; k += .3) castShadow(x0, y + k, .5, .35);
}
// a slack line strung between the two houses with a few pieces of washing pegged to it
function washingLine() {
  const a = [WALL_X, -.6, 3.65], b = [-6.8, WALL_Y, 3.75], rope = rgb(234, 230, 220);
  const at = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t) - Math.sin(t * Math.PI) * .32];
  for (let t = 0; t <= 1; t += .004) { const p = at(t); plot(p[0], p[1], p[2], rope); }
  for (let t = 0; t <= 1; t += .04) { const p = at(t); castShadow(p[0], p[1], p[2], .05, 1, 0); }
  const cloths = [[.2, .32, .9, [238, 120, 92]], [.36, .22, .6, [246, 244, 232]], [.52, .3, 1.05, [92, 148, 176]], [.7, .2, .5, [246, 204, 92]]];
  const dir = [b[0] - a[0], b[1] - a[1]], len = Math.hypot(...dir), ux = dir[0] / len, uy = dir[1] / len;
  for (const [t, half, drop, color] of cloths) {
    const p = at(t), ramp = rampOf(color);
    for (let s = -half * len / 10; s <= half * len / 10; s += .035) for (let d = 0; d <= drop; d += .035) {
      const wave = Math.sin(s * 5 + t * 9) * .06;
      plot(p[0] + ux * s - uy * wave, p[1] + uy * s + ux * wave, p[2] - d, ramp[clamp(3 + Math.round(Math.cos(s * 5 + t * 9)), 2, 4)]);
    }
    for (let s = -half * len / 10; s <= half * len / 10; s += .3) castShadow(p[0] + ux * s, p[1] + uy * s, p[2] - drop / 2, .3);
  }
}
function bake() {
  bakeGround((x, y, ix, iy, i) => {
    const c = groundColor(x, y, ix, iy, i);
    return c === null ? chalky(i, hash(ix, iy)) || rgb(...ASPHALT[1]) : c;
  });

  growTree(-5.6, -10.7, 1.1, 320);
  growTree(-14.9, 3.8, .95, 260, 500);
  buildHouses();
  washingLine();
  potPlant(-10.6, WALL_Y + .45, .38, 3);
  potPlant(-9.7, WALL_Y + .42, .32, 5);
  potPlant(-2.8, WALL_Y + .95, .3, 7);
  potPlant(WALL_X + .45, 4.4, .4, 9);
  potPlant(11.6, WALL_Y + .45, .36, 11);
  drum(WALL_X + .75, WALL_Y + .75, .5, 1.15, [64, 118, 172], [.3, .85]);
  scooter(2.4, WALL_Y + .7);
  bicycle(-1.1, .12);
  dog(4.7, WALL_Y + .62);
  drum(BACKSTOP.x, BACKSTOP.y, BACKSTOP.r, BACKSTOP.h, [150, 70, 48], [.25, .75]);
  box(BRICK_X - BRICK.w / 2, PITCH_Y - BRICK.l / 2, 0, BRICK_X + BRICK.w / 2, PITCH_Y + BRICK.l / 2, BRICK.h, BRICKWORK, 40);
  castShadow(BRICK_X, PITCH_Y, .08, .3);
  // the two kids watching from the blue door's step are drawn per frame (they cheer boundaries), see drawKids()
  finishBake();
}

/* ---------- bounds and props ---------- */
// the tops of the house fronts (face plus parapet). The far-right face is three houses of different heights
const BACK_TOPS = [[WALL_X, -1.4, WALL_H_BACK + PARAPET], [-1.4, 5.4, WALL_H_BACK - .3 + PARAPET], [5.4, 12.8, WALL_H_BACK + .2 + PARAPET]];
/* what a loose ball can hit besides the walls: upright drums (x, y, r, h) and boxes (x0, y0, x1, y1, h), matching
   the baked props. A ball above a prop's top lands on it. Plant leaves, the washing and the meter box don't count.
   Everything standing on the footpath counts as the wall it stands against (house rule: the scooter is the wall),
   so only the drum, the bricks and the bowler's brick are in play; they take the pace off the ball (bounce). */
const pot = (x, y, r) => ({ x, y, r: r * .8, h: r * 1.3 });
const PROPS = [
  { x: BACKSTOP.x, y: BACKSTOP.y, r: BACKSTOP.r, h: BACKSTOP.h, bounce: .3 },  // the oil drum behind the stumps
  { x0: STUMPS_X - .16, y0: PITCH_Y - .32, x1: STUMPS_X + .16, y1: PITCH_Y + .32, h: STUMPS_Z, bounce: .25 },
  { x0: BRICK_X - BRICK.w / 2, y0: PITCH_Y - BRICK.l / 2, x1: BRICK_X + BRICK.w / 2, y1: PITCH_Y + BRICK.l / 2, h: BRICK.h, bounce: .3 },
  { x: WALL_X + .75, y: WALL_Y + .75, r: .5, h: 1.15 },                     // the blue water drum in the far corner
  { x0: 1.7, y0: WALL_Y + .4, x1: 3.3, y1: WALL_Y + 1, h: 1.2 },           // scooter
  { x0: 4.1, y0: WALL_Y + .38, x1: 5.45, y1: WALL_Y + 1.05, h: .45 },      // the sleeping dog
  { x0: -4.8, y0: WALL_Y, x1: -3.2, y1: WALL_Y + .62, h: .26 },            // door steps
  { x0: 6.4, y0: WALL_Y, x1: 8, y1: WALL_Y + .62, h: .26 },
  { x0: WALL_X, y0: 1.8, x1: WALL_X + .62, y1: 3.4, h: .26 },
  { x: -4.4, y: WALL_Y + .35, r: .28, h: 1.5, spectator: true },          // the two kids on the blue door's step
  { x: -3.5, y: WALL_Y + .38, r: .26, h: 1.6, spectator: true },
  { x0: WALL_X, y0: -2.1, x1: WALL_X + .55, y1: -.1, h: 1.2 },             // the bicycle against the wall
  pot(-10.6, WALL_Y + .45, .38), pot(-9.7, WALL_Y + .42, .32), pot(-2.8, WALL_Y + .95, .3), pot(WALL_X + .45, 4.4, .4), pot(11.6, WALL_Y + .45, .36),
];
// the kids on the blue door's step: sitting and standing, and the poses they jump with when a boundary comes
const KIDS = [
  { x: -4.4, y: WALL_Y + .35, pose: { z: .26, scale: .66, crouch: .9, lean: .3, stance: .1, armR: .9, armL: .9 }, cheer: { z: .26, scale: .66, stance: .12, armR: -2.8, armL: -2.6 }, palette: { shirt: [232, 200, 72], stripe: [232, 200, 72], legs: [60, 64, 92], skin: SKIN[3], hair: HAIR[1] } },
  { x: -3.5, y: WALL_Y + .38, pose: { z: .26, scale: .62, stance: .06, armR: .15, armL: .15 }, cheer: { z: .26, scale: .62, stance: .1, armR: -2.6, armL: -2.9 }, palette: { shirt: [214, 96, 132], stripe: [214, 96, 132], legs: [88, 60, 70], skin: SKIN[4], hair: HAIR[0] } },
];
for (const k of KIDS) k.yaw = Math.atan2(BATTER.y - k.y, BATTER.x - k.x);

/* ---------- the scene ----------
   The house fronts are the walls: a ball below a front's top (face plus parapet) thumps it and comes back, one clear
   above it is over (out). The chalk along the two open near sides is the boundary, and past EDGE the paving fades
   into white. See ../scene.js for what each field means */
export const LANE = {
  id: 'lane',
  bake,
  bounds: {
    walls: [
      { axis: 'x', at: WALL_X, facing: 1, top: () => WALL_H_LEFT + PARAPET },
      { axis: 'y', at: WALL_Y, facing: 1, top: a => (BACK_TOPS.find(([a0, a1]) => a < a1) || BACK_TOPS[2])[2] },
    ],
    boundary: { x: CHALK_X, y: CHALK_Y },
    edge: { x: EDGE_X, y: EDGE_Y },
  },
  props: PROPS,
  spots: { batter: BATTER, bowler: BOWLER, stumps: { x: STUMPS_X, y: PITCH_Y }, backstop: BACKSTOP },
  spectators: KIDS,
};
