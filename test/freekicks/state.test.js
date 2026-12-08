// Veranda Freekicks: the game state, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resetKick, startKick, STRIKE } from '../../src/freekicks/state.js';
import { clockOf } from '../../src/freekicks/update.js';
import { HOME } from '../../src/freekicks/geometry.js';
import { STREET_CORNER } from './spots.js';

const fresh = () => ({ time: 0, frozen: true, paused: false, spot: HOME, kick: null, marks: [] });

test('resetKick clears the ball and the wall marks, and puts the taker back to waiting', () => {
  const S = fresh();
  startKick(S, { aim: 0, power: .4, strike: 0 });   // from where he waits
  assert.deepEqual(S.kick.spot, HOME);
  S.time += STRIKE + 3;
  startKick(S, { spot: STREET_CORNER, aim: 0, power: .4, strike: 0 });   // keeps the first kick's mark on the wall
  S.time += 1;
  assert.equal(S.marks.length, 1);
  resetKick(S);
  assert.equal(S.kick, null);
  assert.deepEqual(S.marks, []);
  assert.equal(clockOf(S).phase, 'waiting');
  assert.deepEqual(S.spot, STREET_CORNER, 'he waits at the spot he last kicked from');
  assert.ok(S.time > 0, 'the game clock runs on');
});
