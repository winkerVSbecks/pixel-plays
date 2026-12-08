// Veranda Freekicks: the taker never jumps. Every frame through aiming, kicks played out and skipped at several
// moments, and the walk back, no point of his body moves more than a little from one frame to the next.
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia ??= () => ({ matches: false });
const { HOME, KICK_AREA } = await import('../../src/freekicks/geometry.js');
const { pickSpots } = await import('../../src/freekicks/session.js');
const { mulberry32 } = await import('../../src/random.js');
const { HOUSE_CORNER, randomSpots, STREET_CORNER, where } = await import('./spots.js');
const { bodyOf, bodyPoints } = await import('../../src/freekicks/taker.js');
const { newTurn, playOn, press, stageOf } = await import('../../src/freekicks/turn.js');
const { clockOf } = await import('../../src/freekicks/update.js');
const { stanceAt, walkerAt } = await import('../../src/freekicks/walker.js');

const TICK = 1 / 60;
// the most a point of him may move in one frame at 60 fps, in world units (10 px a unit at native size). His body
// (pelvis, hips, shoulders, neck, head) moves at most about .15 a frame running in; his limbs swing faster (the
// hands pump about .33 a frame on the run, the boot comes through the ball at about .27)
export const MOVE_MAX = { body: .2, limb: .36 };
const limitOf = point => /hand|elbow|knee|ankle|toe/.test(point) ? MOVE_MAX.limb : MOVE_MAX.body;

const fresh = spot => ({
  time: 0, frozen: true, paused: false, spot, kick: null, marks: [],
  turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(spot, 0)), pending: null, steer: 0,
});
// plays the game on frame by frame, as main.js does (update, then playOn), and keeps the worst move of any point
// from one frame to the next, against its limit
function watcher(S) {
  let last = bodyPoints(bodyOf(S));
  const worst = { over: 0, d: 0 };
  const frame = () => {
    S.time += TICK;
    playOn(S, TICK);
    const p = bodyPoints(bodyOf(S)), c = clockOf(S);
    for (const n in p) {
      const d = Math.hypot(p[n][0] - last[n][0], p[n][1] - last[n][1], p[n][2] - last[n][2]);
      if (d / limitOf(n) > worst.over) Object.assign(worst, { over: d / limitOf(n), d, point: n, time: S.time, s: c.s, phase: c.phase });
    }
    last = p;
  };
  const run = (secs, until = () => false) => { for (let t = 0; t < secs && !until(); t += TICK) frame(); };
  const check = what => {
    const { over, d, point, time, s, phase } = worst;
    assert.ok(over <= 1, `${what}: ${point} moved ${d.toFixed(3)} in one frame at ${time.toFixed(3)} (s ${s.toFixed(3)}, ${phase})`);
  };
  return { run, check };
}
// a kick locked with these numbers, as the three presses lock them
function lock(S, { aim, power, strike }) {
  S.turn.aim = aim;
  S.pending = { spot: S.spot, aim, power, strike };
  S.lastTurn = { ...S.turn, power, strike };
  S.turn = newTurn(aim);
}
// how long the ball has been loose (-1 before)
const looseFor = S => S.kick && clockOf(S).phase === 'loose' ? S.time - (S.kick.t0 + .8 + S.kick.plan.t0) : -1;
// from the spot's stance, aiming one way and back, then the kick locked and played on until the ball is loose
function aimAndKick(K) {
  const S = fresh(K.spot), w = watcher(S);
  S.steer = 1; w.run(.6); S.steer = -1; w.run(1.2); S.steer = 0; w.run(.8);
  lock(S, K);
  w.run(4, () => looseFor(S) >= 0);
  return { S, w };
}

// from the kick area's widest corners, its home spot, its nearest street-side corner and a random spot in it
const KICKS = [
  { spot: HOUSE_CORNER, aim: 1, power: .55, strike: .6 },
  { spot: HOME, aim: 0, power: .45, strike: 0 },
  { spot: STREET_CORNER, aim: -2, power: .7, strike: -.5 },
  { spot: { x: KICK_AREA.x0, y: KICK_AREA.y1 }, aim: 2.5, power: .3, strike: .95 },
  { spot: randomSpots(1, 3)[0], aim: -1, power: .9, strike: .2 },
];

test('aiming, the run-up, the strike and the follow-through: no point of him jumps from one frame to the next', () => {
  for (const K of KICKS) {
    const { S, w } = aimAndKick(K);
    w.run(12, () => clockOf(S).phase === 'done');
    w.check(`spot ${where(K.spot)}`);
  }
});

test('after a kick plays out, he walks back to the top of his run-up without a jump', () => {
  for (const K of KICKS) {
    const { S, w } = aimAndKick(K);
    w.run(12, () => clockOf(S).phase === 'done');
    w.run(5);
    w.check(`spot ${where(K.spot)}`);
  }
});

test('a skip at any moment the ball is loose blends him out of his follow-through without a jump', () => {
  // the first loose frame (for most kicks, mid follow-through), a little later, and later still
  for (const K of KICKS) for (const skip of [0, .1, .35, .8]) {
    const { S, w } = aimAndKick(K);
    w.run(4, () => looseFor(S) >= skip || clockOf(S).phase === 'done');
    if (clockOf(S).phase === 'loose') assert.equal(press(S), 'skip');
    w.run(5);
    w.check(`spot ${where(K.spot)}, skip ${skip} s after the ball got loose`);
  }
});

test('walking or running to the next spot, and hurried there by a press, he never jumps', () => {
  // between the kicks above, right across the area from corner to corner, and between a seeded session's spots
  const session = pickSpots(5, mulberry32(11));
  const walks = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 2]].map(([a, b]) => [KICKS[a], KICKS[b].spot])
    .concat(session.slice(1).map((to, i) => [{ ...KICKS[1], spot: session[i] }, to]));
  for (const [K, to] of walks) for (const hurry of [false, true]) {
    const { S, w } = aimAndKick(K);
    w.run(.2);
    if (clockOf(S).phase === 'loose') press(S);
    S.spot = to; S.turn.aim = 0;
    if (hurry) { w.run(.3); assert.equal(press(S), stageOf(S) === 'walk' ? 'hurry' : null); }
    w.run(6);
    w.check(`spot ${where(K.spot)} to ${where(to)}${hurry ? ', hurried' : ''}`);
  }
});
