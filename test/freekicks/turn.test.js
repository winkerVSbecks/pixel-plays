// Veranda Freekicks: the three presses of a kick, as turn.js reads them from the game state, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AIM_RANGE, powerAt, strikeAt } from '../../src/freekicks/meters.js';
import { back, meterOf, newTurn, playOn, press, setAim, setSpot, stageOf } from '../../src/freekicks/turn.js';
import { clockOf } from '../../src/freekicks/update.js';
import { HOME, KICK_AREA } from '../../src/freekicks/geometry.js';
import { HOUSE_CORNER, STREET_CORNER } from './spots.js';
import { stanceAt, walkerAt } from '../../src/freekicks/walker.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;
const fresh = () => ({
  time: 0, frozen: true, paused: false, spot: HOME, kick: null, marks: [],
  turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(HOME, 0)), pending: null, steer: 0,
});
// move the game on by dt in 60 fps steps, as main.js's update does
function run(S, dt) {
  for (let left = dt; left > 1e-9; left -= 1 / 60) { const d = Math.min(1 / 60, left); S.time += d; playOn(S, d); }
}

test('three presses lock aim, power and strike from the meters at the moment of each press', () => {
  const S = fresh();
  assert.equal(stageOf(S), 'aim');
  assert.ok(setAim(S, 1.2));
  S.time = 2;
  assert.equal(press(S), 'aim');
  assert.equal(stageOf(S), 'power');
  assert.equal(setAim(S, 3), false, 'the aim is locked');
  S.time = 2 + .3;
  assert.ok(near(meterOf(S), powerAt(.3)));
  assert.equal(press(S), 'power');
  assert.ok(near(S.turn.power, powerAt(.3)));
  assert.equal(stageOf(S), 'strike');
  S.time += .6;
  assert.equal(press(S), 'strike');
  assert.ok(near(S.lastTurn.strike, strikeAt(.6)));
  assert.equal(stageOf(S), 'kick');
  // the kick waits for the taker to stand still at the top of his run-up, then starts with what was locked
  run(S, 3);
  assert.ok(S.kick, 'the kick started');
  assert.equal(S.kick.aim, 1.2);
  assert.ok(near(S.kick.power, powerAt(.3)));
  assert.ok(near(S.kick.strike, strikeAt(.6)));
});

test('a press during the run-up or flight does nothing; once the ball is loose it skips the kick and only that', () => {
  const S = fresh();
  press(S); S.time += .5; press(S); S.time += .45; press(S);
  run(S, 1 / 60);
  assert.ok(S.kick);
  assert.equal(press(S), null, 'run-up');
  while (clockOf(S).phase !== 'flight') run(S, 1 / 60);
  assert.equal(press(S), null, 'flight');
  while (clockOf(S).phase !== 'loose') run(S, 1 / 60);
  const turn = { ...S.turn };
  assert.equal(press(S), 'skip');
  assert.equal(clockOf(S).phase, 'done');
  assert.equal(stageOf(S), 'walk', 'he walks back for the next kick');
  assert.deepEqual(S.turn, turn, 'the skip did not also lock the aim');
  assert.equal(press(S), 'hurry', 'a press on the walk hurries him');
  assert.equal(press(S), null, 'and does nothing more');
  assert.deepEqual(S.turn, turn, 'nor locks the aim');
  let t = 0;
  while (stageOf(S) === 'walk' && t < 5) { run(S, 1 / 60); t += 1 / 60; }
  assert.equal(stageOf(S), 'aim', 'readied for the next kick once he stands at the top of his run-up');
  assert.ok(S.kick.cleared, 'the last ball is cleared away only then');
  assert.equal(press(S), 'aim', 'the next press locks the aim');
});

test('the walk back holds the old ball until he arrives, and a hurried walk is quicker', () => {
  const walkTime = hurry => {
    const S = fresh();
    press(S); S.time += .4; press(S); S.time += .45; press(S);
    run(S, 1 / 60);
    while (clockOf(S).phase !== 'loose') run(S, 1 / 60);
    press(S);
    S.spot = HOUSE_CORNER; S.turn.aim = 0;
    if (hurry) assert.equal(press(S), 'hurry');
    let t = 0;
    while (stageOf(S) === 'walk' && t < 10) {
      assert.ok(!S.kick.cleared);
      run(S, 1 / 60); t += 1 / 60;
    }
    assert.equal(stageOf(S), 'aim');
    return t;
  };
  const plain = walkTime(false), quick = walkTime(true);
  assert.ok(plain < 3.5, `the walk to the widest spot takes ${plain.toFixed(2)} s`);
  assert.ok(quick < plain * .9, `hurried ${quick.toFixed(2)} s against ${plain.toFixed(2)} s`);
});

test('a kick that plays out readies the next turn by itself, keeping the aim', () => {
  const S = fresh();
  setAim(S, -1);
  press(S); S.time += .4; press(S); S.time += .45; press(S);
  run(S, 12);
  assert.equal(clockOf(S).phase, 'done');
  assert.equal(stageOf(S), 'aim');
  assert.equal(S.turn.aim, -1);
});

test('Escape steps back one stage before the kick, and not after it', () => {
  const S = fresh();
  assert.equal(back(S), null);
  press(S); S.time += .4; press(S);
  assert.equal(back(S), 'power');
  assert.equal(S.turn.power, null);
  assert.equal(S.turn.t0, S.time, 'the bar starts again');
  assert.equal(back(S), 'aim');
  assert.equal(stageOf(S), 'aim');
  press(S); press(S); press(S);
  assert.equal(stageOf(S), 'kick');
  assert.equal(back(S), null);
});

test('a held aim key slides the marker at AIM_SPEED, only while aiming, and stays on the wall', () => {
  const S = fresh();
  S.steer = 1;
  run(S, .5);
  assert.ok(S.turn.aim > 2 && S.turn.aim < 3);
  run(S, 10);
  assert.equal(S.turn.aim, AIM_RANGE.y1);
  press(S);
  const a = S.turn.aim;
  S.steer = -1;
  run(S, .5);
  assert.equal(S.turn.aim, a, 'locked');
});

test('setSpot (for scripts) changes the spot only while aiming, only to one in the kick area, and he walks there', () => {
  const S = fresh();
  assert.ok(setSpot(S, STREET_CORNER));
  assert.deepEqual(S.spot, STREET_CORNER);
  assert.equal(stageOf(S), 'walk');
  run(S, 5);
  assert.equal(stageOf(S), 'aim');
  for (const off of [{ x: KICK_AREA.x0 - .1, y: 0 }, { x: 4, y: KICK_AREA.y1 + .1 }, { x: 4, y: KICK_AREA.y0 - .1 }, { x: NaN, y: 0 }, 3, null]) {
    assert.equal(setSpot(S, off), false, JSON.stringify(off));
  }
  assert.deepEqual(S.spot, STREET_CORNER);
  press(S);
  assert.equal(setSpot(S, HOUSE_CORNER), false);
});
