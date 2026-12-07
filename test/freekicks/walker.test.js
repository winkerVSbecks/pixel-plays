// Veranda Freekicks: the taker stepping between kicks, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { OBSTACLES, SPOTS } from '../../src/freekicks/geometry.js';
import { endStance, offBy, poseOf, settled, stanceAt, walkerAt, walkTo } from '../../src/freekicks/walker.js';

test('the taker steps to the top of his run-up one foot at a time, never jumping', () => {
  // from where a kick from spot 4 leaves him to the start for a new aim from spot 4, and on to spot 1
  for (const [from, to] of [[endStance(SPOTS[4], 2.6), stanceAt(SPOTS[4], -1)], [stanceAt(SPOTS[4], 0), stanceAt(SPOTS[1], 0)], [stanceAt(SPOTS[0], 0), stanceAt(SPOTS[0], .6)]]) {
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

test('waiting, kicking and walking between any two spots, he keeps clear of the charpai and the bucket', () => {
  const things = OBSTACLES.filter(o => o.name === 'charpai' || o.name === 'bucket');
  assert.equal(things.length, 2);
  const gap = p => Math.min(...things.map(o => Math.hypot(p.x - Math.max(o.x0, Math.min(o.x1, p.x)), p.y - Math.max(o.y0, Math.min(o.y1, p.y)))));
  const near = (p, what) => assert.ok(gap(p) > .4, `${what} at (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
  for (const [i, s] of SPOTS.entries()) for (let aim = -5.7; aim <= 5.7; aim += .5) {
    const a = stanceAt(s, aim), b = endStance(s, aim);
    for (const p of [a.L, a.R, b.L, b.R, b.hip, s]) near(p, `spot ${i}, aim ${aim.toFixed(1)}`);
  }
  for (const [i, a] of SPOTS.entries()) for (const [j, b] of SPOTS.entries()) {
    if (i === j) continue;
    const to = stanceAt(b, 0), W = walkerAt(endStance(a, 0), 0);
    for (let t = 0; t < 8 && !settled(W, to); t += 1 / 60) {
      walkTo(W, to, t);
      const p = poseOf(W, t);
      for (const f of ['L', 'R', 'hip']) near(p[f], `walking from spot ${i} to ${j}, ${f}`);
    }
  }
});
