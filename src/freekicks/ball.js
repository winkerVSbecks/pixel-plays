// The ball's whole path for one kick, worked out at the moment of the kick so any instant of it can be drawn (the
// stories scrub it with a time control). Up to the end of the flight it is kick.js's; after that a fixed-step
// simulation bounces it off what it hit, along the floor and off the walls until it rests, or until it is gone
// over a wall. No DOM and no engine: it runs in Node.
//
// Times here are seconds from the strike (when the boot meets the ball), as in kick.js.
import {
  BALL_R, CANOPY_BOX, FRAY, FRONT_X, GATE, GATES, GRAVITY, inYard, K, NEAR, NEXT, NEXT_FRONT, OBSTACLES, pastGround, PLANTER, POST, POSTS, ROW_END, WALL,
} from './geometry.js';
import { WALL_BOX, ballAt, pastWall } from './kick.js';
import { behind, floorBehind, pixelsOver, pixelsSeen, seenShare } from './view.js';

const DT = 1 / 240;             // the simulation's step, and the spacing of the samples it keeps
const MAX_T = 7;                // stop simulating this long after the strike, resting or not
const E_WALL = .5;              // how much of its pace the ball keeps off the boundary wall, straight back
const E_THUMP = .42;            // off the scooter, the bike or the bucket (a dull thump), and the other solids
const E_DEAD = 0;               // off the neighbours' house behind the wall: it drops dead into their yard, never back over
const E_FLOOR = .52;            // off the terrazzo
const SKID = .86;               // the share of its pace along a surface a bounce keeps
const SETTLE = 1.6 * K;         // a bounce slower than this (units a second) stops bouncing and rolls
const ROLL = 2.4 * K;           // rolling slows down this much a second
const REST = .1 * K;            // slower than this, rolling, it stops
const CREEP = 1 * K;            // but while the scooter, the bike or the bucket hides it, it rolls on at least this fast
const THUMP_MIN = 1.5 * K;      // a knock harder than this counts as a hit (for the marks and, later, sound)
const KICK_OUT = 1.6 * ROLL;    // while the low front wall hides most of a rolling ball, it is pushed back out this hard

const PARAPET = OBSTACLES.find(o => o.name === 'parapet'), PLANTER_BOX = OBSTACLES.find(o => o.name === 'planter');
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
  { kind: 'box', name: 'house', x0: -100, x1: ROW_END, y0: -100, y1: WALL.y0, h: 100 },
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
// what the picture has behind a point q of the ball's face, out past the ground's edge: a solid, the right-hand
// neighbours' house as scene.js rightHouse draws it (with the deep slab on its columns and the cut-away stubs over
// it, to 3.2K high and .35K out from the building line, and its open end painted a hair past ROW_END), with a margin
// for the engine's pixels, or ground short of where the fray has worn it all away
const DRESSING = { x0: FRONT_X, x1: ROW_END + .2, y0: WALL.y0 - 2 * K, y1: WALL.y0 + .35 * K + .2, h: 3.2 * K + .2 };
const somethingBehind = q => {
  if (SCREENS.some(o => behind(o, q)) || behind(DRESSING, q)) return true;
  const f = floorBehind(q);
  return pastGround(f.x, f.y) <= FRAY.gone;
};
// it never stops in the fray: from FRAYED on it rolls on out at least FRAY_ROLL fast (the fray is wide, and a ball
// that has lost its pace bouncing on over the planter or the near wall would otherwise take seconds to leave)
const FRAYED = FRAY.solid - .45, FRAY_ROLL = 2 * CREEP;
// what can hide the ball from the camera (view.js): the solids. And nothing below the floor's level is drawn
// (seenShare counts it unseen): the left-hand neighbours' yard behind the boundary wall has no ground in the picture,
// only the page, so a ball falling there is out of sight once it has sunk below the floor's level, if nothing hid it
// before that
export const SCREENS = SOLIDS;
const behindWall = p => inYard(p.x, p.y);
// the props a ball must not come to rest behind: it rolls on until they hide no more than a third of it. The bike's
// handlebars stand a little over its box (props.js toyBike), so it counts here a hair taller
export const PROPS = OBSTACLES.filter(o => ['scooter', 'bike', 'bucket', 'charpai'].includes(o.name)).map(o => o.name === 'bike' ? { ...o, h: o.h + .12 } : o);
const tucked = p => seenShare(p, BALL_R, PROPS) < 2 / 3;
// and it is steered the quickest way out into view: towards whichever way along the floor, clear of anything solid,
// more of it shows. Without this a ball behind the scooter, in the corner it makes with the house front and the
// boundary wall, could rattle round there out of sight, never slow enough to stop
const AROUND = Array.from({ length: 16 }, (_, k) => ({ x: Math.cos(k * Math.PI / 8), y: Math.sin(k * Math.PI / 8) }));
function steerOut(p, v) {
  let best = null, most = seenShare(p, BALL_R, PROPS);
  for (const d of AROUND) for (let r = .4; r <= 2.01; r += .4) {
    const q = { x: p.x + d.x * r, y: p.y + d.y * r, z: p.z };
    if (SOLIDS.some(o => contact(o, q))) break;
    const seen = seenShare(q, BALL_R, PROPS);
    if (seen > most + 1e-9) { most = seen; best = d; }
  }
  if (best) { v.x += best.x * KICK_OUT * DT; v.y += best.y * KICK_OUT * DT; }
}
// the low front wall and the planter hide a ball rolling in along their inside from the camera (which looks in from
// the street side) until it is about a unit out from their foot, and in the corner the near neighbours' wall adds to
// it. While they hide
// more than half of it, the floor there kicks the ball back out (a push away from the walls it is near, stronger
// than rolling slows it), so it never comes to rest out of sight
// This is measured pixel by pixel (view.js pixelsSeen) against everything along those walls as the scene draws it:
// the planter and its plants, the gateposts and the canopy, the grille gates, and the near wall at the top of
// its clean ragged edge (scene.js nearWall: up to a quarter over NEAR.h, and .06 more)
export const LOW_WALLS = [
  PARAPET, PLANTER_BOX, ...POSTS, ...GATES, CANOPY_BOX,
  { ...SOLIDS.find(o => o.name === 'near'), name: 'near top', h: NEAR.h * 1.25 + .06 },
  // the front wall runs on over the near wall's end to its outer face (scene.js frontWall)
  { ...PARAPET, name: 'front wall end', x0: FRONT_X, x1: FRONT_X + NEAR.t },
  // and from the wide gate's far post on, its coping stands a little proud of its inner face (scene.js frontWall)
  { ...PARAPET, name: 'front wall coping', x0: GATE.x1 + POST, x1: FRONT_X + NEAR.t, y0: PARAPET.y0 - .06, y1: PARAPET.y0, z0: PARAPET.h - .1 },
  // the planter's low plants, a little over its top
  { ...PLANTER_BOX, name: 'planter plants', x0: PLANTER_BOX.x0 + .3, z0: PLANTER_BOX.h, h: PLANTER_BOX.h + PLANTER.plants },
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
     that is when it went out of sight for good; past the drawn ground's ragged edge (frayed true), once it is low
     enough there that none of it is drawn over the page (draw.js fades it out over the frames just before).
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
  let t = t0, rolled = 0, tRest = null, tGone = null, frayed = false;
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
      if (slow < CREEP && sp > 0 && tucked(p)) { slow = CREEP; steerOut(p, v); }
      if (slow < FRAY_ROLL && sp > 0 && pastGround(p.x, p.y) > FRAYED) slow = FRAY_ROLL;
      if (sp > 0) { v.x *= slow / sp; v.y *= slow / sp; }
      if (!kickOut(p, v) && slow < REST) { v.x = v.y = 0; tRest = t; }
    }
    rolled += Math.hypot(p.x - ox, p.y - oy);
    samples.push(p.x, p.y, p.z, rolled);
    if (tRest != null) break;
    if (!behindWall(p) && pastGround(p.x, p.y) > GONE_PAST && p.z < GONE_Z && !byHouses(p)) { tGone = t; frayed = true; break; }
    if (behindWall(p) && p.z < -BALL_R) break;          // sunk below the floor's level, with no floor under it to come back
  }
  // over the boundary wall it is gone once it is out of sight (behind the wall or the neighbours' house, sunk below the
  // floor's level, or all of it off the canvas) from some moment on to the end: not one pixel of it would show. Until
  // then it is drawn, so it never blinks out where it could be seen; the path stops where it went out of sight
  const n = samples.length / 4, at = i => ({ x: samples[i * 4], y: samples[i * 4 + 1], z: samples[i * 4 + 2] });
  let i = n;
  while (tGone == null && i > 0 && behindWall(at(i - 1)) && pixelsSeen(at(i - 1), BALL_R, SCREENS) === 0) i--;
  // past the drawn ground's edge it is gone, the same way, once none of it is drawn from some moment on to the end
  // (draw.js draws it there only over what the picture has behind it: the ground, a wall or a house front), not
  // only once it is a long way out: it would otherwise roll on out there unseen for a second or two, down the street
  // or past the right-hand neighbours' house
  if (tRest == null && i === n) {
    const unseen = q => !behindWall(q) && pastGround(q.x, q.y) > FRAY.gone && pixelsOver(q, BALL_R, SCREENS, somethingBehind, GONE_Z) === 0;
    while (i > 0 && unseen(at(i - 1))) i--;
    if (i < n) frayed = true;
  }
  if (i < n) {
    tGone = t0 + i * DT;
    if (tRest != null && tRest > tGone) tRest = null;
    samples.length = (i + 1) * 4;
  }
  return { kick, t0, samples: Float32Array.from(samples), tRest, tGone, frayed, events, mark };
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
