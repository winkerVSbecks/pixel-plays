// Veranda Freekicks: the meters the three presses are timed against, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AIM_RANGE, aimFromColumn, landingOf, POWER_MARKS, POWER_SWEEP, POWER_SWEET, powerAt, STRIKE_SWEEP, strikeAt, sweep, zoneOf,
} from '../../src/freekicks/meters.js';
import { BEND, heightFor, launch, SHANK } from '../../src/freekicks/kick.js';
import { BINS, GOAL, HOME, WALL } from '../../src/freekicks/geometry.js';

const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test('the meters sweep there and back at their named speeds', () => {
  assert.equal(POWER_SWEEP, .7);
  assert.equal(STRIKE_SWEEP, .52);
  assert.equal(sweep(0, 1), 0);
  assert.ok(near(sweep(.25, 1), .25));
  assert.ok(near(sweep(1, 1), 1));
  assert.ok(near(sweep(1.25, 1), .75));
  assert.ok(near(sweep(2, 1), 0));
  assert.ok(near(sweep(3.5, 1), .5));
  // power starts empty and is full one sweep later; strike starts on the left edge and reaches the right
  assert.equal(powerAt(0), 0);
  assert.ok(near(powerAt(POWER_SWEEP), 1));
  assert.ok(near(powerAt(POWER_SWEEP * 1.5), .5));
  assert.equal(strikeAt(0), -1);
  assert.ok(near(strikeAt(STRIKE_SWEEP / 2), 0));
  assert.ok(near(strikeAt(STRIKE_SWEEP), 1));
  for (let t = 0; t < 5; t += .037) {
    assert.ok(powerAt(t) >= 0 && powerAt(t) <= 1);
    assert.ok(strikeAt(t) >= -1 && strikeAt(t) <= 1);
  }
});

test('the bar marks line up with kick.js: the sweet zone is the top-bin band, and the wall is cleared past over', () => {
  const [lo, hi] = POWER_SWEET;
  assert.ok(near(heightFor(lo), BINS[0].z0, 1e-6) && near(heightFor(hi), GOAL.bar, 1e-6));
  assert.ok(POWER_MARKS.goal < lo && hi < POWER_MARKS.over && POWER_MARKS.over < 1);
  // a straight kick from the centre spot with power in the sweet zone meets the wall in the goal's top band
  const k = launch({ spot: HOME, aim: 0, power: (lo + hi) / 2, strike: 0 });
  assert.equal(k.end.how, 'wall');
  assert.ok(k.end.at.z > BINS[0].z0 && k.end.at.z < GOAL.bar);
  assert.equal(launch({ spot: HOME, aim: 0, power: POWER_MARKS.over + .05, strike: 0 }).end.how, 'over');
});

test('the landing shown on the wall is where the kick meets it', () => {
  for (const [aim, power, strike] of [[0, .5, 0], [1.5, .45, .5], [-2, .52, -.6]]) {
    const at = landingOf(aim, power, strike), k = launch({ spot: HOME, aim, power, strike });
    assert.equal(k.end.how, 'wall');
    assert.ok(near(at.y, k.end.at.y, .02), `y ${at.y} vs ${k.end.at.y}`);
    assert.ok(near(at.z, k.end.at.z, .02), `z ${at.z} vs ${k.end.at.z}`);
  }
  assert.equal(landingOf(0, .5, SHANK + .01), null, 'a shank has no landing');
  assert.ok(near(landingOf(0, .5, .5).y, BEND * .5), 'right of centre bends towards +y');
  assert.equal(zoneOf(0), 'straight');
  assert.equal(zoneOf(-.5), 'curl');
  assert.equal(zoneOf(.9), 'shank');
});

test('a pointer column maps onto the wall the way the engine projects it, within the aim range', () => {
  const OX = 180, S = 10, x = WALL.x;
  for (const y of [-4, 0, 3.3]) {
    const sx = OX + (x - y) / Math.SQRT2 * S;   // engine.project's column for (x, y)
    assert.ok(near(aimFromColumn(sx, OX, S), y, 1e-9));
  }
  assert.equal(aimFromColumn(-1000, OX, S), AIM_RANGE.y1);
  assert.equal(aimFromColumn(1000, OX, S), AIM_RANGE.y0);
});

test('the timing windows are tight but fair: about a tenth of a second for the sweet zone, two thirds of that for a strike into a bin', () => {
  // the time the power bar spends in the sweet zone, and the time a strike stays inside a bin's width (the bend moves
  // the landing BEND along the wall per unit of strike), in ms
  const power = (POWER_SWEET[1] - POWER_SWEET[0]) * POWER_SWEEP * 1000;
  const bin = (BINS[0].y1 - BINS[0].y0) / (BEND * 2 / STRIKE_SWEEP) * 1000;
  assert.ok(power > 95 && power < 120, `power sweet zone ${power.toFixed(0)} ms`);
  assert.ok(bin > 55 && bin < 70, `strike into a bin ${bin.toFixed(0)} ms`);
});
