// The veranda's layout in world units (the engine's: +x runs to the bottom right of the screen, +y to the bottom left,
// z up). Pure numbers, no imports, so the physics runs in Node. The scene may retune these values; keep the names and shapes.
//
// The house wall is the plane x = WALL.x along the top left, its face towards +x. The taker kicks from the spots at
// +x (bottom right) towards it, so a kick's forward is -x and its sideways is y.

// the wall the goal is chalked on: its plane, its height, and how far it runs along y
export const WALL = { x: -5, h: 4.2, y0: -6, y1: 6 };

// the chalk goal on the wall: posts at y = left and y = right (left < right), crossbar at height bar, from the floor
export const GOAL = { left: -2.1, right: 2.1, bar: 2.6 };

// the two top-bin squares, one in each top corner inside the goal: y0..y1 along the wall, z0..z1 up it
const BIN = .9;
export const BINS = [
  { y0: GOAL.left, y1: GOAL.left + BIN, z0: GOAL.bar - BIN, z1: GOAL.bar },
  { y0: GOAL.right - BIN, y1: GOAL.right, z0: GOAL.bar - BIN, z1: GOAL.bar },
];

// solid things in the way. A cylinder: { kind: 'cylinder', x, y, r, h }. A box: { kind: 'box', x0, x1, y0, y1, h }.
// The two pillars hold up the roof, so they stand the wall's full height; from each widest spot one of them blocks
// the straight line to the far top corner. The parapet runs along the garden edge, out of every kick's way.
export const OBSTACLES = [
  { kind: 'cylinder', name: 'pillar', x: 1, y: -2.6, r: .35, h: WALL.h },
  { kind: 'cylinder', name: 'pillar', x: 1, y: 2.6, r: .35, h: WALL.h },
  { kind: 'box', name: 'parapet', x0: -5, x1: 5, y0: 5.8, y1: 6.1, h: .9 },
];

// the five kick spots, two kicks from each: nearest and most central first, the widest last
export const SPOTS = [
  { x: 2.5, y: 0 },
  { x: 3, y: 1.6 },
  { x: 3, y: -1.6 },
  { x: 3.5, y: 4.5 },
  { x: 3.5, y: -4.5 },
];

// a football, drawn a little large so it reads; gravity as cricket's
export const BALL_R = .25;
export const GRAVITY = 12;
