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
// terrazzo: chips of marble in cream cement for the field, a grey-green band round it, thin dark strips between
const CREAM = [[206, 198, 182], [211, 203, 186], [216, 208, 190], [221, 213, 195]];
const BAND_C = [[150, 156, 140], [155, 161, 144], [160, 166, 148], [165, 171, 152]];
const CHIP_LIGHT = [232, 226, 214], CHIP_DARK = [168, 160, 150], CHIP_RUST = [196, 164, 144];
const STRIP_C = rgb(98, 92, 88), SPOT_MARK = rgb(170, 88, 70);    // the strips, and the brick-scratched spots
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
const FLOOR = { x1: FRONT_X, y1: OBSTACLES.find(o => o.name === 'parapet').y0 }; // the floor's open edges
const PANEL = 1.6 * K, BAND = .55 * K, STRIP = .1; // terrazzo panels, the edge band's width, and the strips

/* ---------- the ground ---------- */
const tone = (ramp, t, ix, iy, dither = .5) => rgb(...ramp[clamp(Math.floor(t * ramp.length + (bayerAt(ix, iy) - .5) * dither), 0, ramp.length - 1)]);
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
  return terrazzo(x, y, ix, iy, fine);
}
// the veranda floor: pale terrazzo, a field of small chips set in cream, laid in large panels divided by thin dark
// strips, with a darker band round the edge. The chips and the panels keep to close tones, so the dither stays calm
function terrazzo(x, y, ix, iy, fine) {
  // the taker's spots, scratched on with a piece of brick: a scuffed ring and a dot
  for (const s of SPOTS) {
    const d = Math.hypot(x - s.x, y - s.y);
    if (Math.abs(d - .2 * K) < .06 * K && fine > .3) return SPOT_MARK;
    if (d < .07 * K) return SPOT_MARK;
  }
  // the edge band, inset from the walls round the floor, and the strip that bounds it
  const inset = Math.min(x - WALL.x, y - WALL.y0, FLOOR.x1 - x, FLOOR.y1 - y);
  const field = inset > BAND;
  if (Math.abs(inset - BAND) < STRIP / 2) return STRIP_C;
  // the field's panels, a strip between each; the band is cut into lengths
  const px = (x - WALL.x - BAND) / PANEL, py = (y - WALL.y0 - BAND) / PANEL;
  if (field && (Math.abs(px - Math.round(px)) * PANEL < STRIP / 2 || Math.abs(py - Math.round(py)) * PANEL < STRIP / 2)) return STRIP_C;
  // chips: most a shade off the ground, a few darker or rust, scattered pixel by pixel (seeded by world position, so
  // they sit still under the camera)
  const ramp = field ? CREAM : BAND_C, chip = hash(Math.floor(x * 9), Math.floor(y * 9));
  if (chip > .9) return rgb(...(chip > .98 ? CHIP_RUST : chip > .955 ? CHIP_DARK : CHIP_LIGHT).map((c, k) => field ? c : c * .82 + ramp[0][k] * .18));
  // each panel a hair different, polished, with a soft cloud through it
  const cell = field ? hash(Math.floor(px), Math.floor(py)) : .5;
  const t = .5 + (cell - .5) * .25 + (noise(x * .6, y * .6) - .5) * .35 + (fine - .5) * .1;
  return tone(ramp, t, ix, iy);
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
