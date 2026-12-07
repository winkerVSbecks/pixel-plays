// Veranda Freekicks: the game state, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resetKick, startKick, STRIKE } from '../../src/freekicks/state.js';
import { clockOf } from '../../src/freekicks/update.js';

const fresh = () => ({ time: 0, frozen: true, paused: false, spot: 0, kick: null, marks: [] });

test('resetKick clears the ball and the wall marks, and puts the taker back to waiting', () => {
  const S = fresh();
  startKick(S, { spot: 0, aim: 0, power: .4, strike: 0 });
  S.time += STRIKE + 3;
  startKick(S, { spot: 2, aim: 0, power: .4, strike: 0 });   // keeps the first kick's mark on the wall
  S.time += 1;
  assert.equal(S.marks.length, 1);
  resetKick(S);
  assert.equal(S.kick, null);
  assert.deepEqual(S.marks, []);
  assert.equal(clockOf(S).phase, 'waiting');
  assert.equal(S.spot, 2, 'he waits at the spot he last kicked from');
  assert.ok(S.time > 0, 'the game clock runs on');
});
