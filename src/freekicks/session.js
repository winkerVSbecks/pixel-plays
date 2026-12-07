// A session of Veranda Freekicks: ten kicks, two from each spot in SPOTS order (the nearest and most central first,
// the widest last), a running total, a callout after each kick, and a result card with the best kept in the browser.
// Pure (no DOM, no engine): it runs in Node. hud.js shows it; turn.js calls afterKick when a kick hands the taker back.
//
// S.session = { stage, kicks, callout, firsts, best, newBest }
//   stage    'start' (the start card), 'play', or 'result' (the result card)
//   kicks    each kick taken so far: { spot, points, goal, bonus, topBins, how, obstacle, said }
//   callout  what the last kick did, for the callout: { n, points, goal, bonus, said, extra, at }, or null (at: the
//            game time it was counted)
//   firsts   the callouts' second lines already shown this session (each shows the first time only)
//   best     the best total so far (from the browser), and newBest: the session just finished beat it
//   endedAt  the game time the last kick handed the taker back (stage 'result')
import { SPOTS, GOAL } from './geometry.js';
import { score } from './score.js';
import { clockOf } from './update.js';
import { newTurn } from './turn.js';

export const KICKS = 10, PER_SPOT = KICKS / SPOTS.length;
export const MAX_TOTAL = KICKS * 100;
// the spot for kick i (0 to 9): two from each, in SPOTS order
export const spotOf = i => Math.min(SPOTS.length - 1, Math.floor(i / PER_SPOT));

// a session before Play: the start card. best is the saved best (or 0)
export const makeSession = (best = 0) => ({ stage: 'start', kicks: [], callout: null, firsts: [], best, newBest: false });

/* start a new session on S: the wall's marks rubbed off, no ball in play, the turn back at aim on the first spot, and
   the taker walking there from wherever he stands (a fresh ball waits on the spot) */
export function newSession(S) {
  const best = S.session ? S.session.best : 0;
  S.session = { ...makeSession(best), stage: 'play' };
  // the last session's last ball, still out where it stopped (draw.js ballsOf fades it out as the fresh one is placed)
  S.leaving = S.kick ? { kick: S.kick, at: S.time } : null;
  S.kick = null;
  S.marks.length = 0;
  S.pending = null;
  S.spot = spotOf(0);
  S.turn = newTurn(0);
  S.lastTurn = null;
  S.walking = true;
  return S.session;
}

/* what a kick did, in a word or two, and its second line the first time only (a ball over the wall goes to the
   neighbours). The points come first for a goal */
export const FIRST_LINES = { over: 'gone to the neighbours' };
/* every solid thing a kick can end on (kick.js's IN_THE_WAY: geometry.js OBSTACLES, POSTS, GATES and CANOPY_BOX), by
   name, as the callout says it: "off the …". A name not here is just BLOCKED */
export const BLOCKERS = {
  scooter: 'scooter', bike: 'bike', bucket: 'bucket', charpai: 'charpai',
  parapet: 'front wall', planter: 'planter', gatepost: 'gatepost', gate: 'gate', canopy: 'canopy',
};
export const BLOCKED = 'blocked';
export function calloutOf(launch, sc, firsts = []) {
  const { end } = launch;
  let said;
  if (sc.onTarget) said = sc.topBins ? 'top bins' : '';
  else if (launch.shank) said = 'shanked';
  else if (end.how === 'obstacle') said = Object.hasOwn(BLOCKERS, end.obstacle?.name) ? 'off the ' + BLOCKERS[end.obstacle.name] : BLOCKED;
  else if (end.how === 'over') said = 'over the wall';
  else if (end.how === 'short') said = 'short';
  else if (end.how === 'wall' && end.at.z > GOAL.bar && end.at.y >= GOAL.left && end.at.y <= GOAL.right) said = 'over the bar';
  else said = 'wide';
  const key = sc.onTarget ? null : end.how;
  const extra = key && FIRST_LINES[key] && !firsts.includes(key) ? FIRST_LINES[key] : '';
  return { points: sc.points, goal: sc.goal, bonus: sc.bonus, said, extra, key };
}

// the total so far
export const totalOf = session => session.kicks.reduce((t, k) => t + k.points, 0);

/* count kick k (S.kick) once its outcome is known: the ball has hit something, landed or cleared the wall (its phase
   is 'loose' or 'done'). Returns the entry, or null if it isn't known yet or already counted */
export function scoreKick(S) {
  const k = S.kick, ss = S.session;
  if (!ss || ss.stage !== 'play' || !k || k.scored || k.unscored) return null;
  const phase = clockOf(S).phase;
  if (phase !== 'loose' && phase !== 'done') return null;
  k.scored = true;
  const sc = score(k.launch), c = calloutOf(k.launch, sc, ss.firsts);
  if (c.extra) ss.firsts.push(c.key);
  const entry = { spot: typeof k.spot === 'number' ? k.spot : S.spot, points: sc.points, goal: sc.goal, bonus: sc.bonus,
    topBins: sc.topBins, how: k.launch.end.how, obstacle: k.launch.end.obstacle?.name ?? null, said: c.said };
  ss.kicks.push(entry);
  ss.callout = { n: ss.kicks.length, points: c.points, goal: c.goal, bonus: c.bonus, said: c.said, extra: c.extra, at: S.time };
  return entry;
}

/* the kick has handed the taker back (it played out or was skipped): count it if it wasn't yet, then either the
   session is over (the result card; returns 'result') or the taker walks to the next kick's spot (returns 'walk').
   A new spot starts aiming at the middle; the second kick from a spot keeps the aim */
export function afterKick(S) {
  const ss = S.session;
  if (!ss || ss.stage !== 'play') return null;
  scoreKick(S);
  if (ss.kicks.length >= KICKS) {
    ss.stage = 'result';
    ss.endedAt = S.time;
    const total = totalOf(ss);
    ss.newBest = total > ss.best;
    if (ss.newBest) ss.best = total;
    return 'result';
  }
  const next = spotOf(ss.kicks.length);
  if (next !== S.spot) { S.spot = next; S.turn.aim = 0; }
  return 'walk';
}

/* the result card waits until the last kick's callout has been up CALLOUT_HOLD seconds (a skip can end the session
   the moment the ball is loose), and takes Play again only once it has been up AGAIN_AFTER seconds more, so a late
   press meant for the kick cannot dismiss it. Game seconds: the wait stops while a popup is open or the page hidden */
export const CALLOUT_HOLD = 1.5, AGAIN_AFTER = .5;
export function cardAt(ss) {
  if (!ss || ss.stage !== 'result') return Infinity;
  return Math.max(ss.endedAt ?? -Infinity, (ss.callout?.at ?? -Infinity) + CALLOUT_HOLD);
}
// is the result card up now, and does it take Play again yet?
export const cardUp = S => S.time >= cardAt(S.session);
export const againReady = S => S.time >= cardAt(S.session) + AGAIN_AFTER;

// the kick number to show: the one being taken, or the next while he walks to it (1 to 10)
export function kickNumber(S) {
  const ss = S.session, k = S.kick;
  if (!ss) return 1;
  const n = k && k.scored && !k.handed ? ss.kicks.length : ss.kicks.length + 1;
  return Math.max(1, Math.min(KICKS, n));
}

/* the result card's verdict, by total out of 1000: short and dry, and true of any session with that total. A kick
   scores 100 at most, so a total of n hundred or more means at least n goals: that is all a band claims */
export const VERDICTS = [
  [800, 'Eight or more in. Time to chalk a smaller goal.'],
  [600, 'Six or more in. Proper freekicks.'],
  [400, 'Four or more in. Not bad at all.'],
  [200, 'Two or more in. Keep at it.'],
  [1, 'On the board, just.'],
  [0, 'No goals. The wall wins this one.'],
];
export const verdictOf = total => VERDICTS.find(([from]) => total >= from)[1];

/* the best total, kept in the browser. A blocked or private store keeps nothing and never gets in the way */
export const BEST_KEY = 'veranda-freekicks.best';
export function loadBest(store = globalThis.localStorage) {
  try { const v = Number(store?.getItem(BEST_KEY)); return Number.isFinite(v) && v > 0 ? Math.round(v) : 0; } catch { return 0; }
}
export function saveBest(best, store = globalThis.localStorage) {
  try { store?.setItem(BEST_KEY, String(best)); } catch { /* not kept */ }
}
