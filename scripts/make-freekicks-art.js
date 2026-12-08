// Makes Veranda Freekicks' pixel art and writes it into public/veranda-freekicks/ (run with `npm run art`, after
// Gully Cricket's). Vite copies that folder into the build beside the page, so the page names each file by its own
// name, with no ../ (as Gully Cricket's page does at the root).
// The favicon and touch icon are authored on a small grid, like Gully Cricket's ball.
// Every picture is scaled up by a whole number, so each art pixel is a hard-edged block.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Grid, png, svg } from './png.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = 'public/veranda-freekicks/';
const out = (file, data) => { mkdirSync(dirname(join(ROOT, DIR + file)), { recursive: true }); writeFileSync(join(ROOT, DIR + file), data); console.log('wrote', DIR + file); };

/* ---------- the favicon: the game's football on 16×16 ----------
   The ball the game draws (freekicks/draw.js): white leather and dark patches. k ink outline, w the leather, s the
   leather turning away from the light (lower right), h a highlight on its upper left, p the patches: a pentagon in
   the middle and the edges of the five round it, so it reads as a classic panelled ball at 16 px. */
const BALL_16 = [
  '................',
  '.....kkkkkk.....',
  '...kkhppppwkk...',
  '..khwwwppwwwwk..',
  '..khwwwwwwwwsk..',
  '.kpwwwwwwwwwwpk.',
  '.kppwwwppwwwppk.',
  '.kpwwwppppwwwpk.',
  '.kwwwwppppwwwsk.',
  '.kwwwwppppwwssk.',
  '.kwwwwwwwwwwssk.',
  '..kpwwwwwwwspk..',
  '..kppwwwwwsppk..',
  '...kkpwwsspkk...',
  '.....kkkkkk.....',
  '................',
];
/* the game's ball colours: draw.js LEATHER 238,236,226 and PATCH 62,60,72, the engine's next ramp step down for the
   shaded leather, and draw.js RIM for the highlight */
const FOOTBALL = { k: '#1c1b19', w: '#eeece2', s: '#c0beb8', h: '#fffcee', p: '#3e3c48' };
const favicon = new Grid(16, 16);
favicon.sprite(BALL_16, FOOTBALL);
out('favicon.svg', svg(favicon));

/* ---------- the touch icon: the same ball ×9 (144px) centred on 180×180 paper, as Gully Cricket's ---------- */
const TOUCH_PAPER = '#f6f4ec';
const touch = new Grid(20, 20, TOUCH_PAPER);
touch.draw(favicon, 2, 2);
out('apple-touch-icon.png', png(touch, 9));

/* ---------- the link preview: behind the taker, looking at the goal ----------
   A camera the game doesn't have: close behind the boy, just above his head and off his left shoulder, looking at the goal
   chalked on the boundary wall. The engine only draws its one isometric view, so this is a small ray caster over the
   game's own layout (freekicks/geometry.js: the wall, the goal and its bins, the scooter, the bike, the bucket, the
   charpai, the planter and the front wall) and the scene's colours (freekicks/scene.js and props.js), shaded the
   engine's way: each colour's five-step ramp (engine.js rampOf), in flat bands with no dither, as the engine draws
   its figures and paints its walls. It renders a 240×126 grid, scaled ×5 to exactly 1200×630, and the title is
   lettered on as on Gully Cricket's preview (lettering.js). Nothing is random: the same pixels every run. */
const OG_W = 1200, OG_H = 630, PX = 5, AW = OG_W / PX, AH = OG_H / PX, SAFE = 60;

await import('./engine-node.js');
const { BAYER, rampOf } = await import('../src/engine.js');   // BAYER for the title's shading
const G = await import('../src/freekicks/geometry.js');
const { lettering, boxOf } = await import('./lettering.js');
const { WALL, GOAL, BINS, OBSTACLES, K, BALL_R, WALL_T, FRONT_X, NEAR, NEXT, POSTS } = G;
const thing = name => OBSTACLES.find(o => o.name === name);
const PARAPET = thing('parapet'), PLANTER_BOX = thing('planter');
const SIDE_Y = PARAPET.y1;

const hexOf = v => '#' + [v & 255, v >> 8 & 255, v >> 16 & 255].map(n => n.toString(16).padStart(2, '0')).join('');
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* vectors as [x, y, z] */
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const len = a => Math.sqrt(dot(a, a)), norm = a => mul(a, 1 / len(a));
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/* the scene's colours (scene.js, props.js, taker.js) */
const WASH = [238, 206, 136], WASH_RIM = [246, 230, 188], WHITE = [248, 247, 240], CEMENT = [196, 192, 182];
const CREAM = [242, 233, 212], BAND_C = [214, 188, 156], STRIP_C = [150, 132, 110];
const CHIP_LIGHT = [252, 249, 240], CHIP_DARK = [170, 162, 150], CHIP_RUST = [200, 138, 108];
const CHALK = [250, 249, 244], CHALK_DIM = [234, 232, 224], BIN_DUST = [222, 220, 212];
const TEAL = [64, 190, 200], GREEN_WOOD = [52, 142, 72], GLASS = [52, 62, 82];
const GRILLE_METAL = [56, 140, 118], GRILLE_DARK = [34, 84, 72], CHIPSTONE = [208, 202, 192], SOIL = [92, 70, 54], LEAF = [[64, 108, 60], [92, 132, 70], [124, 156, 82]];
const ROAD = [156, 152, 146];
const PAINT = [104, 160, 196], SEAT = [92, 58, 46], TYRE = [38, 38, 42], CHROME = [200, 202, 198];
const TRIKE = [222, 52, 44], TRIKE_SEAT = [250, 206, 40], BUCKET = [64, 138, 206];
const CHARPAI_FRAME = [128, 134, 136], NIWAR = [244, 236, 212], NIWAR_STRIPE = [70, 136, 218];
const SHIRT = [192, 46, 40], LEGS = [58, 64, 92], SKIN = [168, 112, 78], HAIR = [30, 26, 26], SHOE = [226, 222, 212];
const NUMBER = [248, 247, 240];
const LEATHER = [238, 236, 226], PATCH = [62, 60, 72];
const FLOOR_SHADE = [.86, .82, .87];   // the terrazzo's own shade (scene.js FLOOR_SHADE)

/* the light: from behind the camera, high and from the street side (+y), so the boy's back and the goal face are lit
   and his shadow falls ahead of him on the floor */
const LIGHT = norm([.55, .6, 1]);

/* ---------- the boy and the ball ----------
   He stands on SPOT facing the goal, the ball on the floor a stride or so ahead of him and to his left: a 10-year-old
   about 3.1 units tall (the game's taker is TAKER_K 1.12, about 27 px against a 33 px crossbar). The game's taker
   wears a plain red shirt (taker.js); here he has a white 7 on his back. He is built from rounded shapes (a signed
   distance field) in his own frame: f ahead, l to his left, up. */
const SPOT = { x: 4.55, y: -1.55 };
// (the game's world is drawn mirrored: facing -x, a person's left is +y, the street side, and it is screen left)
const FWD = norm([WALL.x - SPOT.x, GOAL.left * .15 - SPOT.y, 0]), LEFTV = [FWD[1], -FWD[0], 0];
const at = (f, l, z) => [SPOT.x + FWD[0] * f + LEFTV[0] * l, SPOT.y + FWD[1] * f + LEFTV[1] * l, z];
const BALL = at(2.9, .8, BALL_R);

const sdCapsule = (p, a, b, r) => {
  const pa = sub(p, a), ba = sub(b, a), h = clamp(dot(pa, ba) / dot(ba, ba), 0, 1);
  return len(sub(pa, mul(ba, h))) - r;
};
// an ellipsoid with radii along f, l and up (an approximate distance, good enough to march)
const sdEllipsoid = (p, c, rf, rl, rz) => {
  const d = sub(p, c), q = [dot(d, FWD) / rf, dot(d, LEFTV) / rl, d[2] / rz], k0 = len(q), k1 = len([q[0] / rf, q[1] / rl, q[2] / rz]);
  return k1 === 0 ? -Math.min(rf, rl, rz) : k0 * (k0 - 1) / k1;
};
const smin = (a, b, k) => { const h = clamp(.5 + .5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h); };

// his parts: [name, distance(p)], with the arms hanging a little out from his sides and his weight even
const SHOULDER = 2.36, HIP = 1.42;
const limbs = side => {
  const s = side;   // +1 his left, -1 his right
  const sh = at(.02, .4 * s, SHOULDER), el = at(.06, .52 * s, 1.83), wr = at(-.02, .56 * s, 1.34);
  const hp = at(0, .16 * s, HIP - .08), kn = at(-.04, .2 * s, .8), an = at(.04, .22 * s, .14);
  return [
    ['upper', p => sdCapsule(p, sh, el, .125)], ['fore', p => sdCapsule(p, el, wr, .1)], ['hand', p => sdEllipsoid(p, add(wr, [0, 0, -.1]), .09, .07, .12)],
    ['thigh', p => sdCapsule(p, hp, kn, .16)], ['shin', p => sdCapsule(p, kn, an, .115)], ['shoe', p => sdEllipsoid(p, at(-.12, .22 * s, .08), .24, .11, .09)],
  ];
};
const HEAD = at(-.02, 0, 2.88);
const PARTS = [
  ['torso', p => smin(sdEllipsoid(p, at(0, 0, 2.08), .23, .43, .42), sdEllipsoid(p, at(0, 0, 1.62), .21, .33, .36), .2)],
  ['shorts', p => sdEllipsoid(p, at(0, 0, 1.36), .22, .34, .24)],
  ['neck', p => sdCapsule(p, at(0, 0, 2.4), at(-.02, 0, 2.66), .1)],
  ['head', p => sdEllipsoid(p, HEAD, .28, .25, .3)],
  ['ear', p => Math.min(sdEllipsoid(p, add(HEAD, mul(LEFTV, .245)), .06, .04, .08), sdEllipsoid(p, add(HEAD, mul(LEFTV, -.245)), .06, .04, .08))],
  ...limbs(1), ...limbs(-1),
];
const BOY_C = at(0, 0, 1.6), BOY_R = 1.9;   // a sphere round all of him, to skip rays that miss
function boyDist(p) {
  let d = Infinity, part = null;
  for (const [name, f] of PARTS) { const v = f(p); if (v < d) { d = v; part = name; } }
  return { d, part };
}
// the 7 on his back, on a 5×7 grid of NUM cells, read from behind: centred on his spine, from NUM_TOP down
const SEVEN = ['#####', '#####', '...##', '..##.', '..##.', '.##..', '.##..'];
const NUM = .08, NUM_TOP = 2.33;
function shirtAt(p) {
  const d = sub(p, at(0, 0, 0)), back = -dot(d, FWD), u = -dot(d, LEFTV) / NUM + 2.5, v = (NUM_TOP - p[2]) / NUM;   // u: across his back, left to right as seen from behind
  if (back > .05 && u >= 0 && u < 5 && v >= 0 && v < 7 && SEVEN[Math.floor(v)][Math.floor(u)] === '#') return NUMBER;
  return SHIRT;
}
function boyColor(part, p) {
  switch (part) {
    case 'torso': return shirtAt(p);
    case 'upper': return p[2] > 1.98 ? SHIRT : SKIN;   // short sleeves
    case 'shorts': return LEGS;
    case 'thigh': return p[2] > 1.02 ? LEGS : SKIN;
    case 'shin': case 'hand': case 'fore': case 'ear': case 'neck': return SKIN;
    case 'shoe': return SHOE;
    case 'head': {
      // hair over the top and the back of his head, down to the nape; skin at the sides below his ears
      const d = sub(p, HEAD), z = d[2], f = dot(d, FWD);
      return z > -.12 || (z > -.2 && f < 0) ? HAIR : SKIN;
    }
  }
  return SKIN;
}
function marchBoy(o, d, tMax) {
  // skip rays that miss his bounding sphere
  const oc = sub(o, BOY_C), b = dot(oc, d), c = dot(oc, oc) - BOY_R * BOY_R;
  if (c > 0 && (b > 0 || b * b - c < 0)) return null;
  let t = Math.max(0, -b - Math.sqrt(Math.max(0, b * b - c)));
  for (let i = 0; i < 160 && t < tMax; i++) {
    const p = add(o, mul(d, t)), { d: dist, part } = boyDist(p);
    if (dist < .002) return { t, part };
    t += Math.max(dist * .9, .002);
  }
  return null;
}
const boyNormal = p => {
  const e = .004, f = q => boyDist(q).d;
  return norm([f(add(p, [e, 0, 0])) - f(sub(p, [e, 0, 0])), f(add(p, [0, e, 0])) - f(sub(p, [0, e, 0])), f(add(p, [0, 0, e])) - f(sub(p, [0, 0, e]))]);
};
// the ball: white leather, and a dark patch round each of the 12 pentagon centres (an icosahedron's corners)
const PHI = (1 + Math.sqrt(5)) / 2;
const PENTAS = [[0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI], [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0], [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1]]
  .map(v => norm(v)).map(v => { const a = .5, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[2] * s, v[1], v[0] * s + v[2] * c]; });
const ballColor = n => (PENTAS.some(c => dot(n, c) > .9) ? PATCH : LEATHER);

/* ---------- boxes: the walls, the houses and the things on the floor ---------- */
const boxes = [];
const addBox = (x0, y0, z0, x1, y1, z1, color, name) => boxes.push({ min: [x0, y0, z0], max: [x1, y1, z1], color, name });
function hitBox(bx, o, d, tMax) {
  let t0 = 0, t1 = tMax, axis = -1, sign = 0;
  for (let a = 0; a < 3; a++) {
    if (Math.abs(d[a]) < 1e-9) { if (o[a] < bx.min[a] || o[a] > bx.max[a]) return null; continue; }
    let ta = (bx.min[a] - o[a]) / d[a], tb = (bx.max[a] - o[a]) / d[a], s = -1;
    if (ta > tb) { [ta, tb] = [tb, ta]; s = 1; }
    if (ta > t0) { t0 = ta; axis = a; sign = s; }
    if (tb < t1) t1 = tb;
    if (t0 > t1) return null;
  }
  if (axis < 0) return null;
  const n = [0, 0, 0]; n[axis] = sign;
  return { t: t0, n };
}
const BACK = WALL.y0 - 5 * K, TOP = 6 * K * 1.12;
// the boundary wall and its coping (its goal face is at WALL.x)
addBox(WALL.x - WALL_T, WALL.y0, 0, WALL.x, SIDE_Y, WALL.h - .15, 'wall', 'wall');
addBox(WALL.x - WALL_T - .08, WALL.y0, WALL.h - .15, WALL.x + .08, SIDE_Y + .08, WALL.h, 'coping', 'wall');
// the family's white house, its front on WALL.y0
addBox(NEXT.x, BACK, 0, FRONT_X + NEAR.t, WALL.y0, TOP, 'house', 'house');
// the front wall past the gate, the gateposts and the planter along the street side
// (the physics' parapet runs through the gateway; the wall itself stops at the gateposts)
addBox(PARAPET.x0, PARAPET.y0, 0, POSTS[0].x0, PARAPET.y1, PARAPET.h, 'front', 'front');
addBox(POSTS[2].x1, PARAPET.y0, 0, PARAPET.x1, PARAPET.y1, PARAPET.h, 'front', 'front');
for (const p of POSTS) addBox(p.x0, p.y0, 0, p.x1, p.y1, p.h, 'post', 'post');
// the green iron gates between the posts (geometry.js GATES), each a panel of bars (scene.js GRILLE_METAL)
for (const g of G.GATES) addBox(g.x0, g.y0, .08, g.x1, g.y1, g.h, 'grille', 'gate');
addBox(PLANTER_BOX.x0, PLANTER_BOX.y0, 0, PLANTER_BOX.x1, PLANTER_BOX.y1, PLANTER_BOX.h, 'planter', 'planter');
// the things on the floor, in their own colours: the scooter (a body, a seat, a shield and handlebar), the child's
// tricycle, the bucket and the charpai
{
  const s = thing('scooter'), yc = (s.y0 + s.y1) / 2, w = (s.y1 - s.y0) / 2, L = s.x1 - s.x0;
  addBox(s.x0 + L * .05, yc - w * .2, .05, s.x0 + L * .18, yc + w * .2, .38, 'tyre', 'scooter');
  addBox(s.x0 + L * .8, yc - w * .2, .05, s.x0 + L * .95, yc + w * .2, .38, 'tyre', 'scooter');
  addBox(s.x0 + L * .55, s.y0 + w * .1, .2, s.x1, s.y1 - w * .1, s.h * .78, 'paint', 'scooter');
  addBox(s.x0 + L * .2, yc - w * .55, .22, s.x0 + L * .55, yc + w * .55, .34, 'paint', 'scooter');
  addBox(s.x0, s.y0 + w * .15, .2, s.x0 + L * .2, s.y1 - w * .15, s.h, 'paint', 'scooter');
  addBox(s.x0 + L * .58, s.y0 + w * .2, s.h * .78, s.x1 - L * .05, s.y1 - w * .2, s.h * .9, 'seat', 'scooter');
  addBox(s.x0 + L * .02, s.y0 - w * .25, s.h * .95, s.x0 + L * .1, s.y1 + w * .25, s.h * 1.05, 'chrome', 'scooter');
  const b = thing('bike'), byc = (b.y0 + b.y1) / 2, bl = b.x1 - b.x0;
  addBox(b.x0, byc - .05, 0, b.x0 + bl * .35, byc + .05, b.h * .62, 'tyre', 'bike');
  addBox(b.x1 - bl * .25, b.y0, 0, b.x1, b.y0 + .1, b.h * .42, 'tyre', 'bike');
  addBox(b.x1 - bl * .25, b.y1 - .1, 0, b.x1, b.y1, b.h * .42, 'tyre', 'bike');
  addBox(b.x0 + bl * .15, byc - .08, b.h * .3, b.x1 - bl * .1, byc + .08, b.h * .48, 'trike', 'bike');
  addBox(b.x0 + bl * .55, byc - .14, b.h * .48, b.x0 + bl * .8, byc + .14, b.h * .62, 'trikeSeat', 'bike');
  addBox(b.x0 + bl * .12, byc - .05, b.h * .3, b.x0 + bl * .22, byc + .05, b.h, 'trike', 'bike');
  addBox(b.x0 + bl * .1, b.y0 - .02, b.h * .92, b.x0 + bl * .2, b.y1 + .02, b.h, 'chrome', 'bike');
  const k = thing('bucket');
  addBox(k.x0, k.y0, 0, k.x1, k.y1, k.h, 'bucket', 'bucket');
  const c = thing('charpai');
  addBox(c.x0, c.y0, c.h - .1, c.x1, c.y1, c.h, 'niwar', 'charpai');
  for (const [x, y] of [[c.x0, c.y0], [c.x1 - .1, c.y0], [c.x0, c.y1 - .1], [c.x1 - .1, c.y1 - .1]]) addBox(x, y, 0, x + .1, y + .1, c.h, 'frame', 'charpai');
}

/* ---------- what each surface shows ---------- */
// the goal chalked on the wall's face (scene.js chalkGoal): posts, crossbar, and a rubbed-in square in each top corner
function goalAt(y, z) {
  const { left, right, bar } = GOAL, post = .11, line = .085;
  if ((Math.abs(y - left) < post || Math.abs(y - right) < post) && z < bar + line) return CHALK;
  if (Math.abs(z - bar) < line && y > left - post && y < right + post) return CHALK;
  for (const b of BINS) {
    if (y < b.y0 || y > b.y1 || z < b.z0 - .1 || z > b.z1) continue;
    if (Math.abs(y - b.y0) < .11 || Math.abs(y - b.y1) < .11 || Math.abs(z - b.z0) < .09) return CHALK;
    return hash(Math.round(y * 30), Math.round(z * 30)) > .2 ? BIN_DUST : CHALK_DIM;
  }
  return null;
}
// the white house's front, as the game draws it: a porch and grilled windows on the ground floor under a ledge, a
// band of teal windows, a balcony with a white railing, green-shuttered windows above and a roof band
const L = { ledge: 2.45 * K * 1.12, band0: 2.62 * K * 1.12, balcony: 3.32 * K * 1.12, floor1: 3.48 * K * 1.12, band1: 5.05 * K * 1.12, roof: 5.65 * K * 1.12 };
function houseFront(x, z) {
  if (z > L.roof) return WHITE;
  if (z > L.band1 - .55 && z < L.band1 - .1) return (Math.abs(((x + 40) % 1.1) - .55) < .45) ? TEAL : WHITE;
  if (z > L.floor1 + .45 && z < L.band1 - .9) return (Math.abs(((x + 40) % 2.6) - 1.3) < .55) ? GREEN_WOOD : WHITE;
  if (z > L.balcony && z < L.balcony + .85 * K) return (Math.abs(((x + 40) % .3) - .15) < .06) ? WHITE : [196, 196, 192];
  if (z > L.band0 && z < L.balcony - .15) return (Math.abs(((x + 40) % 1.1) - .55) < .45) ? TEAL : WHITE;
  if (z > L.ledge) return WHITE;
  if (z > .6 && z < 2.6 && Math.abs(((x + 40) % 3.4) - 1.7) < .7) return Math.abs(((x + 40) % .3) - .15) < .05 ? [236, 238, 230] : GLASS;
  if (z < .3 * K) return CEMENT;
  return WHITE;
}
function boxColor(bx, p, n) {
  switch (bx.color) {
    case 'wall': if (n[0] > .5) return goalAt(p[1], p[2]) || WASH; return WASH;
    case 'coping': return WASH_RIM;
    case 'house': return n[1] > .5 ? houseFront(p[0], p[2]) : WHITE;
    case 'front': return WASH;
    case 'post': return CHIPSTONE;
    case 'grille': return (p[2] > .2 && p[2] < 1.45 && Math.abs(((p[0] + 40) % .3) - .15) < .08) ? GRILLE_DARK : GRILLE_METAL;
    case 'planter': {
      if (n[2] > .5) return hash(Math.floor(p[0] * 6), Math.floor(p[1] * 6)) > .35 ? LEAF[Math.floor(hash(Math.floor(p[0] * 3), 9) * 3)] : SOIL;
      return WASH;
    }
    case 'tyre': return TYRE;
    case 'paint': return PAINT;
    case 'seat': return SEAT;
    case 'chrome': return CHROME;
    case 'trike': return TRIKE;
    case 'trikeSeat': return TRIKE_SEAT;
    case 'bucket': return BUCKET;
    case 'niwar': return Math.abs(((p[0] + 40) % .48) - .24) < .06 ? NIWAR_STRIPE : NIWAR;
    case 'frame': return CHARPAI_FRAME;
  }
  return WHITE;
}
// the terrazzo (scene.js terrazzo): cream panels between thin dark strips, a darker band round the edge, and chips.
// fp is the floor's footprint under one pixel, so the strips stay a pixel wide and the chips stop at a distance
const PANEL = 1.6 * K, BAND = .55 * K, STRIP = .1;
function floorColor(x, y, fp) {
  if (y > SIDE_Y) return y < SIDE_Y + 2 * K ? ROAD : null;
  const inset = Math.min(x - WALL.x, y - WALL.y0, FRONT_X - x, (x < PLANTER_BOX.x1 ? PLANTER_BOX.y0 : PARAPET.y0) - y);
  const sw = Math.max(STRIP / 2, fp * .5);
  if (Math.abs(inset - BAND) < sw) return STRIP_C;
  const field = inset > BAND, px = (x - WALL.x - BAND) / PANEL, py = (y - WALL.y0 - BAND) / PANEL;
  if (field && (Math.abs(px - Math.round(px)) * PANEL < sw || Math.abs(py - Math.round(py)) * PANEL < sw)) return STRIP_C;
  const c = .1, cx = Math.floor(x / c), cy = Math.floor(y / c);
  if (fp < c * 1.2 && hash(cx * 7 + 3, cy * 13 + 5) < .22) {
    const pick = hash(cx + 7, cy + 7);
    return pick < .55 ? CHIP_LIGHT : pick < .9 ? CHIP_DARK : CHIP_RUST;
  }
  return field ? CREAM : BAND_C;
}

/* ---------- casting ---------- */
// the nearest thing along a ray: { t, kind: 'boy' | 'ball' | 'box' | 'floor', ... }
function cast(o, d, tMax = 200) {
  let best = null;
  if (d[2] < 0) { const t = -o[2] / d[2]; if (t < tMax) best = { t, kind: 'floor', n: [0, 0, 1] }; }
  for (const bx of boxes) { const h = hitBox(bx, o, d, best ? best.t : tMax); if (h && (!best || h.t < best.t)) best = { t: h.t, kind: 'box', n: h.n, bx }; }
  {
    const oc = sub(o, BALL), b = dot(oc, d), c = dot(oc, oc) - BALL_R * BALL_R, disc = b * b - c;
    if (disc > 0) { const t = -b - Math.sqrt(disc); if (t > 1e-4 && (!best || t < best.t)) best = { t, kind: 'ball' }; }
  }
  const boy = marchBoy(o, d, best ? best.t : tMax);
  if (boy) best = { t: boy.t, kind: 'boy', part: boy.part };
  return best;
}
const inShadow = p => !!cast(add(p, mul(LIGHT, .02)), LIGHT, 60);

/* the camera: behind the boy's left shoulder, just above the top of his head (3.18), looking at the goal. It frames
   the goal at the upper middle under the title, and him at the right from the head down past the 7 */
const EYE = at(-2.45, 1.42, 3.22), LOOK = [WALL.x, 1.6, 1.66], FOCAL = 112;   // FOCAL: px per unit at 1 unit away
const CF = norm(sub(LOOK, EYE)), CR = norm(cross([0, 0, 1], CF)), CU = cross(CF, CR);
// (screen right is the house's side, -y, as in the game: there the house stands to the right of the goal wall)
// a point to the art grid
const toScreen = q => { const v = sub(q, EYE), z = dot(v, CF); return { x: AW / 2 + FOCAL * dot(v, CR) / z, y: AH / 2 - FOCAL * dot(v, CU) / z }; };
// DEBUG=1 prints where some points land on the grid, for framing
if (process.env.DEBUG) for (const [n, q] of [['goal left foot', [WALL.x, GOAL.left, 0]], ['goal right top', [WALL.x, GOAL.right, GOAL.bar]], ['wall top mid', [WALL.x, 0, WALL.h]], ['head top', at(0, 0, 3.18)], ['waist', at(0, 0, 1.4)], ['ball', BALL], ['seven', at(0, 0, 2.0)], ['shoulder L', at(0, .45, 2.36)], ['shoulder R', at(0, -.45, 2.36)]])
  console.log(n, JSON.stringify(toScreen(q), (k, v) => typeof v === 'number' ? Math.round(v) : v));

const INK = '#1e1c2b';   // the darkest tone the engine paints, as on Gully Cricket's preview
const BAND_OF = s => 2.2 + s * 2.2;   // a lit fraction 0..1 to a ramp position: 2.2 in shade, the colour itself (3) half lit, 4.4 facing the light
const scene = new Grid(AW, AH), ids = new Array(AW * AH).fill(null), depth = new Float32Array(AW * AH);
for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) {
  const sx = (i + .5 - AW / 2) / FOCAL, sy = (j + .5 - AH / 2) / FOCAL;
  const d = norm(add(CF, add(mul(CR, sx), mul(CU, -sy))));
  const hit = cast(EYE, d);
  const k = j * AW + i;
  if (!hit) { scene.p[k] = null; continue; }
  const p = add(EYE, mul(d, hit.t));
  depth[k] = hit.t;
  let base, n;
  if (hit.kind === 'boy') { n = boyNormal(p); base = boyColor(hit.part, p); ids[k] = 'boy'; }
  else if (hit.kind === 'ball') { n = norm(sub(p, BALL)); base = ballColor(n); ids[k] = 'ball'; }
  else if (hit.kind === 'box') { n = hit.n; base = boxColor(hit.bx, p, n); ids[k] = hit.bx.name; }
  else {
    n = hit.n; ids[k] = 'floor';
    const fp = hit.t / FOCAL / Math.max(.15, -d[2]);
    base = floorColor(p[0], p[1], fp);
    if (!base) { ids[k] = null; continue; }
    // the floor shades the game's way: its own colour, a step down in shadow
    const shade = inShadow(p) ? FLOOR_SHADE : [1, 1, 1];
    scene.p[k] = hexOf(255 << 24 | (base[2] * shade[2]) << 16 | (base[1] * shade[1]) << 8 | (base[0] * shade[0]));
    continue;
  }
  const lit = Math.max(0, dot(n, LIGHT)) * (inShadow(p) ? 0 : 1);
  // one even tone per face, as the game paints its walls (scene.js fresh), and flat bands on the boy and the ball;
  // the white 7 stays white, as printed numbers do
  const pos = Math.max(BAND_OF(.15 + .85 * lit), base === NUMBER ? 3 : 0);
  scene.p[k] = hexOf(rampOf(base)[clamp(Math.floor(pos), 0, 4)]);
}
// an outline in the game's ink round the boy and the ball, where they stand in front of something further off, so
// they hold against the floor and the wall
for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) {
  const k = j * AW + i;
  if (ids[k] !== 'boy' && ids[k] !== 'ball') continue;
  const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => {
    const x = i + a, y = j + b;
    if (x < 0 || y < 0 || x >= AW || y >= AH) return false;
    const q = y * AW + x;
    return ids[q] !== ids[k] && (ids[q] === null || depth[q] > depth[k] + .4);
  });
  if (edge) scene.p[k] = INK;
}

const og = new Grid(OG_W, OG_H, '#ffffff');
for (let j = 0; j < AH; j++) for (let i = 0; i < AW; i++) { const c = scene.p[j * AW + i]; if (c) og.rect(i * PX, j * PX, PX, PX, c); }

/* ---------- the title: VERANDA FREEKICKS, lettered as Gully Cricket's is ----------
   Two lines, both condensed, on the white page and the top of the wall at the top left, clear of the goal. VERANDA
   in the wall's warm yellow wash and FREEKICKS in the boy's red shirt: each ramp is the engine's own ramp of that
   colour (rampOf), lit along the top in its brightest step. The side and outline are the game's ink. */
const LOGO = PX;
const rampHex = (c, a, b) => rampOf(c).slice(a, b).reverse().map(hexOf);
const TITLE = [
  { text: 'VERANDA', cols: [2, 2, 1, 1, 2, 2], rows: [2, 2, 1, 2, 1, 2, 2], gap: 2, ramp: rampHex(WASH, 2, 4), lit: hexOf(rampOf(WASH)[4]) },
  { text: 'FREEKICKS', cols: [2, 2, 1, 1, 2, 2], icols: [2, 2, 2, 2], rows: [2, 2, 1, 2, 1, 2, 2], gap: 2, ramp: rampHex(SHIRT, 2, 4), lit: hexOf(rampOf(SHIRT)[4]) },
];
const TITLE_AT = { right: 760, top: 60 };
const title = lettering(TITLE, { width: OG_W, height: OG_H, px: LOGO, depth: 2, lead: 1, edge: 2, ink: INK, ...TITLE_AT, bayer: BAYER });
const titleBox = boxOf(title, LOGO);
// it keeps SAFE clear of every edge, for apps that crop, and never lies over the goal, the boy or the ball
const near = (b, x, y) => x >= b.x0 && x < b.x1 && y >= b.y0 && y < b.y1;
if (titleBox.x0 < SAFE || titleBox.y0 < SAFE || titleBox.x1 > OG_W - SAFE || titleBox.y1 > OG_H - SAFE) throw new Error(`the title comes within ${SAFE}px of an edge: ${JSON.stringify(titleBox)}`);
const goalPts = [[WALL.x, GOAL.left - .2, 0], [WALL.x, GOAL.right + .2, 0], [WALL.x, GOAL.left - .2, GOAL.bar + .2], [WALL.x, GOAL.right + .2, GOAL.bar + .2]].map(toScreen);
const goalBox = { x0: Math.min(...goalPts.map(q => q.x)) * PX, x1: Math.max(...goalPts.map(q => q.x)) * PX, y0: Math.min(...goalPts.map(q => q.y)) * PX, y1: Math.max(...goalPts.map(q => q.y)) * PX };
for (let y = 0; y < title.h; y++) for (let x = 0; x < title.w; x++) {
  if (title.get(x, y) === null) continue;
  if (near(goalBox, x * LOGO, y * LOGO)) throw new Error(`the title covers the goal at (${x * LOGO}, ${y * LOGO})`);
  const under = ids[Math.floor(y * LOGO / PX) * AW + Math.floor(x * LOGO / PX)];
  if (under === 'boy' || under === 'ball') throw new Error(`the title covers the ${under} at (${x * LOGO}, ${y * LOGO})`);
}
for (let y = 0; y < title.h; y++) for (let x = 0; x < title.w; x++) { const c = title.get(x, y); if (c !== null) og.rect(x * LOGO, y * LOGO, LOGO, LOGO, c); }
// the boy must fill a good part of the frame, and the 7 be in view whole
let boyPx = 0;
for (const id of ids) if (id === 'boy') boyPx++;
if (boyPx < .08 * ids.length) throw new Error(`the boy fills only ${(100 * boyPx / ids.length).toFixed(1)}% of the frame`);
// (the 7's corners, on his back: the number sits on a curve, so its foot is a little nearer the camera than its top)
const seven = [[.22, NUM_TOP], [-.22, NUM_TOP], [.22, NUM_TOP - 7 * NUM], [-.22, NUM_TOP - 7 * NUM]].map(([l, z]) => toScreen(at(-.2, l, z)));
if (seven.some(q => q.x < 2 || q.y < 2 || q.x >= AW - 2 || q.y >= AH - 4)) throw new Error('the 7 is cut off: ' + JSON.stringify(seven));
console.log('title box', JSON.stringify(titleBox), 'goal', JSON.stringify(goalBox, (k, v) => typeof v === 'number' ? Math.round(v) : v), 'boy', (100 * boyPx / ids.length).toFixed(1) + '% of the frame');
out('og.png', png(og));
