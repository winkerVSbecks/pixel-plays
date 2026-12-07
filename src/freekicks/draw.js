// Drawing a moment of Veranda Freekicks over the baked veranda: the taker, the ball and its shadow, the dust marks
// on the wall, and a flash where the ball knocks the scooter, the bike or the bucket. drawFrame(S) is a whole frame
// (main.js and the stories call it); the parts go between the scene's beginFrame() and endFrame(t), so the taker
// and the ball sit in the depth buffer with everything baked, and their shadows land with the rest.
import { bakedZ, bayerAt, clamp, COS, dynamicAdd, ground, groundZ, hash, H, pix, plot, project, rgb, S, shadowMask, SHADOW_X, SHADOW_Y, SIN, sphere, W, zb } from '../engine.js';
import { drawBody } from '../game/figures.js';
import { ballOf, planEnd } from './ball.js';
import { BALL_R, FRAY, pastGround, SPOTS, WALL } from './geometry.js';
import { beginFrame, endFrame } from './scene.js';
import { drawGuides } from './guides.js';
import { marked, STRIKE } from './state.js';
import { PALETTE, takerAt, walkerBody } from './taker.js';
import { clockOf } from './update.js';

// the ball: a white football with dark patches, a light rim so it holds against the grey wall and the shade
const LEATHER = [238, 236, 226], PATCH = rgb(62, 60, 72), RIM = rgb(255, 252, 238);
const DUST = rgb(226, 224, 214), DUST_DIM = rgb(192, 190, 182);
const FLASH = rgb(255, 250, 226), FLASH_WARM = rgb(255, 214, 120);

/* ---------- the ball ---------- */
// does pixel i show the floor itself, with nothing baked in front of it (the front wall, the gate, a stand)? Its baked
// depth is still the ground's own
const showsFloor = i => ground[i] === 1 && bakedZ[i] === groundZ[i];
// drawn as a figure is (flat bands, no dither); the pixels it wins in the depth buffer are its own, and its patches
// and rim go only on those. Nothing of it below the floor's level is drawn: in front of the boundary wall the floor
// is there, and behind it the picture has only the white page, where a ball falling into the neighbours' yard must
// not show (view.js seenShare counts the same). Past the drawn ground's edge (geometry.js pastGround: the fray of the
// street and the near neighbours' floor, and the neighbours' yard, which has none) the ball frays out with the ground:
// low there, none of it is drawn over the page (over the floor, a wall or a house front behind it, it is); from FADE_Z
// up it comes back over the page in a dither until it is all there at FADE_Z + FADE, high in the air. Returns how many pixels of it show
const FADE_Z = 1.5, FADE = 1.5;
export function drawBall(b, fade = 1) {
  const fray = pastGround(b.x, b.y) > FRAY.solid - .45, keep = clamp((b.z - FADE_Z) / FADE, 0, 1);
  const p = project(b.x, b.y, b.z), rp = BALL_R * 10;
  const x0 = Math.max(0, Math.floor(p.sx - rp) - 1), x1 = Math.min(W - 1, Math.ceil(p.sx + rp) + 1);
  const y0 = Math.max(0, Math.floor(p.sy - rp) - 1), y1 = Math.min(H - 1, Math.ceil(p.sy + rp) + 1);
  const before = [];
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) before.push(zb[iy * W + ix], pix[iy * W + ix]);
  sphere(b.x, b.y, b.z, BALL_R, LEATHER, 'solid');
  const own = new Set();
  let n = 0;
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++, n += 2) {
    const i = iy * W + ix;
    if (zb[i] === before[n]) continue;
    // the point of the ball's face this pixel shows (as the engine's sphere draws it), and its height
    const dx = (ix + .5 - p.sx) / rp, dy = (iy + .5 - p.sy) / rp, nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    if (b.z + BALL_R * (nz * SIN - dy * COS) < 0 || (fray && bakedZ[i] === -1e9 && bayerAt(ix, iy) >= keep) || bayerAt(ix, iy) >= fade) {
      zb[i] = before[n]; pix[i] = before[n + 1]; continue;
    }
    own.add(i);
  }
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
// a round shadow on the floor, as the engine's castShadow (no dither) but only on pixels that show the floor: the
// shadow pass darkens whatever is drawn at a ground pixel, so a disc spilling past the foot of the front wall would
// land on its face or the gate. (Not a test of the floor's depth at the middle with some slack: across one pixel the
// ground's depth runs over about .17, so any slack either drops the shadow on open floor or lets it onto the wall)
function floorShadow(x, y, z, r, strength) {
  const p = project(x + SHADOW_X * z, y + SHADOW_Y * z, 0);
  const rx = r * S * 1.05, ry = rx * SIN + 1;
  const y0 = Math.max(0, Math.floor(p.sy - ry)), y1 = Math.min(H - 1, Math.ceil(p.sy + ry));
  const x0 = Math.max(0, Math.floor(p.sx - rx)), x1 = Math.min(W - 1, Math.ceil(p.sx + rx));
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const dx = (ix + .5 - p.sx) / rx, dy = (iy + .5 - p.sy) / ry, i = iy * W + ix;
    if (dx * dx + dy * dy > 1 || !showsFloor(i)) continue;
    if (shadowMask[i] < strength) shadowMask[i] = strength;
  }
}
// its shadow, and a dark contact patch when it is low, on whatever floor is in view. Behind the boundary wall the
// wall takes the light first. (draws nothing while the ball itself is hidden: drawPlay calls it only when it shows)
export function ballShadow(b) {
  if (b.x < WALL.x && b.z - (WALL.x - b.x) / SHADOW_X < WALL.h) return;
  const lift = b.z - BALL_R;
  floorShadow(b.x, b.y, lift, BALL_R * .96, 1);
  if (b.z < BALL_R + .3) floorShadow(b.x, b.y, 0, BALL_R * .8, 2);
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
// for measuring scripts only: with show.ball false the frame is drawn without the ball (or its shadow), so the depth
// buffers of two frames differ exactly in the ball's visible pixels
export const show = { ball: true };
// how long the last kick's ball takes to fade out once a fresh one is on the spot
export const FADE_OUT = .3;
// a ball leaving past the ground's ragged edge (ball.js plan.frayed) fades out over GONE_FADE, ending GONE_LEAD before
// it is removed: no frame (main.js counts at most clock.js MAX_DT a frame) goes from some of it showing to none. Low
// over the page it is already dithered out with its height; a frame's fall could skip that fade's last few pixels
export const GONE_FADE = .15, GONE_LEAD = .05;
const leaving = (plan, tb) => plan.frayed ? clamp((plan.tGone - GONE_LEAD - tb) / GONE_FADE, 0, 1) : 1;
/* the balls to draw at the moment S is at: [{ b, fade, kick }], b from ballOf (or a fresh ball on the spot, kick
   null), fade 0 to 1. Between kicks, with a walker (the game, not the stories), the last kick's ball stays out while
   he walks back (turn.js 'walk'): where it came to rest, or, after a skip, rolling on to it, never jumping. Once he
   is there a fresh ball waits on the spot, and the last one, still rolling or not, fades out over FADE_OUT. On Play
   again the last session's last ball (S.leaving, session.js newSession) fades out the same way */
export function ballsOf(S) {
  const k = S.kick, { tb, phase } = clockOf(S), fresh = () => ({ b: { ...SPOTS[S.spot], z: BALL_R, rolled: 0, gone: false }, fade: 1, kick: null });
  if (S.walk && (!k || phase === 'done')) {
    const out = [], since = k?.cleared ? S.time - (k.clearedAt ?? -Infinity) : 0, left = S.leaving;
    if (!k && left && S.time - left.at < FADE_OUT) {
      const t = Math.min(S.time - left.kick.t0 - STRIKE, planEnd(left.kick.plan));
      out.push({ b: ballOf(left.kick.plan, t), fade: (1 - (S.time - left.at) / FADE_OUT) * leaving(left.kick.plan, t), kick: left.kick });
    }
    if (k && since < FADE_OUT) {
      const t = Math.min(tb, planEnd(k.plan));
      out.push({ b: ballOf(k.plan, t), fade: (1 - since / FADE_OUT) * leaving(k.plan, t), kick: k });
    }
    if (!k || k.cleared) out.push(fresh());
    return out;
  }
  if (!k) return [fresh()];
  return [{ b: ballOf(k.plan, tb), fade: leaving(k.plan, tb), kick: k }];
}
function placeBall({ b, fade }) {
  if (b.gone || !show.ball) return;
  if (drawBall(b, fade) && fade > .5) ballShadow(b);
}
// the moment S is at: the taker, the ball and the marks, between beginFrame and endFrame
export function drawPlay(S) {
  const k = S.kick, { s, phase } = clockOf(S);
  for (const m of S.marks) wallMark(m);
  if (k && marked(k, S.time)) {
    const age = clockOf(S).tb - k.plan.mark.t;
    wallMark(k.plan.mark, clamp(1 - age / .6, 0, 1));
    wallPuff(k.plan.mark, age);
  }
  // between kicks, with a walker, he stands or steps at the top of his run-up; in a kick, he runs up and strikes
  if (S.walk && (!k || phase === 'done')) drawBody(walkerBody(S.walk, S.time), PALETTE, dynamicAdd);
  else drawBody(k ? takerAt(k.launch.spot, k.aim, k.strike, s) : takerAt(SPOTS[S.spot], 0, 0, 0), PALETTE, dynamicAdd);
  for (const ball of ballsOf(S)) placeBall(ball);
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
