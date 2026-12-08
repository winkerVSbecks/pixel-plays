// Veranda Freekicks: the one-line prompt under the scene, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { promptOf, PROMPT_KICKS } from '../../src/freekicks/prompt.js';
import { newTurn, press } from '../../src/freekicks/turn.js';
import { HOME } from '../../src/freekicks/geometry.js';
import { stanceAt, walkerAt } from '../../src/freekicks/walker.js';

const fresh = () => ({ time: 0, spot: HOME, kick: null, marks: [], turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(HOME, 0)), pending: null, steer: 0 });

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
    S.kick = makeKick({ spot: HOME, aim: 0, power: .4, strike: 0 }, S.time);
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

// the hurry line: through a session as main.js plays it (update, then playOn, every frame), on the first
// PROMPT_HURRIES walks (back after the first kick, then on to the next spot after the second), until a press hurries
// him; on later walks, none
test('the first walks say the taker can be hurried, in the words of the input, until a press hurries him', async () => {
  const { promptLine, PROMPT_HURRIES, PROMPTS } = await import('../../src/freekicks/prompt.js');
  const { makeSession, newSession } = await import('../../src/freekicks/session.js');
  const { update } = await import('../../src/freekicks/update.js');
  const { playOn, stageOf } = await import('../../src/freekicks/turn.js');
  assert.deepEqual(['keys', 'mouse', 'touch'].map(i => PROMPTS[i].hurry), ['hurry: space', 'hurry: click', 'hurry: tap']);
  assert.equal(PROMPT_HURRIES, 2);
  const S = { ...fresh(), walking: false, session: makeSession(0) }, line = promptLine(), TICK = 1 / 60;
  newSession(S);
  const walks = [];
  let was = null;
  const frame = () => {
    S.time += TICK; update(S, TICK); playOn(S, TICK);
    const st = stageOf(S), text = line(S, 'keys');
    if (st === 'walk' && was !== 'walk') walks.push(new Set());
    if (st === 'walk') walks.at(-1).add(text);
    was = st;
    return st;
  };
  const until = (want, max = 12) => { for (let t = 0; t < max; t += TICK) if (frame() === want) return; assert.fail(`never reached ${want}`); };
  for (let n = 0; n < 4; n++) {
    until('aim');
    press(S); for (let i = 0; i < 27; i++) frame(); press(S); for (let i = 0; i < 27; i++) frame(); press(S);
    until('walk');
    if (n === 1) { for (let i = 0; i < 10; i++) frame(); assert.equal(press(S), 'hurry'); frame(); assert.equal(line(S, 'keys'), '', 'gone once hurried'); }
  }
  until('aim');
  assert.ok(walks.length >= 4, `${walks.length} walks`);
  assert.ok(walks[0].has('hurry: space') && walks[1].has('hurry: space'), 'the first two walks');
  for (const w of walks.slice(PROMPT_HURRIES)) assert.ok(!w.has('hurry: space'), 'no hurry line from the third walk on');
});
