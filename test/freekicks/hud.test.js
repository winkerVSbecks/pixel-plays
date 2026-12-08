// Veranda Freekicks: the callout's lines (hud.js calloutLines), headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOME } from '../../src/freekicks/geometry.js';
import { calloutLines, switchCards } from '../../src/freekicks/hud.js';
import { launch } from '../../src/freekicks/kick.js';
import { score } from '../../src/freekicks/score.js';
import { calloutOf, makeSession } from '../../src/freekicks/session.js';
import { newTurn } from '../../src/freekicks/turn.js';
import { stanceAt, walkerAt } from '../../src/freekicks/walker.js';

// S a moment after kick k was counted, the ball still loose (stage 'kick')
function after(params) {
  const k = launch(params), sc = score(k), c = calloutOf(k, sc);
  const S = {
    time: 1, spot: HOME, marks: [], turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(HOME, 0)), pending: null, steer: 0,
    kick: { t0: 0, spot: params.spot, launch: k, plan: { tRest: 99, tGone: null }, scored: true }, session: { ...makeSession(), stage: 'play' },
  };
  S.session.kicks.push({ points: sc.points });
  S.session.callout = { n: 1, points: c.points, goal: c.goal, bonus: c.bonus, said: c.said, extra: c.extra, at: 1 };
  return { S, sc, lines: calloutLines(S) };
}
const sum = lines => lines.filter(l => l.main).reduce((t, l) => t + (Number(l.text.match(/^\+(\d+)/)?.[1]) || 0), 0);

test('a bent goal shows its parts, the bend under the rest, and they add up to the kick\'s points', () => {
  let seen = 0;
  for (const strike of [-.6, -.4, .4, .6]) for (let aim = -8; aim <= 8; aim += .25) for (const power of [.3, .45, .5, .55]) {
    const { sc, lines } = after({ spot: HOME, aim, power, strike });
    if (!sc.onTarget || !sc.bonus) continue;
    seen++;
    assert.equal(lines[1].text, `+${sc.bonus} bend`);
    assert.equal(sum(lines), sc.points);
    if (sc.topBins) assert.equal(lines[0].text, `+${sc.goal} top bins`);
  }
  assert.ok(seen > 10, 'some bent goals');
});

test('a straight goal shows no bend line; a miss shows what it did', () => {
  const { sc, lines } = after({ spot: HOME, aim: 0, power: .4, strike: 0 });
  assert.ok(sc.onTarget && !sc.bonus);
  assert.deepEqual(lines.map(l => l.text), [`+${sc.points}`]);
  assert.deepEqual(after({ spot: HOME, aim: 0, power: .05, strike: 0 }).lines.map(l => l.text), ['short']);
});

test('the walk shows the last kick\'s callout only: the next kick\'s number is in the scores', () => {
  const { S } = after({ spot: HOME, aim: 0, power: .4, strike: 0 });
  S.kick.handed = true; S.kick.over = true; S.walking = true;
  const lines = calloutLines(S);
  assert.ok(lines.every(l => !/kick \d+ of/.test(l.text)), JSON.stringify(lines));
});

test('a kick locked before the taker has settled at his run-up shows no callout: the last kick\'s is not brought back', () => {
  const { S } = after({ spot: HOME, aim: 0, power: .4, strike: 0 });
  assert.ok(calloutLines(S), 'the kick\'s own callout while the ball is loose');
  // the last kick played out and handed over; the next is aimed, powered and struck, waiting for him to settle
  S.kick.handed = true; S.kick.over = true;
  S.pending = { spot: HOME, aim: 0, power: .4, strike: 0 };
  assert.equal(calloutLines(S), null);
});

test('a card that is showing has its button focused: the start card from the first frame, the result card when it comes up', () => {
  // stand-ins for the two cards and the canvas: what got focus, in order
  const focused = [];
  const node = name => ({ name, focus: () => focused.push(name) });
  const card = (name, hidden) => { const button = node(name + ' button'); return { name, hidden, button, contains: a => a === button, querySelector: () => button }; };
  const canvas = node('canvas'), page = node('page');
  const start = card('start', false), result = card('result', true), cards = [start, result];
  // the start card is up from the start (not hidden), and focus is on the page: Play gets it
  switchCards(cards, start, canvas, page);
  assert.deepEqual(focused, ['start button']);
  assert.equal(start.hidden, false);
  // Play: no card, focus back to the canvas from inside the start card
  switchCards(cards, null, canvas, start.button);
  assert.deepEqual(focused.slice(1), ['canvas']);
  assert.equal(start.hidden, true);
  // the result card comes up: Play again gets focus
  switchCards(cards, result, canvas, canvas);
  assert.deepEqual(focused.slice(2), ['result button']);
  assert.equal(result.hidden, false);
  // a card whose button already has focus is left alone
  switchCards(cards, result, canvas, result.button);
  assert.equal(focused.length, 3);
});
