// The start and the end of every scene's bake (see ../scene.js): the ground, then the shadow passes and the copy
// into the background buffers. A scene's bake() calls bakeGround, draws its art, then calls finishBake.
import {
  applyShadows, bakedPix, bakedZ, bakeOcclusion, COS, flushShadows, ground, groundZ, growGrass, H, pendingShadows,
  pix, R2, rgb, shadowMask, staticShadow, unproject, W, zb,
} from '../../engine.js';

/* the ground: colorAt(x, y, ix, iy, i) gives the colour of the ground at world (x, y), seen at canvas pixel (ix, iy)
   = index i, or 0 where there is none (the white page shows). It may mark kinds[i] = KIND_GRASS for grass tufts */
export function bakeGround(colorAt) {
  zb.fill(-1e9);
  pix.fill(rgb(255, 255, 255));
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix;
    const c = colorAt(g.x, g.y, ix, iy, i);
    if (!c) continue;
    pix[i] = c; ground[i] = 1;
    zb[i] = (g.x + g.y) / R2 * COS;
  }
  growGrass();
  groundZ.set(zb);
}
// the shadows the art casts, the ground's ambient occlusion, then the frame every draw() starts from
export function finishBake() {
  pendingShadows.length = 0;
  flushShadows();
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);

  bakedPix.set(pix);
  bakedZ.set(zb);
}
