// House fronts for a scene's art (see ../scene.js): a row of flat-roofed houses, windows, doors and the shadow of the
// row, built on a face line. side 'y' is a row whose face stands on y = face (a runs along x); side 'x' is a row whose
// face stands on x = face (a runs along y). The house goes back from the face towards -side, so its front faces +side.
import { box, castShadow, clamp, hash, noise, plot, rampOf, rgb } from '../../engine.js';
import { BRICKWORK, HOUSE_D, PARAPET } from '../constants.js';

/* ---------- colours ---------- */
export const PLASTER_A = [226, 196, 140], PLASTER_C = [222, 178, 170], PLASTER_D = [176, 204, 186], MORTAR = [196, 178, 156];
export const SHUTTER = [62, 116, 104], DOOR_BLUE = [58, 96, 150], DOOR_WOOD = [130, 84, 52], GLASS = [44, 42, 56], STONE = [196, 186, 166];
export const ROOF = [178, 170, 158], RIM = [222, 214, 198];

// colour functions for a wall face, given position a along the wall and height z
export function plaster(color, stain = 0) {
  const ramp = rampOf(color);
  return (a, z, base) => {
    let tone = base;
    if (noise(a * .6 + stain, z * .9) > .79) tone -= 1;            // weathered blotches
    if (z < .55 + noise(a * 1.4 + stain, 3) * .35) tone -= 1;      // damp line along the foot
    return ramp[clamp(tone, 0, 4)];
  };
}
export function brickwork(a, z, base) {
  const fz = z / .34, course = Math.floor(fz), fa = a / .72 + (course % 2) * .5, block = Math.floor(fa);
  if (fz - course < .3 || fa - block < .14) return rampOf(MORTAR)[clamp(base - 1, 0, 4)];
  return rampOf(BRICKWORK)[clamp(base + (hash(block, course) > .75 ? 1 : 0) - (hash(block, course + 50) > .85 ? 1 : 0), 0, 4)];
}
// paint a rectangle on a wall face. side 'y' is the face at y = at (a runs along x); side 'x' is the face at x = at (a runs along y)
export function paint(side, at, a0, a1, z0, z1, colorAt, base) {
  const step = .045;
  for (let a = a0; a <= a1; a += step) for (let z = z0; z <= z1; z += step) {
    const c = colorAt(a, z, base);
    if (c == null) continue;
    if (side === 'y') plot(a, at, z, c); else plot(at, a, z, c);
  }
}
export function house(side, face, a0, a1, h, colorAt, seed, paintEnd) {
  const d0 = face - HOUSE_D, d1 = d0 + HOUSE_D;
  const slab = (b0, b1, c0, c1, z0, z1, c, k) => side === 'y' ? box(b0, c0, z0, b1, c1, z1, c, k) : box(c0, b0, z0, c1, b1, z1, c, k);
  slab(a0, a1, d0, d1, 0, h, ROOF, seed);
  paint(side, d1 + .01, a0, a1, 0, h, colorAt, side === 'y' ? 3 : 2);
  // the open end of the row shows the same plaster
  if (paintEnd) paint(side === 'y' ? 'x' : 'y', a1 + .01, d0, d1, 0, h, colorAt, side === 'y' ? 2 : 3);
  // a low parapet round the flat roof, overhanging the front a little
  const rim = RIM;
  slab(a0, a1, d1 - .26, d1 + .1, h, h + PARAPET, rim, seed + 1);
  slab(a0, a1, d0, d0 + .22, h, h + PARAPET, rim, seed + 2);
  slab(a0, a0 + .22, d0, d1, h, h + PARAPET, rim, seed + 3);
  slab(a1 - .22, a1, d0, d1, h, h + PARAPET, rim, seed + 4);
}
export function windowAt(side, face, c, z0, z1, shutters) {
  const at = face + .06, hw = .5;
  paint(side, at - .03, c - hw - .1, c + hw + .1, z0 - .12, z1 + .1, () => rampOf(STONE)[side === 'y' ? 4 : 3]);
  paint(side, at, c - hw, c + hw, z0, z1, (a, z) => {
    const bar = Math.abs(a - c) < .03 || (z - z0) % .36 < .045;
    return rampOf(GLASS)[bar ? 3 : 1];
  });
  if (shutters) for (const s of [-1, 1]) paint(side, at + .02, c + s * hw + (s < 0 ? -.55 : 0), c + s * hw + (s > 0 ? .55 : 0), z0, z1, (a, z) => rampOf(SHUTTER)[(Math.floor((z - z0) / .14) % 2 ? 3 : 2) - (side === 'x' ? 1 : 0)]);
  // the sill
  if (side === 'y') box(c - hw - .15, face, z0 - .2, c + hw + .15, face + .18, z0 - .1, STONE, c | 0);
  else box(face, c - hw - .15, z0 - .2, face + .18, c + hw + .15, z0 - .1, STONE, c | 0);
}
export function doorAt(side, face, c, color, stepColor) {
  const at = face + .05, hw = .55, top = 2.25, ramp = rampOf(color);
  paint(side, at - .02, c - hw - .12, c + hw + .12, 0, top + .12, () => rampOf(STONE)[side === 'y' ? 3 : 2]);
  paint(side, at, c - hw, c + hw, .25, top, (a, z) => {
    const panel = Math.abs(a - c) < .04 || Math.abs(z - 1.3) < .04 || Math.abs(Math.abs(a - c) - hw) < .06;
    return ramp[(panel ? 1 : 3) - (side === 'x' ? 1 : 0)];
  });
  plot(side === 'y' ? c + hw - .18 : at + .02, side === 'y' ? at + .02 : c + hw - .18, 1.15, rgb(232, 196, 96)); // handle
  // the step out onto the footpath
  if (side === 'y') box(c - hw - .25, face, 0, c + hw + .25, face + .62, .26, stepColor, c | 0);
  else box(face, c - hw - .25, 0, face + .62, c + hw + .25, .26, stepColor, c | 0);
}
export function wallShadow(side, face, a0, a1, h) {
  for (let a = a0; a <= a1; a += .45) for (let z = .3; z < h + PARAPET; z += .55) {
    if (side === 'y') castShadow(a, face - .5, z, .5);
    else castShadow(face - .5, a, z, .5);
  }
}
