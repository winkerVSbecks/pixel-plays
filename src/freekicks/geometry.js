// The veranda's layout in world units (the engine's: +x runs to the bottom right of the screen, +y to the bottom left,
// z up). Pure numbers, no imports, so the physics runs in Node. The scene may retune these values; keep the names and shapes.
//
// The house wall is the plane x = WALL.x along the top left, its face towards +x. The taker kicks from the spots at
// +x (bottom right) towards it, so a kick's forward is -x and its sideways is y.

// the whole veranda's scale: every length below is K times its first layout, so the veranda fills the canvas.
// kick.js scales its paces, heights and bend by K too, so a kick's timing and bend against the goal stay the same
export const K = 1.45;

// the wall the goal is chalked on: its plane, its height, and how far it runs along y
export const WALL = { x: -5 * K, h: 4.2 * K, y0: -6 * K, y1: 6 * K };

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
// Two low things stand out on the floor, one in front of each widest spot. From each widest spot one of them blocks
// the straight line to the far top bin, and nothing else: from every spot the straight lines to the goal's centre and
// its near half are open (the tests check both). They are low, so a ball goes over them only with power that takes
// it over the bar too: into the far bin, it has to bend round. The scooter is parked on the house side (y < 0), the
// tulsi plant's masonry stand (its chaura) is on the street side; the leaves above it are not solid. The low front
// wall (the parapet) runs along the street, out of every kick's way.
export const OBSTACLES = [
  { kind: 'box', name: 'scooter', x0: 1.85 * K, x1: 3.65 * K, y0: -3.07 * K, y1: -2.4 * K, h: .9 * K },
  { kind: 'box', name: 'tulsi', x0: 2.12 * K, x1: 2.88 * K, y0: 2.37 * K, y1: 3.13 * K, h: .83 * K },
  { kind: 'box', name: 'parapet', x0: -5 * K, x1: 5 * K, y0: 5.8 * K, y1: 6.1 * K, h: .9 * K },
];

// the five kick spots, two kicks from each: nearest and most central first, the widest last. The widest stay far
// enough in from the front wall that it never hides a spot or the taker's feet
export const SPOTS = [
  { x: 2.5 * K, y: 0 },
  { x: 3 * K, y: 1.6 * K },
  { x: 3 * K, y: -1.6 * K },
  { x: 3.5 * K, y: 4.2 * K },
  { x: 3.5 * K, y: -4.2 * K },
];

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
