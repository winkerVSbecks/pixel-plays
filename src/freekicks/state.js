// Veranda Freekicks' game state, one object shared by update.js, draw.js and the test controls in main.js.
//   time    the game clock, in seconds
//   frozen  the frame loop leaves the clock alone (tests and stories step it by hand)
//   paused  a popup is open or the tab is hidden
//   spot    the spot the taker waits at when no kick is playing, { x, y } on the floor (session.js picks one a kick)
//   kick    the kick playing, or the last one played, or null: see startKick()
//   marks   chalk-dust marks left on the wall by earlier kicks: { y, z } (the current kick's comes from its plan)
//   turn    the player's turn between kicks, aim, power, strike (turn.js); lastTurn, the one that made the kick
//   walk    where the taker stands and steps between kicks (walker.js)
//   pending a locked kick waiting for the taker to stand still at the top of his run-up, or null
//   steer   an aim key held: -1, 0 or 1 (towards -y or +y along the wall)
//   walking the taker is walking back after a kick, or on to the next spot; the last ball stays until he is there
//   session the ten-kick session (session.js), or null outside one (the stories and some tests)
import { launch } from './kick.js';
import { planBall } from './ball.js';
import { HOME } from './geometry.js';
import { stanceAt, walkerAt } from './walker.js';

export const F = {
  time: 0, frozen: false, paused: false, spot: HOME, kick: null, marks: [],
  turn: { stage: 'aim', aim: 0, t0: 0, power: null, strike: null }, lastTurn: null,
  walk: walkerAt(stanceAt(HOME, 0)), pending: null, steer: 0, walking: false, session: null, leaving: null,
};

// the kick's timeline, in seconds from the start of the run-up: the taker's boot meets the ball at STRIKE
export const STRIKE = .8;
// how many dust marks the wall keeps; older ones are rubbed off by newer
export const MAX_MARKS = 8;

/* a kick, from the moment the taker starts his run-up (t0, on the game clock):
   { t0, spot, aim, power, strike, launch, plan } (spot: { x, y }, where the ball is kicked from)
   launch is kick.js's flight; plan is ball.js's whole path, the flight and everything after it. turn.js adds over
   (skipped to its end) and handed (the taker handed back to the walker) */
export function makeKick({ spot = HOME, aim = 0, power = .5, strike = 0 } = {}, t0 = 0) {
  const k = launch({ spot, aim, power, strike });
  return { t0, spot, aim: k.aim, power: k.power, strike: k.strike, launch: k, plan: planBall(k) };
}
// has kick k's ball hit the wall yet (or been skipped to its end)?
export const marked = (k, time) => !!k.plan.mark && (k.over || time - k.t0 - STRIKE >= k.plan.mark.t);
// start a kick now, from params.spot or else the spot the taker waits at. The last kick's wall mark stays on the
// wall, if it got that far
export function startKick(S, params) {
  const spot = params.spot ?? S.spot;
  const last = S.kick;
  if (last && marked(last, S.time)) {
    S.marks.push(last.plan.mark);
    if (S.marks.length > MAX_MARKS) S.marks.shift();
  }
  S.kick = makeKick({ ...params, spot }, S.time);
  S.spot = spot;
  return S.kick;
}
// back to before any kick: no ball in play, the wall's marks rubbed off, the taker waiting at his spot (S.spot)
export function resetKick(S) {
  S.kick = null;
  S.marks.length = 0;
}
