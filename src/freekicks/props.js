// Small props for the veranda (see ./scene.js): pot plants, the parked scooter, the tulsi on its stand, the slender
// tree by the house front and the tree in the neighbours' yard.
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

/* ---------- the tulsi on its chaura ---------- */
const WHITEWASH = [232, 226, 212], GERU = [178, 96, 64], NICHE = [70, 58, 56], SOIL = [96, 74, 60];
const TULSI_LEAF = [[58, 86, 58], [80, 104, 66], [104, 124, 74]];
// the household's tulsi: a whitewashed masonry stand (the chaura) filling box o, a red-ochre band round its waist
// and a small niche for a lamp, with the holy basil growing out of its top. Only the stand is solid
export function tulsiStand(o) {
  const { x0, x1, y0, y1, h } = o, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  box(x0, y0, 0, x1, y1, .2, WHITEWASH, 51);                         // the plinth
  box(x0 + .08, y0 + .08, .2, x1 - .08, y1 - .08, h - .15, WHITEWASH, 52);
  box(x0 + .08, y0 + .08, .5, x1 - .08, y1 - .08, .62, GERU, 53);    // the band
  box(x0 - .04, y0 - .04, h - .15, x1 + .04, y1 + .04, h, WHITEWASH, 54); // the rim
  box(x0 + .14, y0 + .14, h, x1 - .14, y1 - .14, h + .02, SOIL, 55);
  // the niche on the face towards the street, arched, with a clay lamp in it
  const ramp = rampOf(NICHE);
  for (let x = cx - .16; x <= cx + .16; x += .03) for (let z = .7; z <= .98 - Math.abs(x - cx) * .6; z += .03) plot(x, y1 - .07, z, ramp[1]);
  plot(cx, y1 - .05, .74, rampOf(GERU)[4]);
  for (let z = .2; z <= h; z += .3) castShadow(cx, cy, z, (x1 - x0) * .55);
  foliage(cx, cy, h + .15, .32, .9, 18, 19, TULSI_LEAF, .13);
}

/* ---------- the scooter ---------- */
const PAINT = [70, 132, 184], SEAT = [52, 48, 50], TYRE = [40, 40, 44], CHROME = [196, 198, 196], LAMP = [250, 244, 214];
// a 1990s family scooter, the Bajaj kind, parked on its stand inside box o with its nose towards +x (the viewer):
// small wheels, a leg shield and a handlebar with the round headlamp facing out, a flat floorboard, and the round
// cowls over the engine under a long seat. No badges. Only its box is solid; the handlebar's tips stand a little
// above it
export function scooter(o) {
  const { x0, x1, y0, y1, h } = o, yc = (y0 + y1) / 2, L = x1 - x0, w = (y1 - y0) / 2;
  const at = u => x1 - u * L;                                        // u from the nose (0) to the tail (1)
  const part = (u0, u1, ya, yb, z0, z1, c, seed) => box(at(u1), ya, z0, at(u0), yb, z1, c, seed);
  const paint = rampOf(PAINT), tyre = rampOf(TYRE);
  // the wheels: a fat tyre seen side on, a pale hub on the side towards the viewer
  const wheel = (u, r) => {
    for (let a = 0; a < 6.283; a += .05) for (let rr = 0; rr <= r; rr += .03) {
      const x = at(u) + Math.cos(a) * rr, z = r + Math.sin(a) * rr, hub = rr < r * .4;
      for (let y = yc - .22; y <= yc + .22; y += .44 / 6) plot(x, y, z, hub && y > yc + .2 ? rampOf(CHROME)[3] : tyre[clamp(Math.round(1.5 + Math.sin(a) * .8), 0, 4)]);
    }
  };
  wheel(.15, .3); wheel(.8, .3);
  // the front mudguard over the front wheel, and the floorboard
  for (let a = .2; a < 2.94; a += .04) for (let y = yc - .2; y <= yc + .2; y += .04) plot(at(.15) + Math.cos(a) * .38, y, .3 + Math.sin(a) * .38, paint[a < 1.57 ? 3 : 2]);
  part(.25, .52, yc - w * .7, yc + w * .7, .3, .4, SEAT, 61);
  // the leg shield, its edges curving back, then the steering column, the handlebar and the headlamp on its front
  part(.2, .25, yc - w * .9, yc + w * .9, .38, 1.12, PAINT, 62);
  part(.25, .29, yc - w * .9, yc - w * .7, .38, 1.08, PAINT, 63);
  part(.25, .29, yc + w * .7, yc + w * .9, .38, 1.08, PAINT, 64);
  part(.19, .25, yc - .1, yc + .1, 1.12, h + .12, PAINT, 65);
  part(.18, .26, yc - w * 1.05, yc + w * 1.05, h + .1, h + .2, PAINT, 66);
  for (const s of [-1, 1]) part(.18, .26, yc + s * w * 1.05 - .07, yc + s * w * 1.05 + .07, h + .1, h + .22, SEAT, 67 + s);
  part(.14, .19, yc - .14, yc + .14, h + .02, h + .28, CHROME, 69);
  for (let y = yc - .1; y <= yc + .1; y += .03) for (let z = h + .06; z <= h + .24; z += .03) plot(at(.14) + .02, y, z, rampOf(LAMP)[4]);
  // the cowls over the engine: a fat rounded body from under the seat back to the tail
  capsule([at(.56), yc, .7], [at(.9), yc, .64], .4, .34, () => PAINT, 'solid');
  // the seat, and a chrome grab rail behind it
  part(.5, .86, yc - w * .5, yc + w * .5, h - .22, h - .04, SEAT, 70);
  part(.86, .95, yc - w * .45, yc + w * .45, h - .2, h - .12, CHROME, 71);
  for (let u = .1; u <= 1; u += .12) castShadow(at(u), yc, .6, w * 1.1);
}

/* ---------- trees (none of them solid) ---------- */
const BARK = [96, 82, 70], SLENDER_LEAF = [[60, 96, 58], [86, 120, 64], [122, 148, 76]];
const YARD_LEAF = [[48, 82, 56], [72, 108, 62], [104, 132, 70]];
// a line of bark from a to b, w thick, shaded darker on its far side
function limb(a, b, w, ramp) {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / .03);
  for (let k = 0; k <= n; k++) {
    const t = k / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
    plot(x, y, z, ramp[2]);
    if (w > .1) plot(x + .07, y + .07, z, ramp[3]);
  }
}
// the slender tree in the veranda by the house, as in the photograph: a thin, straight trunk with a slight lean,
// thin branches high up, and a few small leaves scattered along them from the balcony up, so the house reads through
export function slenderTree(x, y, h, seed) {
  const ramp = rampOf(BARK), lean = .04, tip = [x + lean * h, y + .02 * h, h];
  limb([x, y, 0], tip, .15, ramp);
  for (let z = 0; z < h * .55; z += .5) castShadow(x + lean * z, y, z, .1);
  const forks = [[.6, -.8, .5], [.68, .7, .7], [.78, -.6, -.5], [.84, .6, -.4], [.92, -.3, .6]];
  for (const [f, dx, dy] of forks) {
    const at = [x + lean * h * f, y + .02 * h * f, h * f], end = [at[0] + dx, at[1] + dy * .6, at[2] + .8];
    limb(at, end, 0, ramp);
    for (let k = 0; k < 4; k++) {
      const t = .35 + .65 * hash(k, seed + f * 10);
      foliage(at[0] + dx * t, at[1] + dy * .6 * t, at[2] + .8 * t, .2, .25, 2, seed + f * 10 + k, SLENDER_LEAF, .1);
    }
  }
  foliage(tip[0], tip[1], h - .3, .35, .5, 5, seed + 40, SLENDER_LEAF, .1);
}
// a leafy tree in the neighbours' yard behind the boundary wall: only its crown shows over the wall
export function yardTree(x, y, h, seed) {
  limb([x, y, 0], [x, y, h], .15, rampOf(BARK));
  foliage(x, y, h - .4, 1.3, 1.3, 30, seed, YARD_LEAF, .22);
}
