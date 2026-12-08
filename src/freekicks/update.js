// Moving Veranda Freekicks on: the clock, and where the kick playing has got to.
import { planEnd } from './ball.js';
import { STRIKE } from './state.js';

// how long the taker stands watching after the ball has stopped, before the kick counts as done
export const SETTLE = .6;

export function update(S, dt) {
  S.time += dt;
}

/* where the kick is at: { s, tb, phase }. s: seconds since the run-up started; tb: seconds since the strike.
   phase: 'waiting' (no kick yet), 'runup', 'flight' (until it hits something, lands or clears a wall), 'loose'
   (bouncing and rolling), then 'done' once it has rested or gone and SETTLE has passed, or it was skipped (over) */
export function clockOf(S) {
  const k = S.kick;
  if (!k) return { s: 0, tb: -STRIKE, phase: 'waiting' };
  const s = S.time - k.t0, tb = s - STRIKE;
  const phase = k.over ? 'done' : tb < 0 ? 'runup' : tb < k.plan.t0 ? 'flight' : tb < planEnd(k.plan) + SETTLE ? 'loose' : 'done';
  return { s, tb, phase };
}
