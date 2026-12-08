// The player's turn: a kick is three presses of the same button, aim, power and strike, and this is what each press
// does. Pure (no DOM, no engine), so it runs in Node; input.js maps keys, the mouse and touch onto it, and the test
// controls in main.js call it directly.
//
// The stage is read from the game state every time, never from a timer:
//   'aim'     the aim turns along the wall (steer, setAim), an arrow on the floor at the ball showing it; a press locks it
//   'power'   the bar fills and empties (meters.js); a press locks the power
//   'strike'  the marker sweeps across the ball; a press locks where the boot meets it, and the kick is on
//   'kick'    the taker is settling or running up, or the ball is in the air or loose: no aim or meter. Once the
//             ball is loose (clockOf's phase 'loose'), a press skips to the end of the kick.
//   'walk'    the kick is done and the taker walks back to the top of his run-up, or to the next spot (S.walking).
//             The last kick's ball stays where it finished until he gets there; then a fresh ball is on the spot and
//             'aim' begins. A press hurries him (quicker steps, never a jump)
//   'start', 'result'   a session's start card or result card is up (session.js): a press on the start card is Play;
//             the result card takes only its own Play again button
// One press does one thing: the skip ends the kick and stops there, a press on the walk only hurries, and Play only
// starts the session, so none of them is ever also an aim lock.
import { inKickArea } from './geometry.js';
import { AIM_SPEED, clampAim, powerAt, strikeAt } from './meters.js';
import { startKick } from './state.js';
import { clockOf } from './update.js';
import { endStance, HURRY, settled, stanceAt, walkerAt, walkTo } from './walker.js';
import { afterKick, newSession, scoreKick } from './session.js';

// a fresh turn, aiming at aim along the wall
export const newTurn = (aim = 0) => ({ stage: 'aim', aim, t0: 0, power: null, strike: null });

// is the kick S is showing still going (the run-up, the flight, the ball loose)?
const kickOn = S => !!S.kick && clockOf(S).phase !== 'done';
export function stageOf(S) {
  const ss = S.session;
  if (ss && ss.stage !== 'play') return ss.stage;
  if (S.pending || kickOn(S)) return 'kick';
  if (S.walking) return 'walk';
  return S.turn.stage;
}
// the meter's reading now, for the stage it is in (0 to 1 for power, -1 to 1 for strike), or null
export function meterOf(S) {
  const T = S.turn, st = stageOf(S);
  return st === 'power' ? powerAt(S.time - T.t0) : st === 'strike' ? strikeAt(S.time - T.t0) : null;
}

// the end of the kick now: the ball's last place is kept as if it had played out (its mark stays on the wall), and
// the taker stands where his follow-through finished, ready to walk back for the next one
function finish(S) {
  const k = S.kick;
  k.over = true;
  handOver(S);
}
// from the kick's taker to the walker: he stands as the kick left him, and walks back (or on to the next spot: the
// session moves on here, session.js afterKick). The kick's own pose carries on from where it
// was (s, seconds into the run-up) and blends into the walker's (walkerBody), so a skip mid follow-through doesn't
// snap him to his standing pose
function handOver(S) {
  const k = S.kick;
  if (!k || k.handed) return;
  k.handed = true;
  S.walk = walkerAt(endStance(k.launch.spot, k.aim), S.time);
  S.walk.from = { spot: k.launch.spot, aim: k.aim, strike: k.strike, s: clockOf(S).s, t0: S.time };
  S.walking = afterKick(S) !== 'result';
}

/* a press of the one button. Returns what it did: 'play' | 'skip' | 'hurry' | 'aim' | 'power' | 'strike', or null
   (nothing to do now: the taker settling or running up, the ball in the air, the result card up) */
export function press(S) {
  const st = stageOf(S);
  if (st === 'start') { newSession(S); return 'play'; }
  if (st === 'result') return null;
  if (st === 'walk') {
    if (S.walk.pace === HURRY) return null;
    S.walk.pace = HURRY;
    return 'hurry';
  }
  if (S.pending) return null;
  if (kickOn(S)) {
    if (clockOf(S).phase !== 'loose') return null;
    finish(S);
    return 'skip';
  }
  const T = S.turn;
  if (T.stage === 'aim') {
    T.stage = 'power'; T.t0 = S.time;
    return 'aim';
  }
  if (T.stage === 'power') {
    T.power = powerAt(S.time - T.t0);
    T.stage = 'strike'; T.t0 = S.time;
    return 'power';
  }
  T.strike = strikeAt(S.time - T.t0);
  // the run-up starts once he stands still at its top (playOn); the next turn keeps the aim
  S.pending = { spot: S.spot, aim: T.aim, power: T.power, strike: T.strike };
  S.lastTurn = { ...T };
  S.turn = newTurn(T.aim);
  return 'strike';
}
// one step back before the kick: strike to power (the bar starts again), power to aim. Returns the stage it went
// back to, or null
export function back(S) {
  const st = stageOf(S), T = S.turn;
  if (st === 'strike') { T.stage = 'power'; T.t0 = S.time; T.power = null; return 'power'; }
  if (st === 'power') { T.stage = 'aim'; return 'aim'; }
  return null;
}
// aim at y along the wall (aim stage only). Returns whether it took
export function setAim(S, y) {
  if (stageOf(S) !== 'aim') return false;
  S.turn.aim = clampAim(y);
  return true;
}
// for scripts and stories only (the session picks the spots in play): another spot to kick from, { x, y } inside
// geometry.js's KICK_AREA (aim stage only), aiming at the middle again. The taker walks there. Returns whether it took
export function setSpot(S, spot) {
  if (stageOf(S) !== 'aim' || !spot || !Number.isFinite(spot.x) || !Number.isFinite(spot.y) || !inKickArea(spot)) return false;
  S.spot = { x: spot.x, y: spot.y };
  S.turn.aim = 0;
  S.walking = true;
  return true;
}

/* move the turn on after the clock has gone on by dt: a held aim key moves the aim along the wall (S.steer: -1, 0 or 1, towards
   -y or +y along the wall); a kick that has played out hands the taker to the walker; between kicks he steps to the
   top of the run-up for the aim; once he stands there after a kick the walk is over (the last ball is cleared away,
   a fresh one is on the spot); and a locked kick starts once he stands there */
export function playOn(S, dt) {
  if (S.steer && stageOf(S) === 'aim') S.turn.aim = clampAim(S.turn.aim + S.steer * AIM_SPEED * dt);
  // the kick counts (and its callout shows) as soon as its outcome is known: the ball has hit something or landed
  if (S.kick && !S.kick.scored) scoreKick(S);
  if (S.kick && !S.kick.handed && clockOf(S).phase === 'done') handOver(S);
  if (kickOn(S) || !S.walk) return;
  const spot = S.pending ? S.pending.spot : S.spot, stance = stanceAt(spot, S.pending ? S.pending.aim : S.turn.aim);
  walkTo(S.walk, stance, S.time);
  if (S.walking && settled(S.walk, stance)) {
    S.walking = false;
    S.walk.pace = 1;
    if (S.kick) { S.kick.cleared = true; S.kick.clearedAt = S.time; }
  }
  if (S.pending && settled(S.walk, stance)) {
    startKick(S, S.pending);
    S.pending = null;
  }
}
