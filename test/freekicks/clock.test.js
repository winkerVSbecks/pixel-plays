// Veranda Freekicks: how much game time a frame of the page's loop counts, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { frameDt, GAP, MAX_DT } from '../../src/freekicks/clock.js';

test('a frame counts the time since the last, up to MAX_DT', () => {
  assert.equal(frameDt(16.7), .0167);
  assert.equal(frameDt(60), MAX_DT);
});
test('after a gap of more than GAP (a hidden tab, a stalled page), or the first frame back, no time passes', () => {
  assert.equal(frameDt(GAP * 1000 + 1), 0);
  assert.equal(frameDt(5000), 0);
  assert.equal(frameDt(16, true), 0);
});
