// The three meters a kick is played on, as pure numbers (no DOM, no engine), so they run in Node. Every speed the
// player has to time a press against is here.
import { BALL_R, BINS, GOAL, WALL } from './geometry.js';
import { BEND, heightFor, powerForHeight, SHANK } from './kick.js';

// seconds for one sweep of each meter, one way: the power bar from empty to full (or back), the strike marker from
// one edge of the ball to the other. Tuned by simulating kicks at a top bin from every spot: a practised player whose
// presses are off by up to 50 ms puts about two in three in for 70 or more, and one off by up to 100 ms scores about
// 300 in a first session. That leaves about 106 ms for the power's sweet zone and 62 ms for a strike into a bin
export const POWER_SWEEP = .7;
export const STRIKE_SWEEP = .52;
// the aim (the point on the wall the kick sets off towards), moved by a held key: units along the wall a second, and how far it can go (in from the wall's
// ends, which are the house front and the front wall's corner)
export const AIM_SPEED = 5.5;
export const AIM_RANGE = { y0: WALL.y0 + .8, y1: WALL.y1 - .8 };

// a meter t seconds after it started: 0 to 1 and back again, one sweep every period seconds
export function sweep(t, period) {
  const u = Math.max(0, t) / period % 2;
  return u <= 1 ? u : 2 - u;
}
// the power bar t seconds after it started filling: 0 (empty) to 1 (full); it starts empty
export const powerAt = t => sweep(t, POWER_SWEEP);
// the strike marker t seconds after it started: -1 (the ball's left edge as the taker sees it) to 1 (its right);
// it starts on the left edge
export const strikeAt = t => sweep(t, STRIKE_SWEEP) * 2 - 1;

// where along the bar the power reaches each line on the wall: the ball meets the wall at the bottom of the goal,
// the bottom of the top bins, the bar, and clears the wall. The sweet zone is the top-bin band
export const POWER_MARKS = {
  goal: powerForHeight(BALL_R),
  bins: powerForHeight(BINS[0].z0),
  bar: powerForHeight(GOAL.bar),
  over: powerForHeight(WALL.h),
};
export const POWER_SWEET = [POWER_MARKS.bins, POWER_MARKS.bar];
// the strike icon's zones, by how far off centre (0 to 1): straight in the middle, curling beyond CURL_FROM, a shank
// past kick.js's SHANK
export const CURL_FROM = .3;
export const STRIKE_ZONES = { straight: CURL_FROM, shank: SHANK };
export const zoneOf = strike => Math.abs(strike) > SHANK ? 'shank' : Math.abs(strike) >= CURL_FROM ? 'curl' : 'straight';

// where on the wall a kick aimed at aim with this power and strike would land if nothing were in the way: { y, z }
// (along the wall and up it), from kick.js's own numbers: power sets the height, the strike bends it BEND * strike
// along the wall (towards +y for a strike right of centre). A shank has no landing: null
export function landingOf(aim, power, strike = 0) {
  if (Math.abs(strike) > SHANK) return null;
  return { y: aim + BEND * strike, z: heightFor(power) };
}

// aim from a pointer: the screen column sx lies over the wall at y = WALL.x - (sx - OX) * sqrt(2) / S (the engine's
// projection: a column is a line x - y = const, and the wall is x = WALL.x). ox and scale are the engine's OX and S
export const aimFromColumn = (sx, ox, scale) => clampAim(WALL.x - (sx - ox) * Math.SQRT2 / scale);
export const clampAim = y => Math.max(AIM_RANGE.y0, Math.min(AIM_RANGE.y1, y));
