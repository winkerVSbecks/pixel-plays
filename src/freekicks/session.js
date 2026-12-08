// A session of Veranda Freekicks: ten kicks, each from its own spot picked at random in geometry.js's KICK_AREA when
// the session starts (from the seeded sequence, rng.js, so a seeded session repeats exactly), a running total, a callout after each kick, and a result card with the best kept in the browser.
// Pure (no DOM, no engine): it runs in Node. hud.js shows it; turn.js calls afterKick when a kick hands the taker back.
//
// S.session = { stage, kicks, callout, firsts, best, newBest }
//   stage    'start' (the start card), 'play', or 'result' (the result card)
//   spots    the ten spots, { x, y } on the floor, in the order they are kicked from
//   kicks    each kick taken so far: { spot, points, goal, bonus, topBins, how, obstacle, said }
//   callout  what the last kick did, for the callout: { n, points, goal, bonus, said, extra, at }, or null (at: the
//            game time it was counted)
//   firsts   the callouts' second lines already shown this session (each shows the first time only)
//   best     the best total so far (from the browser), and newBest: the session just finished beat it
//   endedAt  the game time the last kick handed the taker back (stage 'result')
import { GOAL, KICK_AREA } from './geometry.js';
import { rng } from './rng.js';
import { score } from './score.js';
import { clockOf } from './update.js';
import { newTurn } from './turn.js';

export const KICKS = 10;
export const MAX_TOTAL = KICKS * 100;

/* n spots picked at random in KICK_AREA, each from the next numbers of random(): every spot at least NEXT_APART from
   the one before it, so the taker always has a walk and the new spot shows, and at least APART from every earlier one
   (more than a ball's width), so no two kicks in a session start from the same place. Each spot tries up to TRIES
   points and keeps the first far enough off (or, failing that, the one furthest off: never needed in 3,000 seeded
   sessions, session.test.js) */
export const NEXT_APART = 1.5, APART = .9, TRIES = 400;
export function pickSpots(n = KICKS, random = () => rng()) {
  const { x0, x1, y0, y1 } = KICK_AREA, out = [];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  for (let i = 0; i < n; i++) {
    let best = null, bestFit = -Infinity;
    for (let t = 0; t < TRIES; t++) {
      const p = { x: x0 + (x1 - x0) * random(), y: y0 + (y1 - y0) * random() };
      const last = out.at(-1), all = Math.min(Infinity, ...out.map(q => dist(p, q)));
      const fit = Math.min(last ? dist(p, last) / NEXT_APART : Infinity, all / APART);
      if (fit > bestFit) { best = p; bestFit = fit; }
      if (fit >= 1) break;
    }
    out.push(best);
  }
  return out;
}

// a session before Play: the start card. best is the saved best (or 0)
export const makeSession = (best = 0) => ({ stage: 'start', kicks: [], callout: null, firsts: [], best, newBest: false });

/* start a new session on S: its ten spots picked, the wall's marks rubbed off, no ball in play, the turn back at aim
   on the first spot, and the taker walking there from wherever he stands (a fresh ball waits on the spot) */
export function newSession(S) {
  const best = S.session ? S.session.best : 0;
  S.session = { ...makeSession(best), stage: 'play', spots: pickSpots() };
  // the last session's last ball, still out where it stopped (draw.js ballsOf fades it out as the fresh one is placed)
  S.leaving = S.kick ? { kick: S.kick, at: S.time } : null;
  S.kick = null;
  S.marks.length = 0;
  S.pending = null;
  S.spot = S.session.spots[0];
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
  const entry = { spot: { ...(k.spot ?? S.spot) }, points: sc.points, goal: sc.goal, bonus: sc.bonus,
    topBins: sc.topBins, how: k.launch.end.how, obstacle: k.launch.end.obstacle?.name ?? null, said: c.said };
  ss.kicks.push(entry);
  ss.callout = { n: ss.kicks.length, points: c.points, goal: c.goal, bonus: c.bonus, said: c.said, extra: c.extra, at: S.time };
  return entry;
}

/* the kick has handed the taker back (it played out or was skipped): count it if it wasn't yet, then either the
   session is over (the result card; returns 'result') or the taker walks to the next kick's spot (returns 'walk'),
   where he starts aiming at the middle again */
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
  S.spot = ss.spots[ss.kicks.length];
  S.turn.aim = 0;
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
