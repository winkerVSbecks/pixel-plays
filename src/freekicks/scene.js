// The veranda of a middle-income Delhi house in the 1990s, baked once into the current target and floating on white.
// Three houses stand in a row on one building line along the top right. The family's, in the middle behind the
// veranda, is the house in the family photograph: a white, flat-fronted modernist block read as a framed box, its
// ground floor a porch, a bare ledge over it, a full-width railed balcony between two bands of small-paned
// windows, and a roof terrace with a tall thin railing. The
// left-hand neighbours' house, lower, plainer and brick-red, carries the row on beyond the bare boundary wall with
// the goal chalked on it; what lies behind that wall is their front yard, with a tree in it. The right-hand
// neighbours' house, pink with a deep cantilevered balcony slab, is past the low cut-away wall on the near side,
// cut away as low as the wall is, so it never hides the taker or the ball. Along the bottom left, the low front wall
// to the street has a wide grille gate and a narrow one between chunky stone-chip gateposts under a small canopy.
// Each house runs well back from the row's line, its roof and open end with it, and dissolves into the page there as
// the ground does at its open sides: none has a finished back.
// Where things stand comes from ./geometry.js (shared with the physics); colours and decoration live here.
// beginFrame() and endFrame(t) wrap whatever a frame draws on top (figures, the ball); drawGround(t) is both.
import {
  applyShadows, bakedPix, bakedZ, bakeOcclusion, bayerAt, box, castShadow, clamp, drawLeaves, drawTufts, flushShadows,
  ground, groundZ, H, hash, KIND_GRASS, kinds, noise, pendingShadows, pix, plot, project, rampOf, rgb, shadeEdges, shadowMask,
  staticShadow, STILL, tint, W, WIND_FPS, zb,
} from '../engine.js';
import { bakeGround } from '../game/scenes/common.js';
import { paint, wallShadow } from '../game/scenes/houses.js';
import {
  BINS, CANOPY, FRONT_X, NEXT_FRONT, pastGround, PLANTER, ROW_END, GATE, GATE_H, GOAL, K, NEAR, NEXT, OBSTACLES, OUT, PIER, POST, RISE, SPOTS, WALL, WALL_T, WICKET,
} from './geometry.js';
import { bedPlants, bucket, charpai, scooter, toyBike, yardTree } from './props.js';

/* ---------- colours ---------- */
// terrazzo: small chips of marble in an ivory ground for the field, a warm sand band round it, thin strips between.
// Light and warm in the sun; in shade (FLOOR_SHADE) still the same light floor, a closely spaced step down
const CREAM = [[234, 225, 204], [238, 229, 208], [242, 233, 212], [245, 237, 217]];
const BAND_C = [[206, 180, 148], [210, 184, 152], [214, 188, 156], [218, 192, 160]];
const CHIP_LIGHT = [252, 249, 240], CHIP_DARK = [170, 162, 150], CHIP_RUST = [200, 138, 108], CHIP_GREEN = [146, 162, 136];
const STRIP_C = rgb(150, 132, 110), SPOT_MARK = rgb(176, 78, 58);  // the strips, and the brick-scratched spots
// (cast, and deeper: two casts) keeping cream's warm order, red over green over blue, so it doesn't turn mauve-grey
const FLOOR_SHADE = [[.90, .88, .85], [.80, .775, .75]];
const SHADE = [[.72, .69, .86], [.56, .53, .76]];                   // shade on the street and the neighbours' floor            // the floor's shade: cast, and deeper (two casts)
const CEMENT = [196, 192, 182];                                     // bare cement: slabs, the tank's stand, the canopy
const WASH = [238, 206, 136], WASH_RIM = [246, 230, 188];           // the walls' warm yellow colour-wash, and its coping
const WHITE = [248, 247, 240];                                      // the family's house, a clean bright white
const LEFT_C = [212, 112, 82];                                      // the left-hand neighbours', a clean brick red
const RIGHT_C = [230, 182, 178], RIGHT_FRAME = [158, 52, 46];       // the right-hand neighbours': pink, dark red
const ROOF = [204, 200, 190], RIM = [232, 228, 216];
const OXIDE = [[190, 104, 82], [195, 108, 86], [200, 112, 90]];        // the near neighbours' red-oxide floor
const ROAD = [[150, 146, 140], [156, 152, 146], [162, 158, 152]], KERB = [[202, 196, 182], [208, 202, 188]];
const GLASS = [52, 62, 82], GRILLE = [236, 238, 230], TANK = [52, 52, 58];
const TEAL = [64, 190, 200], GREEN_WOOD = [52, 142, 72], PORCH_DOOR = [226, 206, 166], STEEL = [140, 150, 164];
const CHIPSTONE = [208, 202, 192], GRILLE_METAL = [56, 140, 118], FRONT_C = WASH;
const SOIL = [92, 70, 54];                                          // the planter's soil
const CHALK = rgb(250, 249, 244), CHALK_DIM = rgb(234, 232, 224), BIN_DUST = rgb(222, 220, 212);

/* ---------- layout, beyond what the physics needs (scaled by K, as geometry.js is) ---------- */
const thing = name => OBSTACLES.find(o => o.name === name);
const PARAPET_BOX = thing('parapet');  // the physics' name for the low front wall, from the gate on
const PLANTER_BOX = thing('planter');  // the planter, from the goal-wall corner to the gate
// the near neighbours' wall (bottom right; the floor ends at its inner face at FRONT_X): thickness, cut-away height
const NEAR_T = NEAR.t, NEAR_H = NEAR.h;
const SIDE_Y = PARAPET_BOX.y1;         // the front wall's outer face (bottom left), the street beyond
// the gates in the front wall's middle (geometry.js GATE, PIER, POST, WICKET), clear of every spot's line of sight
const FLOOR = { x1: FRONT_X, y1: x => x < PLANTER_BOX.x1 ? PLANTER_BOX.y0 : PARAPET_BOX.y0 }; // the floor's open edges
const PANEL = 1.6 * K, BAND = .55 * K, STRIP = .1; // terrazzo panels, the edge band's width, and the strips
// the family's house: its front frame on y = WALL.y0, from the left-hand neighbours' to past the near neighbours'
// wall, running back to BACK. The frame is a pier at each end and a band at the roof; inside it everything is set back: the porch
// and the balcony by porch, the window bands by band
const HOUSE = { x0: NEXT.x, x1: FRONT_X + NEAR_T, pier: .45 * K, porch: .7 * K, band: .2 * K };
// its heights: the porch's plinth; the ledge over the porch; the lower window band; the balcony's slab; the first
// floor behind it; the upper window band; the roof band; the roof, and the terrace railing on it
// The shallower veranda (geometry.js DEEP) sets the house lower on the canvas, so it stands TALL times its first
// height, as tall as the canvas allows with its roof railing in view
const TALL = 1.12;
const LEVEL = {
  plinth: .3 * K, ledge: 2.45 * K * TALL, band0: 2.62 * K * TALL, balcony: 3.32 * K * TALL, floor1: 3.48 * K * TALL,
  band1: 5.05 * K * TALL, roof: 5.65 * K * TALL, top: 6 * K * TALL, rail: .85 * K,
};
const DOOR_X = -3.4 * K;               // the front door, at the back of the porch
// the right-hand neighbours' house, on the row's line past the near neighbours' wall: its ground floor, the deep
// slab over it standing out by slab, and the stubs of the floor above, cut away at about cut
const RIGHT = { x0: HOUSE.x1, x1: ROW_END, ground: 2.45 * K, slab: .35 * K, cut: 3.2 * K };
// how far back the row runs from its building line. No house has a finished back: like the ground's open sides
// (groundColor), each dissolves into the page from about BACK, a ragged, dithered edge, and nothing is left past
// BACK_END. All of it stands inside ball.js's 'house' solid (x up to ROW_END, y behind WALL.y0), so it can hide nothing
// the ball or the taker could be, and the visibility helpers already count it as something behind the ball.
// The right-hand house frays from its own, nearer line, RIGHT_BACK: its end wall runs off the canvas's right edge
// about 6.7 back from the building line, so it must be gone (RIGHT_BACK_END) a little before that
const BACK = WALL.y0 - 5 * K, BACK_END = BACK - 1.6;
const RIGHT_BACK = WALL.y0 - 3 * K, RIGHT_BACK_END = RIGHT_BACK - 1.6;
// how far (x, y, z) is past the back line, with the fray's noise: past .9 it is never drawn, past -.5 dithered out
const pastBack = (x, y, z, back = BACK) => back - y + (noise(x * 1.1, z * 1.1 + 40) - .5) * 1.3;
const frayed = (x, y, z, ix, iy, back = BACK) => {
  const out = pastBack(x, y, z, back);
  return out > .9 || (out > -.5 && hash(ix, iy) < (out + .5) / 1.4);
};

/* ---------- the ground ---------- */
// which canvas pixels are the veranda's terrazzo (groundColor marks them), for its own, lighter shade
const floor = new Uint8Array(W * H);
const tone = (ramp, t, ix, iy, dither = .5) => rgb(...ramp[clamp(Math.floor(t * ramp.length + (bayerAt(ix, iy) - .5) * dither), 0, ramp.length - 1)]);
function groundColor(x, y, ix, iy, i) {
  // nothing behind the boundary wall but the street (geometry.js GROUND): the neighbours' yard has no ground drawn
  if (y < WALL.y0 || (x < WALL.x && y <= SIDE_Y)) return 0;
  const fine = hash(ix, iy);
  // only the open sides dissolve: a ragged, dithered edge into the white page (geometry.js pastGround, FRAY)
  const out = pastGround(x, y) + (noise(x * 1.1, y * 1.1) - .5) * 1.3;
  if (out > .9) return 0;
  if (out > -.5 && fine < (out + .5) / 1.4) return 0;
  // the street past the front wall: a kerb of stone along its foot, a few weeds, then tarmac
  if (y > SIDE_Y) {
    if (y < SIDE_Y + .45 * K) {
      if (fine < .12 && noise(x * 2, 7) > .45) kinds[i] = KIND_GRASS;
      return tone(KERB, .5 + (noise(x * 3, y) - .5) * .5, ix, iy);
    }
    return tone(ROAD, .45 + (noise(x * .9, y * .9) - .5) * .5 + (fine - .5) * .3, ix, iy, .8);
  }
  // the near neighbours' veranda over their wall: red oxide, as most were then
  if (x > FRONT_X) return tone(OXIDE, .5 + (noise(x * .7, y * .7) - .5) * .4, ix, iy);
  // a coir doormat on the floor below the porch, in front of the door
  if (Math.abs(x - DOOR_X) < .45 * K && y > WALL.y0 + .05 * K && y < WALL.y0 + .5 * K) {
    const edge = Math.abs(x - DOOR_X) > .38 * K || y > WALL.y0 + .44 * K || y < WALL.y0 + .11 * K;
    const weave = (Math.floor((x + 20) / .2) + Math.floor((y + 20) / .2)) % 2;
    return rgb(...(edge ? [184, 60, 50] : weave ? [224, 172, 88] : [210, 156, 76]));
  }
  floor[i] = 1;
  return terrazzo(x, y, ix, iy, fine);
}
// the veranda floor: pale terrazzo, a field of small chips set in cream, laid in large panels divided by thin dark
// strips, with a darker band round the edge. The chips and the panels keep to close tones, so the dither stays calm
function terrazzo(x, y, ix, iy, fine) {
  // the taker's spots, scratched on with a piece of brick: a scuffed ring and a dot
  for (const s of SPOTS) {
    const d = Math.hypot(x - s.x, y - s.y);
    if (Math.abs(d - .2 * K) < .06 * K && fine > .15) return SPOT_MARK;
    if (d < .07 * K) return SPOT_MARK;
  }
  // the edge band, inset from the walls round the floor, and the strip that bounds it
  const inset = Math.min(x - WALL.x, y - WALL.y0, FLOOR.x1 - x, FLOOR.y1(x) - y);
  const field = inset > BAND;
  if (Math.abs(inset - BAND) < STRIP / 2) return STRIP_C;
  // the field's panels, a strip between each; the band is cut into lengths
  const px = (x - WALL.x - BAND) / PANEL, py = (y - WALL.y0 - BAND) / PANEL;
  if (field && (Math.abs(px - Math.round(px)) * PANEL < STRIP / 2 || Math.abs(py - Math.round(py)) * PANEL < STRIP / 2)) return STRIP_C;
  // chips: at most one in each 3x2 block of screen pixels, at a hashed place in it, so at native size they read as
  // separate flecks and never clump or line up into a checkerboard (the camera never moves, so they sit still). Most
  // are pale marble, some grey, a few rust
  const ramp = field ? CREAM : BAND_C, bx = Math.floor(ix / 3), by = Math.floor(iy / 2);
  if (hash(bx * 7 + 3, by * 13 + 5) < .5 && ix === bx * 3 + Math.floor(hash(bx, by + 99) * 3) && iy === by * 2 + Math.floor(hash(bx + 41, by) * 2)) {
    const pick = hash(bx + 7, by + 7);
    return rgb(...(pick > .92 ? CHIP_RUST : pick > .84 ? CHIP_GREEN : pick > .62 ? CHIP_DARK : CHIP_LIGHT).map((c, k) => field ? c : c * .82 + ramp[0][k] * .18));
  }
  // each panel a hair different, polished, with a soft cloud through it; a light dither only, so it stays calm
  const cell = field ? hash(Math.floor(px), Math.floor(py)) : .5;
  const t = .5 + (cell - .5) * .25 + (noise(x * .6, y * .6) - .5) * .35;
  return tone(ramp, t, ix, iy, .3);
}

/* ---------- the walls ---------- */
// a wall face's colour: freshly painted, one even tone (the face's own shade step) with no stains, streaks or damp
const fresh = color => { const ramp = rampOf(color); return (a, z, b) => ramp[b]; };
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
// the boundary wall with the left-hand neighbours, colour-washed a warm yellow, with a coping: the goal is chalked on its face, and
// the coping's top is WALL.h, the height a ball must clear to go over into their yard
function boundaryWall() {
  const h = WALL.h, t = WALL_T;
  box(WALL.x - t, WALL.y0, 0, WALL.x, SIDE_Y, h - .15, WASH, 21);
  paint('x', WALL.x + .01, WALL.y0, SIDE_Y, 0, h - .15, fresh(WASH), 3);
  box(WALL.x - t - .08, WALL.y0, h - .15, WALL.x + .08, SIDE_Y + .08, h, WASH_RIM, 22);
  chalkGoal();
  wallShadow('x', WALL.x, WALL.y0, SIDE_Y, h - .35);
}
// a parapet round a flat roof from x0 to x1, its front at y1, running back until it frays out (no back to it)
function rimOn(x0, x1, y1, h, seed, r = .3 * K) {
  const t = .14 * K;
  box(x0, y1 - t, h, x1, y1, h + r, RIM, seed);
  frayBox(x0, BACK_END, h, x0 + t, y1, h + r, RIM, seed + 2);
  frayBox(x1 - t, BACK_END, h, x1, y1, h + r, RIM, seed + 3);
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

/* ---------- the row of houses ---------- */
// engine.js box, plot and houses.js paint, but fraying out past BACK (in front of it they draw exactly as those do)
function frayBox(x0, y0, z0, x1, y1, z1, c, seed = 0, back = BACK) {
  const ramp = rampOf(c);
  const put = (x, y, z, base, grain) => {
    const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
    if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
    const i = iy * W + ix;
    if (p.d <= zb[i] || frayed(x, y, z, ix, iy, back)) return;
    zb[i] = p.d;
    pix[i] = ramp[clamp(Math.floor(base + (grain - .5) * 1.3 + (bayerAt(ix, iy) - .5) * .5), 0, 4)];
  };
  const step = .045, longX = x1 - x0 >= y1 - y0;
  for (let a = x0; a <= x1; a += step) for (let b = y0; b <= y1; b += step) {
    put(a, b, z1, 3.4, longX ? noise(a * .8 + seed, b * 9) : noise(a * 9, b * .8 + seed));
  }
  for (let a = x0; a <= x1; a += step) for (let b = z0; b <= z1; b += step) put(a, y1, b, 2.3, noise(a * .8 + seed, b * 9));
  for (let a = y0; a <= y1; a += step) for (let b = z0; b <= z1; b += step) put(x1, a, b, 1.2, noise(a * .8 + seed, b * 9));
}
function frayPlot(x, y, z, c, back = BACK) {
  const p = project(x, y, z);
  if (!frayed(x, y, z, p.sx | 0, p.sy | 0, back)) plot(x, y, z, c);
}
// a face at x = at (a runs along y), as houses.js paint('x', ...)
function frayPaintX(at, a0, a1, z0, z1, colorAt, base, back = BACK) {
  for (let a = a0; a <= a1; a += .045) for (let z = z0; z <= z1; z += .045) {
    const c = colorAt(a, z, base);
    if (c != null) frayPlot(at, a, z, c, back);
  }
}
// the left-hand neighbours' house (NEXT in geometry.js), the next in the row beyond the boundary wall: lower and
// plainer, two storeys of fresh brick-red plaster with grilled windows under chhajjas, a roof parapet and a water tank.
// The boundary wall hides its ground floor and their yard; its upper storey shows over the wall, and its flat roof
// runs back behind the row's line (further than NEXT, the part the ball can meet) until it frays out
function leftHouse() {
  const { x, d, y0, y1, h } = NEXT, x0 = x - d;
  frayBox(x0, BACK_END, 0, x, y1, h, ROOF, 61);
  paint('y', y1 + .01, x0, x, 0, h, fresh(LEFT_C), 3);
  // the slab band between the storeys, and a window on each storey's front
  box(x0, y1, h / 2 - .1, x, y1 + .12, h / 2 + .1, CEMENT, 62);
  for (const c of [x0 + 1 * K, x - 1.2 * K]) for (const z of [.95 * K, h / 2 + .95 * K]) {
    windowOn('y', y1, c, 1.1 * K, z, z + 1.05 * K);
    box(c - .75 * K, y1, z + 1.15 * K, c + .75 * K, y1 + .45 * K, z + 1.15 * K + .12, CEMENT, 63 + z); // the chhajja
  }
  rimOn(x0, x, y1, h, 64);
  tank(x0 + 1.6 * K, y0 + d * .2, h);
}
// a band of small-paned windows on a face (side 'y', at y = at) from a0 to a1 and z0 to z1: teal glass in a white
// grid of glazing bars, a pane about 4 px wide
function paneBand(at, a0, a1, z0, z1, shade) {
  const glass = rampOf(TEAL), white = rampOf(WHITE), pw = .55, ph = (z1 - z0) / 2;
  paint('y', at, a0, a1, z0, z1, (a, z) => {
    const u = (a - a0) / pw, v = (z - z0) / ph;
    const bar = u - Math.floor(u) < .16 || v - Math.floor(v) < .15 || a > a1 - .07 || z > z1 - .07;
    if (bar) return white[shade + 1];
    return glass[clamp(shade - (z > z1 - ph * .5 ? 1 : 0) + (hash(Math.floor(u), Math.floor(v)) > .8 ? 1 : 0), 0, 4)];
  });
}
// green wooden doors on a face at y = at: two leaves of panels; shutters: two leaves of louvres over a window
function greenDoor(at, c, w, z0, z1) {
  const ramp = rampOf(GREEN_WOOD);
  paint('y', at, c - w / 2 - .1, c + w / 2 + .1, z0, z1 + .1, () => rampOf(WHITE)[1]);
  paint('y', at + .02, c - w / 2, c + w / 2, z0, z1, (a, z) => {
    const seam = Math.abs(a - c) < .05, rail = Math.abs(z - (z0 + (z1 - z0) * .45)) < .05;
    const frame = Math.abs(Math.abs(a - c) - w / 4) < .05;
    return ramp[seam ? 0 : rail || frame ? 1 : 2];
  });
}
function shutters(at, c, w, z0, z1) {
  const ramp = rampOf(GREEN_WOOD);
  paint('y', at, c - w / 2 - .1, c + w / 2 + .1, z0 - .1, z1 + .1, () => rampOf(WHITE)[1]);
  paint('y', at + .02, c - w / 2, c + w / 2, z0, z1, (a, z) => {
    if (Math.abs(a - c) < .05) return ramp[0];
    return ramp[(z - z0) % .26 < .09 ? 1 : 2];
  });
}
// the family's house, from the photograph: a white block with its front framed by a pier at each end and a band at
// the roof, and inside the frame, from the floor up: the porch with the front door at its back, on a plinth; the ledge
// over it; a band of small-paned teal windows; the balcony's slab with a thin white railing right
// across, green doors and shutters behind it; another band of windows; and the roof terrace's tall thin railing
function familyHouse() {
  const { x0, x1, pier, porch, band } = HOUSE, y = WALL.y0, L = LEVEL;
  const a0 = x0 + pier, a1 = x1 - pier, back = y - porch;
  const wall = fresh(WHITE);
  // the block, its roof, and the end that shows past the near neighbours' cut-away house, running back until they
  // fray out
  frayBox(x0, BACK_END, 0, x1, back, L.top, ROOF, 11);
  frayPaintX(x1 + .01, BACK_END, y, 0, L.top, wall, 2);
  // the frame: the end piers and the roof band, in plaster
  box(x0, back, 0, a0, y, L.top, WHITE, 12);
  box(a1, back, 0, x1, y, L.top, WHITE, 13);
  box(a0, back, L.roof, a1, y, L.top, WHITE, 14);
  paint('y', y + .01, x0, a0, 0, L.top, wall, 3);
  paint('y', y + .01, a1, x1, 0, L.top, wall, 3);
  paint('y', y + .01, a0, a1, L.roof, L.top, wall, 3);
  // the porch: a stone plinth, the back wall in shade, the front door, and a grilled window either side
  box(a0, back, 0, a1, y, L.plinth, [230, 222, 204], 15);
  const shade = rampOf(WHITE);
  const deep = rampOf([228, 220, 216]);
  paint('y', back + .01, a0, a1, L.plinth, L.ledge, (a, z, b) => deep[z > L.ledge - .7 ? 1 : 2]);
  const dw = 1.1 * K, dh = 1.75 * K;
  paint('y', back + .03, DOOR_X - dw / 2, DOOR_X + dw / 2, L.plinth, L.plinth + dh, (a, z) => {
    const r = rampOf(PORCH_DOOR), seam = Math.abs(a - DOOR_X) < .05;
    const glass = Math.abs(Math.abs(a - DOOR_X) - dw / 4) < dw / 8 && z > L.plinth + dh * .45 && z < L.plinth + dh * .9;
    return glass ? rampOf(GLASS)[1] : r[seam ? 0 : 1];
  });
  for (const c of [-.6 * K, 2.6 * K]) windowOn('y', back, c, 1.3 * K, L.plinth + .8 * K, L.plinth + 1.75 * K);
  // the ledge over the porch, standing out past the frame, and the lower band of windows set in above it
  box(a0, back, L.ledge, a1, y + .3 * K, L.band0, WHITE, 16);
  box(a0, back, L.band0, a1, y - band, L.balcony, WHITE, 17);
  paint('y', y - band + .01, a0, a1, L.band0, L.balcony, (a, z) => shade[2]);
  paneBand(y - band + .03, a0 + .25 * K, a0 + 2.4 * K, L.band0 + .1, L.balcony - .1, 3);
  paneBand(y - band + .03, -1.6 * K, a1 - .25 * K, L.band0 + .1, L.balcony - .1, 3);
  // the balcony's slab, and behind it the first floor in the shade of the band above: green doors and shutters
  box(a0, back, L.balcony, a1, y, L.floor1, WHITE, 18);
  paint('y', back + .01, a0, a1, L.floor1, L.band1, (a, z) => shade[z > L.band1 - .45 ? 1 : 2]);
  const fz = L.floor1 + .05;
  shutters(back + .02, -3.7 * K, 1.1 * K, fz + .75 * K, fz + 1.55 * K);
  greenDoor(back + .02, -.9 * K, 1.1 * K, fz, fz + 1.6 * K);
  greenDoor(back + .02, .7 * K, 1.1 * K, fz, fz + 1.6 * K);
  shutters(back + .02, 3 * K, 1.5 * K, fz + .3 * K, fz + 1.6 * K);
  // the upper band of windows, set in under the roof band
  box(a0, back, L.band1, a1, y - band, L.roof, WHITE, 19);
  paint('y', y - band + .01, a0, a1, L.band1, L.roof, (a, z) => shade[2]);
  paneBand(y - band + .03, -2.6 * K, a1 - .25 * K, L.band1 + .08, L.roof - .06, 3);
  paneBand(y - band + .03, a0 + .25 * K, a0 + 1.6 * K, L.band1 + .08, L.roof - .06, 3);
  // the balcony railing, right across: thin white bars 3 px apart under a flat rail
  const rail = rampOf(WHITE), rz = L.floor1 + .75 * K, ry = y - .08;
  for (let x = a0; x <= a1 + 1e-9; x += .45) for (let z = L.floor1; z <= rz; z += .04) plot(x, ry, z, rail[3]);
  box(a0, ry - .06, rz, a1, y, rz + .09, WHITE, 20);
  // the roof terrace: a tall, thin railing round its edge, bars 3 px apart under a rail
  const steel = rampOf(STEEL), top = L.top, rt = top + L.rail;
  // (where the roof is behind it, the engine's edges rim each bar warm, so those take a darker step to read as before)
  // Going back, the railing stops whole where the roof under it starts to dither out (judged at the roof's level, so
  // no bar or bit of rail is left standing past the roof's ragged edge)
  const onRoof = (x, y) => pastBack(x, y, top) < -.5;
  const bars = (ax, ay, bx, by, k0 = 2) => {
    const n = Math.round(Math.hypot(bx - ax, by - ay) / .45);
    for (let k = 0; k <= n; k++) {
      const x = ax + (bx - ax) * k / n, y = ay + (by - ay) * k / n;
      if (onRoof(x, y)) for (let z = top; z <= rt; z += .04) plot(x, y, z, steel[k0]);
    }
    const m = Math.ceil(Math.hypot(bx - ax, by - ay) / .03);
    for (let k = 0; k <= m; k++) {
      const x = ax + (bx - ax) * k / m, y = ay + (by - ay) * k / m;
      if (onRoof(x, y)) plot(x, y, rt, steel[k0 + 1]);
    }
  };
  const ri = .15, rf = y - .4 * K;     // set back from the front, behind the roof band's edge
  bars(x0 + ri, rf, x1 - ri, rf, 0);
  // and down both sides of the terrace, back until the house frays out
  bars(x1 - ri, BACK_END, x1 - ri, rf, 0);
  bars(x0 + ri, BACK_END, x0 + ri, rf);
}
// the right-hand neighbours' house, on the row's line past the near neighbours' wall, cut away like that wall so it
// never hides the taker or the ball: freshly painted pink, a ground floor of dark-red doors and windows in its shade,
// the deep slab of the balcony over it standing out on two columns, and the floor above cut off just over the slab:
// the stub of its front wall and of the balcony's low wall, each with a clean, ragged top
function rightHouse() {
  const { x0, x1, ground, slab, cut } = RIGHT, y = WALL.y0, out = y + slab;
  const wall = fresh(RIGHT_C), frame = rampOf(RIGHT_FRAME), set = y - .35 * K, t = .14 * K;
  frayBox(x0, RIGHT_BACK_END, 0, x1, set, ground, RIGHT_C, 31, RIGHT_BACK);
  frayPaintX(x1 + .01, RIGHT_BACK_END, set, 0, ground, fresh(RIGHT_C), 1, RIGHT_BACK);   // the open end, as evenly painted
  paint('y', set + .01, x0, x1, 0, ground, (a, z, b) => wall(a, z, b - 1), 3);
  paint('y', set + .03, x0 + .7 * K, x0 + 1.6 * K, .1, 1.8 * K, (a, z) => frame[Math.abs(a - (x0 + 1.15 * K)) < .05 ? 0 : 1]);
  paint('y', set + .03, x0 + 2.1 * K, x0 + 3.1 * K, .8 * K, 1.8 * K, (a, z) => {
    const bar = Math.abs(((a - x0) / .45 + 50.5) % 1 - .5) * .45 < .05 || Math.abs(z - 1.3 * K) < .05;
    return bar ? frame[2] : rampOf(GLASS)[1];
  });
  // the columns under the slab's front, and the deep slab
  for (const c of [x0 + .45 * K, x0 + 2.5 * K]) {
    const c0 = c - .18 * K, c1 = c + .18 * K, d0 = out - .4 * K, d1 = out - .05 * K;
    box(c0, d0, 0, c1, d1, ground, RIGHT_C, 32 + c);
    paint('y', d1 + .01, c0, c1, 0, ground, fresh(RIGHT_C), 2);
    paint('x', c1 + .01, d0, d1, 0, ground, fresh(RIGHT_C), 1);
  }
  const fl = ground + .2 * K;
  frayBox(x0, RIGHT_BACK_END, ground, x1, out, fl, RIGHT_C, 34, RIGHT_BACK);
  // the floor above, cut away: the stub of its front wall over the ground floor's, and of the balcony's low wall
  for (let a = x0; a < x1 - 1e-9; a += .3) {
    const b = Math.min(x1, a + .3), hb = fl + (cut - fl) * (.55 + .45 * noise(a * 1.3, 9)), hf = fl + .25 * K * (.6 + noise(a * 1.7, 4) * .5);
    box(a, set - t, fl, b, set, hb, RIGHT_C, 35 + a);
    box(a, out - t, fl, b, out, hf, RIGHT_C, 55 + a);
    paint('y', set + .01, a, b, fl, hb, fresh(RIGHT_C), 2);  // the faces freshly painted, so even in tone
    paint('y', out + .01, a, b, fl, hf, fresh(RIGHT_C), 2);
  }
  // going back over the slab, the cut-away stubs of the end wall and of a wall across the floor above, each as ragged
  // and no higher than the front's, so the house reads as rooms running back until it frays out
  const across = set - 2.2 * K;
  for (let a = x0; a < x1 - 1e-9; a += .3) {
    const b = Math.min(x1, a + .3), hb = fl + (cut - fl) * (.35 + .4 * noise(a * 1.3, 17));
    frayBox(a, across - t, fl, b, across, hb, RIGHT_C, 75 + a, RIGHT_BACK);
  }
  for (let a = RIGHT_BACK_END; a < set - 1e-9; a += .3) {
    const b = Math.min(set, a + .3), hb = fl + (cut - fl) * (.45 + .5 * noise(a * 1.3, 23));
    frayBox(x1 - t, a, fl, x1, b, hb, RIGHT_C, 95 + a, RIGHT_BACK);
    frayPaintX(x1 + .01, a, b, fl, hb, fresh(RIGHT_C), 1, RIGHT_BACK);
  }
  for (let a = x0; a <= x1; a += .45) castShadow(a, out - .2, ground, .4);
}
// the near neighbours' wall along the near side, cut away low so it never hides the taker, a spot or the ball:
// freshly washed faces and a clean, ragged top, a step in height every .3 (ball.js LOW_WALLS 'near top' is its highest)
function nearWall() {
  for (let y = WALL.y0; y < SIDE_Y; y += .3) {
    const h = NEAR_H * (.75 + noise(y * 1.3, 5) * .5) + .06;
    box(FRONT_X, y, 0, FRONT_X + NEAR_T, Math.min(SIDE_Y, y + .3), h, WASH, 81 + y);
  }
}

/* ---------- the front wall and its gates ---------- */
// a gatepost of stone-chip concrete, speckled grey, from a to b along the wall
function chipPost(a, b, y0, y1, h, seed) {
  box(a, y0, 0, b, y1, h, CHIPSTONE, seed);
  const ramp = rampOf(CHIPSTONE);
  const speckle = (u, z, base) => {
    const f = hash(Math.round(u * 22) + seed, Math.round(z * 22));
    return ramp[clamp(base + (f > .82 ? 1 : f < .2 ? -1 : 0), 0, 4)];
  };
  paint('y', y1 + .01, a, b, 0, h, speckle, 3);
  paint('x', b + .01, y0, y1, 0, h, speckle, 1);
}
// a grille gate between x a and b at y, h high: a frame of flat bar, uprights 3 px apart, and a band of squares (the
// wide gate) or nested squares (the narrow one) across its top half
function grilleGate(a, b, y, h, nested) {
  const ramp = rampOf(GRILLE_METAL), w = b - a, at = (x, z, c) => plot(x, y, z, ramp[c]);
  for (let x = a; x <= b; x += .03) { at(x, .1, 1); at(x, h, 3); at(x, h * .5, 2); }
  for (let z = .1; z <= h; z += .04) { at(a, z, 2); at(b, z, 2); }
  if (nested) {
    const c = (a + b) / 2, zc = h * .74, s = Math.min(w, h * .5) / 2;
    for (const r of [s * .85, s * .45]) for (let t = -r; t <= r; t += .03) { at(c + t, zc - r, 3); at(c + t, zc + r, 3); at(c - r, zc + t, 2); at(c + r, zc + t, 2); }
    for (let x = a + .3; x < b - .1; x += .3) for (let z = .1; z <= h * .5; z += .04) at(x, z, 2);
    return;
  }
  for (let x = a + .3; x < b - .1; x += .3) for (let z = .1; z <= h; z += .04) if (z < h * .5 || z > h * .92) at(x, z, 2);
  // the band of squares, each with a bar through its middle
  const n = Math.max(2, Math.round(w / .6)), s = w / n;
  for (let k = 0; k < n; k++) {
    const x0 = a + k * s + .06, x1 = a + (k + 1) * s - .06, z0 = h * .56, z1 = h * .9;
    for (let x = x0; x <= x1; x += .03) { at(x, z0, 3); at(x, z1, 3); }
    for (let z = z0; z <= z1; z += .04) { at(x0, z, 2); at(x1, z, 2); at((x0 + x1) / 2, z, 1); }
  }
}
// the low front wall to the street, plastered and coped; in its middle a wide grille gate for the scooter, a chunky
// stone-chip pier under a small flat canopy slab, a narrow grille gate, and a slimmer stone-chip post at each end
function frontWall() {
  const { x0, x1, y0, y1, h } = PARAPET_BOX, y = (y0 + y1) / 2;
  const p1 = GATE.x0 - PIER - WICKET;         // where the narrow gate's far post ends
  {
    const a = GATE.x1 + POST, b = x1 + NEAR_T, k = 43;
    box(a, y0, 0, b, y1, h - .1, FRONT_C, k);
    paint('y', y1 + .01, a, b, 0, h - .1, fresh(FRONT_C), 3);
    box(a, y0 - .06, h - .1, b, y1 + .06, h, WASH_RIM, k + 1);
  }
  // the posts and the canopy stand at most .6 above the wall and .3 out from it, so they hide no more of the floor
  // than draw.test.js allows for
  const ph = h + RISE, py0 = y0 - OUT, py1 = y1 + OUT, c = CANOPY.over;
  chipPost(p1 - POST, p1, py0, py1, ph, 44);
  chipPost(GATE.x0 - PIER, GATE.x0, py0, py1, ph, 45);
  chipPost(GATE.x1, GATE.x1 + POST, py0, py1, ph, 46);
  // the canopy over the middle pier, a thin slab standing out all round it
  box(GATE.x0 - PIER - c, py0 - c, ph, GATE.x0 + c, py1 + c, ph + CANOPY.t, CEMENT, 47);
  grilleGate(GATE.x0 + .02, GATE.x1 - .02, y, GATE_H, false);
  grilleGate(p1 + .02, GATE.x0 - PIER - .02, y, GATE_H, true);
  for (let x = x0; x <= x1; x += .45) castShadow(x, y, h * .6, .3);
}

// the planter along the street from the goal-wall corner to the gate (geometry.js PLANTER): a garden bed boxed in
// plastered walls with a coping, as the front wall is but only knee high, full of dark soil and low plants
function planter() {
  const { x0, x1, y0, y1, h } = PLANTER_BOX, t = PLANTER.wall, soil = h - PLANTER.soil;
  box(x0, y1 - t, 0, x1, y1, h - .06, FRONT_C, 140);                   // the street side
  paint('y', y1 + .01, x0, x1, 0, h - .06, fresh(FRONT_C), 3);
  box(x0, y0, 0, x1, y0 + t, h - .06, FRONT_C, 141);                   // the veranda side
  paint('y', y0 + t + .01, x0, x1, 0, h - .06, fresh(FRONT_C), 3);
  box(x1 - t, y0, 0, x1, y1, h - .06, FRONT_C, 142);                   // the end at the gatepost
  paint('x', x1 + .01, y0, y1, 0, h - .06, fresh(FRONT_C), 1);
  // the coping round its top, the soil inside, and the plants
  for (const [a, b, c, d] of [[x0, x1, y1 - t - .04, y1 + .04], [x0, x1, y0 - .04, y0 + t + .04], [x1 - t - .04, x1 + .04, y0 - .04, y1 + .04]]) box(a, c, h - .06, b, d, h, WASH_RIM, 143);
  box(x0, y0 + t, 0, x1 - t, y1 - t, soil, SOIL, 144);
  bedPlants(x0 + .3, x1 - t, y0 + t, y1 - t, soil, PLANTER.plants, 145);
  for (let x = x0 + .2; x <= x1; x += .45) castShadow(x, (y0 + y1) / 2, h * .6, .3);
}

// the left-hand neighbours' front wall, carrying ours on along the street behind the boundary wall's line, in their
// house's brick-red plaster and coped; the street runs on in front of it until the ground frays out
function nextFrontWall() {
  const { x0, x1, y0, y1, h } = NEXT_FRONT;
  box(x0, y0, 0, x1, y1, h - .1, LEFT_C, 48);
  paint('y', y1 + .01, x0, x1, 0, h - .1, fresh(LEFT_C), 3);
  box(x0, y0 - .06, h - .1, x1, y1 + .06, h, RIM, 49);
  for (let x = x0 + .2; x <= x1; x += .45) castShadow(x, (y0 + y1) / 2, h * .6, .3);
}

/* ---------- bake and draw ---------- */
export function bake() {
  floor.fill(0);
  bakeGround(groundColor);
  leftHouse();
  familyHouse();
  rightHouse();
  boundaryWall();
  nearWall();
  frontWall();
  planter();
  nextFrontWall();
  scooter(thing('scooter'));
  toyBike(thing('bike'));
  bucket(thing('bucket'));
  charpai(thing('charpai'));
  // a tree in the left-hand neighbours' yard behind the boundary wall, its crown over the wall; not solid
  yardTree(NEXT.x - 1.2 * K, WALL.y0 + 3.6 * K, 4.6 * K, 9);
  finishBake();
}
// common.js finishBake, but the static shade is its own: hard-edged and violet-leaning as the engine's (applyShadows)
// but lighter, so a sunny day's shade still shows the colour under it; on the terrazzo, a closely spaced step down that
// stays light and warm (FLOOR_SHADE). Everything else as usual
function finishBake() {
  pendingShadows.length = 0;
  flushShadows();
  bakeOcclusion();
  staticShadow.set(shadowMask);
  for (let i = 0; i < pix.length; i++) {
    const s = shadowMask[i];
    if (!s) continue;
    shadowMask[i] = 0;
    if (!ground[i] || zb[i] !== groundZ[i]) continue;
    tint(i, ...(floor[i] ? FLOOR_SHADE : SHADE)[s === 1 ? 0 : 1]);
  }
  bakedPix.set(pix);
  bakedZ.set(zb);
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
