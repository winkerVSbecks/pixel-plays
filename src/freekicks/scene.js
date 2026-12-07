// The place, baked once into the current target. For now a placeholder: a patch of veranda floor on the white page,
// its edge dissolving into white, through the same ground and shadow passes as cricket's scenes.
import { bayerAt, clamp, hash, noise, rgb } from '../engine.js';
import { bakeGround, finishBake } from '../game/scenes/common.js';

// red oxide floor, the colour of an old veranda: four close tones, so the dither never reads as a checkerboard
const FLOOR = [[150, 74, 60], [154, 77, 62], [158, 80, 64], [162, 83, 66]].map(c => rgb(...c));
// the patch's half-size in world units, around the origin
const HALF = 6.5;

function floorColor(x, y, ix, iy) {
  // every side dissolves: a ragged, dithered edge into the white page
  const out = Math.max(Math.abs(x), Math.abs(y)) - HALF + (noise(x * 1.1, y * 1.1) - .5) * 1.3;
  if (out > .9) return 0;
  if (out > -.5 && hash(ix, iy) < (out + .5) / 1.4) return 0;
  const grain = noise(x * .9, y * .9) - .5;
  return FLOOR[clamp(Math.floor(1.5 + grain * 3 + (bayerAt(ix, iy) - .5) * 1.2), 0, 3)];
}

export function bake() {
  bakeGround(floorColor);
  finishBake();
}
