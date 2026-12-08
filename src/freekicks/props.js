// Small props for the veranda (see ./scene.js): pot plants, the parked scooter, a bucket and a child's tricycle left
// lying about, and the tree in the neighbours' yard.
import { box, capsule, capture, castShadow, clamp, hash, leaves, plot, rampOf, setCapture, sphere } from '../engine.js';

const POT = [176, 92, 62], POT_LEAF = [[64, 108, 60], [92, 132, 70], [124, 156, 82]];

// leaves in a loose ball over (x, y), from height z0 up by about rise, that sway with the wind (their sway height is
// lifted so low plants still move)
function foliage(x, y, z0, r, rise, count, seed, palette, size = .17) {
  for (let n = 0; n < count; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r, z = z0 + hash(n, seed + 2) * rise;
    setCapture([]);
    sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, z, size + hash(n, seed + 3) * .1, palette[(hash(n, seed + 4) * palette.length) | 0], 'rough');
    leaves.push({ x, y, z: 4.4, k: 2 * n + 1, r: .2, pixels: capture });
    setCapture(null);
    castShadow(x + Math.cos(a) * d, y + Math.sin(a) * d, z, .2);
  }
}

// a pot standing at height base, whose leaves sway with the wind: terracotta, the same pot as the lane's, or a
// painted tin (pot). Raised, one can sit on a wall or a ledge
export function potPlant(x, y, r, seed, base = 0, palette = POT_LEAF, pot = POT) {
  box(x - r * .75, y - r * .75, base, x + r * .75, y + r * .75, base + r * 1.3, pot, seed);
  castShadow(x, y, base + r * .7, r * .9);
  foliage(x, y, base + r * 1.55, r * 1.05, r * 1.2, 16, seed, palette);
}

// low plants in a garden bed from x0 to x1 and y0 to y1, on soil at height z: leafy clumps no higher than rise, and a
// few marigolds among them, swaying with the wind
const BED_LEAF = [[52, 118, 56], [78, 150, 62], [118, 180, 74]], MARIGOLD = [[226, 126, 30], [244, 168, 40], [252, 204, 72]];
export function bedPlants(x0, x1, y0, y1, z, rise, seed) {
  const yc = (y0 + y1) / 2, r = (y1 - y0) / 2;
  for (let x = x0 + r, n = 0; x < x1 - r * .6; x += r * 1.5, n++) {
    const flowers = hash(n, seed) > .45;
    foliage(x, yc, z + .05, r * .8, rise * .55, 7, seed + n * 7, BED_LEAF, .13);
    if (flowers) foliage(x + r * .2, yc + r * .2, z + rise * .55, r * .5, rise * .3, 3, seed + n * 7 + 3, MARIGOLD, .09);
  }
}

/* ---------- things left lying about ---------- */
const BUCKET = [64, 138, 206], BUCKET_IN = [34, 70, 112], HANDLE = [118, 122, 128];
// a plastic bucket, the household's bathing bucket, standing in box o: bright blue, a little wider at its lip, a rolled
// rim, a moulded ridge low round its body, dark inside, and a thin grey wire handle standing up over it in a hoop
// (grey, so it shows against the white house behind). Only its box is solid
export function bucket(o) {
  const { x0, x1, y0, y1, h } = o, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = (x1 - x0) / 2, ramp = rampOf(BUCKET);
  for (let z = 0; z <= h - .06; z += .03) {
    const rr = r * (.82 + .18 * z / h);
    for (let a = 0; a < 6.283; a += .05) {
      const nx = Math.cos(a), ny = Math.sin(a);
      const ridge = Math.abs(z - h * .25) < .03;
      plot(cx + nx * rr, cy + ny * rr, z, ramp[clamp(Math.round(1.6 + nx * .9 + ny * .9) - (ridge ? 1 : 0), 0, 4)]);
    }
  }
  for (let a = 0; a < 6.283; a += .04) for (const d of [0, .03]) plot(cx + Math.cos(a) * (r + d), cy + Math.sin(a) * (r + d), h - .03, ramp[4]);
  const inside = rampOf(BUCKET_IN);
  for (let rr = 0; rr < r - .02; rr += .03) for (let a = 0; a < 6.283; a += .05 / Math.max(rr, .05)) plot(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, h - .05, inside[rr > r * .7 ? 2 : 1]);
  // the handle: a hoop from the lip's two sides (along x) standing up over the bucket
  for (let a = 0; a <= Math.PI; a += .03) for (const d of [0, .04]) plot(cx + Math.cos(a) * r, cy + d, h + Math.sin(a) * r * 1.25, rampOf(HANDLE)[a > 1.2 && a < 2.4 ? 3 : 2]);
  castShadow(cx, cy, h * .5, r * 1.05);
}

const TRIKE = [222, 52, 44], TRIKE_SEAT = [250, 206, 40], TRIKE_TYRE = [70, 70, 78], TRIKE_HUB = [236, 234, 226];
// a child's toy tricycle left where it was got off, in box o, long along x with its front towards -x so its side shows
// to the camera: a big front wheel with the pedals on its hub under the fork, two small back wheels on an axle
// across, a bright red frame with a yellow seat, and the handlebars over the front wheel with white grips. The wheels
// are white plastic discs in a thin dark tyre, so at native size they read as wheels and the red frame between them
// as a tricycle, not a dark blob. Only its box is solid
export function toyBike(o) {
  const { x0, x1, y0, y1, h } = o, yc = (y0 + y1) / 2, w = (y1 - y0) / 2, L = x1 - x0;
  const frame = rampOf(TRIKE), tyre = rampOf(TRIKE_TYRE), hub = rampOf(TRIKE_HUB);
  const wheel = (cx, y, r, t) => {
    for (let a = 0; a < 6.283; a += .03) for (let rr = r - t; rr <= r; rr += .025) {
      const z = r + Math.sin(a) * rr;
      for (let yy = y - .05; yy <= y + .05; yy += .04) plot(cx + Math.cos(a) * rr, yy, z, tyre[clamp(Math.round(1.8 + Math.sin(a) * .8), 0, 3)]);
    }
    for (let a = 0; a < 6.283; a += .06) for (let rr = 0; rr < r - t; rr += .025) plot(cx + Math.cos(a) * rr, y + .02, r + Math.sin(a) * rr, hub[rr < r * .25 ? 2 : Math.sin(a) > .3 ? 4 : 3]);
  };
  const fx = x0 + .4, fr = .4, bx = x1 - .26, br = .25;
  const line = (a, b, c, thick = .03) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .025);
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      for (const d of [0, thick]) for (const dz of [0, thick]) plot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + d, a[2] + (b[2] - a[2]) * t + dz, c);
    }
  };
  // the back wheels on their axle, the far one first
  wheel(bx, yc - w * .8, br, .05);
  line([bx, yc - w * .8, br], [bx, yc + w * .8, br], frame[1]);
  // the frame: from the back axle up to under the seat and on to the head of the fork
  const seat = [x0 + L * .6, yc, h * .64], head = [fx + .1, yc, h * .8];
  line([bx, yc, br], seat, frame[3], .05); line(seat, head, frame[3], .05); line([bx, yc, br + .06], [fx + .06, yc, fr + .12], frame[2], .05);
  // the fork down to the front wheel's hub, the front wheel, and the pedals on its hub
  line(head, [fx, yc, fr], frame[3], .05);
  wheel(fx, yc, fr, .06);
  for (const s of [-1, 1]) line([fx, yc + s * .06, fr], [fx + s * .12, yc + s * .14, fr - s * .14], tyre[0]);
  wheel(bx, yc + w * .8, br, .05);
  // the seat, and the handlebars across over the fork, with white grips
  box(seat[0] - .17, yc - .12, seat[2], seat[0] + .17, yc + .12, seat[2] + .08, TRIKE_SEAT, 57);
  line(head, [head[0] - .04, yc, h], frame[3], .05);
  line([head[0] - .04, yc - w * .8, h], [head[0] - .04, yc + w * .8, h], frame[3], .04);
  for (const s of [-1, 1]) line([head[0] - .04, yc + s * w * .8, h], [head[0] - .04, yc + s * w, h], hub[4], .04);
  for (let x = x0 + .1; x <= x1 - .1; x += .2) castShadow(x, yc, h * .3, w * .5);
}

/* ---------- the charpai ---------- */
const CHARPAI_FRAME = [128, 134, 136], NIWAR = [244, 236, 212], NIWAR_STRIPE = [70, 136, 218];
// a metal charpai pushed against the house front, in box o: a frame of thin galvanised steel tube on four plain legs,
// no headboard, and its bed of woven cotton tape (niwar) wrapped over the side rails, so from above it is all bed:
// pale cream with a blue stripe near each long side, the weave a faint grid. Under the bed's edge only the legs and a
// low stretcher show. Only its box is solid; its hard shadow falls on the floor, screen right
export function charpai(o) {
  const { x0, x1, y0, y1, h } = o, frame = rampOf(CHARPAI_FRAME), bed = rampOf(NIWAR), stripe = rampOf(NIWAR_STRIPE);
  const top = h, w = y1 - y0;
  // the woven bed over the whole frame, its edge a step darker where the tape wraps down over the rail
  for (let x = x0; x <= x1; x += .03) for (let y = y0; y <= y1; y += .03) {
    const u = (x - x0) / .24, v = (y - y0) / .24, cross = Math.abs(u - Math.round(u)) < .1 && Math.abs(v - Math.round(v)) < .1;
    const edge = x - x0 < .05 || x1 - x < .05 || y - y0 < .05 || y1 - y < .05;
    const band = Math.abs(Math.abs(y - (y0 + y1) / 2) - w * .28) < .1;
    plot(x, y, top, (band ? stripe : bed)[edge ? 2 : cross ? 3 : 4]);
  }
  // the bed's wrapped edge down over the rail, on the two sides the camera sees
  for (let x = x0; x <= x1; x += .03) for (const z of [top - .04, top - .08]) plot(x, y1, z, bed[2]);
  for (let y = y0; y <= y1; y += .03) for (const z of [top - .04, top - .08]) plot(x1, y, z, bed[2]);
  // the four legs down to the floor, and a stretcher low between the long sides' legs
  const tube = (a, b, c) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .025);
    for (let k = 0; k <= n; k++) { const t = k / n; plot(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, c); }
  };
  for (const x of [x0 + .04, x1 - .04]) for (const y of [y0 + .04, y1 - .04]) tube([x, y, 0], [x, y, top - .1], frame[1]);
  for (const y of [y0 + .04, y1 - .04]) tube([x0, y, .18], [x1, y, .18], frame[2]);
  for (let x = x0 + .15; x <= x1; x += .3) castShadow(x, (y0 + y1) / 2, top * .85, w * .45);
}

/* ---------- the scooter ---------- */
const PAINT = [104, 160, 196], SEAT = [92, 58, 46], TYRE = [38, 38, 42], CHROME = [200, 202, 198], LAMP = [252, 246, 214];
const TAIL = [204, 52, 44];
// a 1990s family scooter, the Bajaj Chetak kind, parked on its stand inside box o, long along x with its nose towards
// -x (the goal wall), so its whole side shows to the camera on the +y face: two small wheels standing clear under it,
// the upright leg shield with the handlebar and round headlamp over it, the flat floorboard, and the fat rounded cowl
// over the engine at the back under a long dark seat. Only its box is solid. It is parked near the goal wall, nose
// first, so its tallest part, the handlebar, is at the end nearest the wall, where the camera still sees the whole
// goal over it
export function scooter(o) {
  const { x0, x1, y0, y1, h } = o, yc = (y0 + y1) / 2, L = x1 - x0, w = (y1 - y0) / 2;
  const at = u => x0 + u * L;                                        // u from the nose (0) to the tail (1)
  const part = (u0, u1, ya, yb, z0, z1, c, seed) => box(at(u0), ya, z0, at(u1), yb, z1, c, seed);
  const paint = rampOf(PAINT), tyre = rampOf(TYRE), chrome = rampOf(CHROME);
  // the wheels: fat dark tyres side on with a chrome hub, standing clear below the body on both sides
  const wheel = (u, r) => {
    const cx = at(u);
    for (let a = 0; a < 6.283; a += .04) for (let rr = 0; rr <= r; rr += .025) {
      const x = cx + Math.cos(a) * rr, z = r + Math.sin(a) * rr, hub = rr < r * .45;
      for (let y = yc - .16; y <= yc + .16; y += .04) plot(x, y, z, hub && y > yc + .12 ? chrome[rr < r * .2 ? 2 : 3] : tyre[clamp(Math.round(1.4 + Math.sin(a) * .9), 0, 3)]);
    }
  };
  wheel(.13, .3); wheel(.8, .3);
  // the front mudguard hugging the front wheel's top
  for (let a = .15; a < 2.99; a += .035) for (let y = yc - .18; y <= yc + .18; y += .04) plot(at(.13) + Math.cos(a) * .37, y, .3 + Math.sin(a) * .37, paint[a < 1.57 ? 3 : 2]);
  // the floorboard, low between the wheels
  part(.22, .52, yc - w * .6, yc + w * .6, .26, .36, [70, 70, 76], 61);
  // the leg shield, upright with its edges swept back, the steering column, the handlebar and the round headlamp
  part(.17, .23, yc - w * .85, yc + w * .85, .3, 1.02, PAINT, 62);
  part(.23, .27, yc - w * .85, yc - w * .65, .34, .98, PAINT, 63);
  part(.23, .27, yc + w * .65, yc + w * .85, .34, .98, PAINT, 64);
  part(.17, .22, yc - .1, yc + .1, 1.02, h - .02, PAINT, 65);
  part(.16, .24, yc - w * 1.05, yc + w * 1.05, h - .1, h, PAINT, 66);
  for (const s of [-1, 1]) part(.16, .24, yc + s * w * 1.05 - .07, yc + s * w * 1.05 + .07, h - .12, h + .02, SEAT, 67 + s);
  sphere(at(.12), yc, h - .1, .14, CHROME, 'solid');
  for (let y = yc - .08; y <= yc + .08; y += .03) for (let z = h - .18; z <= h - .02; z += .03) plot(at(.12) - .1, y, z, rampOf(LAMP)[4]);
  // the cowl over the engine: a fat rounded body from the floorboard back to the tail, over the rear wheel's top
  capsule([at(.6), yc, .66], [at(.88), yc, .64], .32, .28, () => PAINT, 'solid');
  part(.5, .66, yc - w * .6, yc + w * .6, .36, .62, PAINT, 69);
  // the long seat, and a chrome carrier behind it with the tail lamp under
  part(.5, .86, yc - w * .42, yc + w * .42, h - .38, h - .24, SEAT, 70);
  part(.86, .97, yc - w * .4, yc + w * .4, h - .36, h - .3, CHROME, 71);
  for (let y = yc - .06; y <= yc + .06; y += .03) plot(at(.99), y, .7, rampOf(TAIL)[3]);
  for (let u = .05; u <= 1; u += .1) castShadow(at(u), yc, .55, w * 1.05);
}

/* ---------- trees (none of them solid) ---------- */
const BARK = [96, 82, 70];
const YARD_LEAF = [[50, 104, 56], [76, 136, 62], [112, 166, 72]];
// a line of bark from a to b, w thick, shaded darker on its far side
function limb(a, b, w, ramp) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .03);
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    plot(x, y, z, ramp[2]);
    if (w > .1) plot(x + .07, y + .07, z, ramp[3]);
  }
}
// a leafy tree in the neighbours' yard behind the boundary wall: only its crown shows over the wall
export function yardTree(x, y, h, seed) {
  limb([x, y, 0], [x, y, h], .15, rampOf(BARK));
  foliage(x, y, h - .4, 1.3, 1.3, 30, seed, YARD_LEAF, .22);
}
