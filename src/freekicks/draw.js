// Drawing a moment of Veranda Freekicks over the baked veranda: the taker, the ball and its shadow, the dust marks
// on the wall, and a flash where the ball knocks the scooter or the tulsi stand. drawFrame(S) is a whole frame
// (main.js and the stories call it); the parts go between the scene's beginFrame() and endFrame(t), so the taker
// and the ball sit in the depth buffer with everything baked, and their shadows land with the rest.
import { bakedZ, castShadow, clamp, dynamicAdd, hash, H, pix, plot, project, rgb, SHADOW_X, SHADOW_Y, sphere, W, zb } from '../engine.js';
import { drawBody } from '../game/figures.js';
import { ballOf } from './ball.js';
import { BALL_R, SPOTS, WALL } from './geometry.js';
import { beginFrame, endFrame } from './scene.js';
import { drawGuides } from './guides.js';
import { marked } from './state.js';
import { PALETTE, takerAt, walkerBody } from './taker.js';
import { clockOf } from './update.js';

// the ball: a white football with dark patches, a light rim so it holds against the grey wall and the shade
const LEATHER = [238, 236, 226], PATCH = rgb(62, 60, 72), RIM = rgb(255, 252, 238);
const DUST = rgb(226, 224, 214), DUST_DIM = rgb(192, 190, 182);
const FLASH = rgb(255, 250, 226), FLASH_WARM = rgb(255, 214, 120);

/* ---------- the ball ---------- */
// drawn as a figure is (flat bands, no dither); the pixels it wins in the depth buffer are its own, and its patches
// and rim go only on those. Returns how many pixels of it show
function drawBall(b) {
  const p = project(b.x, b.y, b.z), rp = BALL_R * 10;
  const x0 = Math.max(0, Math.floor(p.sx - rp) - 1), x1 = Math.min(W - 1, Math.ceil(p.sx + rp) + 1);
  const y0 = Math.max(0, Math.floor(p.sy - rp) - 1), y1 = Math.min(H - 1, Math.ceil(p.sy + rp) + 1);
  const before = [];
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) before.push(zb[iy * W + ix]);
  sphere(b.x, b.y, b.z, BALL_R, LEATHER, 'solid');
  const own = new Set();
  let n = 0;
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++, n++) if (zb[iy * W + ix] !== before[n]) own.add(iy * W + ix);
  // the rim first: the ball's upper-left edge, where none of the ball is above or to the left
  for (const i of own) if (!own.has(i - W) || !own.has(i - 1)) pix[i] = RIM;
  // two patches on opposite sides, turning over as it rolls: one is always in view, three pixels across and two high
  const a = b.rolled / BALL_R;
  for (const side of [1, -1]) {
    const t = a + (side < 0 ? Math.PI : 0), c = Math.cos(t);
    if (c < -.2) continue;
    const cx = Math.round(p.sx - .5 + Math.sin(t) * rp * .55), cy = Math.round(p.sy - .5 - .3 * rp * side * c);
    for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1]]) {
      const i = (cy + dy) * W + cx + dx;
      if (own.has(i)) pix[i] = PATCH;
    }
  }
  return own.size;
}
// is the floor at (x, y) in view, with nothing baked in front of it (the front wall, the gate, a stand)?
function floorSeen(x, y) {
  const p = project(x, y, 0), ix = Math.floor(p.sx), iy = Math.floor(p.sy);
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return false;
  return bakedZ[iy * W + ix] <= p.d + .05;
}
// its shadow, and a dark contact patch when it is low. Behind the boundary wall the wall takes the light first.
// None while the ball itself is hidden, and none where the floor it would fall on is: the shadow pass darkens
// whatever is drawn at that spot, so it would land on the front wall's face as a black ball
function ballShadow(b) {
  if (b.x < WALL.x && b.z - (WALL.x - b.x) / SHADOW_X < WALL.h) return;
  const lift = b.z - BALL_R;
  if (floorSeen(b.x + SHADOW_X * lift, b.y + SHADOW_Y * lift)) castShadow(b.x, b.y, lift, BALL_R * .96, 1, 0);
  if (b.z < BALL_R + .3 && floorSeen(b.x, b.y)) castShadow(b.x, b.y, 0, BALL_R * .8, 2, 0);
}

/* ---------- marks ---------- */
// a dusty print on the wall where the ball hit it: a ring of dust, a little scuffed inside. fresh: 0 to 1, bright
// just after the hit
function wallMark(m, fresh = 0) {
  const r = BALL_R * .9;
  for (let a = -r; a <= r; a += .05) for (let z = -r; z <= r; z += .05) {
    const d = Math.hypot(a, z) / r;
    if (d > 1) continue;
    const ring = d > .62, h = hash(Math.round((m.y + a) * 20), Math.round((m.z + z) * 20));
    if (!ring && h > .35 + fresh * .4) continue;
    if (ring && h < .18) continue;
    plot(WALL.x + .04, m.y + a, m.z + z, ring || fresh > .5 ? DUST : DUST_DIM);
  }
}
// chalk dust puffing off the wall just after a hit: specks drifting out from the print and falling
function wallPuff(m, age) {
  if (age < 0 || age > .45) return;
  const u = age / .45;
  for (let n = 0; n < 14; n++) {
    const ang = hash(n, 3) * 6.283, sp = .5 + hash(n, 5) * .8;
    if (hash(n, 9) < u) continue;   // specks go one by one
    plot(WALL.x + .08 + sp * age * 1.4, m.y + Math.cos(ang) * sp * age * 3, m.z + Math.sin(ang) * sp * age * 3 - 2.5 * age * age, n % 3 ? DUST : rgb(250, 248, 240));
  }
}
// a flash over the thing the ball knocked, drawn over everything: a hit on the scooter's far side is otherwise hidden
function thumpFlash(e, age) {
  if (age < 0 || age > .2) return;
  const p = project(e.at.x, e.at.y, e.at.z), r = 1 + Math.round(age / .2 * 3), cx = Math.round(p.sx), cy = Math.round(p.sy);
  // (over the baked veranda only: never over the taker or the ball in front of it)
  const put = (x, y, c) => { const i = y * W + x; if (x >= 0 && y >= 0 && x < W && y < H && zb[i] === bakedZ[i]) pix[i] = c; };
  put(cx, cy, FLASH);
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let k = r - 1; k <= r; k++) put(cx + dx * k, cy + dy * k, k === r ? FLASH_WARM : FLASH);
  }
  if (age > .06) for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) put(cx + dx * (r - 1), cy + dy * (r - 1), FLASH_WARM);
}

/* ---------- a frame ---------- */
// the moment S is at: the taker, the ball and the marks, between beginFrame and endFrame
export function drawPlay(S) {
  const k = S.kick, { s, tb, phase } = clockOf(S);
  for (const m of S.marks) wallMark(m);
  if (k && marked(k, S.time)) {
    const age = tb - k.plan.mark.t;
    wallMark(k.plan.mark, clamp(1 - age / .6, 0, 1));
    wallPuff(k.plan.mark, age);
  }
  // between kicks, with a walker (the game, not the stories), he stands or steps at the top of his run-up and a
  // fresh ball waits on the spot
  if (S.walk && (!k || phase === 'done')) {
    drawBody(walkerBody(S.walk, S.time), PALETTE, dynamicAdd);
    const b = { ...SPOTS[S.spot], z: BALL_R, rolled: 0, gone: false };
    if (drawBall(b)) ballShadow(b);
    return;
  }
  const spot = k ? k.launch.spot : SPOTS[S.spot];
  drawBody(k ? takerAt(spot, k.aim, k.strike, s) : takerAt(spot, 0, 0, 0), PALETTE, dynamicAdd);
  const b = k ? ballOf(k.plan, tb) : { ...spot, z: BALL_R, rolled: 0, gone: false };
  if (b.gone) return;
  if (drawBall(b)) ballShadow(b);
}
// drawn over the finished frame: the flash of a knock, and the guides for the player's turn
export function drawOverlay(S) {
  drawGuides(S);
  const k = S.kick;
  if (!k) return;
  const { tb } = clockOf(S);
  for (const e of k.plan.events) if (e.kind === 'thump' && e.speed > 3) thumpFlash(e, tb - e.t);
}
export function drawFrame(S) {
  beginFrame();
  drawPlay(S);
  endFrame(S.time);
  drawOverlay(S);
}
