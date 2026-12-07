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

// the line kick by kick, as mountPrompt shows it: lines through the first PROMPT_KICKS kicks (the last of them keeps
// its skip until it is done), then none, through every phase, for the rest of the session
test('the prompt stays gone from the third kick on, through the run-up, the flight and the loose ball', async () => {
  const { promptLine } = await import('../../src/freekicks/prompt.js');
  const { makeKick } = await import('../../src/freekicks/state.js');
  const { clockOf } = await import('../../src/freekicks/update.js');
  const S = fresh(), line = promptLine();
  const seen = [];
  for (let n = 1; n <= 5; n++) {
    S.kick = makeKick({ spot: 0, aim: 0, power: .4, strike: 0 }, S.time);
    const said = {};
    for (let i = 0; i < 60 * 8; i++) {
      const { phase } = clockOf(S), text = line(S, 'keys');
      if (text) said[phase] = text;
      if (phase === 'done') break;
      S.time += 1 / 60;
    }
    seen.push(said);
  }
  assert.equal(seen[0].loose, 'skip: space');
  assert.equal(seen[PROMPT_KICKS - 1].loose, 'skip: space');
  for (const said of seen.slice(PROMPT_KICKS)) assert.deepEqual(said, {});
});
