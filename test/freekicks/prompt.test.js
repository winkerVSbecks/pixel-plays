// Veranda Freekicks: the one-line prompt under the scene, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promptOf, PROMPT_KICKS } from '../../src/freekicks/prompt.js';
import { newTurn, press } from '../../src/freekicks/turn.js';
import { SPOTS } from '../../src/freekicks/geometry.js';
import { stanceAt, walkerAt } from '../../src/freekicks/walker.js';

const fresh = () => ({ time: 0, spot: 0, kick: null, marks: [], turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(SPOTS[0], 0)), pending: null, steer: 0 });

test('the prompt names the stage and what to do, in the words of the input in use', () => {
  const S = fresh();
  assert.equal(promptOf(S, 'keys', 0), 'aim: ← → then space');
  assert.equal(promptOf(S, 'touch', 0), 'tap the wall to aim');
  assert.match(promptOf(S, 'mouse', 0), /^aim: .*click/);
  press(S);
  assert.equal(promptOf(S, 'keys', 0), 'power: space');
  assert.equal(promptOf(S, 'touch', 0), 'power: tap');
  S.time += .5; press(S);
  assert.equal(promptOf(S, 'keys', 0), 'strike: space');
  assert.equal(promptOf(S, 'mouse', 0), 'strike: click');
  S.time += .5; press(S);
  assert.equal(promptOf(S, 'keys', 0), '', 'nothing to do while the kick is waiting to start');
});

test('every line is short, and after the first kicks there is none', () => {
  const S = fresh();
  for (const input of ['keys', 'mouse', 'touch']) assert.ok(promptOf(S, input, 0).length <= 24);
  assert.equal(promptOf(S, 'keys', PROMPT_KICKS), '');
});
