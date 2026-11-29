// The park, the chill-mode scene (see ../scene.js). A stub for now: flat dry ground and its bounds, with no art. The
// fences, trees, shrubs, road and houses are still to be drawn; the bounds below are placeholders to tune with them.
import { bayerAt, clamp, hash, noise, rgb } from '../../engine.js';
import { BACKSTOP, BATTER, BOWLER, EDGE_Y, PITCH_Y, STUMPS_X, STUMPS_Z } from '../constants.js';
import { bakeGround, finishBake } from './common.js';

/* the fences, on the batter's three sides that are closed (see the spec: "straight" is behind the bowler, x = FAR;
   "right" is the screen's upper right, y = RIGHT; "back" is behind the batter, x = BACK). The side nearest the
   camera is open: the grass fades into the white page past EDGE_Y */
const FAR = -12.6, RIGHT = -7.6, BACK = 12.2, FENCE_H = 1.2;
const GRASS_DRY = [[176, 164, 104], [184, 172, 110], [192, 180, 116], [200, 188, 122]];

function groundColor(x, y, ix, iy) {
  if (x < FAR || y < RIGHT || x > BACK) return 0;
  // the open near side dissolves into the white page with a ragged, dithered edge, as the lane's does
  const out = y - EDGE_Y + (noise(x * 1.1, y * 1.1) - .5) * 1.3, fine = hash(ix, iy);
  if (out > .9 || out > -.5 && fine < (out + .5) / 1.4) return 0;
  const t = .5 + (noise(x * .35, y * .35) - .5) * .5 + (fine - .5) * .14;
  return rgb(...GRASS_DRY[clamp(Math.floor(t * 4 + (bayerAt(ix, iy) - .5) * .5), 0, 3)]);
}
function bake() {
  bakeGround(groundColor);
  finishBake();
}

export const PARK = {
  id: 'park',
  bake,
  bounds: {
    walls: [
      { axis: 'x', at: FAR, facing: 1, top: () => FENCE_H },
      { axis: 'y', at: RIGHT, facing: 1, top: () => FENCE_H },
      { axis: 'x', at: BACK, facing: -1, top: () => FENCE_H },
    ],
    boundary: { x: Infinity, y: Infinity },   // no chalk: there is no score in chill mode
    edge: { x: Infinity, y: EDGE_Y },
  },
  // the stack of bricks the batter defends (as the lane's), and an unseen backstop where the lane's drum stands
  props: [
    { x: BACKSTOP.x, y: BACKSTOP.y, r: BACKSTOP.r, h: BACKSTOP.h, bounce: .3 },
    { x0: STUMPS_X - .16, y0: PITCH_Y - .32, x1: STUMPS_X + .16, y1: PITCH_Y + .32, h: STUMPS_Z, bounce: .25 },
  ],
  spots: { batter: BATTER, bowler: BOWLER, stumps: { x: STUMPS_X, y: PITCH_Y }, backstop: BACKSTOP },
  spectators: [],
};
