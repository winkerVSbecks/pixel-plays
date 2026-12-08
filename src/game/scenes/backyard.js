// The backyard, a suburban Melbourne backyard (see ../scene.js): a dry, patchy summer lawn between grey Colorbond
// fences, the back of a cream brick-veneer house with a timber pergola, a Hills Hoist standing in the middle of play,
// wheelie bins, a gum tree leaning over the back fence and the neighbours' roofs beyond. The side nearest the camera
// is open and fades into the white page.
import {
  bayerAt, box, capsule, capture, castShadow, clamp, hash, KIND_GRASS, kinds, leaves, noise, plot, rampOf, rgb,
  setCapture, sphere,
} from '../../engine.js';
import { BACKSTOP, BATTER, BOWL_LINE_X, BOWLER, BRICKWORK, CREASE_X, EDGE_X, EDGE_Y, PITCH_Y, STUMPS_X, STUMPS_Z } from '../constants.js';
import { bakeGround, finishBake } from './common.js';
import { GLASS, paint, wallShadow } from './houses.js';

/* ---------- layout ----------
   World axes as everywhere (x runs screen down-right, y screen down-left; the batter is at +x). Colorbond fences,
   FENCE_H tall, stand on two sides: FAR behind the bowler (x = FAR, screen upper left) and RIGHT on the screen's upper
   right (y = RIGHT), from the far fence as far as the house. The back of the house carries on along the same line
   (y = RIGHT, from HOUSE_X0 on), behind the batter's end: he bats left-handed, chest to the camera, so the house is at
   his back. Its brick wall faces the yard, with windows, a sliding door under a slatted timber pergola, a split-system
   unit, and a hipped roof of terracotta tiles over it. The two near sides are open, as in the lane: the lawn fades
   into the white page past EDGE_Y (screen lower left) and EDGE_X (screen lower right, past the bricks and the bin).
   In play on the lawn: the Hills Hoist (HOIST), on the bowler's side of the pitch and behind it from the camera, so
   it never hides the pitch, the batter or the ball; the wheelie bin with the red lid behind the stumps (the backstop);
   and, against the house, a recycling bin with a yellow lid, the air conditioner and the barbecue.
   Over the fences, measured outwards from them: a strip of each neighbour's yard, then the backs of their houses,
   of which only the top of the wall and the roof show. A gum tree in the back neighbour's yard leans over the far
   fence. A ball over a fence is gone: you cannot see where it lands. */
export const FAR = -12.6, RIGHT = -7.6, END = 6.4;              // END: where the far fence stops on the open side
export const FENCE_H = 1.8;
export const HOUSE_X0 = 1.2, HOUSE_X1 = 13.2, WALL_H = 2.6;    // the house's back wall, and its height to the eaves
const HOUSE_DEPTH = 6.4, EAVE = .45, PITCH = .46, RIDGE = WALL_H + .1 + (HOUSE_DEPTH / 2 + EAVE) * PITCH;
const PERGOLA = { x0: 4.4, x1: 10.6, y: RIGHT + 2.3, h: 2.55 };  // the pergola's front beam, along x
const DOOR = { c: 7.2, hw: 1.15 };                             // the sliding door, under the pergola
const WINDOWS = [[2.9, .75], [11.9, .55]];                     // [centre, half width] of the two windows
export const HOIST = { x: 1.4, y: -5.2, r: 1.75, z: 2.15 };     // the Hills Hoist: its pole, the reach of its arms, its head
const LINE_Z = 1.9;                                            // the outer line's height
const NEIGHBOUR = 1.4;                                         // from a fence to the back of the neighbour's house
export const BIN_YELLOW = { x: 3.9, y: RIGHT + .42 }, AIRCON = { x: 12.3, y: RIGHT + .25 }, WEBER = { x: 9.6, y: RIGHT + 1.1 };
const GUM = { x: FAR - .7, y: -2.2 };                          // the gum tree's foot, in the back neighbour's yard

/* ---------- colours ---------- */
const STRAW = [[156, 142, 86], [172, 156, 96], [186, 170, 106], [198, 182, 116], [210, 194, 130]];
const COUCH = [[118, 128, 70], [132, 140, 76], [148, 150, 84]];           // the greener patches of couch grass
const DUST = [[160, 128, 90], [174, 142, 100], [186, 154, 110], [198, 166, 122]];
const WORN = [[190, 162, 120], [200, 174, 132], [208, 184, 142]];
const MULCH = [[96, 72, 52], [110, 84, 60], [124, 96, 68]];
const NEXT_LAWN = [[120, 132, 74], [136, 144, 80], [152, 156, 88]];
const PAVER = [[176, 168, 156], [184, 176, 164], [192, 184, 172], [198, 190, 178]];
const TUFTS = [[62, 66, 40], [100, 104, 54], [142, 140, 74], [182, 172, 98], [214, 200, 132]];
const COLORBOND = [100, 104, 104], CAP = [132, 136, 134];               // the fences, in a mid grey
const CREAM_BRICK = [218, 192, 146], MORTAR = [226, 216, 196], TILE = [182, 96, 64], GUTTER = [226, 224, 214];
const RED_BRICK = BRICKWORK, IRON_GREY = [138, 142, 140], WEATHERBOARD = [214, 210, 192], IRON_GREEN = [92, 112, 92];
const ALU = [196, 198, 196], MESH = [92, 96, 98], TIMBER = [150, 104, 70], STEEL = [150, 152, 148], LINE = rgb(196, 198, 192);
const BIN_BODY = [52, 92, 66], LID_RED = [200, 54, 44], LID_YELLOW = [236, 196, 48], WHITE = [230, 230, 224], BLACK = [44, 44, 46];
const TOWEL = [[214, 66, 58], [240, 196, 72], [70, 140, 200], [240, 238, 228]];
const BARK = [[150, 140, 128], [184, 174, 160], [208, 200, 186], [226, 220, 206]], GUM_LEAF = [[84, 98, 74], [112, 126, 94], [142, 154, 116]];
const PLANT = [[70, 104, 60], [96, 128, 72], [126, 150, 84]], BLOOM = [[132, 120, 206], [236, 232, 220]];

/* ---------- ground ---------- */
const ramp = (r, t, ix, iy) => rgb(...r[clamp(Math.floor(t * r.length + (bayerAt(ix, iy) - .5) * .6), 0, r.length - 1)]);
function lawn(x, y, ix, iy, i, fine) {
  const py = Math.abs(y - PITCH_Y);
  // the strip down the pitch, worn to dust with a ragged edge, and the creases scraped into it
  const onPitch = x > BOWL_LINE_X - 1.4 && x < STUMPS_X + .9;
  const wear = onPitch ? 1 - py / (1 + (noise(x * 1.3, y * 2) - .5) * .5) : -1;
  if (wear > 0) {
    if ((Math.abs(x - CREASE_X) < .06 || Math.abs(x - BOWL_LINE_X) < .06) && py < 1 && fine > .2) return rgb(...DUST[0]);
    return ramp(WORN, wear * .8 + (noise(x * 2, y * 2) - .5) * .6 + (fine - .5) * .2, ix, iy);
  }
  // the concrete along the back of the house, widening to a paved patio under the pergola
  const fromHouse = y - RIGHT;
  if (x > HOUSE_X0 - .1 && (fromHouse < .62 || x > PERGOLA.x0 - .25 && x < PERGOLA.x1 + .25 && fromHouse < PERGOLA.y - RIGHT + .3)) {
    const a = x + 40, b = fromHouse + 40, joint = a % .6 < .05 || b % .6 < .05;
    return rgb(...PAVER[joint ? 0 : clamp(1 + Math.floor((hash(Math.floor(a / .6), Math.floor(b / .6)) - .3) * 2.2 + (fine - .5) * .6), 1, 3)]);
  }
  // a bed of mulch along the foot of each fence, with a few weeds in it
  const bed = Math.min(x - FAR, x < HOUSE_X0 ? y - RIGHT : 9);
  if (bed < .62 + (noise(x * 1.4, y * 1.4) - .5) * .2) {
    if (noise(x * 2.2 + 4, y * 2.2) > .68) kinds[i] = KIND_GRASS;
    return ramp(MULCH, .5 + (noise(x * 3, y * 3) - .5) * .9 + (fine - .5) * .3, ix, iy);
  }
  // the grass stays green in the shade under the Hills Hoist
  const under = Math.hypot(x - HOIST.x, y - HOIST.y) / (HOIST.r * .85) + (noise(x * 1.6, y * 1.6) - .5) * .35;
  // bare patches of dust where the grass has given up
  const bare = noise(x * .45 + 3, y * .45 + 9) + (noise(x * 1.6, y * 1.6) - .5) * .25 + (onPitch ? .08 * Math.max(0, 2 - py) : 0);
  if (bare > .72 && under > 1) return ramp(DUST, (bare - .72) * 2.5 + (fine - .5) * .3, ix, iy);
  // long grass at the foot of the fences and the house, and greener clumps that keep their tufts
  const clump = noise(x * .8 + 11, y * .8 + 5);
  if (bed < 1 || fromHouse < 1 || clump > .7 || under < .8) kinds[i] = KIND_GRASS;
  if (clump > .66 || under < 1) return ramp(COUCH, Math.max(clump - .66, .1 * (1 - under)) * 6 + (fine - .5) * .4, ix, iy);
  const t = .5 + (noise(x * .35, y * .35) - .5) * .6 + (fine - .5) * .16 - (bare > .6 ? (bare - .6) * 2 : 0);
  return ramp(STRAW, t, ix, iy);
}
// the neighbours' yards over the fences, as far as the backs of their houses
function nextDoor(x, y, ix, iy, i, fine) {
  kinds[i] = KIND_GRASS;
  return ramp(NEXT_LAWN, .5 + (noise(x * .7 + 5, y * .7) - .5) * .8 + (fine - .5) * .3, ix, iy);
}
function groundColor(x, y, ix, iy, i) {
  const d = Math.max(FAR - x, RIGHT - y);
  if (d > NEIGHBOUR + .05 || x > HOUSE_X0 && y < RIGHT) return 0;
  // the two open near sides dissolve into the white page with a ragged, dithered edge, as the lane's do
  const out = Math.max(x - EDGE_X, y - EDGE_Y) + (noise(x * 1.1, y * 1.1) - .5) * 1.3, fine = hash(ix, iy);
  if (out > .9 || out > -.5 && fine < (out + .5) / 1.4) return 0;
  if (out > -1.1 && d < 0) kinds[i] = KIND_GRASS;
  return d < 0 ? lawn(x, y, ix, iy, i, fine) : nextDoor(x, y, ix, iy, i, fine);
}

/* ---------- the fences ---------- */
// plot along a fence: side 'x' stands on x = at (a runs along y), side 'y' on y = at (a runs along x)
const put = (side, at, a, z, c) => side === 'x' ? plot(at, a, z, c) : plot(a, at, z, c);
/* a Colorbond fence: corrugated steel sheets in vertical ribs, a capping rail along the top and the post channels
   between the panels, casting its shadow on the side away from the light */
function colorbond(side, at, a0, a1) {
  const tone = rampOf(COLORBOND), cap = rampOf(CAP), lit = side === 'x' ? 2 : 3;
  for (let a = a0; a <= a1; a += .02) {
    const rib = ((a - a0) % .19) / .19, post = (a - a0 + .04) % 2.4 < .1;
    for (let z = 0; z <= FENCE_H; z += .03) {
      if (z > FENCE_H - .09) put(side, at + .02, a, z, cap[lit + (z > FENCE_H - .03 ? 1 : 0) - 1]);
      else if (post) put(side, at + .03, a, z, cap[lit - 1]);
      else put(side, at, a, z, tone[clamp(lit + (rib < .3 ? 1 : rib > .7 ? -1 : 0) - (z < .12 ? 1 : 0), 0, 4)]);
    }
  }
  for (let a = a0; a <= a1; a += .3) for (let z = .3; z < FENCE_H; z += .5) castShadow(side === 'x' ? at : a, side === 'x' ? a : at, z, .28, 1, .9);
}

/* ---------- the house ---------- */
// cream brick veneer, in stretcher bond with pale mortar
function creamBrick(a, z, base) {
  const fz = z / .3, course = Math.floor(fz), fa = a / .7 + (course % 2) * .5, block = Math.floor(fa);
  if (fz - course < .26 || fa - block < .12) return rampOf(MORTAR)[clamp(base - 1, 0, 4)];
  return rampOf(CREAM_BRICK)[clamp(base + (hash(block, course) > .8 ? 1 : 0) - (hash(block, course + 50) > .78 ? 1 : 0), 0, 4)];
}
const redBrick = (a, z, base) => {
  const fz = z / .3, course = Math.floor(fz), fa = a / .7 + (course % 2) * .5, block = Math.floor(fa);
  if (fz - course < .26 || fa - block < .12) return rampOf(MORTAR)[clamp(base - 2, 0, 4)];
  return rampOf(RED_BRICK)[clamp(base - (hash(block, course) > .8 ? 1 : 0), 0, 4)];
};
const boards = (a, z, base) => rampOf(WEATHERBOARD)[clamp(base - ((z + 40) % .22 < .045 ? 1 : 0), 0, 4)];
/* a hipped roof over the walls' footprint [x0, x1] x [y0, y1], overhanging by EAVE all round and rising at PITCH from
   z0 at the eaves: 'tile' is terracotta in courses of half-round tiles, 'iron' corrugated Colorbond in ribs. The low
   pitch is under the camera's, so all four slopes show: the ones facing the light brighter */
function hipRoof(x0, y0, x1, y1, z0, color, look) {
  const tone = rampOf(color), X0 = x0 - EAVE, X1 = x1 + EAVE, Y0 = y0 - EAVE, Y1 = y1 + EAVE;
  for (let x = X0; x <= X1; x += .035) for (let y = Y0; y <= Y1; y += .035) {
    // the slope this point is on: the nearest eave, its tone, and the run along it
    const sides = [[x - X0, 3, y], [X1 - x, 1, y], [y - Y0, 3, x], [Y1 - y, 2, x]];
    let m = sides[0];
    for (const s of sides) if (s[0] < m[0]) m = s;
    const [up, base, run] = m, second = sides.filter(s => s !== m).reduce((a, s) => Math.min(a, s[0]), 9);
    let t = base;
    if (second - up < .1) t += 1;                                      // the hips and the ridge, capped
    else if (look === 'tile') t -= (up / .3) % 1 < .2 ? 1 : (run + 40) % .22 < .05 ? 1 : 0;
    else t += (run + 40) % .2 < .06 ? 1 : (run + 40) % .2 < .1 ? -1 : 0;
    plot(x, y, z0 + up * PITCH, tone[clamp(t, 0, 4)]);
  }
}
// an aluminium-framed window on the house's back wall, with a brick sill and the blinds half down behind the glass
function alWindow(c, hw, z0, z1) {
  const at = RIGHT + .03;
  paint('y', at, c - hw - .07, c + hw + .07, z0 - .07, z1 + .07, () => rampOf(ALU)[3]);
  paint('y', at + .02, c - hw, c + hw, z0, z1, (a, z) => {
    if (Math.abs(a - c) < .03) return rampOf(ALU)[3];
    if (z > z1 - (z1 - z0) * .35) return rampOf(WHITE)[(z * 40 | 0) % 3 ? 2 : 1];     // the venetian blind
    const glint = Math.abs((a - c) - (z - z0) * .6 + .1) < .08;
    return rampOf(GLASS)[glint ? 3 : 1];
  });
  box(c - hw - .15, RIGHT, z0 - .2, c + hw + .15, RIGHT + .16, z0 - .08, CREAM_BRICK, c * 3 | 0);
}
// the sliding glass door, with a security screen door over the fixed half and a step down onto the patio
function slidingDoor({ c, hw }) {
  const at = RIGHT + .03, z0 = .14, z1 = 2.12;
  paint('y', at, c - hw - .08, c + hw + .08, z0 - .04, z1 + .08, () => rampOf(ALU)[3]);
  paint('y', at + .02, c - hw, c + hw, z0, z1, (a, z) => {
    if (Math.abs(a - c) < .05) return rampOf(ALU)[3];
    if (a < c) return rampOf(MESH)[(hash(Math.floor(a * 30), Math.floor(z * 30)) > .5 ? 2 : 1) + (Math.abs(z - 1.05) < .04 ? 1 : 0)];
    const glint = Math.abs((a - c) - (z - z0) * .5 - .1) < .09;
    return rampOf(GLASS)[glint ? 3 : 1];
  });
  plot(c + .14, at + .05, 1.05, rgb(...BLACK));
  box(c - hw - .1, RIGHT, 0, c + hw + .1, RIGHT + .38, .12, PAVER[2], 7);
}
// the slatted timber pergola over the patio: two posts, a beam along the front, rafters back to the wall
function pergola({ x0, x1, y, h }) {
  for (const px of [x0 + .1, x1 - .1]) {
    box(px - .08, y - .08, 0, px + .08, y + .08, h - .12, TIMBER, px * 5 | 0);
    for (let z = .3; z < h; z += .5) castShadow(px, y, z, .12, 1, .9);
  }
  box(x0 - .2, y - .1, h - .26, x1 + .2, y + .06, h - .06, TIMBER, 11);
  for (let x = x0 - .1; x <= x1 + .1; x += .55) box(x - .04, RIGHT, h - .1, x + .04, y + .2, h + .04, TIMBER, x * 7 | 0);
  for (let x = x0; x <= x1; x += .55) for (let a = RIGHT + .3; a < y; a += .5) castShadow(x, a, h, .06, .6, .9);
}
// the outdoor half of the split system, on its pad against the wall
function aircon({ x, y }) {
  box(x - .4, RIGHT, 0, x + .4, y + .1, .08, PAVER[1], 3);
  box(x - .36, RIGHT + .02, .08, x + .36, y, .66, WHITE, 5);
  for (let a = 0; a < 6.283; a += .04) for (let q = 0; q < .2; q += .03) plot(x + .06 + Math.cos(a) * q, y + .01, .37 + Math.sin(a) * q, rgb(...(q > .17 || (a * 4 | 0) % 2 ? [120, 122, 122] : [70, 72, 74])));
  for (let z = .1; z < .25; z += .03) plot(x - .25, RIGHT + .05, .66 + z * 4, rgb(...ALU));      // the pipe up into the wall
  castShadow(x, y - .1, .35, .35, 1, .9);
}
// a Weber kettle barbecue on the patio: a black bowl and lid on three legs
function weber({ x, y }) {
  for (const a of [.4, 2.5, 4.6]) capsule([x + Math.cos(a) * .22, y + Math.sin(a) * .22, 0], [x, y, .55], .03, .03, () => ALU, 'solid');
  sphere(x, y, .78, .28, BLACK, 'gloss');
  box(x - .02, y - .02, 1.04, x + .02, y + .02, 1.1, ALU, 1);
  castShadow(x, y, .6, .3);
}
function house() {
  const y0 = RIGHT - HOUSE_DEPTH;
  box(HOUSE_X0, y0, 0, HOUSE_X1, RIGHT, WALL_H, CREAM_BRICK, 41);
  paint('y', RIGHT + .01, HOUSE_X0, HOUSE_X1, 0, WALL_H, creamBrick, 3);
  paint('x', HOUSE_X1 + .01, y0, RIGHT, 0, WALL_H, creamBrick, 2);
  for (const [c, hw] of WINDOWS) alWindow(c, hw, .95, 2.15);
  slidingDoor(DOOR);
  hipRoof(HOUSE_X0, y0, HOUSE_X1, RIGHT, WALL_H + .1, TILE, 'tile');
  // the gutters along the eaves on the two sides the camera sees, and a downpipe at the corner
  box(HOUSE_X0 - EAVE, RIGHT + EAVE - .1, WALL_H - .02, HOUSE_X1 + EAVE, RIGHT + EAVE + .02, WALL_H + .14, GUTTER, 43);
  box(HOUSE_X1 + EAVE - .1, y0 - EAVE, WALL_H - .02, HOUSE_X1 + EAVE + .02, RIGHT + EAVE, WALL_H + .14, GUTTER, 44);
  box(HOUSE_X1 - .2, RIGHT + .02, 0, HOUSE_X1 - .1, RIGHT + .12, WALL_H, GUTTER, 45);
  wallShadow('y', RIGHT, HOUSE_X0, HOUSE_X1, RIDGE);
  pergola(PERGOLA);
  aircon(AIRCON);
  weber(WEBER);
}
/* the neighbours' houses, their backs to the fences: a wall with a window or two, of which only the top shows over
   the fence, and the roof. side 'y' is the one over the right-hand fence, side 'x' the one over the far fence */
function neighbour(side, a0, a1, look, roof, roofLook, wins) {
  const face = (side === 'y' ? RIGHT : FAR) - NEIGHBOUR, d0 = face - 5;
  if (side === 'y') box(a0, d0, 0, a1, face, WALL_H, roof, 51); else box(d0, a0, 0, face, a1, WALL_H, roof, 52);
  paint(side, face + .01, a0, a1, 0, WALL_H, look, side === 'y' ? 3 : 2);
  // the end of the far neighbour's house shows towards the open side
  if (side === 'x') paint('y', a1 + .01, d0, face, 0, WALL_H, look, 3);
  for (const c of wins) paint(side, face + .03, c - .5, c + .5, 1, 2.1, (a, z) => Math.abs(a - c) < .03 ? rampOf(ALU)[3] : rampOf(GLASS)[z > 1.8 ? 2 : 1]);
  if (side === 'y') hipRoof(a0, d0, a1, face, WALL_H + .1, roof, roofLook);
  else hipRoof(d0, a0, face, a1, WALL_H + .1, roof, roofLook);
}

/* ---------- the Hills Hoist ----------
   A galvanised pole with a crank, four arms out from the head sloping down a little, and the lines strung round
   between them in squares, with a beach towel pegged out on the side towards the camera */
const HOIST_TURN = .35, LINES = 4;
const armAt = (k, t) => {
  const a = HOIST_TURN + k * Math.PI / 2;
  return [HOIST.x + Math.cos(a) * HOIST.r * t, HOIST.y + Math.sin(a) * HOIST.r * t, HOIST.z - (HOIST.z - LINE_Z) * t];
};
function hoist() {
  const { x, y, z } = HOIST, steel = rampOf(STEEL);
  for (let h = 0; h <= z + .08; h += .03) for (let a = 0; a < 6.283; a += .35) {
    const nx = Math.cos(a), ny = Math.sin(a);
    plot(x + nx * .06, y + ny * .06, h, steel[clamp(Math.round(2.1 + .9 * nx + .7 * ny), 0, 4)]);
  }
  for (let q = 0; q < .3; q += .02) plot(x + q * .7, y + q * .7, 1.1, steel[1]);           // the crank handle
  for (let h = 1; h < 1.2; h += .03) plot(x + .21, y + .21, h, rgb(...BLACK));
  for (let k = 0; k < 4; k++) {
    for (let t = 0; t <= 1; t += .008) plot(...armAt(k, t), steel[3]);
    // a strut from the pole up to each arm
    const [ax, ay, az] = armAt(k, .45);
    for (let t = 0; t <= 1; t += .02) plot(x + (ax - x) * t, y + (ay - y) * t, 1.55 + (az - 1.55) * t, steel[2]);
  }
  // the lines: squares through the arms, LINES of them, the outermost at the arms' ends
  for (let j = 1; j <= LINES; j++) for (let k = 0; k < 4; k++) {
    const p = armAt(k, j / LINES), q = armAt((k + 1) % 4, j / LINES);
    for (let t = 0; t <= 1; t += .012) {
      const lx = p[0] + (q[0] - p[0]) * t, ly = p[1] + (q[1] - p[1]) * t;
      plot(lx, ly, p[2], LINE);
      if ((t * 12 | 0) % 2 === 0 && hash(j, k * 50 + (t * 12 | 0)) > .3) castShadow(lx, ly, p[2], .05, .7, .9);
    }
  }
  towel();
  for (let h = .3; h < z; h += .4) castShadow(x, y, h, .07, 1, .9);
}
// the beach towel, in bold stripes, hung over the outer line on the side nearest the camera
function towel() {
  let best = 0;
  for (let k = 1; k < 4; k++) { const a = armAt(k, 1), b = armAt(best, 1); if (a[0] + a[1] > b[0] + b[1]) best = k; }
  // of the two sides that meet at the nearest corner, the one more square to the camera
  const k0 = (best + 3) % 4, p = armAt(k0, 1), q = armAt(best, 1);
  for (let t = .3; t <= .78; t += .006) {
    const tx = p[0] + (q[0] - p[0]) * t, ty = p[1] + (q[1] - p[1]) * t, stripe = TOWEL[Math.floor((t - .3) / .12) % 4];
    for (let h = p[2] - .78; h <= p[2]; h += .03) plot(tx, ty, h, rampOf(stripe)[(h < p[2] - .74 || hash(t * 200 | 0, 3) > .9) ? 2 : 3]);
    if ((t * 100 | 0) % 6 === 0) castShadow(tx, ty, p[2] - .3, .12, 1, .9);
  }
}

/* ---------- the bins ---------- */
// a wheelie bin: a tapered body, a lid in its colour, its wheels and handle at the back (towards the wall it stands by)
function wheelieBin(x, y, lid, back) {
  const hw = .3, hl = .34, h = .95;
  box(x - hw, y - hl, .06, x + hw, y + hl, h, BIN_BODY, x * 9 | 0);
  box(x - hw - .04, y - hl - .04, h, x + hw + .04, y + hl + .04, h + .07, lid, x * 11 | 0);
  const [bx, by] = back;
  for (const s of [-1, 1]) {
    const wx = bx ? x + bx * hw : x + s * (hw - .06), wy = by ? y + by * hl : y + s * (hl - .06);
    box(wx - .07, wy - .07, 0, wx + .07, wy + .07, .16, BLACK, s + 2);
  }
  // the handle along the back edge, under the lid's hinge
  if (bx) box(x + hw - .02, y - hl + .06, h - .12, x + hw + .06, y + hl - .06, h - .04, BIN_BODY, 9);
  else box(x - hw + .06, y + by * hl - .02, h - .12, x + hw - .06, y + by * hl + .06, h - .04, BIN_BODY, 9);
  for (let z = .2; z < h; z += .3) castShadow(x, y, z, .4);
}

/* ---------- the gum tree ----------
   A eucalypt in the back neighbour's yard, its pale smooth trunk leaning over the fence into the yard, forking into a
   few limbs, with sparse drooping clumps of grey-green leaves that sway in the wind */
const GUM_LIMBS = [[[0, 0, 0], [1.4, .1, 2.8]], [[1.4, .1, 2.8], [2.8, -.7, 4.4]], [[1.4, .1, 2.8], [2.2, 1.3, 4.7]], [[2.8, -.7, 4.4], [3.8, -.5, 5.3]], [[2.2, 1.3, 4.7], [2, 2.4, 5.7]]];
const GUM_CLUMPS = [[3.8, -.6, 5.5, 1.2], [4.2, .6, 5, 1], [2, 2.6, 5.7, 1.2], [3, 1.5, 6.1, 1.1], [1.2, 1, 5.3, .9], [3, -1.7, 4.9, 1], [2, -.4, 6.2, 1]];
function gumTree() {
  const { x, y } = GUM, bark = z => BARK[clamp(Math.floor(noise(z * 3, x) * 4), 0, 3)];
  GUM_LIMBS.forEach(([a, b], k) => capsule([x + a[0], y + a[1], a[2]], [x + b[0], y + b[1], b[2]], k ? .16 : .3, k ? .1 : .2, bark, 'rough'));
  for (let z = .4; z < 4.5; z += .5) castShadow(x + z * .3, y, z, .22);
  let n = 0;
  for (const [cx, cy, cz, r] of GUM_CLUMPS) for (let m = 0; m < 46; m++, n++) {
    const a = hash(n, 21) * 6.283, d = Math.sqrt(hash(n, 22)) * r, droop = hash(n, 23) * .9;
    setCapture([]);
    sphere(x + cx + Math.cos(a) * d, y + cy + Math.sin(a) * d, cz - droop - d * .3, .14 + hash(n, 24) * .12, GUM_LEAF[(hash(n, 25) * 3) | 0], 'rough');
    leaves.push({ x: x + cx, y: y + cy, z: cz, k: 2 * n + 1, r: .3, pixels: capture });
    setCapture(null);
  }
  // the crown's dappled shadow on the lawn (the leaves add their own as they sway)
  for (const [cx, cy, cz, r] of GUM_CLUMPS) castShadow(x + cx, y + cy, cz - .4, r * .7, .8, .9);
}
// a strappy agapanthus or a low shrub in the bed along a fence, swaying a little; some in flower
function bedPlant(x, y, r, h, seed, bloom) {
  for (let n = 0; n < 16; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r, z = .15 + hash(n, seed + 2) * (h - .15) * (1 - d / r * .4);
    setCapture([]);
    sphere(x + Math.cos(a) * d * .6, y + Math.sin(a) * d, z, .11 + hash(n, seed + 3) * .08, PLANT[(hash(n, seed + 4) * 3) | 0], 'rough');
    if (bloom != null && hash(n, seed + 5) > .6) sphere(x + Math.cos(a) * d * .6, y + Math.sin(a) * d, z + .2, .08, BLOOM[bloom], 'rough');
    leaves.push({ x, y, z: 3, k: 2 * n + 1, r: .1, pixels: capture });
    setCapture(null);
  }
  castShadow(x, y, .2, r * .8);
}

function bake() {
  bakeGround(groundColor);
  neighbour('y', FAR - NEIGHBOUR, HOUSE_X0 - 1, redBrick, IRON_GREY, 'iron', [-9.2, -4.4]);
  neighbour('x', RIGHT - NEIGHBOUR, 4.2, boards, IRON_GREEN, 'iron', [-4.2, .6]);
  gumTree();
  house();
  colorbond('x', FAR, RIGHT, END);
  colorbond('y', RIGHT, FAR, HOUSE_X0);
  for (const [x, y, r, h, seed, b] of [[FAR + .32, -5.6, .4, .8, 1, 0], [FAR + .32, -2.2, .35, .7, 2, null], [FAR + .32, 2.4, .45, .85, 3, 0],
    [-9.6, RIGHT + .32, .4, .75, 4, 1], [-5.4, RIGHT + .32, .38, .8, 5, 0], [-2.6, RIGHT + .32, .3, .65, 6, null]]) bedPlant(x, y, r, h, seed, b);
  hoist();
  wheelieBin(BACKSTOP.x, BACKSTOP.y, LID_RED, [1, 0]);
  wheelieBin(BIN_YELLOW.x, BIN_YELLOW.y, LID_YELLOW, [0, -1]);
  finishBake();
}

/* ---------- bounds and props ---------- */
/* the fences and the house are walls (see ../scene.js). Nothing can be seen past either, so a ball clear over one is
   gone. A rule tells them apart by id: 'fence' (both fences) or 'house' (its back wall, up to the ridge) */
export const BACKYARD = {
  id: 'backyard',
  bake,
  tufts: TUFTS,
  bounds: {
    walls: [
      { id: 'fence', axis: 'x', at: FAR, facing: 1, span: [RIGHT - .5, END], top: () => FENCE_H },
      { id: 'fence', axis: 'y', at: RIGHT, facing: 1, span: [FAR - .5, HOUSE_X0], top: () => FENCE_H },
      { id: 'house', axis: 'y', at: RIGHT, facing: 1, span: [HOUSE_X0, Infinity], top: () => RIDGE },
    ],
    boundary: { x: Infinity, y: Infinity },   // no chalk: there is no score in chill mode
    // in a match, the edge of the lawn on the open sides is the boundary (4, or 6 on the full: see backyard-match.js)
    matchBoundary: { x: EDGE_X - 1.2, y: EDGE_Y - 1.2 },
    edge: { x: EDGE_X, y: EDGE_Y },
  },
  /* the red-lidded bin behind the stumps (the backstop), the stack of bricks the batter defends, the Hills Hoist (its
     pole, and the lines: raised off the ground from z0, so a ball can run under them; both id 'hoist'), and against
     the house the pergola's posts, the yellow-lidded bin, the air conditioner and the barbecue */
  props: [
    { x: BACKSTOP.x, y: BACKSTOP.y, r: BACKSTOP.r, h: BACKSTOP.h, bounce: .3 },
    { x0: STUMPS_X - .16, y0: PITCH_Y - .32, x1: STUMPS_X + .16, y1: PITCH_Y + .32, h: STUMPS_Z, bounce: .25 },
    { id: 'hoist', x: HOIST.x, y: HOIST.y, r: .1, h: HOIST.z + .1, bounce: .35 },
    { id: 'hoist', x: HOIST.x, y: HOIST.y, r: HOIST.r * .9, z0: LINE_Z - .15, h: HOIST.z + .1, bounce: .15 },
    ...[PERGOLA.x0 + .1, PERGOLA.x1 - .1].map(px => ({ x0: px - .08, y0: PERGOLA.y - .08, x1: px + .08, y1: PERGOLA.y + .08, h: PERGOLA.h, bounce: .3 })),
    { x0: BIN_YELLOW.x - .3, y0: BIN_YELLOW.y - .34, x1: BIN_YELLOW.x + .3, y1: BIN_YELLOW.y + .34, h: 1.02, bounce: .3 },
    { x0: AIRCON.x - .36, y0: RIGHT, x1: AIRCON.x + .36, y1: AIRCON.y, h: .66, bounce: .3 },
    { x0: WEBER.x - .28, y0: WEBER.y - .28, x1: WEBER.x + .28, y1: WEBER.y + .28, h: 1.06, bounce: .3 },
  ],
  spots: { batter: BATTER, bowler: BOWLER, stumps: { x: STUMPS_X, y: PITCH_Y }, backstop: BACKSTOP },
  spectators: [],
};
