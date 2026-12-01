// A scored match in the Park: its field placings (see ../location.js, which hands them to the match). The Compound's
// own are in constants.js.
import { BATTER, HAND } from '../constants.js';
import { BACK, FAR, RIGHT, ROPE_Y, TREES } from './park.js';

/* ---------- field placings ----------
   The same five fielders as the Compound (the bowler is the sixth), in park versions of its four placings, one per
   over in a shuffled order. The park is the Compound's shape with lower sides: green railings 1.2 high where the house
   fronts stand, a railing behind the batter where the Compound has chalk, and a boundary on the open side. A lofted hit
   that clears a railing is 6 here, not out, so the field stands deeper on the lines a lofted hit takes towards the
   railings (N, NE and E, and straight down the ground), where a hit that is not quite high enough still comes down to
   a catch, and the tree on the right (by the gate side) has a fielder beside it rather than in its shadow. Spots are
   [direction, distance] from the batter as in constants.js (the direction an index into DIRS), or a point. Every spot
   stands inside the railings and the open side's boundary, clear of the tree trunks, and out of the batter's view (match.js nudges
   any that is not; the stories and checks assert there is none) */
const byHand = (right, left) => HAND === 'right' ? right : left;
const spot = (name, k, r) => {
  const a = (225 + 45 * k) * Math.PI / 180;
  return { name, x: +(BATTER.x + Math.cos(a) * r).toFixed(2), y: +(BATTER.y + Math.sin(a) * r).toFixed(2) };
};
// the corner of the boundary and the back railing, and fine behind the bricks, a little deeper than the Compound's
// (the back railing stands further off than the Compound's chalk)
const CORNER = { name: 'deep corner', x: BACK - 1.1, y: ROPE_Y - .65 };
const FINE = { name: 'fine', x: BACK - .9, y: -2.2 };
const FIELDS = {
  // round the bat, a step deeper on the railing side than the Compound's: N to E, the glance, SW and W
  ring: [spot(byHand('cover point', 'midwicket'), .3, 5.6), spot(byHand('backward point', 'backward square'), 1.5, 5.2), { ...FINE }, spot(byHand('square leg', 'point'), 5, 6), spot(byHand('deep midwicket', 'deep cover'), 6, 6.5)],
  // N, NE and E packed, one of them back by the railing; the corner and deep W
  [byHand('off', 'leg')]: [spot(byHand('mid-off', 'mid-on'), -.1, 5.6), spot(byHand('deep cover', 'deep midwicket'), .8, 6.3), spot(byHand('backward point', 'backward square'), 1.6, 4.6), { ...CORNER }, spot(byHand('deep midwicket', 'deep cover'), 6.3, 6.75)],
  // S, SW and W packed, with NE and E guarded from deep, by the right-hand railing
  [byHand('leg', 'off')]: [{ ...CORNER }, spot(byHand('square leg', 'point'), 4.85, 6.1), spot(byHand('deep midwicket', 'deep cover'), 6, 7), spot(byHand('deep point', 'deep square leg'), 1.1, 6.2), spot(byHand('deep backward point', 'deep backward square'), 2, 6)],
  // back on the railings and the boundary: deep N, long down the ground, the corner, the glance and deep SW
  deep: [spot(byHand('deep cover', 'deep midwicket'), 0, 7), spot(byHand('long-on', 'long-off'), 6.8, 14.8), { ...CORNER }, { ...FINE }, spot(byHand('deep square leg', 'deep point'), 5.4, 6.8)],
};
// where a fielder may stand: inside the railings and the open side's boundary, and a stride clear of every tree trunk
export const STAND = { x0: FAR + .9, x1: BACK - .6, y0: RIGHT + .9, y1: ROPE_Y - .45 };
export const clearOfTrees = (x, y) => TREES.every(([tx, ty, s]) => Math.hypot(x - (tx + .1 * s), y - ty) > .34 * s + .7);

export const PARK_MATCH = { fields: { FIELDS, FIELD_NAMES: Object.keys(FIELDS), stand: clearOfTrees } };
