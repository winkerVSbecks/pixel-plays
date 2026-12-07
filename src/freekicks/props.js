// Small props for the veranda (see ./scene.js): pot plants, the parked scooter, the tulsi on its stand, and the
// dressing along the house: a money plant, a desert cooler, washing on the balcony.
import { box, capsule, capture, castShadow, clamp, hash, leaves, plot, rampOf, setCapture, sphere } from '../engine.js';
import { paint } from '../game/scenes/houses.js';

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

// a terracotta pot standing at height base, whose leaves sway with the wind. The same pot as the lane's, raised so
// one can sit on a wall
export function potPlant(x, y, r, seed, base = 0, palette = POT_LEAF) {
  box(x - r * .75, y - r * .75, base, x + r * .75, y + r * .75, base + r * 1.3, POT, seed);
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

/* ---------- dressing along the house front (face y = face, facing +y); none of it is solid ---------- */
const MONEY_LEAF = [[70, 120, 56], [104, 150, 66], [150, 178, 84]];
// a money plant in a pot by the door, climbing a string up the wall beside it
export function moneyPlant(x, face, seed) {
  potPlant(x, face + .4, .3, seed, 0, MONEY_LEAF);
  foliage(x, face + .22, .9, .22, 2.6, 22, seed + 7, MONEY_LEAF, .13);
}
const COOLER = [128, 136, 126], KHUS = [176, 146, 92];
// a desert cooler on its stand outside a ground-floor window: a metal box with khus-grass pads behind louvres in its
// sides, blowing in through the window
export function cooler(c, face, z0) {
  const hw = .7, d = .75, top = z0 + 1.5, ramp = rampOf(COOLER), pad = rampOf(KHUS);
  for (const x of [c - hw + .08, c + hw - .12]) box(x, face + d - .12, 0, x + .06, face + d - .06, z0, COOLER, 81);
  box(c - hw, face, z0, c + hw, face + d, top, COOLER, 82);
  box(c - hw - .04, face, top, c + hw + .04, face + d + .04, top + .1, COOLER, 83);
  // the side towards the veranda: two pads behind slanted louvres, framed in the box's metal
  paint('y', face + d + .01, c - hw + .1, c + hw - .1, z0 + .12, top - .12, (a, z) => {
    if (Math.abs(a - c) < .06) return ramp[2];
    return (z * 7 + a * 0) % 1 < .3 ? ramp[3] : pad[2 + (hash(Math.round(a * 20), Math.round(z * 20)) > .6 ? 1 : 0)];
  });
  for (let z = .3; z < top; z += .4) castShadow(c, face + d / 2, z, hw);
}
// washing hung over the balcony rail at height top along its front (y = at), from a0 to a1: a dupatta, a towel,
// a shirt; each cloth one flat colour with a darker fold, at least 3 px wide
export function washing(a0, a1, at, top) {
  const cloths = [[.05, .2, 1, [206, 66, 118]], [.27, .42, .55, [236, 230, 214]], [.5, .7, .8, [232, 156, 56]], [.78, .92, .6, [86, 120, 176]]];
  for (const [f0, f1, drop, c] of cloths) {
    const x0 = a0 + (a1 - a0) * f0, x1 = a0 + (a1 - a0) * f1, ramp = rampOf(c);
    paint('y', at + .03, x0, x1, top - drop, top, (a, z) => ramp[Math.abs(a - (x0 + x1) / 2) < .05 ? 2 : 3]);
  }
}
