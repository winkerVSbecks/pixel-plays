// The veranda, baked once into the current target: a red-oxide floor floating on white, the bare house wall along the
// top left with the goal chalked on it, the adjoining wall with a door and a window, two roof pillars, a parapet with
// a gate along the garden side, pots, and the taker's five spots marked faintly on the floor.
// Where things stand comes from ./geometry.js (shared with the physics); colours and decoration live here.
// beginFrame() and endFrame(t) wrap whatever a frame draws on top (figures, the ball); drawGround(t) is both.
import {
  applyShadows, bakedPix, bakedZ, bayerAt, box, castShadow, clamp, drawLeaves, drawTufts, flushShadows, hash, kinds,
  KIND_GRASS, noise, pendingShadows, pix, plot, rampOf, rgb, shadeEdges, STILL, WIND_FPS, zb,
} from '../engine.js';
import { HOUSE_D, PARAPET as ROOF_RIM } from '../game/constants.js';
import { bakeGround, finishBake } from '../game/scenes/common.js';
import { DOOR_WOOD, doorAt, house, paint, plaster, STONE, wallShadow, windowAt } from '../game/scenes/houses.js';
import { BINS, GOAL, K, OBSTACLES, SPOTS, WALL } from './geometry.js';
import { potPlant } from './props.js';

/* ---------- colours ---------- */
// red oxide, the colour of an old veranda floor: close tones, so the dither never reads as a checkerboard
const OXIDE = [[146, 70, 58], [151, 74, 60], [156, 78, 62], [161, 82, 65]];
const OXIDE_WORN = [[160, 92, 76], [165, 96, 79], [170, 100, 82], [175, 104, 85]];
const BORDER = [[70, 64, 66], [76, 70, 71], [82, 76, 76]];          // black kadappa stone edging the floor
const EARTH = [[124, 100, 76], [132, 107, 81], [140, 114, 86]];
const GRASS_BED = [[64, 96, 56], [82, 116, 60], [104, 134, 66]];
const LIMEWASH = [150, 172, 186];                                    // the house: blue lime wash, so white chalk reads
const PILLAR = [234, 228, 214], IRON = [52, 56, 66];
const CHALK = rgb(246, 244, 236), CHALK_DIM = rgb(218, 214, 206), BIN_DUST = rgb(184, 196, 204);

/* ---------- layout, beyond what the physics needs (scaled by K, as geometry.js is) ---------- */
const PARAPET_BOX = OBSTACLES.find(o => o.name === 'parapet');
const PILLARS = OBSTACLES.filter(o => o.name === 'pillar');
const FRONT_X = 5 * K;                 // the veranda's open front edge (bottom right), a step down to the garden
const SIDE_Y = PARAPET_BOX.y1;         // the parapet's outer face (bottom left), the garden beyond
const EDGE_X = FRONT_X + 2.2 * K, EDGE_Y = SIDE_Y + 2.4 * K; // where the garden fades into the white page
// an iron gate between two gateposts, in the parapet's middle: clear of every spot's line of sight, so no post hides
// a spot or the taker standing on it
const GATE = { x0: 1.5 * K, x1: 3.1 * K };
const DOOR_X = -3.8 * K, WINDOW_X = 2.2 * K; // on the adjoining wall, clear of the pillar in front
const TILE = 1.5 * K;                  // the floor's panels

/* ---------- the ground ---------- */
const tone = (ramp, t, ix, iy, dither = .5) => rgb(...ramp[clamp(Math.floor(t * ramp.length + (bayerAt(ix, iy) - .5) * dither), 0, ramp.length - 1)]);
function nearSpot(x, y) {
  let d = 1e9;
  for (const s of SPOTS) d = Math.min(d, Math.hypot(x - s.x, y - s.y));
  return d;
}
function groundColor(x, y, ix, iy, i) {
  if (x < WALL.x || y < WALL.y0) return 0;
  const fine = hash(ix, iy);
  // only the open sides dissolve: a ragged, dithered edge into the white page
  const out = Math.max(x - EDGE_X, y - EDGE_Y) + (noise(x * 1.1, y * 1.1) - .5) * 1.3;
  if (out > .9) return 0;
  if (out > -.5 && fine < (out + .5) / 1.4) return 0;
  // the garden: earth and a grass bed along the parapet, a stone step down off the front
  if (x > FRONT_X || y > SIDE_Y) {
    if (x > FRONT_X && x < FRONT_X + .55 && y < SIDE_Y) return tone([STONE, STONE.map(c => c * .94)], .5 + (noise(x * 3, y * .8) - .5) * .6, ix, iy);
    const t = noise(x * 1.6, y * 1.6) * .9 + (fine - .5) * .35;
    if (y > SIDE_Y + .25 && t > .42) { kinds[i] = KIND_GRASS; return tone(GRASS_BED, t, ix, iy); }
    if (t > .6) kinds[i] = KIND_GRASS;
    return tone(EARTH, .3 + t * .5, ix, iy, .8);
  }
  // a band of black stone round the floor's open edges
  if (x > FRONT_X - .32 || y > SIDE_Y - .5) return tone(BORDER, .5 + (noise(x * 2, y * 2) - .5) * .5, ix, iy);
  // the doormat outside the door
  if (Math.abs(x - DOOR_X) < .62 && y > WALL.y0 + .62 && y < WALL.y0 + 1.3) {
    const weave = (Math.floor((x + 9) / .14) + Math.floor((y + 9) / .14)) % 2;
    return rgb(...(Math.abs(x - DOOR_X) > .52 || y > WALL.y0 + 1.2 ? [118, 82, 48] : weave ? [176, 132, 76] : [162, 120, 68]));
  }
  // the taker's spots: faint chalk rings, scuffed half away
  for (const s of SPOTS) {
    const d = Math.hypot(x - s.x, y - s.y);
    if (Math.abs(d - .2 * K) < .055 * K && fine > .35) return CHALK_DIM;
    if (d < .06 * K) return CHALK_DIM;
  }
  // panels laid in a grid, each a shade apart, with fine dark joints between them
  const px = (x - WALL.x) / TILE, py = (y - WALL.y0) / TILE, cx = Math.floor(px), cy = Math.floor(py);
  if ((px - cx) * TILE < .05 || (py - cy) * TILE < .05) return rgb(...OXIDE[0].map(c => c * .82));
  // a hairline crack across one corner
  const crack = Math.abs(noise(x * .5 + 11, y * .5 + 3) - .5);
  if (crack < .012 && noise(x * .3 + 5, y * .3) > .55) return rgb(...OXIDE[0].map(c => c * .78));
  // polished smooth, and worn pale round the spots where every kick starts
  const worn = clamp(1.4 - nearSpot(x, y) / 1.2, 0, 1);
  const t = .5 + (hash(cx, cy) - .5) * .3 + (noise(x * .7, y * .7) - .5) * .3 + (fine - .5) * .1;
  if (worn > fine * .9 + .1) return tone(OXIDE_WORN, t, ix, iy);
  return tone(OXIDE, t, ix, iy);
}

/* ---------- the walls ---------- */
const scratchy = (fine, c) => fine > .12 ? c : null;
// the goal chalked on the wall: posts, crossbar, and a rubbed-in square in each top corner (the top bins)
function chalkGoal() {
  const { left, right, bar } = GOAL, post = .11, line = .085;
  paint('x', WALL.x + .07, left - .5, right + .5, .1, bar + .5, (a, z) => {
    const fine = hash(Math.round(a * 30), Math.round(z * 30));
    if ((Math.abs(a - left) < post || Math.abs(a - right) < post) && z < bar + line) return scratchy(fine, CHALK);
    if (Math.abs(z - bar) < line && a > left - post && a < right + post) return scratchy(fine, CHALK);
    for (const b of BINS) {
      if (a < b.y0 || a > b.y1 || z < b.z0 - .1 || z > b.z1) continue;
      // the inner edges in full chalk, the square rubbed in with chalk dust so it reads as a block
      if (Math.abs(a - b.y0) < .11 || Math.abs(a - b.y1) < .11 || Math.abs(z - b.z0) < .09) return scratchy(fine, CHALK);
      return fine > .2 ? BIN_DUST : CHALK_DIM;
    }
    return null;
  });
}
function buildHouse() {
  const h = WALL.h - ROOF_RIM; // the roof's rim sits on top, so the wall's top is WALL.h
  house('x', WALL.x, WALL.y0 - HOUSE_D, WALL.y1, h, plaster(LIMEWASH, 7), 1, true);
  house('y', WALL.y0, WALL.x, FRONT_X, h, plaster(LIMEWASH, 3), 3, true);
  chalkGoal();
  windowAt('x', WALL.x, 4.3 * K, 1.35, 2.75, true);
  doorAt('y', WALL.y0, DOOR_X, DOOR_WOOD, STONE);
  windowAt('y', WALL.y0, WINDOW_X, 1.35, 2.75, true);
  // a light by the door and a pair of chappals left on the mat
  box(DOOR_X - .95, WALL.y0, 2.35, DOOR_X - .77, WALL.y0 + .16, 2.6, [244, 236, 200], 31);
  for (const [dx, dy] of [[-.2, 0], [.08, .08]]) box(DOOR_X + dx, WALL.y0 + .82 + dy, 0, DOOR_X + dx + .16, WALL.y0 + 1.16 + dy, .05, [60, 50, 46], 33);
  wallShadow('x', WALL.x, WALL.y0, WALL.y1, h);
  wallShadow('y', WALL.y0, WALL.x, FRONT_X, h);
}

/* ---------- the veranda's front ---------- */
// a round pillar: a square plinth, a fluted shaft, and a square capital under the (unseen) roof
function pillar({ x, y, r, h }, seed) {
  const ramp = rampOf(PILLAR), step = .04;
  box(x - r - .12, y - r - .12, 0, x + r + .12, y + r + .12, .4, PILLAR, seed);
  for (let a = 0; a < 6.283; a += .02) for (let z = .4; z <= h - .3; z += step) {
    const nx = Math.cos(a), ny = Math.sin(a), flute = Math.cos(a * 12) > .7 ? -1 : 0;
    plot(x + nx * r, y + ny * r, z, ramp[clamp(Math.round(2.4 + .9 * nx + .8 * ny - .3) + flute, 0, 4)]);
  }
  box(x - r - .1, y - r - .1, h - .3, x + r + .1, y + r + .1, h, PILLAR, seed + 1);
  for (let z = .3; z <= h; z += .3) castShadow(x, y, z, r + .05);
}
function parapet() {
  const { x0, x1, y0, y1, h } = PARAPET_BOX;
  const posts = [x0 + .05, GATE.x0 - .2, GATE.x1 + .2];
  box(x0, y0, 0, GATE.x0 - .2, y1, h, LIMEWASH, 41);
  box(x0, y0 - .06, h, GATE.x0 - .2, y1 + .06, h + .1, PILLAR, 42); // a coping along the top
  if (GATE.x1 + .2 < x1) {
    box(GATE.x1 + .2, y0, 0, x1, y1, h, LIMEWASH, 43);
    box(GATE.x1 + .2, y0 - .06, h, x1, y1 + .06, h + .1, PILLAR, 45);
  }
  for (const px of posts) box(px - .2, y0 - .08, 0, px + .2, y1 + .08, h + .35, PILLAR, 44 + px);
  // the gate: iron bars between the posts, two rails, and a curl of scroll across the middle
  const iron = rgb(...IRON), y = (y0 + y1) / 2;
  for (let x = GATE.x0; x <= GATE.x1; x += .22) for (let z = .05; z <= h + .1; z += .04) plot(x, y, z, iron);
  for (const z of [.2, h]) for (let x = GATE.x0; x <= GATE.x1; x += .03) { plot(x, y, z, iron); plot(x, y, z + .04, iron); }
  for (let t = 0; t <= 6.283; t += .03) plot((GATE.x0 + GATE.x1) / 2 + Math.cos(t) * .3, y, h * .58 + Math.sin(t) * .16, iron);
  for (let x = x0; x <= x1; x += .45) castShadow(x, y, h * .6, .3);
}

/* ---------- bake and draw ---------- */
export function bake() {
  bakeGround(groundColor);
  buildHouse();
  parapet();
  PILLARS.forEach((p, k) => pillar(p, 50 + k * 3));
  const top = PARAPET_BOX.h + .1, onParapet = (PARAPET_BOX.y0 + PARAPET_BOX.y1) / 2;
  potPlant(-3.6 * K, onParapet, .26 * K, 3, top);
  potPlant(-1.3 * K, onParapet, .24 * K, 5, top);
  potPlant(4.3 * K, onParapet, .26 * K, 7, top);
  potPlant(WALL.x + .55 * K, PARAPET_BOX.y0 - .6 * K, .42 * K, 9);
  potPlant(DOOR_X + 1.3 * K, WALL.y0 + .55 * K, .34 * K, 11);
  potPlant(FRONT_X - .6 * K, WALL.y0 + .55 * K, .38 * K, 13);
  finishBake();
}
// the start of a frame: the baked veranda, ready for figures and the ball to draw over it
export function beginFrame() {
  pix.set(bakedPix);
  zb.set(bakedZ);
  pendingShadows.length = 0;
}
// the end of a frame: leaves and grass sway (in whole pixels, 8 fps), shadows land, edges are shaded
export function endFrame(t = 0) {
  const windT = STILL ? 0 : Math.floor(t * WIND_FPS) / WIND_FPS;
  drawLeaves(windT);
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
}
export function drawGround(t = 0) {
  beginFrame();
  endFrame(t);
}
