// Veranda Freekicks: the taker stepping between kicks, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPOTS } from '../../src/freekicks/geometry.js';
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
