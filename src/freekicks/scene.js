// The veranda of a middle-income Delhi house in the 1990s, baked once into the current target and floating on white.
// A pale terrazzo floor; along the top left the bare boundary wall shared with the left-hand neighbours, the goal
// chalked on it and their house showing over it; along the top right the family's two-storey house front; the other
// neighbours' wall cut away low along the near side, where the taker stands; and the low front wall with an iron gate
// to the street along the bottom left. Where things stand comes from ./geometry.js (shared with the physics);
// colours and decoration live here. beginFrame() and endFrame(t) wrap whatever a frame draws on top (figures, the
// ball); drawGround(t) is both.
import {
  applyShadows, bakedPix, bakedZ, bayerAt, box, castShadow, clamp, drawLeaves, drawTufts, flushShadows,
  hash, kinds, KIND_GRASS, noise, pendingShadows, pix, plot, rampOf, rgb, shadeEdges, STILL, WIND_FPS, zb,
} from '../engine.js';
import { bakeGround, finishBake } from '../game/scenes/common.js';
import { paint, plaster, wallShadow } from '../game/scenes/houses.js';
import { BINS, GOAL, K, OBSTACLES, SPOTS, WALL } from './geometry.js';
import { potPlant } from './props.js';

/* ---------- colours ---------- */
// terrazzo: chips of marble in cream cement for the field, a grey-green band round it, thin dark strips between
const CREAM = [[206, 198, 182], [211, 203, 186], [216, 208, 190], [221, 213, 195]];
const BAND_C = [[150, 156, 140], [155, 161, 144], [160, 166, 148], [165, 171, 152]];
const CHIP_LIGHT = [232, 226, 214], CHIP_DARK = [168, 160, 150], CHIP_RUST = [196, 164, 144];
const STRIP_C = rgb(98, 92, 88), SPOT_MARK = rgb(170, 88, 70);    // the strips, and the brick-scratched spots
const CEMENT = [158, 154, 144];                                     // bare cement plaster: the boundary walls, slabs
const DISTEMPER = [224, 204, 156];                                  // the family's house, a pale yellow distemper
const NEIGHBOUR = [214, 178, 164];                                  // the left-hand neighbours', a faded pink
const ROOF = [176, 170, 160], RIM = [204, 198, 186], BRICK = [164, 112, 92];
const OXIDE = [[164, 108, 96], [169, 112, 99], [174, 116, 102]];        // the near neighbours' red-oxide floor
const ROAD = [[128, 124, 120], [134, 130, 125], [140, 136, 130]], KERB = [[176, 168, 154], [182, 174, 160]];
const GLASS = [44, 48, 62], GRILLE = [208, 210, 200], WOOD = [120, 76, 48], GATE_IRON = [46, 84, 70];
const TANK = [52, 52, 58], RAILING = [66, 70, 76];
const PILLAR = [234, 228, 214];
const CHALK = rgb(246, 244, 236), CHALK_DIM = rgb(222, 220, 212), BIN_DUST = rgb(196, 194, 186);

/* ---------- layout, beyond what the physics needs (scaled by K, as geometry.js is) ---------- */
const PARAPET_BOX = OBSTACLES.find(o => o.name === 'parapet'); // the physics' name for the low front wall
const PILLARS = OBSTACLES.filter(o => o.name === 'pillar');
const FRONT_X = 5 * K;                 // the near neighbours' wall (bottom right): the floor ends at its inner face
const NEAR_T = .25 * K, NEAR_H = .4 * K; // that wall's thickness, and the height it is cut away at
const SIDE_Y = PARAPET_BOX.y1;         // the front wall's outer face (bottom left), the street beyond
const EDGE_X = FRONT_X + 1.1 * K, EDGE_Y = SIDE_Y + 2 * K; // where the neighbours' floor and the street fade out
// an iron gate between two gateposts, in the front wall's middle: clear of every spot's line of sight, so no post
// hides a spot or the taker standing on it
const GATE = { x0: 1.5 * K, x1: 3.1 * K };
const FLOOR = { x1: FRONT_X, y1: PARAPET_BOX.y0 }; // the floor's open edges
const PANEL = 1.6 * K, BAND = .55 * K, STRIP = .1; // terrazzo panels, the edge band's width, and the strips
// the family's house: its front on y = WALL.y0, from behind the boundary wall to past the near neighbours' wall.
// Two storeys of 2.9K, a roof parapet, and a door and windows on each floor (x along the front)
const HOUSE = { x0: WALL.x - .5, x1: FRONT_X + NEAR_T, d: 2.6 * K, storey: 2.6 * K, rim: .45 * K };
const DOOR_X = -3.4 * K, WINDOWS = [-.4 * K, 2.8 * K];
const BALCONY = { x0: -2.9 * K, x1: .6 * K, d: .8 * K };
// the left-hand neighbours' house, set back behind the boundary wall
// (its near end stays behind the wall's end on screen, so only its upper storey shows, over the wall)
const NEXT = { x: WALL.x - 1.1 * K, d: 1.8 * K, y0: -4.4 * K, y1: SIDE_Y - 3.1 * K, h: 5.6 * K };

/* ---------- the ground ---------- */
const tone = (ramp, t, ix, iy, dither = .5) => rgb(...ramp[clamp(Math.floor(t * ramp.length + (bayerAt(ix, iy) - .5) * dither), 0, ramp.length - 1)]);
function groundColor(x, y, ix, iy, i) {
  if (x < WALL.x || y < WALL.y0) return 0;
  const fine = hash(ix, iy);
  // only the open sides dissolve: a ragged, dithered edge into the white page
  const out = Math.max(x - EDGE_X, y - EDGE_Y) + (noise(x * 1.1, y * 1.1) - .5) * 1.3;
  if (out > .9) return 0;
  if (out > -.5 && fine < (out + .5) / 1.4) return 0;
  // the street past the front wall: a kerb of stone along its foot, a few weeds, then dusty tarmac
  if (y > SIDE_Y) {
    if (y < SIDE_Y + .45 * K) {
      if (fine < .12 && noise(x * 2, 7) > .45) kinds[i] = KIND_GRASS;
      return tone(KERB, .5 + (noise(x * 3, y) - .5) * .5, ix, iy);
    }
    return tone(ROAD, .45 + (noise(x * .9, y * .9) - .5) * .5 + (fine - .5) * .3, ix, iy, .8);
  }
  // the near neighbours' veranda over their wall: red oxide, as most were then
  if (x > FRONT_X) return tone(OXIDE, .5 + (noise(x * .7, y * .7) - .5) * .4, ix, iy);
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
// a wall face's colour with weather on it: the plaster's blotches and damp foot, and rain streaks down from the top
function weathered(color, stain, top) {
  const base = plaster(color, stain), ramp = rampOf(color);
  return (a, z, b) => {
    const streak = noise(a * 2.3 + stain, 1) > .74 && z > top - .3 - noise(a * 1.7, stain) * 1.1;
    return streak ? ramp[clamp(b - 1, 0, 4)] : base(a, z, b);
  };
}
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
// the boundary wall with the left-hand neighbours, bare cement with a coping: the goal is chalked on its face, and
// the coping's top is WALL.h, the height a ball must clear to go over into their yard
function boundaryWall() {
  const h = WALL.h, t = .3 * K;
  box(WALL.x - t, WALL.y0, 0, WALL.x, SIDE_Y, h - .15, CEMENT, 21);
  paint('x', WALL.x + .01, WALL.y0, SIDE_Y, 0, h - .15, weathered(CEMENT, 4, h - .15), 2);
  box(WALL.x - t - .08, WALL.y0, h - .15, WALL.x + .08, SIDE_Y + .08, h, RIM, 22);
  chalkGoal();
  wallShadow('x', WALL.x, WALL.y0, SIDE_Y, h - .35);
}
// the left-hand neighbours' house, set back behind the boundary wall: an upper storey with a shaded window, a
// chhajja over it and a roof parapet show over the wall, so a ball over it goes into their yard
function neighbours() {
  const { x, d, y0, y1, h } = NEXT;
  box(x - d, y0, 0, x, y1, h, ROOF, 61);
  paint('x', x + .01, y0, y1, 0, h, weathered(NEIGHBOUR, 9, h), 2);
  paint('y', y1 + .01, x - d, x, 0, h, weathered(NEIGHBOUR, 9, h), 3);
  for (const c of [y0 + 1.6 * K, y1 - 1.6 * K]) {
    windowOn('x', x, c, 1.1 * K, h - 2.1 * K, h - .9 * K);
    box(x, c - .75 * K, h - .8 * K, x + .5 * K, c + .75 * K, h - .7 * K, CEMENT, 62); // the chhajja over it
  }
  rimOn(x - d, x, y0, y1, h, 63);
  tank(x - d * .45, y0 + 1.1 * K, h);
}
// a parapet round a flat roof from (x0, y0) to (x1, y1)
function rimOn(x0, x1, y0, y1, h, seed) {
  const r = HOUSE.rim, t = .14 * K;
  box(x0, y1 - t, h, x1, y1, h + r, RIM, seed);
  box(x0, y0, h, x1, y0 + t, h + r, RIM, seed + 1);
  box(x0, y0, h, x0 + t, y1, h + r, RIM, seed + 2);
  box(x1 - t, y0, h, x1, y1, h + r, RIM, seed + 3);
}
// a black plastic water tank on a roof, ribbed, with a lid
function tank(x, y, z) {
  const r = .48 * K, h = .8 * K, ramp = rampOf(TANK);
  box(x - r * .8, y - r * .8, z, x + r * .8, y + r * .8, z + .2, CEMENT, 71); // the stand
  for (let a = 0; a < 6.283; a += .03) for (let zz = z + .2; zz <= z + .2 + h; zz += .04) {
    const nx = Math.cos(a), ny = Math.sin(a), rib = (zz - z) % (h / 3) < .07 ? 1 : 0;
    plot(x + nx * r, y + ny * r, zz, ramp[clamp(Math.round(1.6 + nx + .8 * ny) + rib, 0, 4)]);
  }
  for (let rr = 0; rr <= r; rr += .04) for (let a = 0; a < 6.283; a += .04 / Math.max(rr, .04)) plot(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z + .2 + h, ramp[rr < r * .35 ? 4 : 3]);
}
// a window on a face, a .. along it: a cement surround, dark glass, and a pale iron grille of bars 3 px apart
function windowOn(side, face, c, w, z0, z1) {
  const at = face + .03, hw = w / 2;
  paint(side, at - .02, c - hw - .14, c + hw + .14, z0 - .14, z1 + .1, () => rampOf(CEMENT)[side === 'y' ? 3 : 2]);
  paint(side, at, c - hw, c + hw, z0, z1, (a, z) => {
    const bar = Math.abs(((a - c) / .45 + 50.5) % 1 - .5) * .45 < .045 || Math.abs(z - (z0 + z1) / 2) < .05;
    return bar ? rampOf(GRILLE)[side === 'y' ? 3 : 2] : rampOf(GLASS)[1 + (z > z1 - .3 ? 1 : 0)];
  });
  if (side === 'y') box(c - hw - .18, face, z0 - .2, c + hw + .18, face + .16, z0 - .08, CEMENT, c * 7 | 0);
  else box(face, c - hw - .18, z0 - .2, face + .16, c + hw + .18, z0 - .08, CEMENT, c * 7 | 0);
}
// a chhajja: the thin concrete sunshade over a door or window on the house front
const chhajja = (c, w, z) => box(c - w / 2, WALL.y0, z, c + w / 2, WALL.y0 + .55 * K, z + .14, CEMENT, c * 3 | 0);
// the family's house front: a door and grilled windows on the ground floor under chhajjas, a slab band, a balcony
// and windows on the first floor, a roof parapet and the water tank
function familyHouse() {
  const { x0, x1, d, storey, rim } = HOUSE, y = WALL.y0, top = storey * 2;
  box(x0, y - d, 0, x1, y, top, ROOF, 11);
  const wall = weathered(DISTEMPER, 3, top);
  paint('y', y + .01, x0, x1, 0, top, wall, 3);
  paint('x', x1 + .01, y - d, y, 0, top, wall, 2);
  rimOn(x0, x1, y - d, y, top, 12);
  // the band where the first floor's slab meets the front
  box(x0, y, storey - .1, x1, y + .14, storey + .16, CEMENT, 13);
  // ground floor: the door, two leaves of panelled wood, a step and a light; the windows
  const dw = 1.1 * K, dh = 2.1 * K;
  paint('y', y + .03, DOOR_X - dw / 2 - .14, DOOR_X + dw / 2 + .14, 0, dh + .14, () => rampOf(CEMENT)[3]);
  paint('y', y + .05, DOOR_X - dw / 2, DOOR_X + dw / 2, .2, dh, (a, z) => {
    const r = rampOf(WOOD), seam = Math.abs(a - DOOR_X) < .05, edge = Math.abs(Math.abs(a - DOOR_X) - dw / 4) < .05 && Math.abs(z - dh / 2) < dh * .38;
    return r[seam || edge ? 1 : 3];
  });
  box(DOOR_X - dw / 2 - .2, y, 0, DOOR_X + dw / 2 + .2, y + .5 * K, .22, CEMENT, 14);
  chhajja(DOOR_X, dw + .6 * K, dh + .25);
  box(DOOR_X + dw / 2 + .3, y, dh - .1, DOOR_X + dw / 2 + .5, y + .14, dh + .14, [244, 236, 200], 15);
  for (const c of WINDOWS) { windowOn('y', y, c, 1.2 * K, .95 * K, 2 * K); chhajja(c, 1.6 * K, 2 * K + .3); }
  // first floor: a door onto the balcony and windows, all under chhajjas
  const f = storey;
  windowOn('y', y, (BALCONY.x0 + BALCONY.x1) / 2, .9 * K, f + .2, f + 2 * K);
  chhajja((BALCONY.x0 + BALCONY.x1) / 2, (BALCONY.x1 - BALCONY.x0) + .3, f + 2.1 * K + .2);
  windowOn('y', y, WINDOWS[1], 1.2 * K, f + .95 * K, f + 2 * K);
  chhajja(WINDOWS[1], 1.6 * K, f + 2 * K + .3);
  // the balcony: a slab out over the floor and an iron railing round it, bars 3 px apart under a rail
  const { x0: b0, x1: b1, d: bd } = BALCONY, by = y + bd, railH = .65 * K, iron = rampOf(RAILING);
  box(b0, y, f - .1, b1, by, f + .14, CEMENT, 16);
  for (let x = b0; x <= b1 + 1e-9; x += .45) for (let z = f + .14; z <= f + railH; z += .04) plot(x, by - .05, z, iron[1]);
  for (let yy = y; yy <= by; yy += .45) for (let z = f + .14; z <= f + railH; z += .04) { plot(b0, yy, z, iron[1]); plot(b1, yy, z, iron[1]); }
  box(b0 - .04, by - .1, f + railH, b1 + .04, by, f + railH + .08, RAILING, 20);
  box(b0 - .04, y, f + railH, b0 + .06, by, f + railH + .08, RAILING, 21);
  box(b1 - .06, y, f + railH, b1 + .04, by, f + railH + .08, RAILING, 22);
  tank(x1 - 1.1 * K, y - d * .55, top);
}
// the near neighbours' wall along the near side, cut away low so it never hides the taker, a spot or the ball:
// plaster faces and a rough top of broken brick, like a section through the wall
function nearWall() {
  for (let y = WALL.y0; y < SIDE_Y; y += .3) {
    const h = NEAR_H * (.75 + noise(y * 1.3, 5) * .5);
    box(FRONT_X, y, 0, FRONT_X + NEAR_T, Math.min(SIDE_Y, y + .3), h, CEMENT, 81 + y);
    box(FRONT_X, y, h, FRONT_X + NEAR_T, Math.min(SIDE_Y, y + .3), h + .06, BRICK, 91 + y);
  }
}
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
// the low front wall to the street, plastered and coped, with an iron gate between two gateposts
function frontWall() {
  const { x0, x1, y0, y1, h } = PARAPET_BOX;
  const posts = [GATE.x0 - .2, GATE.x1 + .2];
  for (const [a, b, k] of [[x0, GATE.x0 - .2, 41], [GATE.x1 + .2, x1 + NEAR_T, 43]]) {
    box(a, y0, 0, b, y1, h - .1, DISTEMPER, k);
    paint('y', y1 + .01, a, b, 0, h - .1, weathered(DISTEMPER, k, h - .1), 3);
    box(a, y0 - .06, h - .1, b, y1 + .06, h, RIM, k + 1);
  }
  for (const px of posts) {
    box(px - .22, y0 - .08, 0, px + .22, y1 + .08, h + .4, DISTEMPER, 44 + px);
    box(px - .28, y0 - .14, h + .4, px + .28, y1 + .14, h + .52, RIM, 46 + px);
  }
  // the gate: two leaves of painted iron, upright bars with spear tips, two rails and a sheet across the foot
  const iron = rampOf(GATE_IRON), y = (y0 + y1) / 2, mid = (GATE.x0 + GATE.x1) / 2;
  for (let x = GATE.x0; x <= GATE.x1; x += .2) for (let z = .05; z <= h + .15; z += .04) plot(x, y, z, iron[2]);
  for (let x = GATE.x0; x <= GATE.x1; x += .2) plot(x, y, h + .2, iron[3]);
  for (const z of [.6, h]) for (let x = GATE.x0; x <= GATE.x1; x += .03) { plot(x, y, z, iron[1]); plot(x, y, z + .04, iron[1]); }
  for (let x = GATE.x0; x <= GATE.x1; x += .03) for (let z = .05; z <= .6; z += .04) plot(x, y + .02, z, iron[Math.abs(x - mid) < .05 ? 1 : 2]);
  for (let x = x0; x <= x1; x += .45) castShadow(x, y, h * .6, .3);
}
/* ---------- bake and draw ---------- */
export function bake() {
  bakeGround(groundColor);
  neighbours();
  familyHouse();
  boundaryWall();
  nearWall();
  frontWall();
  PILLARS.forEach((p, k) => pillar(p, 50 + k * 3));
  const top = PARAPET_BOX.h, onWall = (PARAPET_BOX.y0 + PARAPET_BOX.y1) / 2;
  potPlant(-3.6 * K, onWall, .26 * K, 3, top);
  potPlant(-1.3 * K, onWall, .24 * K, 5, top);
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
