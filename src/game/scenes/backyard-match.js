// A scored match in the Backyard, by classic Aussie backyard rules: its field placings, its chase targets and its
// house rules (see ../location.js, which hands them to the match). The backyard itself is in ./backyard.js.
import { BALL_R, BATTER, HAND, STUMPS_X } from '../constants.js';
import { HOIST } from './backyard.js';

/* ---------- field placings ----------
   The same five fielders as the Compound (the bowler is the sixth), in backyard versions of its four placings, one
   per over in a shuffled order. The backyard is the Compound's shape, with Colorbond fences where the house fronts
   stand and the back of the house behind the batter. A fence or the house is only 4, on the full or not, and over the
   fence on the full is out, so nobody needs to stand back on the fences: the field stays round the bat, where it cuts
   off the hits along the ground and takes the catches. The one six is the Hills Hoist on the full, out on the line
   of a lofted drive (between N and NW, 7.5 from the batter), so two placings stand a fielder in front of it, on its
   line. Spots are [direction, distance] from the batter as in constants.js (the direction an index into DIRS), or a
   point. Every spot stands inside the fences and clear of the Hills Hoist (stand), and out of the batter's view
   (match.js nudges any that is not; the stories assert there is none). The spots stay put on the screen for either
   HAND, so their names do not: byHand(right, left) names a spot for the batter in HAND, as in constants.js */
const byHand = (right, left) => HAND === 'right' ? right : left;
const spot = (name, k, r) => {
  const a = (225 + 45 * k) * Math.PI / 180;
  return { name, x: +(BATTER.x + Math.cos(a) * r).toFixed(2), y: +(BATTER.y + Math.sin(a) * r).toFixed(2) };
};
// the open corner straight down the screen, and fine on the glance's line beyond the bin, as the Compound's
const CORNER = { name: 'deep corner', x: 11.05, y: 5.3 };
const FINE = { name: 'fine', x: 11.1, y: -2 };
const FIELDS = {
  // round the bat: N to E covered from between the lines, the glance, SW and W
  ring: [spot(byHand('cover point', 'midwicket'), .5, 4.5), spot(byHand('backward point', 'backward square'), 1.5, 4.5), { ...FINE }, spot(byHand('square leg', 'point'), 5, 6), spot(byHand('deep midwicket', 'deep cover'), 6, 6.5)],
  // N, NE and E packed, with one in front of the Hills Hoist on the drive's line; the corner and deep W
  [byHand('off', 'leg')]: [spot(byHand('mid-off', 'mid-on'), -.25, 4.6), spot(byHand('cover', 'midwicket'), .6, 4.5), spot(byHand('backward point', 'backward square'), 1.6, 4.4), { ...CORNER }, spot(byHand('deep midwicket', 'deep cover'), 6.3, 6.75)],
  // S, SW and W packed, with NE and E guarded from a little deeper
  [byHand('leg', 'off')]: [{ ...CORNER }, spot(byHand('square leg', 'point'), 4.85, 6.1), spot(byHand('deep midwicket', 'deep cover'), 6, 7), spot(byHand('point', 'square leg'), 1, 4.5), spot(byHand('deep backward point', 'deep backward square'), 2, 6)],
  // a step back all round: by the side fence beyond the Hills Hoist, long down the yard, the corner, the glance and SW
  deep: [spot(byHand('deep cover', 'deep midwicket'), .4, 6.6), spot(byHand('long-on', 'long-off'), 6.8, 14.8), { ...CORNER }, { ...FINE }, spot(byHand('deep square leg', 'deep point'), 5.4, 6.8)],
};
// where a fielder may stand: clear of the Hills Hoist's lines by a stride (match.js keeps every spot inside the fences)
export const clearOfHoist = (x, y) => Math.hypot(x - HOIST.x, y - HOIST.y) > HOIST.r + .5;

/* ---------- targets ----------
   The range each level's chase target is drawn from in the Backyard, tuned by simulation (scripts/tune-targets.js,
   `npm run tune`) so the same bots win about as often here as in the Compound at each level. Each range is 35 wide,
   as the Compound's, placed to fit the bots' win-rate curves here (--curve backyard N) to the Compound's table. The
   backyard rewards timing a little more than the Compound (the Hoist's six favours a clean lofted drive; a fence on
   the full is only 4 and an edge behind is out), so the sharp bot does a few points better here and the loose one a
   few worse, and no range can match all three: these split the difference. From 3 stars the ranges sit a little
   below the Compound's 60 to 95. Win % with 2,000 matches per cell (bots do not use the timing cue, so 3 and 4
   stars play the same for them):
     stars  target   sharp: Compound / Backyard   average        loose
     1      51-86    66.8 / 71.4                  37.1 / 35.8    19.5 / 14.4
     2      60-95    51.1 / 55.6                  20.7 / 19.1     6.7 /  4.5
     3, 4   57-92    22.6 / 24.4                   9.0 /  6.5     1.2 /  0.8
     5      57-92    21.4 / 20.8                   7.4 /  4.3     1.0 /  0.7 */
const TARGETS = [[51, 86], [60, 95], [57, 92], [57, 92], [57, 92]];
export const target = level => TARGETS[level.stars - 1];

/* ---------- house rules ----------
   How the backyard scores the first thing a hit ball reaches (ball.js's event e):
   - a fence or the back wall of the house ('wall', wall 'fence' or 'house'): 4, after a bounce or on the full;
   - over a fence on the full ('over', wall 'fence'): lost in the neighbour's yard, and out. Over the house, onto its
     roof, the same. One that bounced first and still cleared a fence is 4;
   - past the edge of the lawn on an open side ('chalk', the scene's matchBoundary): 4 after a bounce, 6 on the full,
     as the Compound's chalk;
   - a ground shot is worth 4 at most, whatever it reaches.
   Each outcome carries its words for the status line (say). The Hills Hoist and the automatic keeper are watch's */
export function rules(e, b) {
  const capped = b.shotType === 'ground', full = !e.touched && !capped;
  if (e.how === 'chalk') return { runs: full ? 6 : 4, out: false, how: 'chalk', say: full ? 'six, off the lawn' : 'four, off the lawn' };
  if (e.how === 'over' && full) return e.wall === 'house'
    ? { runs: 0, out: true, how: 'over the house', say: 'onto the roof, out' }
    : { runs: 0, out: true, how: 'over the fence', say: 'over the fence, out' };
  const into = e.wall === 'house' ? 'off the house' : e.how === 'over' ? 'over the fence' : 'off the fence';
  return { runs: 4, out: false, how: 'wall', say: 'four, ' + into };
}

/* what the backyard watches for on every step of a hit ball, before anything else can end it (fielding.js stepLive).
   It returns an outcome to end the ball now, or null to play on:
   - the automatic keeper: an edge that gets behind the stumps (past their line, or off the house wall at the
     batter's back) is out, caught by the automatic keeper, bounced or not: there is no one behind the stumps to
     field it;
   - the Hills Hoist on the full (its pole, the lines from below, or landing on the lines from above): 6, or 4 for a
     ground shot. After a bounce it plays on: the ball comes back off it, and having touched it can no longer be caught.
   (A prop with a bounce raises no event, so the Hoist is seen as b.propHit, a new one on each knock, and a landing on
   it as the first bounce, up at the lines' height inside their reach.) d.full keeps whether the ball was still on the
   full before this step */
const LINE_TOP = HOIST.z - .4;
export function watch(b, d) {
  const full = d.full ?? !b.grounded;
  d.full = !b.touched && !b.grounded;
  if (d.edge && (b.x > STUMPS_X || b.event && b.event.wall === 'house')) return { runs: 0, out: true, how: 'keeper', say: 'caught by the automatic keeper' };
  const knock = b.propHit && b.propHit !== d.hoistSeen && b.propHit.prop.id === 'hoist' ? b.propHit : null;
  if (knock) d.hoistSeen = knock;
  const landed = full && b.touched && b.z > LINE_TOP && Math.hypot(b.x - HOIST.x, b.y - HOIST.y) < HOIST.r + BALL_R;
  if (full && (knock || landed)) {
    const capped = b.shotType === 'ground';
    return { runs: capped ? 4 : 6, out: false, how: 'hoist', say: capped ? 'four, off the Hills Hoist' : 'six, off the Hills Hoist' };
  }
  return null;
}

export const BACKYARD_MATCH = { fields: { FIELDS, FIELD_NAMES: Object.keys(FIELDS), stand: clearOfHoist }, target, rules, watch };
