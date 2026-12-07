// The ball's whole path for one kick, worked out at the moment of the kick so any instant of it can be drawn (the
// stories scrub it with a time control). Up to the end of the flight it is kick.js's; after that a fixed-step
// simulation bounces it off what it hit, along the floor and off the walls until it rests, or until it is gone
// over a wall. No DOM and no engine: it runs in Node.
//
// Times here are seconds from the strike (when the boot meets the ball), as in kick.js.
import {
  BALL_R, CANOPY_BOX, FRAY, FRONT_X, GATES, GRAVITY, inYard, K, NEAR, NEXT, NEXT_FRONT, OBSTACLES, pastGround, POSTS, ROW_END, WALL, WALL_POTS,
} from './geometry.js';
import { WALL_BOX, ballAt, pastWall } from './kick.js';
import { pixelsSeen, seenShare } from './view.js';

const DT = 1 / 240;             // the simulation's step, and the spacing of the samples it keeps
const MAX_T = 7;                // stop simulating this long after the strike, resting or not
const E_WALL = .5;              // how much of its pace the ball keeps off the boundary wall, straight back
const E_THUMP = .42;            // off the scooter or the tulsi stand (a dull thump), and the other solids
const E_DEAD = 0;               // off the neighbours' house behind the wall: it drops dead into their yard, never back over
const E_FLOOR = .52;            // off the terrazzo
const SKID = .86;               // the share of its pace along a surface a bounce keeps
const SETTLE = 1.6 * K;         // a bounce slower than this (units a second) stops bouncing and rolls
const ROLL = 2.4 * K;           // rolling slows down this much a second
const REST = .1 * K;            // slower than this, rolling, it stops
const CREEP = 1 * K;            // but while the scooter or the tulsi stand hides it, it rolls on at least this fast
const THUMP_MIN = 1.5 * K;      // a knock harder than this counts as a hit (for the marks and, later, sound)
const KICK_OUT = 1.6 * ROLL;    // while the low front wall hides most of a rolling ball, it is pushed back out this hard

const PARAPET = OBSTACLES.find(o => o.name === 'parapet');
// everything solid the loose ball can meet, as boxes from the floor up to h: the physics' obstacles, the boundary
// wall (kick.js's WALL_BOX, the same box its flight is judged against), the family's house front along y = WALL.y0,
// the near neighbours' cut-away wall, the left-hand neighbours' house and their front wall along the street (behind
// the boundary wall's line), and on the front wall
// its gateposts, the canopy over the middle one and the two grille gates (a box from z0 up, the canopy; the rest
// stand on the floor)
export const SOLIDS = [
  ...OBSTACLES,
  ...POSTS,
  ...GATES,
  CANOPY_BOX,
  WALL_BOX,
  { kind: 'box', name: 'house', x0: -100, x1: FRONT_X + NEAR.t, y0: -100, y1: WALL.y0, h: 100 },
  { kind: 'box', name: 'near', x0: FRONT_X, x1: FRONT_X + NEAR.t, y0: WALL.y0, y1: PARAPET.y1, h: NEAR.h },
  { kind: 'box', name: 'next', x0: NEXT.x - NEXT.d, x1: NEXT.x, y0: NEXT.y0, y1: NEXT.y1, h: NEXT.h },
  NEXT_FRONT,
];
// past the drawn ground's ragged edge (geometry.js pastGround) the ball frays out of the picture with it (draw.js
// drawBall draws none of it over the page while it is low there). It is gone once it is this far past, low enough
// that none of it can show: every point of its face is then over the page
const GONE_PAST = FRAY.gone + 1.8, GONE_Z = 1.5;
// (but not while the right-hand neighbours' house, its front or its end, shows behind it)
const byHouses = p => p.y < WALL.y0 + 2.5 && p.x < ROW_END + 2.5;
// it never stops in the fray: it rolls on out at least this fast
const FRAYED = FRAY.solid - .45;
// what can hide the ball from the camera (view.js): the solids. And nothing below the floor's level is drawn
// (seenShare counts it unseen): the left-hand neighbours' yard behind the boundary wall has no ground in the picture,
// only the page, so a ball falling there is out of sight once it has sunk below the floor's level, if nothing hid it
// before that
export const SCREENS = SOLIDS;
const behindWall = p => inYard(p.x, p.y);
// the props a ball must not come to rest behind: it rolls on until they hide no more than a third of it. The tulsi
// plant's leaves are drawn over the stand (props.js tulsiStand, about .55 out from its middle and 1.3 up from its
// top); not solid, but they hide a ball just as well, so they count here as a box a little inside that
const TULSI = OBSTACLES.find(o => o.name === 'tulsi'), tx = (TULSI.x0 + TULSI.x1) / 2, ty = (TULSI.y0 + TULSI.y1) / 2;
export const PROPS = [
  ...OBSTACLES.filter(o => o.name === 'scooter' || o.name === 'tulsi'),
  { kind: 'box', name: 'tulsi leaves', x0: tx - .45, x1: tx + .45, y0: ty - .45, y1: ty + .45, z0: TULSI.h, h: TULSI.h + 1.1 },
];
const tucked = p => seenShare(p, BALL_R, PROPS) < 2 / 3;
// the low front wall hides a ball rolling in along its inside from the camera (which looks in from the street side)
// until it is about a unit out from its foot, and in the corner the near neighbours' wall adds to it. While they hide
// more than half of it, the floor there kicks the ball back out (a push away from the walls it is near, stronger
// than rolling slows it), so it never comes to rest out of sight
// This is measured pixel by pixel (view.js pixelsSeen) against everything along those walls as the scene draws it:
// the gateposts and the canopy, the grille gates, the potted plants on the coping, and the near wall at the top of
// its ragged broken-brick edge (scene.js nearWall: up to a quarter over NEAR.h, and the brick on that)
const onCoping = (PARAPET.y0 + PARAPET.y1) / 2;
export const LOW_WALLS = [
  PARAPET, ...POSTS, ...GATES, CANOPY_BOX,
  { ...SOLIDS.find(o => o.name === 'near'), name: 'near top', h: NEAR.h * 1.25 + .06 },
  // the front wall runs on over the near wall's end to its outer face (scene.js frontWall)
  { ...PARAPET, name: 'front wall end', x0: FRONT_X, x1: FRONT_X + NEAR.t },
  ...WALL_POTS.map(({ x, r }) => ({ kind: 'box', name: 'wall pot', x0: x - 1.2 * r, x1: x + 1.2 * r, y0: onCoping - 1.2 * r, y1: onCoping + 1.2 * r, z0: PARAPET.h, h: PARAPET.h + 2.8 * r })),
];
const nearLow = p => p.y > PARAPET.y0 - 3 || p.x > FRONT_X - 2;
export const lowWallsShare = p => pixelsSeen(p, BALL_R, LOW_WALLS) / Math.max(1, pixelsSeen(p, BALL_R, []));
function kickOut(p, v) {
  if (!nearLow(p) || lowWallsShare(p) >= .7) return false;
  if (p.y > PARAPET.y0 - 3) v.y -= KICK_OUT * DT;
  if (p.x > FRONT_X - 2) v.x -= KICK_OUT * DT;
  return true;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
// the ball's velocity on the flight at time t
const flightV = (k, t) => ({ x: k.v.x, y: k.v.y + k.side * t, z: k.v.z - GRAVITY * t });

// the surface normal where a ball centred at p touches solid o, and how deep it is in (or null if it isn't).
// near: give the normal of the nearest point even when not touching (kick.js finds a hit by the distance across the
// floor alone, so a ball grazing a top edge can end its flight a hair short of touching it here)
function contact(o, p, near = false) {
  const z0 = o.z0 ?? 0, c = { x: clamp(p.x, o.x0, o.x1), y: clamp(p.y, o.y0, o.y1), z: clamp(p.z, z0, o.h) };
  const d = { x: p.x - c.x, y: p.y - c.y, z: p.z - c.z }, dist = Math.hypot(d.x, d.y, d.z);
  if (dist >= BALL_R && !near) return null;
  if (dist > 1e-9) return { n: { x: d.x / dist, y: d.y / dist, z: d.z / dist }, depth: Math.max(0, BALL_R - dist) };
  // the centre got inside: out by the nearest face
  const faces = [[p.x - o.x0, -1, 0, 0], [o.x1 - p.x, 1, 0, 0], [p.y - o.y0, 0, -1, 0], [o.y1 - p.y, 0, 1, 0], [o.h - p.z, 0, 0, 1]];
  if (z0 > 0) faces.push([p.z - z0, 0, 0, -1]);
  faces.sort((a, b) => a[0] - b[0]);
  const [gap, x, y, z] = faces[0];
  return { n: { x, y, z }, depth: gap + BALL_R };
}
// bounce velocity v off a surface with normal n: e of the pace into it comes back, SKID of the pace along it stays
function bounce(v, n, e) {
  const vn = dot(v, n);
  if (vn >= 0) return 0;
  const t = { x: v.x - vn * n.x, y: v.y - vn * n.y, z: v.z - vn * n.z };
  v.x = t.x * SKID - e * vn * n.x; v.y = t.y * SKID - e * vn * n.y; v.z = t.z * SKID - e * vn * n.z;
  return -vn;
}

/* planBall(kick) → plan:
   { kick, t0, samples, tRest, tGone, events, mark }
   t0: when the flight ends and the simulation takes over: kick.t, or later for a ball over the wall (or wide past its
     far end), once it is behind it.
   samples: x, y, z, rolled for each DT from t0 (rolled: how far it has rolled, in units, for the drawing).
   tRest: when it came to rest (or null); tGone: when it left the picture for good, or null. Over the boundary wall
     that is when it went out of sight for good; past the drawn ground's ragged edge, once none of it can show there.
   events: [{ t, kind: 'wall' | 'thump' | 'bounce', at, speed, name }]: hits on the wall, the solids and the floor.
   mark: the chalk-dust mark it leaves on the boundary wall, { t, y, z }, or null */
export function planBall(kick) {
  const end = kick.end;
  let t0 = kick.t;
  // over the wall (or wide past its far end): kick.js found the flight clear of the wall all the way past its back
  // face, so it stays on that flight until then, and the simulation can't disagree by a hair on the top edge
  if ((end.how === 'over' || end.how === 'wide') && !end.house) t0 = Math.max(t0, pastWall(kick));
  const p = ballAt(kick, t0), v = flightV(kick, t0), events = [];
  let mark = null;
  const hit = (t, kind, speed, name) => {
    events.push({ t, kind, at: { ...p }, speed, name });
    if (name === 'wall' && !mark && p.x > WALL.x && p.x < WALL.x + BALL_R + .05 && p.z < WALL.h) mark = { t, y: p.y, z: p.z };
  };
  // the impact that ended the flight
  if (end.house) { const s = bounce(v, { x: 0, y: 1, z: 0 }, E_THUMP); hit(t0, 'wall', s, 'house'); }
  else if (end.how === 'wall') { const s = bounce(v, { x: 1, y: 0, z: 0 }, E_WALL); hit(t0, 'wall', s, 'wall'); }
  else if (end.how === 'obstacle') {
    const c = contact(end.obstacle, p, true);
    hit(t0, 'thump', bounce(v, c.n, E_THUMP), end.obstacle.name);
  }
  // (a short ball meets the floor on the simulation's first step; over and wide fly on into it)

  const samples = [p.x, p.y, p.z, 0];
  let t = t0, rolled = 0, tRest = null, tGone = null;
  while (t < t0 + MAX_T) {
    t += DT;
    v.z -= GRAVITY * DT;
    const ox = p.x, oy = p.y;
    p.x += v.x * DT; p.y += v.y * DT; p.z += v.z * DT;
    let supported = false;
    // the floor (the veranda, the street, the near neighbours' veranda: all level, and on under the fray, out of
    // sight). None in the neighbours' yard behind the boundary wall
    if (p.z < BALL_R && !behindWall(p)) {
      p.z = BALL_R;
      if (v.z < -SETTLE) { const s = -v.z; v.z = s * E_FLOOR; v.x *= SKID; v.y *= SKID; if (s > THUMP_MIN) hit(t, 'bounce', s, 'floor'); }
      else if (v.z < 0) v.z = 0;
      supported = true;
    }
    let dead = false;
    for (const o of SOLIDS) {
      const c = contact(o, p);
      if (!c) continue;
      dead ||= o.name === 'next';
      p.x += c.n.x * c.depth; p.y += c.n.y * c.depth; p.z += c.n.z * c.depth;
      const into = -dot(v, c.n);
      if (c.n.z > .7 && into < SETTLE) {                     // resting or rolling on its top
        if (into > 0) { v.x += into * c.n.x; v.y += into * c.n.y; v.z += into * c.n.z; }
        supported = true;
        continue;
      }
      const s = bounce(v, c.n, o.name === 'wall' ? E_WALL : o.name === 'next' ? E_DEAD : E_THUMP);
      if (s > THUMP_MIN) hit(t, o.name === 'wall' ? 'wall' : o.name === 'house' || o.name === 'next' || o.name === 'near' ? 'wall' : 'thump', s, o.name);
    }
    // the neighbours' house, any face of it, roof and edges included, never sends it back towards the veranda
    if (dead) v.x = Math.min(v.x, 0);
    // rolling: it slows to a stop
    if (supported && Math.abs(v.z) < 1e-6) {
      const sp = Math.hypot(v.x, v.y);
      let slow = Math.max(0, sp - ROLL * DT);
      if (slow < CREEP && sp > 0 && (tucked(p) || pastGround(p.x, p.y) > FRAYED)) slow = CREEP;
      if (sp > 0) { v.x *= slow / sp; v.y *= slow / sp; }
      if (!kickOut(p, v) && slow < REST) { v.x = v.y = 0; tRest = t; }
    }
    rolled += Math.hypot(p.x - ox, p.y - oy);
    samples.push(p.x, p.y, p.z, rolled);
    if (tRest != null) break;
    if (!behindWall(p) && pastGround(p.x, p.y) > GONE_PAST && p.z < GONE_Z && !byHouses(p)) { tGone = t; break; }
    if (behindWall(p) && p.z < -BALL_R) break;          // sunk below the floor's level, with no floor under it to come back
  }
  // over the boundary wall it is gone once it is out of sight (behind the wall or the neighbours' house, sunk below the
  // floor's level, or all of it off the canvas) from some moment on to the end: not one pixel of it would show. Until
  // then it is drawn, so it never blinks out where it could be seen; the path stops where it went out of sight
  const n = samples.length / 4, at = i => ({ x: samples[i * 4], y: samples[i * 4 + 1], z: samples[i * 4 + 2] });
  let i = n;
  while (tGone == null && i > 0 && behindWall(at(i - 1)) && pixelsSeen(at(i - 1), BALL_R, SCREENS) === 0) i--;
  if (i < n) {
    tGone = t0 + i * DT;
    if (tRest != null && tRest > tGone) tRest = null;
    samples.length = (i + 1) * 4;
  }
  return { kick, t0, samples: Float32Array.from(samples), tRest, tGone, events, mark };
}

// when the ball stops moving for good: at rest, gone, or the end of the simulation
export const planEnd = plan => plan.tRest ?? plan.tGone ?? plan.t0 + (plan.samples.length / 4 - 1) * DT;

/* the ball tb seconds after the strike: { x, y, z, rolled, gone }. Before the strike it sits on the spot;
   gone: it has left the picture (it is still placed where it left, so it can be drawn hidden behind something) */
export function ballOf(plan, tb) {
  const k = plan.kick;
  if (tb <= 0) return { ...k.p0, rolled: 0, gone: false };
  if (tb < plan.t0) {
    const p = ballAt(k, tb);
    return { ...p, rolled: Math.hypot(p.x - k.p0.x, p.y - k.p0.y), gone: false };
  }
  const s = plan.samples, n = s.length / 4, f = Math.min(n - 1, (tb - plan.t0) / DT), i = Math.min(n - 2, Math.floor(f)), u = f - i;
  if (n < 2) return { x: s[0], y: s[1], z: s[2], rolled: s[3], gone: plan.tGone != null };
  const at = j => s[i * 4 + j] + (s[i * 4 + 4 + j] - s[i * 4 + j]) * u;
  return { x: at(0), y: at(1), z: at(2), rolled: at(3) + Math.hypot(k.p0.x - s[0], k.p0.y - s[1]), gone: plan.tGone != null && tb >= plan.tGone };
}
// the events that have happened by tb
export const eventsBy = (plan, tb) => plan.events.filter(e => e.t <= tb);
