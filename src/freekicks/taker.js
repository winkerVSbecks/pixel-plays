// The taker: a boy in a plain red shirt, right-footed. He waits at the top of a short angled run-up behind the ball,
// runs in over three steps, plants his left foot beside the ball and strikes it with his right, follows through
// and stands watching. Drawn as a jointed figure (game/figures.js) from footfalls planned once per kick, so a planted
// foot never slides.
import { clamp, ease, lerp } from '../engine.js';
import { armAt, bodyFrame, keyed, vAdd, vMix, vMul } from '../game/figures.js';
import { footAt, reachZ } from '../game/bowler.js';
import { FRONT_X, OBSTACLES, WALL } from './geometry.js';
import { STRIKE } from './state.js';

// his size against the veranda: the goal's crossbar comes up to about his raised hand, the door is a head taller
export const TAKER_K = 1.12;
export const PALETTE = { shirt: [192, 46, 40], legs: [58, 64, 92], skin: [168, 112, 78], hair: [30, 26, 26] };

// where the run-up can start, in order of preference: [back, side] — this far behind the ball along the kick and
// this far to his left (negative: his right). He is right-footed, so he likes to come from the left. The first that
// stands on the floor clear of the walls and keeps him off the ball on screen wins: from behind he is nearer the
// camera than the ball, and straight behind it on screen he would hide it
const STARTS = [[1.8, .35], [1.8, 1], [1.3, 1], [1.8, -.6], [1.3, -.9], [1.3, .35]];
const CLEAR = .75;                                    // across the screen from the ball (x - y), about 7 px
const PARAPET = OBSTACLES.find(o => o.name === 'parapet');
// the floor he may wait on: in from the near wall, the house, and far enough in from the front wall (it stands
// 1.3 high) that it doesn't hide his feet
const ROOM = { x1: FRONT_X - .45, y0: WALL.y0 + .5, y1: PARAPET.y0 - 1.7 };

// which way he kicks from a spot: towards the point on the wall the ball sets off at
export function kickYaw(spot, aim) { return Math.atan2(aim - spot.y, WALL.x - spot.x); }
// where he waits, facing the ball, before he runs in
export function startOf(spot, yaw) {
  const f = [Math.cos(yaw), Math.sin(yaw)], left = [f[1], -f[0]];
  const at = ([back, side]) => ({ x: spot.x - f[0] * back + left[0] * side, y: spot.y - f[1] * back + left[1] * side });
  const across = p => Math.abs(p.x - p.y - (spot.x - spot.y));
  const fits = p => p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;
  const options = STARTS.map(at), room = options.filter(fits);
  return room.find(p => across(p) >= CLEAR) || (room.length ? room : options).reduce((a, b) => across(b) > across(a) ? b : a);
}

// his plan for one kick: the run's line and footfalls
const plans = new WeakMap();
function planOf(spot, yaw, strike) {
  const key = spot;
  const hit = plans.get(key);
  if (hit && hit.yaw === yaw && hit.strike === strike) return hit;
  const k = TAKER_K, f = [Math.cos(yaw), Math.sin(yaw)], left = [f[1], -f[0]], right = [-left[0], -left[1]];
  const start = startOf(spot, yaw);
  // at the strike his hips are a little behind and to the left of the ball, over his planted left foot
  const hipAt = { x: spot.x - f[0] * .42 * k + left[0] * .3 * k, y: spot.y - f[1] * .42 * k + left[1] * .3 * k };
  const at = (u, side = 0) => ({ x: lerp(start.x, hipAt.x, u) + left[0] * side, y: lerp(start.y, hipAt.y, u) + left[1] * side });
  const runYaw = Math.atan2(hipAt.y - start.y, hipAt.x - start.x);
  const step = (foot, t0, t1, p, toe, lift) => ({ foot, t0, t1, x: p.x, y: p.y, toe, lift });
  const plant = { x: spot.x - f[0] * .1 + left[0] * .38 * k, y: spot.y - f[1] * .1 + left[1] * .38 * k };
  // the striking foot: behind the ball, then through it (a little across it, by where on the ball he strikes)
  const contact = { x: spot.x - f[0] * .38 + right[0] * strike * .12, y: spot.y - f[1] * .38 + right[1] * strike * .12 };
  const land = { x: spot.x + f[0] * .55 * k + right[0] * .12, y: spot.y + f[1] * .55 * k + right[1] * .12 };
  const s0 = at(0, .13 * k), s1 = at(0, -.13 * k);
  const feet = {
    L: [step('L', -1e9, .16, s0, 0, 0), step('L', .3, .4, at(.42, .12 * k), 0, .2 * k), step('L', .6, 1e9, plant, -.15, .26 * k)],
    R: [step('R', -1e9, .05, s1, 0, 0), step('R', .18, .28, at(.15, -.12 * k), 0, .18 * k), step('R', .44, .52, at(.7, -.14 * k), 0, .22 * k),
      step('R', 1.18, 1e9, land, .2, .3 * k)],
  };
  const p = { yaw, runYaw, start, hipAt, feet, f, left, right, contact, land, k };
  plans.set(key, p);
  return p;
}

// the striking (right) foot from its last step to its landing after the strike: back, through the ball, up, down
function strikeFoot(P, s) {
  const { feet, contact, land, f, k } = P, last = feet.R[2];
  const back = { x: contact.x - f[0] * .55 * k, y: contact.y - f[1] * .55 * k };
  const high = { x: land.x + f[0] * .35 * k + P.left[0] * .3 * k, y: land.y + f[1] * .35 * k + P.left[1] * .3 * k }; // across his body
  // [time, x, y, z]: from the toe-off behind, swung back and up at the heel, through the ball low, up in front
  const keys = [[last.t1, last.x, last.y, .12], [.7, back.x, back.y, .5 * k], [STRIKE, contact.x, contact.y, .2], [.95, high.x, high.y, .85 * k], [1.18, land.x, land.y, .12]];
  const pos = [1, 2, 3].map(j => keyed(s, keys.map(q => [q[0], q[j]])));
  // the swing through the ball is fast: no easing out of the back-lift into the contact
  if (s > .7 && s < STRIKE) {
    const u = (s - .7) / (STRIKE - .7), e = u * u;
    return { pos: [lerp(back.x, contact.x, e), lerp(back.y, contact.y, e), lerp(.5 * k, .2, e)], toe: 0, w: 0, planted: false };
  }
  return { pos, toe: 0, w: 0, planted: false };
}

/* the taker s seconds after the start of the run-up (s < 0 or no kick: waiting), for a kick from spot towards aim,
   struck at strike: a jointed-figure body spec for drawBody */
export function takerAt(spot, aim, strike, s) {
  const yaw = kickYaw(spot, aim), P = planOf(spot, yaw, strike), k = P.k;
  s = Math.max(0, s);
  const fL = footAt(P.feet.L, s);
  const fR = s > P.feet.R[2].t1 && s < P.feet.R[3].t0 ? strikeFoot(P, s) : footAt(P.feet.R, s);
  // the hips: along the run, quick in the middle, over the planted foot at the strike, then carried on a little
  const u = s < STRIKE ? keyed(s, [[.05, 0], [.3, .3], [STRIKE, 1]]) : 1 + .22 * ease(clamp((s - STRIKE) / .4, 0, 1));
  const hx = lerp(P.start.x, P.hipAt.x, u), hy = lerp(P.start.y, P.hipAt.y, u);
  const lean = keyed(s, [[0, .04], [.25, .22], [.55, .2], [.7, .05], [STRIKE, -.18], [1, .1], [1.4, .04]]);
  // the hips and chest turn: open to the run, wound up against the swing, then square to the kick
  const turn = keyed(s, [[.05, 0], [.3, P.runYaw - yaw], [.62, -.35], [STRIKE, .15], [1.05, .3], [1.5, 0]]);
  const roll = keyed(s, [[.55, 0], [.7, -.14], [STRIKE, -.2], [1.1, 0]]);
  const bob = s > .15 && s < .62 ? .05 * Math.sin((s - .15) / .14 * Math.PI) : 0;
  const z = (1.25 - .06 * clamp(s / .2, 0, 1) * (s < 1.3 ? 1 : 0) + bob + keyed(s, [[.62, 0], [STRIKE, -.08], [1.1, 0]])) * k;
  const hipYaw = yaw + turn;
  const pelvis = [hx, hy, z];
  pelvis[2] = reachZ(pelvis, hipYaw, [fL, fR], k);
  const body = { kind: 'kick', k, pelvis, hipYaw, chestYaw: yaw + turn * .6, lean, roll, footL: fL.pos, footR: fR.pos, toeL: yaw + fL.toe, toeR: yaw + fR.toe };
  const fr = bodyFrame(body), dir = [Math.cos(yaw), Math.sin(yaw), 0], left = [P.left[0], P.left[1], 0];
  // arms: at his sides waiting; pumping on the run; at the strike the left arm flies out wide for balance and the
  // right swings back across
  const run = clamp((s - .08) / .15, 0, 1) * (1 - clamp((s - .55) / .1, 0, 1));
  const swing = Math.sin((s - .05) / .26 * Math.PI);
  let hR = armAt(fr.shR, fr.fwd, swing * .9 * run + .05, .8 * k), hL = armAt(fr.shL, fr.fwd, -swing * .9 * run + .05, .8 * k);
  const wide = ease(clamp((s - .55) / .2, 0, 1)) * (1 - ease(clamp((s - 1.15) / .4, 0, 1)));
  hL = vMix(hL, vAdd(vAdd(fr.shL, vMul(left, .78 * k)), [0, 0, .12 * k]), wide);
  hR = vMix(hR, armAt(fr.shR, dir, .6, .85 * k, vMul(left, -.25 * k)), wide);
  body.handR = hR; body.handL = hL;
  body.poleR = vAdd(vMul(fr.fwd, -1), [0, 0, -.4]);
  body.poleL = vMix(vAdd(vMul(fr.fwd, -1), [0, 0, -.4]), [0, 0, -1], wide);
  return body;
}
