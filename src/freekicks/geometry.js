// The veranda's layout in world units (the engine's: +x runs to the bottom right of the screen, +y to the bottom left,
// z up). Pure numbers, no imports, so the physics runs in Node. The scene may retune these values; keep the names and shapes.
//
// The boundary wall the goal is chalked on (the neighbours') is the plane x = WALL.x along the top left, its face
// towards +x. The taker kicks from the spots at +x (bottom right) towards it, so a kick's forward is -x and its
// sideways is y.

// the whole veranda's scale: every length below is K times its first layout, so the veranda fills the canvas.
// kick.js scales its paces, heights and bend by K too, so a kick's timing and bend against the goal stay the same
export const K = 1.45;
// the veranda's depth, from the family's house front across to the front wall on the street (along y), is DEEP of
// that first layout's, about the middle; its width, the boundary wall to the near neighbours' (the way a kick travels),
// is unchanged
export const DEEP = .75;

// the wall the goal is chalked on: its plane, its height, and how far it runs along y
export const WALL = { x: -5 * K, h: 4.2 * K, y0: -6 * DEEP * K, y1: 6 * DEEP * K };

// the chalk goal on the wall: posts at y = left and y = right (left < right), crossbar at height bar, from the floor
export const GOAL = { left: -2.1 * K, right: 2.1 * K, bar: 2.6 * K };

// the two top-bin squares, one in each top corner inside the goal: y0..y1 along the wall, z0..z1 up it. Bigger than
// K alone makes them: a unit along the wall is 10 / sqrt(2) px on screen, so 1.45 is a square at least 10 px a side
const BIN = 1.45;
export const BINS = [
  { y0: GOAL.left, y1: GOAL.left + BIN, z0: GOAL.bar - BIN, z1: GOAL.bar },
  { y0: GOAL.right - BIN, y1: GOAL.right, z0: GOAL.bar - BIN, z1: GOAL.bar },
];

// solid things in the way. A cylinder: { kind: 'cylinder', x, y, r, h }. A box: { kind: 'box', x0, x1, y0, y1, h }.
// Low things left about the veranda. The family's scooter is parked on the house side (y < 0) and a child's toy
// tricycle (the bike) is left on the street side, each at the goal wall's end of the veranda, about a quarter to a
// third of the way from the wall to the kick area (KICK_AREA below), out to the side of the goal mouth's centre. Near
// the wall a well-struck ball is already high, so they stop only an under-hit or low kick: from anywhere in the area a
// kick with the power for either top bin clears them, bent or straight. From the middle of the area (within 1.4 of
// the goal's centre line) every straight line at the goal is open at every height up to the bar, and from anywhere the
// lines to its centre and far half are. Low, along the ground, from out wide on its own side, the scooter stands on the
// lines to the near post on the house side and the bike on the street side, within about 1.4 of that post (the tests
// check all of this), so bend is a bonus, never a must. A plastic
// bucket stands by the porch, and a metal charpai (a cot, sized for one grown-up) is pushed against the house front
// beside it: both out of every kick at the goal, every run-up and every walk between the spots, and solid (the charpai
// as a low box: the ball meets its bed or its frame). Each stays low enough for its distance from the wall that the
// camera sees all of the goal over it. Along the street, out of every kick's way: from the goal-wall corner to the
// gate a knee-high planter, a boxed garden bed PLANTER.d deep from the street side; from the gate's far post (x -.3K,
// geometry's GATE below) on, the low front wall (the parapet), the gates in it.
export const OBSTACLES = [
  { kind: 'box', name: 'scooter', x0: -3.85 * K, x1: -2.05 * K, y0: -2.95 * K, y1: -2.28 * K, h: .95 * K },
  { kind: 'box', name: 'bike', x0: -3.2 * K, x1: -2.3 * K, y0: 2.15 * K, y1: 2.75 * K, h: .7 * K },
  { kind: 'box', name: 'bucket', x0: -3.1 * K, x1: -2.55 * K, y0: -4.35 * K, y1: -3.8 * K, h: .55 * K },
  { kind: 'box', name: 'charpai', x0: -1.8 * K, x1: .6 * K, y0: -4.47 * K, y1: -3.3 * K, h: .55 * K },
  { kind: 'box', name: 'parapet', x0: -.3 * K, x1: 5 * K, y0: 5.8 * DEEP * K, y1: 5.8 * DEEP * K + .3 * K, h: .9 * K },
];
// the planter: walls plastered and coped like the front wall's, only knee high, soil inside to just under its top,
// and low plants in the soil, at most plants over its top (the scene keeps them a little in from the goal-wall end)
export const PLANTER = { d: .6 * K, wall: .12 * K, soil: .07 * K, plants: .3 * K };
{
  const p = OBSTACLES.at(-1);
  OBSTACLES.push({ kind: 'box', name: 'planter', x0: -5 * K, x1: p.x0, y0: p.y1 - PLANTER.d, y1: p.y1, h: .5 * K });
}

// where a kick is taken from: each of a session's kicks starts from its own spot, picked at random (session.js
// pickSpots) anywhere on this patch of floor, x0..x1 from the goal wall's end of the veranda and y0..y1 across it.
// It is about the box round the five fixed spots the game used to have, so a kick is 10.9 to 12.3 from the wall, as
// before, and up to 24 degrees off the goal's middle. Its house side stops a little short of the old widest spot's
// line: nearer the wall than that, a low kick at the near post could clip the end of the charpai. Its street side stops
// .435 short of the old widest spot's line (2.8K), so the aim arrow clears the gateposts at every aim at the goal and
// the taker never waits close behind the front wall. Everywhere in it the ball, the taker and his run-up are in view and clear of everything (the front wall never hides his feet, and the
// charpai, the bucket, the planter and the gate are out of the way of every kick that could score), both top bins can
// be reached, and no kick with the power for a top bin ends on the scooter or the bike (the tests check all of this
// over the whole patch)
export const KICK_AREA = { x0: 2.5 * K, x1: 3.5 * K, y0: -3.35 * K, y1: 2.5 * K };
// the spot the taker waits at before the first session: the patch's nearest, most central point
export const HOME = { x: KICK_AREA.x0, y: 0 };
export const inKickArea = p => p.x >= KICK_AREA.x0 - 1e-9 && p.x <= KICK_AREA.x1 + 1e-9 && p.y >= KICK_AREA.y0 - 1e-9 && p.y <= KICK_AREA.y1 + 1e-9;

// where the ball can go once a kick has ended (freekicks/ball.js rolls it on), and where the scene draws them:
// the near neighbours' wall along x = FRONT_X (the floor ends at its inner face), cut away NEAR.h high and NEAR.t
// thick; the boundary wall's thickness behind its face; and the left-hand neighbours' house, the next in the row
// beyond the boundary wall: a box from x = NEXT.x - NEXT.d to NEXT.x, y0 to y1 and NEXT.h high. Its front stands on
// the row's building line (y1 = WALL.y0, the family's house front) and its end meets the family's house at NEXT.x, so
// what lies straight behind the boundary wall is the neighbours' own front yard: a ball over the wall drops into it.
// Their yard runs back from the wall less than the wall hides from the camera (about 5K), so none of it shows
export const FRONT_X = 5 * K;
export const NEAR = { t: .25 * K, h: .4 * K };
export const WALL_T = .3 * K;
export const NEXT = { x: WALL.x - .5, d: 3.6 * K, y0: WALL.y0 - 2.2 * K, y1: WALL.y0, h: 4.2 * K };

// a football, drawn a little large so it reads; gravity as cricket's
export const BALL_R = .25 * K;
export const GRAVITY = 12 * K;

// the front wall's gates and posts (the scene draws them from these; ball.js adds them to what the ball meets and
// what hides it). In the wall's middle: the wide gate GATE.x0 to x1, a chunky stone-chip pier PIER wide under a
// canopy slab, the narrow gate WICKET wide, and a slimmer post POST wide at each end. The posts rise RISE above the
// wall and stand OUT past both its faces; the canopy slab, CANOPY.t thick, stands CANOPY.over past the pier all round.
// The grille gates are GATE_H high
const PARAPET = OBSTACLES.find(o => o.name === 'parapet');
export const GATE = { x0: 1.5 * K, x1: 3.1 * K };
export const PIER = .7 * K, POST = .4 * K, WICKET = .7 * K, RISE = .45, OUT = .1, GATE_H = PARAPET.h + .25 * K;
export const CANOPY = { over: .2, t: .14 };
const P1 = GATE.x0 - PIER - WICKET, PH = PARAPET.h + RISE, PY0 = PARAPET.y0 - OUT, PY1 = PARAPET.y1 + OUT;
const pier = (name, x0, x1) => ({ kind: 'box', name, x0, x1, y0: PY0, y1: PY1, h: PH });
// the three posts, as boxes from the floor: the narrow gate's far post, the middle pier, the wide gate's far post
export const POSTS = [pier('gatepost', P1 - POST, P1), pier('gatepost', GATE.x0 - PIER, GATE.x0), pier('gatepost', GATE.x1, GATE.x1 + POST)];
// the canopy over the pier (a box from z0 up to h), and the two grille gates (as boxes the width of their bars)
export const CANOPY_BOX = { kind: 'box', name: 'canopy', x0: GATE.x0 - PIER - CANOPY.over, x1: GATE.x0 + CANOPY.over, y0: PY0 - CANOPY.over, y1: PY1 + CANOPY.over, z0: PH, h: PH + CANOPY.t };
const MID = (PARAPET.y0 + PARAPET.y1) / 2;
export const GATES = [
  { kind: 'box', name: 'gate', x0: GATE.x0 + .02, x1: GATE.x1 - .02, y0: MID - .05, y1: MID + .05, h: GATE_H },
  { kind: 'box', name: 'gate', x0: P1 + .02, x1: GATE.x0 - PIER - .02, y0: MID - .05, y1: MID + .05, h: GATE_H },
];

// the ground the scene draws past the veranda: the near neighbours' floor out to x1, the street out to y1, and the
// street on along the front of the left-hand neighbours' plot, behind the boundary wall's line, to x0. Past these
// lines it frays into the page over FRAY (scene.js groundColor), so nothing is solid underfoot from FRAY on. Their
// front wall carries ours on along the street to x0 (NEXT_FRONT); their yard behind it has no ground drawn
export const GROUND = { x0: WALL.x - 3 * K, x1: FRONT_X + 1.6 * K, y1: PARAPET.y1 + 2 * K };
export const FRAY = { solid: -1.15, gone: 1.55 };
// the far end of the row of houses, past the near neighbours' wall: the right-hand neighbours' house front runs on the
// building line (y = WALL.y0) to here, over their fraying floor
export const ROW_END = FRONT_X + NEAR.t + 3.2 * K;
export const NEXT_FRONT = { kind: 'box', name: 'next front', x0: GROUND.x0, x1: WALL.x - WALL_T, y0: PARAPET.y0, y1: PARAPET.y1, h: PARAPET.h };
// the left-hand neighbours' yard: behind the boundary wall and inside their front wall
export const inYard = (x, y) => x < WALL.x - WALL_T && y < PARAPET.y0;
/* how far (x, y) on the floor is past the drawn ground's edge, before the fray's noise: up to FRAY.solid it is
   always drawn, from FRAY.gone never; Infinity in the yard and inside the houses, which have none */
export function pastGround(x, y) {
  if (inYard(x, y) || y < WALL.y0) return Infinity;
  return Math.max(x - GROUND.x1, y - GROUND.y1, x < WALL.x ? GROUND.x0 - x : -Infinity);
}
