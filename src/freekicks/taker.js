// The taker: a boy in a plain red shirt, right-footed. He waits at the top of a short angled run-up behind the ball,
// runs in over three steps, plants his left foot beside the ball and strikes it with his right, follows through
// and stands watching. Drawn as a jointed figure (game/figures.js) from footfalls planned once per kick, so a planted
// foot never slides.
import { clamp, ease, lerp } from '../engine.js';
import { armAt, bodyFrame, ik, keyed, mixBody, SHIN, THIGH, UPPER_ARM, FOREARM, vAdd, vMix, vMul } from '../game/figures.js';
import { footAt, reachZ } from '../game/bowler.js';
import { CARRY, endFeet, kickYaw, poseOf, startOf, strikeHip, TAKER_K } from './walker.js';
import { SPOTS } from './geometry.js';
import { STRIKE } from './state.js';
import { clockOf } from './update.js';

export { TAKER_K, kickYaw, startOf } from './walker.js';
export const PALETTE = { shirt: [192, 46, 40], legs: [58, 64, 92], skin: [168, 112, 78], hair: [30, 26, 26] };

// his plan for one kick: the run's line and footfalls
const plans = new WeakMap();
function planOf(spot, yaw, strike) {
  const key = spot;
  const hit = plans.get(key);
  if (hit && hit.yaw === yaw && hit.strike === strike) return hit;
  const k = TAKER_K, f = [Math.cos(yaw), Math.sin(yaw)], left = [f[1], -f[0]], right = [-left[0], -left[1]];
  const start = startOf(spot, yaw);
  const hipAt = strikeHip(spot, yaw);
  const at = (u, side = 0) => ({ x: lerp(start.x, hipAt.x, u) + left[0] * side, y: lerp(start.y, hipAt.y, u) + left[1] * side });
  const runYaw = Math.atan2(hipAt.y - start.y, hipAt.x - start.x);
  const step = (foot, t0, t1, p, toe, lift) => ({ foot, t0, t1, x: p.x, y: p.y, toe, lift });
  const end = endFeet(spot, yaw), plant = end.L;
  // the striking foot: behind the ball, then through it (a little across it, by where on the ball he strikes)
  const contact = { x: spot.x - f[0] * .38 + right[0] * strike * .12, y: spot.y - f[1] * .38 + right[1] * strike * .12 };
  const land = end.R;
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
  const { feet, contact, land, f, k } = P, last = feet.R[2], fall = feet.R[3];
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
  // coming down after the follow-through it turns out to land at its toe angle, and his weight goes onto it over the
  // last of the swing (w, for reachZ), so his hips settle onto the landing leg rather than dropping on the frame it lands
  const down = clamp((s - STRIKE) / (fall.t0 - STRIKE), 0, 1);
  return { pos, toe: fall.toe * ease(clamp((s - .95) / (fall.t0 - .95), 0, 1)), w: down, planted: false };
}

/* the taker s seconds after the start of the run-up (s < 0 or no kick: waiting), for a kick from spot towards aim,
   struck at strike: a jointed-figure body spec for drawBody */
export function takerAt(spot, aim, strike, s) {
  const yaw = kickYaw(spot, aim), P = planOf(spot, yaw, strike), k = P.k;
  s = Math.max(0, s);
  const fL = footAt(P.feet.L, s);
  const fR = s > P.feet.R[2].t1 && s < P.feet.R[3].t0 ? strikeFoot(P, s) : footAt(P.feet.R, s);
  // the hips: along the run, quick in the middle, over the planted foot at the strike, then carried on a little
  const u = s < STRIKE ? keyed(s, [[.05, 0], [.3, .3], [STRIKE, 1]]) : 1 + CARRY * ease(clamp((s - STRIKE) / .4, 0, 1));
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

/* the taker standing or stepping between kicks, from the walker (walker.js) at time t: the same body as takerAt's
   at the start of the run-up (hips at 1.25 k over his feet, arms at his sides), with the foot in the air lifted.
   Just after a kick (W.from, set when the kick hands him over: { spot, aim, strike, s, t0 }) the kick's pose carries
   on from s and blends into this one over BLEND seconds: a kick skipped mid follow-through finishes it as he
   comes out of it */
export const BLEND = .5;
export function walkerBody(W, t) {
  const F = W.from, u = F ? (t - F.t0) / BLEND : 1;
  if (u >= 1) return standing(W, t);
  return mixBody(takerAt(F.spot, F.aim, F.strike, F.s + Math.max(0, t - F.t0)), standing(W, t), ease(clamp(u, 0, 1)));
}
function standing(W, t) {
  const k = TAKER_K, P = poseOf(W, t), yaw = P.yaw;
  const foot = f => ({ pos: [f.x, f.y, .12 + f.lift * .16 * k], toe: f.toe, w: f.lift ? .5 : 1, planted: !f.lift });
  const fL = foot(P.L), fR = foot(P.R);
  // a small dip and sway with each step
  const bob = P.stepping ? -.03 * Math.sin(Math.PI * P.w) : 0;
  const pelvis = [P.hip.x, P.hip.y, (1.25 + bob) * k];
  // his hips reach down to both feet, the one in the air too (it moves smoothly, so the height does): treating it as
  // off the ground would let them spring up the frame it lifts
  pelvis[2] = reachZ(pelvis, yaw, [fL, fR].map(f => ({ ...f, planted: true })), k);
  const body = { kind: 'kick', k, pelvis, hipYaw: yaw, chestYaw: yaw, lean: .04, roll: 0, footL: fL.pos, footR: fR.pos, toeL: yaw + fL.toe, toeR: yaw + fR.toe };
  const fr = bodyFrame(body);
  // arms at his sides, swinging a little against the step
  const sw = P.stepping ? .25 * Math.sin(Math.PI * P.w) * (W.step.foot === 'L' ? 1 : -1) : 0;
  body.handR = armAt(fr.shR, fr.fwd, .05 + sw, .8 * k);
  body.handL = armAt(fr.shL, fr.fwd, .05 - sw, .8 * k);
  body.poleR = vAdd(vMul(fr.fwd, -1), [0, 0, -.4]);
  body.poleL = vAdd(vMul(fr.fwd, -1), [0, 0, -.4]);
  return body;
}

/* ---------- the taker at a moment of the game ----------
   The body draw.js draws for the game state S: between kicks, with a walker (the game, not the stories), the walker;
   otherwise the kick's taker, or the taker waiting at his spot with no kick */
export function bodyOf(S) {
  const k = S.kick, { s, phase } = clockOf(S);
  if (S.walk && (!k || phase === 'done')) return walkerBody(S.walk, S.time);
  return k ? takerAt(k.launch.spot, k.aim, k.strike, s) : takerAt(SPOTS[S.spot], 0, 0, 0);
}
// the points of a body spec as drawBody places them: pelvis, neck, head, shoulders, hips, knees, ankles, elbows,
// hands ({ name: [x, y, z] })
export function bodyPoints(b) {
  const k = b.k, f = bodyFrame(b), hr = [-Math.sin(b.hipYaw), Math.cos(b.hipYaw), 0];
  const out = { pelvis: b.pelvis, neck: f.neck, head: f.head, shL: f.shL, shR: f.shR };
  for (const side of [-1, 1]) {
    const n = side < 0 ? 'L' : 'R', hip = vAdd(b.pelvis, vMul(hr, .15 * k * side)), ta = side < 0 ? b.toeL : b.toeR;
    const leg = ik(hip, side < 0 ? b.footL : b.footR, THIGH * k, SHIN * k, [Math.cos(ta), Math.sin(ta), .15]);
    const sh = side < 0 ? f.shL : f.shR, arm = ik(sh, side < 0 ? b.handL : b.handR, UPPER_ARM * k, FOREARM * k, side < 0 ? b.poleL : b.poleR);
    Object.assign(out, { ['hip' + n]: hip, ['knee' + n]: leg.mid, ['ankle' + n]: leg.end, ['toe' + n]: vAdd(leg.end, [Math.cos(ta) * .16 * k, Math.sin(ta) * .16 * k, -.04 * k]),
      ['elbow' + n]: arm.mid, ['hand' + n]: arm.end });
  }
  return out;
}
