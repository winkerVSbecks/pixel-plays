// Where the taker stands between kicks, and how he gets there without jumping: one foot at a time.
// Pure numbers, no engine, so it runs in Node. taker.js draws him from what is here.
//
// While the player aims, he waits at the top of his run-up for the aim of the moment (stanceAt). When the aim moves
// that spot, he steps to it: a short shuffle for a small change, a walk for a big one (back from where he finished
// the last kick, or to another spot). The run-up starts from exactly this stance, so the kick picks up where the
// walk left off.
import { FRONT_X, OBSTACLES, WALL } from './geometry.js';

// his size against the veranda: the goal's crossbar comes up to about his raised hand, the door is a head taller
export const TAKER_K = 1.12;

// where the run-up can start, in order of preference: [back, side] — this far behind the ball along the kick and
// this far to his left (negative: his right). He is right-footed, so he likes to come from the left. The first that
// stands on the floor clear of the walls and keeps him off the ball on screen wins: from behind he is nearer the
// camera than the ball, and straight behind it on screen he would hide it
const STARTS = [[1.8, .35], [1.8, 1], [1.3, 1], [1.8, -.6], [1.3, -.9], [1.3, .35]];
const CLEAR = .75;                                    // across the screen from the ball (x - y), about 7 px
const PARAPET = OBSTACLES.find(o => o.name === 'parapet');
// the floor he may wait on: in from the near wall, the house, and far enough in from the front wall (it stands
// 1.3 high) that it doesn't hide his feet: his shoes reach about .3 past this line, and the floor still shows
// between them and the wall's coping on screen
const ROOM = { x1: FRONT_X - .45, y0: WALL.y0 + .5, y1: PARAPET.y0 - 2.1 };

// which way he kicks from a spot: towards the point on the wall the ball sets off at
export function kickYaw(spot, aim) { return Math.atan2(aim - spot.y, WALL.x - spot.x); }
const axes = yaw => { const f = [Math.cos(yaw), Math.sin(yaw)]; return { f, left: [f[1], -f[0]] }; };
// where he waits, facing the ball, before he runs in
export function startOf(spot, yaw) {
  const { f, left } = axes(yaw);
  const at = ([back, side]) => ({ x: spot.x - f[0] * back + left[0] * side, y: spot.y - f[1] * back + left[1] * side });
  const across = p => Math.abs(p.x - p.y - (spot.x - spot.y));
  const fits = p => p.x <= ROOM.x1 && p.y >= ROOM.y0 && p.y <= ROOM.y1;
  const options = STARTS.map(at), room = options.filter(fits);
  return room.find(p => across(p) >= CLEAR) || (room.length ? room : options).reduce((a, b) => across(b) > across(a) ? b : a);
}
// his feet waiting at the top of the run-up for a kick from spot towards aim: { L, R, yaw } (L and R are { x, y })
export function stanceAt(spot, aim) {
  const yaw = kickYaw(spot, aim), { left } = axes(yaw), s = startOf(spot, yaw), w = .13 * TAKER_K;
  return { yaw, L: { x: s.x + left[0] * w, y: s.y + left[1] * w }, R: { x: s.x - left[0] * w, y: s.y - left[1] * w } };
}
// at the strike his hips are a little behind and to the left of the ball, over his planted left foot; after it
// they carry on CARRY of the run's length
export const CARRY = .22;
export function strikeHip(spot, yaw) {
  const { f, left } = axes(yaw), k = TAKER_K;
  return { x: spot.x - f[0] * .42 * k + left[0] * .3 * k, y: spot.y - f[1] * .42 * k + left[1] * .3 * k };
}
// his feet at the end of a kick, standing after the follow-through: the left where he planted it beside the ball,
// the right where it came down past it, and his hips (taker.js's run-up ends on the same points). { L, R, yaw, hip }
export const endStance = (spot, aim) => endFeet(spot, kickYaw(spot, aim));
export function endFeet(spot, yaw) {
  const { f, left } = axes(yaw), k = TAKER_K, start = startOf(spot, yaw), h = strikeHip(spot, yaw);
  return {
    yaw,
    L: { x: spot.x - f[0] * .1 + left[0] * .38 * k, y: spot.y - f[1] * .1 + left[1] * .38 * k },
    R: { x: spot.x + f[0] * .55 * k - left[0] * .12, y: spot.y + f[1] * .55 * k - left[1] * .12 },
    hip: { x: h.x + (h.x - start.x) * CARRY, y: h.y + (h.y - start.y) * CARRY },
    toe: { L: -.15, R: .2 },
  };
}

/* ---------- stepping ----------
   The walker: { L, R, yaw, step, hipOff, hipT0, toe, last }. step is the foot in the air, or null with both down:
   { foot: 'L' | 'R', from, to, yaw0, yaw1, t0, dur }. A planted foot never moves. */
export const STEP_T = .22, STEP_FAR = .6, NEAR = .04, TURN = .06;
// a hurried walker (W.pace = HURRY) takes each walking or jogging step in this share of the time: quicker, never a
// jump. (A run is as quick as he goes)
export const HURRY = .75;
const JOG_T = .16, JOG_FAR = .95, JOG_FROM = 3;      // a quicker, longer stride when the stance is far off
const RUN_T = .14, RUN_FAR = 1.4, RUN_FROM = 4;     // and a run across the veranda, to a spot on its far side
const EASE_TO = 1.2;                                  // jogging or running in, he keeps jogging until this near
const TURN_MAX = .9;                                  // the most his body turns in one step
const FACE_FROM = 1.4;                                // further off than this he faces where he is going

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
// a walker standing on a stance at time t. A stance with hip (the end of a kick) starts with his hips where the
// kick left them, which then settle over his feet over HIP_SETTLE seconds
export const HIP_SETTLE = .4;
export function walkerAt(stance, t = 0) {
  const W = { L: { ...stance.L }, R: { ...stance.R }, yaw: stance.yaw, step: null, hipOff: { x: 0, y: 0 }, hipT0: t, toe: { L: 0, R: 0, ...stance.toe } };
  if (stance.hip) W.hipOff = { x: stance.hip.x - (stance.L.x + stance.R.x) / 2, y: stance.hip.y - (stance.L.y + stance.R.y) / 2 };
  return W;
}
// how far the walker is from a stance: the further-off foot, and the turn still to make
export function offBy(W, stance) {
  return { feet: Math.max(dist(W.L, stance.L), dist(W.R, stance.R)), turn: Math.abs(angDiff(W.yaw, stance.yaw)) };
}
// both feet down on the stance and facing its way
export function settled(W, stance) {
  if (W.step) return false;
  const o = offBy(W, stance);
  return o.feet <= NEAR && o.turn <= TURN;
}
// move the walker on to time t, stepping towards stance
export function walkTo(W, stance, t) {
  if (W.step && t >= W.step.t0 + W.step.dur) {
    const s = W.step;
    W[s.foot] = { ...s.to };
    W.toe[s.foot] = 0;
    W.yaw = s.yaw1;
    W.step = null;
  }
  if (W.step) return W;
  const o = offBy(W, stance);
  if (o.feet <= NEAR && o.turn <= TURN) return W;
  // the foot further from its place goes next; on a tie, the one that did not move last
  const dL = dist(W.L, stance.L), dR = dist(W.R, stance.R);
  const foot = Math.abs(dL - dR) < 1e-6 ? (W.last === 'L' ? 'R' : 'L') : dL > dR ? 'L' : 'R';
  const from = W[foot], goal = stance[foot], d = dist(from, goal);
  const mid = { x: (W.L.x + W.R.x) / 2, y: (W.L.y + W.R.y) / 2 };
  const far = dist(mid, { x: (stance.L.x + stance.R.x) / 2, y: (stance.L.y + stance.R.y) / 2 });
  // the gait the distance asks for (0 walk, 1 jog, 2 run), stepping up at most one gait a step from standing
  const pace = far > RUN_FROM ? 2 : far > JOG_FROM || (W.gait > 0 && far > EASE_TO) ? 1 : 0;
  W.gait = Math.min(pace, (W.gait || 0) + 1);
  const run = W.gait === 2, jog = W.gait >= 1, reach = run ? RUN_FAR : jog ? JOG_FAR : STEP_FAR;
  const u = d > reach ? reach / d : 1;
  const to = { x: from.x + (goal.x - from.x) * u, y: from.y + (goal.y - from.y) * u };
  // facing: where he is going while he is a way off, then the stance's way
  const want = far > FACE_FROM ? Math.atan2(goal.y - from.y, goal.x - from.x) : stance.yaw;
  const turn = Math.max(-TURN_MAX, Math.min(TURN_MAX, angDiff(W.yaw, want)));
  W.step = { foot, from: { ...from }, to, yaw0: W.yaw, yaw1: W.yaw + turn, t0: t, dur: run ? RUN_T : (jog ? JOG_T : STEP_T) * (W.pace || 1) };
  W.last = foot;
  return W;
}
// the walker's pose at time t: each foot { x, y, lift, toe } (lift 0 to 1, up in the middle of a step; toe, its turn
// off the body's yaw), the body's yaw, the hips { x, y }, and w, how far through the step in the air (1 with both
// feet down)
export function poseOf(W, t) {
  const s = W.step;
  const foot = f => {
    if (!s || s.foot !== f) return { ...W[f], lift: 0, toe: W.toe[f] };
    const w = Math.min(1, Math.max(0, (t - s.t0) / s.dur)), e = w * w * (3 - 2 * w);
    return { x: s.from.x + (s.to.x - s.from.x) * e, y: s.from.y + (s.to.y - s.from.y) * e, lift: Math.sin(Math.PI * w), toe: W.toe[f] * (1 - e) };
  };
  const w = s ? Math.min(1, Math.max(0, (t - s.t0) / s.dur)) : 1;
  const yaw = s ? s.yaw0 + (s.yaw1 - s.yaw0) * (w * w * (3 - 2 * w)) : W.yaw;
  const L = foot('L'), R = foot('R'), u = Math.min(1, Math.max(0, (t - W.hipT0) / HIP_SETTLE)), off = 1 - u * u * (3 - 2 * u);
  // the hips: over the middle of the feet (the foot in the air counts as it moves), less what is left of hipOff
  const hip = { x: (L.x + R.x) / 2 + W.hipOff.x * off, y: (L.y + R.y) / 2 + W.hipOff.y * off };
  return { L, R, yaw, w, hip, stepping: !!s };
}
