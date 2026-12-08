// Veranda Freekicks: a session of ten kicks, headless. The random spots, the total, the callouts, the result and the
// best kept in the browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_R, GOAL, HOME, inKickArea, KICK_AREA } from '../../src/freekicks/geometry.js';
import { reseed } from '../../src/freekicks/rng.js';
import { mulberry32 } from '../../src/random.js';
import { AREA, FEW, HOUSE_CORNER, STREET_CORNER } from './spots.js';
import { POWER_SWEEP, STRIKE_SWEEP } from '../../src/freekicks/meters.js';
import { IN_THE_WAY, launch, powerForHeight } from '../../src/freekicks/kick.js';
import { score } from '../../src/freekicks/score.js';
import { newTurn, playOn, press, stageOf } from '../../src/freekicks/turn.js';
import { clockOf } from '../../src/freekicks/update.js';
import { stanceAt, walkerAt } from '../../src/freekicks/walker.js';
import { AGAIN_AFTER, againReady, BEST_KEY, BLOCKED, BLOCKERS, CALLOUT_HOLD, calloutOf, cardAt, cardUp, KICKS, kickNumber, KICKS as N, loadBest, makeSession, NEXT_APART, APART, pickSpots, saveBest, totalOf, verdictOf, VERDICTS } from '../../src/freekicks/session.js';

// a game before Play, its seeded sequence started from seed (the session's spots come from it)
const fresh = (seed = 7) => {
  reseed(seed);
  return {
    time: 0, frozen: true, paused: false, spot: HOME, kick: null, marks: [], session: makeSession(120),
    turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(HOME, 0)), pending: null, steer: 0,
  };
};
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function run(S, dt) {
  for (let left = dt; left > 1e-9; left -= 1 / 60) { const d = Math.min(1 / 60, left); S.time += d; playOn(S, d); }
}
const until = (S, ok, max = 15) => { let t = 0; while (!ok() && t < max) { run(S, 1 / 60); t += 1 / 60; } };
// one kick by the three presses, with the meters stopped at these times into each; skip: press once the ball is loose
// a played kick: the power and strike it means (pressed as the meters reach them, on their first sweep)
function kickOnce(S, { aim = 0, power = .41, strike = 0, skip = false } = {}) {
  until(S, () => stageOf(S) === 'aim');
  S.turn.aim = aim;
  assert.equal(press(S), 'aim');
  S.time += power * POWER_SWEEP; assert.equal(press(S), 'power');
  S.time += (strike + 1) / 2 * STRIKE_SWEEP; assert.equal(press(S), 'strike');
  until(S, () => S.kick && !S.pending && clockOf(S).phase !== 'runup' && clockOf(S).phase !== 'waiting');
  if (skip) { until(S, () => clockOf(S).phase === 'loose' || clockOf(S).phase === 'done'); if (clockOf(S).phase === 'loose') assert.equal(press(S), 'skip'); }
  until(S, () => S.kick.handed);
}

test('the spots: ten in the kick area, each well away from the one before and clear of every earlier one', () => {
  // over many sessions, from a seeded source, every spot is in the area and the gaps hold
  let nearest = Infinity, nearestNext = Infinity;
  const xs = [], ys = [];
  for (let seed = 1; seed <= 3000; seed++) {
    const r = mulberry32(seed), spots = pickSpots(N, r);
    assert.equal(spots.length, N);
    spots.forEach((p, i) => {
      assert.ok(inKickArea(p), `seed ${seed}: spot ${i} (${p.x}, ${p.y}) outside the area`);
      xs.push(p.x); ys.push(p.y);
      if (i) nearestNext = Math.min(nearestNext, dist(p, spots[i - 1]));
      for (let j = 0; j < i; j++) nearest = Math.min(nearest, dist(p, spots[j]));
    });
  }
  assert.ok(nearestNext >= NEXT_APART, `two in a row only ${nearestNext.toFixed(2)} apart`);
  assert.ok(nearest >= APART && APART > 2 * BALL_R, `two in a session only ${nearest.toFixed(2)} apart`);
  // and they spread over the whole area, out to its edges to a tenth, not bunched in its middle
  const spread = v => [Math.min(...v), Math.max(...v)].map(n => n.toFixed(1));
  assert.deepEqual(spread(xs), spread([KICK_AREA.x0, KICK_AREA.x1]));
  assert.deepEqual(spread(ys), spread([KICK_AREA.y0, KICK_AREA.y1]));
  // the same seed gives the same spots
  assert.deepEqual(pickSpots(N, mulberry32(42)), pickSpots(N, mulberry32(42)));
  assert.notDeepEqual(pickSpots(N, mulberry32(42)), pickSpots(N, mulberry32(43)));
});

test('ten kicks, each from the next of the session\'s ten spots; a seeded session repeats exactly', () => {
  const S = fresh();
  assert.equal(stageOf(S), 'start');
  assert.equal(press(S), 'play', 'a press on the start card is Play');
  assert.equal(S.turn.stage, 'aim', 'and nothing more');
  const spots = [];
  for (let i = 0; i < KICKS; i++) {
    assert.equal(kickNumber(S), i + 1);
    assert.deepEqual(S.spot, S.session.spots[i], 'the taker goes to the next spot');
    kickOnce(S, { aim: (i % 3) - 1, power: .27 + .045 * i, skip: i % 2 === 1 });
    spots.push(S.kick.spot);
    assert.deepEqual(S.session.kicks[i].spot, S.kick.spot);
  }
  assert.deepEqual(spots, S.session.spots, 'each kick from its own spot, in order');
  assert.equal(new Set(spots.map(p => `${p.x},${p.y}`)).size, KICKS, 'ten different spots');
  assert.equal(stageOf(S), 'result');
  // the same seed plays the same session: the same spots, kicks and points
  const again = fresh();
  press(again);
  for (let i = 0; i < KICKS; i++) kickOnce(again, { aim: (i % 3) - 1, power: .27 + .045 * i, skip: i % 2 === 1 });
  assert.deepEqual(again.session.spots, S.session.spots);
  assert.deepEqual(again.session.kicks, S.session.kicks);
  // and Play again picks ten new ones
  const other = fresh(8);
  press(other);
  assert.notDeepEqual(other.session.spots, S.session.spots);
});

test('the total is the sum of the kicks, each scored as score.js scores its flight', () => {
  const S = fresh();
  press(S);
  let sum = 0;
  for (let i = 0; i < KICKS; i++) {
    kickOnce(S, { aim: [2.2, -2.2, 0][i % 3], power: [.45, .5, .27][i % 3], strike: 0, skip: i % 3 === 0 });
    const want = score(S.kick.launch).points;
    assert.equal(S.session.kicks[i].points, want, `kick ${i + 1}`);
    sum += want;
  }
  assert.equal(S.session.kicks.length, KICKS);
  assert.equal(totalOf(S.session), sum);
  assert.ok(sum > 0, 'some kicks scored');
});

test('the result: a new best is kept, a lower total keeps the old best; the result card takes no press', () => {
  const S = fresh();
  S.session.best = 0;
  press(S);
  for (let i = 0; i < KICKS; i++) kickOnce(S, { aim: 2.2, power: .45, skip: true });
  const total = totalOf(S.session);
  assert.equal(S.session.newBest, total > 0);
  assert.equal(S.session.best, total);
  assert.equal(press(S), null, 'a stray press does not dismiss the result card');
  assert.equal(stageOf(S), 'result');

  const T = fresh();
  T.session.best = 1000;
  press(T);
  for (let i = 0; i < KICKS; i++) kickOnce(T, { skip: true });
  assert.equal(T.session.newBest, false);
  assert.equal(T.session.best, 1000);
});

test('a press on the walk to the next spot hurries him and never locks the aim; the number shown is the next kick', () => {
  const S = fresh();
  press(S);
  kickOnce(S, { aim: 1.5 });
  assert.deepEqual(S.spot, S.session.spots[1], 'off to the second spot');
  assert.equal(stageOf(S), 'walk');
  assert.equal(kickNumber(S), 2);
  const turn = { ...S.turn };
  assert.equal(press(S), 'hurry');
  assert.deepEqual(S.turn, turn);
  assert.equal(S.turn.aim, 0, 'a new spot aims at the middle');
  until(S, () => stageOf(S) === 'aim');
  assert.equal(S.turn.stage, 'aim');
});

test('the callouts say what each kick did; over the wall says where it went the first time only', () => {
  const firsts = [];
  const say = params => { const k = launch(params); const c = calloutOf(k, score(k), firsts); if (c.extra) firsts.push(c.key); return c; };
  const over = say({ spot: HOME, aim: 0, power: .95, strike: 0 });
  assert.equal(over.said, 'over the wall');
  assert.equal(over.extra, 'gone to the neighbours');
  assert.equal(say({ spot: HOME, aim: 0, power: .95, strike: 0 }).extra, '', 'the first time only');
  assert.equal(say({ spot: HOME, aim: 0, power: .05, strike: 0 }).said, 'short');
  assert.equal(say({ spot: HOME, aim: 0, power: .4, strike: 1 }).said, 'shanked');
  const bins = [];
  for (let a = -4; a <= 4; a += .1) for (const p of [.45, .5, .55]) {
    const k = launch({ spot: HOME, aim: a, power: p, strike: 0 });
    if (score(k).topBins) bins.push(calloutOf(k, score(k)));
  }
  assert.ok(bins.length && bins.every(c => c.said === 'top bins' && c.points >= 70));
  // the blockers: a low straight kick at the near post from each of the area's widest corners
  const nearPost = s => s.y > 0 ? GOAL.right - .2 : GOAL.left + .2;
  assert.equal(say({ spot: STREET_CORNER, aim: nearPost(STREET_CORNER), power: powerForHeight(.5), strike: 0 }).said, 'off the bike');
  assert.equal(say({ spot: HOUSE_CORNER, aim: nearPost(HOUSE_CORNER), power: powerForHeight(.5), strike: 0 }).said, 'off the scooter');
  // and the bucket by the porch, out of every kick at the goal but a low one bent away wide along the house front
  let bucket = null;
  for (const spot of AREA) for (let aim = -6.5; aim <= -3 && !bucket; aim += .25) for (const power of [0, .05, .1]) {
    const k = launch({ spot, aim, power, strike: -.8 });
    if (k.end.obstacle?.name === 'bucket') { bucket = { spot, aim, power, strike: -.8 }; break; }
  }
  assert.ok(bucket, 'no kick reaches the bucket');
  assert.equal(say(bucket).said, 'off the bucket');
});

test('a kick off any solid thing says what it hit: every one has its own words, and a name with none says blocked', () => {
  const said = name => calloutOf({ end: { how: 'obstacle', at: { x: 0, y: 0, z: 0 }, obstacle: { name } } }, { onTarget: false, points: 0 }).said;
  const names = [...new Set(IN_THE_WAY.map(o => o.name))];
  for (const name of names) {
    assert.ok(Object.hasOwn(BLOCKERS, name), `no callout for the ${name}`);
    assert.equal(said(name), 'off the ' + BLOCKERS[name]);
  }
  assert.equal(new Set(names.map(said)).size, names.length, 'no two things say the same');
  assert.equal(said('something new'), BLOCKED);
  assert.equal(said(undefined), BLOCKED);
  // and real kicks: every unshanked kick that ends on something says that thing (the planter and a gatepost included)
  const hit = new Set();
  for (const spot of FEW) for (let aim = -6.5; aim <= 6.5; aim += .5) for (let power = 0; power <= 1; power += .1) for (let strike = -.75; strike <= .75; strike += .25) {
    const k = launch({ spot, aim, power, strike });
    if (k.end.how !== 'obstacle' || k.shank) continue;
    hit.add(k.end.obstacle.name);
    assert.equal(calloutOf(k, score(k)).said, 'off the ' + BLOCKERS[k.end.obstacle.name]);
  }
  for (const name of ['scooter', 'bike', 'bucket', 'charpai', 'planter', 'gatepost']) assert.ok(hit.has(name), `no kick ends on the ${name}`);
});

test('the verdict bands cover every total, and the best survives a reload through the store', () => {
  for (let t = 0; t <= 1000; t += 5) assert.ok(verdictOf(t));
  assert.equal(verdictOf(0), VERDICTS.at(-1)[1]);
  assert.ok(VERDICTS.every(([, v]) => v.length <= 64), 'short');
  const store = new Map();
  const fake = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(loadBest(fake), 0);
  saveBest(640, fake);
  assert.equal(store.get(BEST_KEY), '640');
  assert.equal(loadBest(fake), 640);
  assert.equal(loadBest({ getItem() { throw new Error('blocked'); } }), 0);
  assert.equal(loadBest(undefined), 0);
});

test('a kick counts once, as soon as the ball has hit something, before he walks back', () => {
  const S = fresh();
  press(S);
  until(S, () => stageOf(S) === 'aim');
  press(S); S.time += .45; press(S); S.time += .45; press(S);
  until(S, () => S.kick && !S.pending && clockOf(S).phase === 'loose');
  run(S, 1 / 60);
  assert.equal(S.session.kicks.length, 1, 'counted while the ball is loose');
  assert.equal(S.session.callout.n, 1);
  assert.ok(!S.kick.handed);
  assert.equal(kickNumber(S), 1, 'still kick 1 until he walks back');
  until(S, () => S.kick.handed);
  assert.equal(S.session.kicks.length, 1, 'and only once');
  assert.equal(kickNumber(S), 2);
});

test('the last callout stays up CALLOUT_HOLD s before the result card, even after a skip; Play again waits AGAIN_AFTER more', () => {
  for (const skip of [true, false]) {
    const S = fresh();
    press(S);
    for (let i = 0; i < KICKS; i++) kickOnce(S, { aim: 2.2, power: .45, skip });
    const ss = S.session;
    assert.equal(ss.stage, 'result');
    assert.equal(cardAt(ss), Math.max(ss.endedAt, ss.callout.at + CALLOUT_HOLD));
    assert.ok(cardAt(ss) - ss.callout.at >= CALLOUT_HOLD - 1e-9, 'the callout is readable first');
    if (skip) assert.ok(!cardUp(S), 'a skip ends the session before the card may cover the callout');
    run(S, cardAt(ss) - S.time + 1e-6);
    assert.ok(cardUp(S));
    assert.ok(!againReady(S), 'a press right as the card appears does nothing');
    run(S, AGAIN_AFTER);
    assert.ok(againReady(S));
  }
  assert.equal(cardAt(makeSession()), Infinity, 'no card before a session ends');
});

test('each verdict claims no more goals than any session in its band must have', () => {
  // a kick scores 100 at most, so a band from n hundred has at least n goals in it; 1 to 199 at least one, 0 none
  const WORDS = { Two: 2, Four: 4, Six: 6, Eight: 8 };
  for (const [from, text] of VERDICTS) {
    const said = text.match(/^(\w+) or more in\./);
    if (from >= 200) assert.equal(WORDS[said?.[1]], Math.ceil(from / 100), text);
    else assert.ok(!said && !/\d|\bevery\b|\ball\b|\bnone\b|neighbour|clean/i.test(text), text);
  }
  assert.match(verdictOf(0), /^No goals/);
});
