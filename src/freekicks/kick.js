// A free kick's flight, worked out whole at the moment of the kick: no DOM and no engine, so it runs in Node.
// launch() takes the three presses and returns the kick: its path (ballAt) and how it ended. The flight has no drag:
// a steady pace towards the wall, gravity, and a steady sideways push from the spin that bends it.
import { BALL_R, CANOPY_BOX, GATES, GRAVITY, K, OBSTACLES, POSTS, SPOTS, WALL, WALL_T } from './geometry.js';

// Power sets pace and height. The height is the ball's centre where it meets the wall's plane, if nothing stops it:
// from below the floor at no power (it lands short) to over the top of the wall at full power. Lengths scale with the
// veranda (K), so the timing and the bend against the goal stay the same whatever its size.
export const LOW = -1.2 * K, HIGH_OVER = 1.2 * K;    // at power 0 and 1: below the floor, and this far above the wall
export const PACE = [10 * K, 16 * K];                // across the floor, in units a second, at power 0 and 1
// The strike point, -1 to 1 across the ball as the taker sees it. Positive is right of centre, which spins the ball
// so it bends to his left: towards +y, the left of the screen along the wall. Off-centre takes a little pace off.
export const BEND = 4.2 * K;                         // sideways bend at the wall for a strike right on the edge, in units
export const PACE_OFF = .12;                         // the fraction of pace lost at the edge of the ball
export const SHANK = .85;                            // further off than this either side is a shank
// a bend this big or more earns the whole bend bonus (score.js); a little under the most you can get without a shank
export const FULL_BEND = BEND * .7;

const STEP = 1 / 240;                                // seconds between checks for an obstacle in the way

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// The boundary wall as a solid: its face at WALL.x, WALL_T thick behind it, the coping's top at WALL.h, along y from
// the house front to the far side of the front wall. This is the one test of whether a ball touches the wall: the
// flight's verdict (wall or over) comes from it here, and ball.js collides the loose ball with the same box.
export const WALL_BOX = { kind: 'box', name: 'wall', x0: WALL.x - WALL_T, x1: WALL.x, y0: WALL.y0, y1: OBSTACLES.find(o => o.name === 'parapet').y1, h: WALL.h };
// is a ball centred at p touching the wall (its face, its top edge or its far end)?
export function touchesWall(p) {
  const o = WALL_BOX, c = { x: clamp(p.x, o.x0, o.x1), y: clamp(p.y, o.y0, o.y1), z: clamp(p.z, 0, o.h) };
  return Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) < BALL_R;
}
// is a ball centred at p touching the family's house front, the plane y = WALL.y0 along the veranda's house side?
export const touchesHouse = p => p.y - BALL_R < WALL.y0;
// the time a flight that reaches the wall's plane at tWall is past the wall for good (behind its back face)
export const pastWall = k => (WALL_BOX.x0 - BALL_R - k.p0.x) / k.v.x;

// the height at the wall a power gives (before any shank), and the power for a height
export const heightFor = power => lerp(LOW, WALL.h + HIGH_OVER, clamp(power, 0, 1));
export const powerForHeight = h => clamp((h - LOW) / (WALL.h + HIGH_OVER - LOW), 0, 1);

/* launch({ spot, aim, power, strike }):
   spot: an index into SPOTS, or { x, y }. aim: where on the wall (its y) the ball sets off towards.
   power: 0 to 1. strike: -1 to 1.
   Returns { spot, aim, power, strike, shank, p0, v, side, t, end, bend }: the ball starts at p0 with velocity v, and
   side is its steady sideways acceleration (along y). t is when the flight ends; end says how:
     { how: 'wall', at }       on the wall's face, at { x, y, z } (the ball's centre; score.js judges the goal)
     { how: 'obstacle', at, obstacle }   hit the scooter, the bike, the bucket, the charpai, the planter, the front wall or one of its gateposts, gates or canopy first
     { how: 'short', at }      came down on the floor before the wall
     { how: 'over', at }       cleared the top of the wall (gone)
     { how: 'wide', at }       went past the end of the wall (gone)
     { how: 'wide', at, house: true }   wide into the family's house front, which it meets first (it bounces off)
   bend: how far the spin moved the ball sideways by then, in units (always >= 0). */
export function launch({ spot = 0, aim = 0, power = .5, strike = 0 }) {
  const s0 = typeof spot === 'number' ? SPOTS[spot] : spot;
  power = clamp(power, 0, 1); strike = clamp(strike, -1, 1);
  const off = Math.abs(strike), shank = off > SHANK;
  const p0 = { x: s0.x, y: s0.y, z: BALL_R };
  // straight at the aim point until the spin bends it
  const reach = WALL.x + BALL_R, dx = reach - p0.x, dy = aim - p0.y, dist = Math.hypot(dx, dy);
  const pace = lerp(PACE[0], PACE[1], power) * (1 - PACE_OFF * off), tWall = dist / pace;
  let vy = pace * dy / dist, h = heightFor(power);
  // the spin's push, set so the bend at the wall is BEND times the strike
  const side = 2 * BEND * strike / (tWall * tWall);
  if (shank) {
    // off the edge of the boot: it sprays wide the way it was spinning, and low, into the floor before the wall
    vy += Math.sign(strike) * (5 + 30 * (off - SHANK)) * K;
    h = lerp(LOW - 1.5 * K, 0, power);
  }
  // rise enough to be at height h when it reaches the wall's plane
  const vz = (h - p0.z + GRAVITY * tWall * tWall / 2) / tWall;
  const kick = { spot: s0, aim, power, strike, shank, p0, v: { x: pace * dx / dist, y: vy, z: vz }, side, t: 0, end: null, bend: 0 };

  // the first of: the floor, the wall's plane, an obstacle
  const tFloor = 2 * vz / GRAVITY;                 // back down to z = BALL_R
  let t = tFloor > 0 ? Math.min(tFloor, tWall) : 0, end = null;
  const hit = obstacleBefore(kick, t);
  if (hit) { t = hit.t; end = { how: 'obstacle', at: flight(kick, t), obstacle: hit.obstacle }; }
  else if (t < tWall) end = { how: 'short', at: flight(kick, t) };
  else {
    const at = flight(kick, t);
    const along = at.y >= WALL.y0 && at.y <= WALL.y1;
    if (along && at.z <= WALL.h) end = { how: 'wall', at };
    else {
      // above the wall at its face, or past its end: over or wide, unless on the way it clips the coping's top edge
      // or the wall's far end, which counts as the wall (off target, and it comes back)
      const clip = firstTouch(kick, t, pastWall(kick), touchesWall);
      if (clip == null) end = { how: along ? 'over' : 'wide', at };
      else { t = clip; end = { how: 'wall', at: flight(kick, t) }; }
    }
  }
  if (t === tWall) end.at.x = WALL.x + BALL_R;
  // the house front first (wide on that side, or a shank spraying that way): it ends there, wide, with end.house set.
  // Checked up to the wall's back face for a ball that clears it, so nothing judged over meets the house on the way
  const tHouse = firstTouch(kick, 0, end.how === 'over' || end.how === 'wide' ? pastWall(kick) : t, touchesHouse);
  if (tHouse != null) { t = tHouse; end = { how: 'wide', at: flight(kick, t), house: true }; }
  kick.t = t; kick.end = end; kick.bend = Math.abs(side) * t * t / 2;
  return kick;
}

// the ball's centre at time t, on the flight as if nothing were in the way
function flight(k, t) {
  return {
    x: k.p0.x + k.v.x * t,
    y: k.p0.y + k.v.y * t + k.side * t * t / 2,
    z: k.p0.z + k.v.z * t - GRAVITY * t * t / 2,
  };
}

// where the ball is t seconds after the kick. It stops where it ended, unless it ended gone (over or wide), when it
// flies on.
export function ballAt(kick, t) {
  t = Math.max(0, t);
  if (t >= kick.t) {
    if (kick.end.how === 'over' || kick.end.how === 'wide') return flight(kick, t);
    return { ...kick.end.at };
  }
  return flight(kick, t);
}

// is the ball (centre p) touching obstacle o?
function touches(o, p) {
  if (p.z - BALL_R >= o.h || p.z + BALL_R <= (o.z0 ?? 0)) return false;
  if (o.kind === 'cylinder') return Math.hypot(p.x - o.x, p.y - o.y) < o.r + BALL_R;
  const cx = clamp(p.x, o.x0, o.x1), cy = clamp(p.y, o.y0, o.y1);
  return Math.hypot(p.x - cx, p.y - cy) < BALL_R;
}
// the first moment from tStart to tEnd the flight makes test(p) true, to within a hair, or null
function firstTouch(kick, tStart, tEnd, test) {
  for (let t = tStart + STEP; t < tEnd + STEP; t += STEP) {
    const tt = Math.min(t, tEnd);
    if (!test(flight(kick, tt))) continue;
    let a = tt - STEP, b = tt;
    for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (test(flight(kick, m))) b = m; else a = m; }
    return b;
  }
  return null;
}
// what a flight can meet on its way: the obstacles, and the front wall's gateposts, grille gates and the canopy over
// the middle post (they stand a little proud of its faces and above its top, so a shank into the front wall can meet
// one first)
export const IN_THE_WAY = [...OBSTACLES, ...POSTS, ...GATES, CANOPY_BOX];
// the first moment before tEnd the ball meets an obstacle, to within a hair, or null
function obstacleBefore(kick, tEnd) {
  for (let t = STEP; t < tEnd + STEP; t += STEP) {
    const tt = Math.min(t, tEnd), p = flight(kick, tt);
    // all it touches by this step, and of those the one it met first (a gatepost stands a little proud of the wall)
    let first = null;
    for (const o of IN_THE_WAY.filter(o => touches(o, p))) {
      let a = tt - STEP, b = tt;
      for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (touches(o, flight(kick, m))) b = m; else a = m; }
      if (!first || b < first.t) first = { t: b, obstacle: o };
    }
    if (first) return first;
  }
  return null;
}
