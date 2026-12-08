// Veranda Freekicks: the taker stepping between kicks, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OBSTACLES } from '../../src/freekicks/geometry.js';
import { pickSpots } from '../../src/freekicks/session.js';
import { mulberry32 } from '../../src/random.js';
import { AREA, HOUSE_CORNER, STREET_CORNER, where } from './spots.js';
import { endStance, offBy, poseOf, settled, stanceAt, walkerAt, walkTo } from '../../src/freekicks/walker.js';

test('the taker steps to the top of his run-up one foot at a time, never jumping', () => {
  // from where a kick from the house-side corner leaves him to the start for a new aim there, across the area to the
  // street-side corner, and a small change of aim at a random spot
  const p = AREA.at(-1);
  for (const [from, to] of [[endStance(HOUSE_CORNER, 2.6), stanceAt(HOUSE_CORNER, -1)], [stanceAt(HOUSE_CORNER, 0), stanceAt(STREET_CORNER, 0)], [stanceAt(p, 0), stanceAt(p, .6)]]) {
    const W = walkerAt(from, 0);
    let last = poseOf(W, 0), t = 0;
    for (; t < 10 && !settled(W, to); t += 1 / 60) {
      walkTo(W, to, t);
      const p = poseOf(W, t);
      for (const f of ['L', 'R']) assert.ok(Math.hypot(p[f].x - last[f].x, p[f].y - last[f].y) < .25, `${f} foot jumped at ${t}`);
      assert.ok(Math.hypot(p.hip.x - last.hip.x, p.hip.y - last.hip.y) < .15, `hips jumped at ${t}`);
      // a foot that is down stays put
      if (p.stepping) assert.equal(p[W.step.foot === 'L' ? 'R' : 'L'].lift, 0);
      last = p;
    }
    assert.ok(settled(W, to), 'he gets there');
    assert.ok(t < 5, `in ${t.toFixed(1)} s`);
    assert.ok(offBy(W, to).feet < .05);
  }
});

test('waiting, kicking and walking between spots anywhere in the area, he keeps clear of the charpai and the bucket', () => {
  const things = OBSTACLES.filter(o => o.name === 'charpai' || o.name === 'bucket');
  assert.equal(things.length, 2);
  const gap = p => Math.min(...things.map(o => Math.hypot(p.x - Math.max(o.x0, Math.min(o.x1, p.x)), p.y - Math.max(o.y0, Math.min(o.y1, p.y)))));
  const near = (p, what) => assert.ok(gap(p) > .4, `${what} at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
  for (const s of AREA) for (let aim = -5.7; aim <= 5.7; aim += .5) {
    const a = stanceAt(s, aim), b = endStance(s, aim);
    for (const p of [a.L, a.R, b.L, b.R, b.hip, s]) near(p, `spot ${where(s)}, aim ${aim.toFixed(1)}`);
  }
  // every walk in 20 seeded sessions (each kick's aim leaves him a different way), and corner to corner
  const walks = [[HOUSE_CORNER, STREET_CORNER], [STREET_CORNER, HOUSE_CORNER]];
  for (let seed = 1; seed <= 20; seed++) { const s = pickSpots(10, mulberry32(seed)); for (let i = 1; i < s.length; i++) walks.push([s[i - 1], s[i]]); }
  walks.forEach(([a, b], n) => {
    const aim = (n % 5 - 2) * 2.5, to = stanceAt(b, 0), W = walkerAt(endStance(a, aim), 0);
    for (let t = 0; t < 8 && !settled(W, to); t += 1 / 60) {
      walkTo(W, to, t);
      const p = poseOf(W, t);
      for (const f of ['L', 'R', 'hip']) near(p[f], `walking from ${where(a)} to ${where(b)}, ${f}`);
    }
    assert.ok(settled(W, to), `he gets from ${where(a)} to ${where(b)}`);
  });
});
