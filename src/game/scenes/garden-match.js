// A scored match in the Garden: its field placings, its chase targets and its house rules (see ../location.js, which
// hands them to the match). The garden itself is in ./garden.js.
import { BACKSTOP, CONTACT_X, HAND, PITCH_Y } from '../constants.js';
import { BEDS, END, inBed, NEAR, PATIO_X, SIGN } from './garden.js';

/* ---------- field placings ----------
   Four fielders (the bowler is the fifth), one fewer than the Compound's five, so the narrow lawn does not look packed
   (match.js fields as many as a placing has spots). One is a wicketkeeper in every placing: he is first in each, so
   the same man keeps all match, standing behind the stumps a little back and to the net side, past the water butt
   and out of the batter's view, and takes an edge or a nick behind on the full like any fielder. The other three
   change with the placing, one per over in a shuffled order, and stand well apart (5 or more from each other and from
   the keeper), up and down the long lawn. The lawn is long and narrow: the side hedges are only about 2 (on the net
   side) and 4 (on the low hedge's side) from the batter, so a square hit reaches them in a moment and a fielder there
   can only cut it off on its way. Lofted over a side hedge is out, so the field leaves the sides to the hedges and
   stands down the long lawn, where a lofted straight hit that does not clear the end hedge comes down. Spots are
   points on the lawn, off the flower borders, clear of the sign and the raised beds, and out of the batter's view
   (match.js nudges any that is not; the stories assert there is none). The spots stay put on the screen for either
   HAND, so their names do not: byHand(right, left) names a spot for the batter in HAND, as in constants.js */
const byHand = (right, left) => HAND === 'right' ? right : left;
const at = (name, x, y) => ({ name, x, y });
// the right of the lawn (the net side, -y) is the off side for a right-hander, the leg side for a left-hander
const KEEPER = at('keeper', 11.2, -1.9);
const FIELDS = {
  // one each: square on the net side, wide of the bowler on the hedge side, and long down the lawn
  ring: [{ ...KEEPER }, at(byHand('cover', 'midwicket'), 4.4, -2.4), at(byHand('mid-on', 'mid-off'), 1.6, 2.9), at(byHand('long-on', 'long-off'), -9.2, 1.9)],
  // the net side: on the line of the squarer aim and of the drive (see shots below), and long
  [byHand('off', 'leg')]: [{ ...KEEPER }, at(byHand('cover', 'midwicket'), 3.6, -2.6), at(byHand('deep mid-off', 'deep mid-on'), -2.5, -2.6), at(byHand('long-off', 'long-on'), -9.5, -1.5)],
  // the hedge side: wide of the bowler and deeper, and long on the net side
  [byHand('leg', 'off')]: [{ ...KEEPER }, at(byHand('midwicket', 'cover'), 1.8, 2.25), at(byHand('deep midwicket', 'deep cover'), -4, 2.6), at(byHand('long-off', 'long-on'), -9.5, -1.5)],
  // back down the long lawn: deep on either side, and long
  deep: [{ ...KEEPER }, at(byHand('deep cover', 'deep midwicket'), -1.5, -2.2), at(byHand('deep midwicket', 'deep cover'), -4.5, 2.6), at(byHand('long-off', 'long-on'), -9.5, -1.5)],
};
// where a fielder may stand: on the lawn inside the hedges, a stride off the flower borders, in front of the raised
// beds and the hutch at the far end, short of the patio, and clear of the sign and the water butt
const [LEFT_BED, RIGHT_BED] = [BEDS.find(b => b.id === 'left'), BEDS.find(b => b.id === 'right')];
export const STAND = { x0: END + 1.6, x1: PATIO_X - .5, y0: RIGHT_BED.y1 + .35, y1: Math.min(NEAR, LEFT_BED.y0) - .35 };
export const onLawn = (x, y) => x > STAND.x0 && x < STAND.x1 && y > STAND.y0 && y < STAND.y1
  && Math.hypot(x - SIGN.x, y - SIGN.y) > .6 && Math.hypot(x - BACKSTOP.x, y - BACKSTOP.y) > BACKSTOP.r + .45;

/* ---------- targets ----------
   The range each level's chase target is drawn from in the Garden, tuned by simulation (scripts/tune-targets.js, `npm
   run tune`) so the average bot wins about as often here as in the Compound at each level. They are far higher than
   the Compound's: the side hedges are so close that a ground shot past the field is an easy 4, while lofting it risks
   a side hedge (out), so the bots keep it down and score steadily, and with four fielders there are wide gaps. The
   win rate falls steeply between about 100 and 120 here, so the ranges are narrower than the Compound's; no range
   matches all three bots at 3 to 5 stars, so these match the average bot. Win %, 2000 matches each, at these ranges:
     stars  bot      Compound  Garden
     1      sharp      66.8     66.8
     1      average    37.1     36.8
     1      loose      19.5     18.1
     2      sharp      51.1     48.3
     2      average    20.7     19.7
     2      loose       6.7      7.2
     3, 4   sharp      22.6     26.1
     3, 4   average     9.0      6.6
     3, 4   loose       1.2      3.9
     5      sharp      21.4     11.8
     5      average     7.4      6.8
     5      loose       1.0      1.8 */
const TARGETS = [[99, 115], [104, 120], [105, 127], [105, 127], [107, 126]];
export const target = level => TARGETS[level.stars - 1];

/* ---------- house rules ----------
   How the garden scores the first thing a hit ball reaches (ball.js's event e), and a ball that comes to rest in a
   flower border:
   - the net or a side hedge ('wall', wall 'net' or 'hedge'): 4, after a bounce or on the full;
   - the end hedge behind the bowler, or the raised beds and the hutch in front of it: 4;
   - over the end hedge ('over', wall 'end'): 6 on the full, 4 if it had bounced first;
   - over a side hedge or the net, into a neighbour's garden: the ball is lost, and the batter is out;
   - past the patio's edge behind the batter ('chalk'): 4 after a bounce, 6 on the full, as the Compound's chalk;
   - at rest in a flower border before a fielder gets to it (rest): 2;
   - a ground shot is worth 4 at most, whatever it reaches (one that somehow climbed over a hedge counts as reaching it).
   Each outcome carries its words for the status line (say) */
export function rules(e, b) {
  const capped = b.shotType === 'ground', full = !e.touched && !capped;
  if (e.how === 'chalk') return full ? { runs: 6, out: false, how: 'patio', say: 'six, onto the patio' } : { runs: 4, out: false, how: 'patio', say: 'four, onto the patio' };
  if (e.how === 'over' && e.wall === 'end') return full ? { runs: 6, out: false, how: 'over the end hedge', say: 'six, over the end hedge' } : { runs: 4, out: false, how: 'wall', say: 'four, over the end hedge' };
  if (e.how === 'over' && !capped) return { runs: 0, out: true, how: 'over the hedge', say: e.wall === 'net' ? 'over the net, lost, out' : 'over the hedge, out' };
  return { runs: 4, out: false, how: 'wall', say: e.wall === 'net' ? 'four, into the net' : e.wall === 'hedge' ? 'four, into the hedge' : 'four, at the end' };
}
// a ball that has stopped in a flower border before anyone gathered it
export const rest = b => inBed(b.x, b.y) ? { runs: 2, out: false, how: 'flower bed', say: 'in the flower bed, 2' } : null;

/* ---------- shots ----------
   The lawn is about 20 long and under 8 wide, so the usual compass sends most aims straight into a side hedge or the
   net. Here the same 8 aims are squeezed into a narrow V round straight (../shots.js). The three front aims all run the
   length of the lawn: straight to the middle of the far end, and each drive to a far corner of the lawn, a little
   inside the flower border (DRIVE_IN) at the front of the far end (STAND.x0), measured from where the bat meets the
   ball. The batter stands nearer the net than the hedge, so the net-side drive (N) is the finer one, about 7 degrees,
   and the hedge-side drive (W) about 10. The squarer aims go 26 degrees, down the lawn at an angle rather than square
   into the net or the hedge, and the aims behind come in a little, to 125. A connecting drive (straight or either
   side) comes off the bat 25% harder, so a good one carries further down the long lawn. */
const DRIVE_IN = .5;
const corner = y => +(Math.atan2(Math.abs(y - PITCH_Y), CONTACT_X - STAND.x0) * 180 / Math.PI).toFixed(1);
const NET_DRIVE = corner(RIGHT_BED.y1 + DRIVE_IN), HEDGE_DRIVE = corner(LEFT_BED.y0 - DRIVE_IN);
// aims in DIRS order: N (the net-side drive), NE, E, SE, S, SW, W (the hedge-side drive), NW (straight)
export const SHOTS = { fan: [NET_DRIVE, 26, 125, 180, 125, 26, HEDGE_DRIVE, 0], drive: 1.25 };

export const GARDEN_MATCH = { fields: { FIELDS, FIELD_NAMES: Object.keys(FIELDS), stand: onLawn }, target, rules, rest, shots: SHOTS };
