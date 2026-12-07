// Veranda Freekicks: view.js, the camera's sight of the ball in world terms, against the engine's projection.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VIEW, pixelsSeen, screenOf, seenShare } from '../../src/freekicks/view.js';
import { BALL_R, OBSTACLES, WALL } from '../../src/freekicks/geometry.js';

// engine.js reads the reduced-motion setting as it loads; nothing else it does at load needs a page
globalThis.matchMedia ??= () => ({ matches: false });
const { project } = await import('../../src/engine.js');

test('view.js projects as the engine does, and VIEW runs straight towards the camera', () => {
  for (const p of [{ x: 0, y: 0, z: 0 }, { x: -7.25, y: 3, z: 6.1 }, { x: 5, y: -8, z: .36 }, { x: -12, y: 4, z: 10 }]) {
    const a = project(p.x, p.y, p.z), b = screenOf(p);
    assert.ok(Math.abs(a.sx - b.sx) < 1e-9 && Math.abs(a.sy - b.sy) < 1e-9);
    const q = { x: p.x + VIEW.x * 2, y: p.y + VIEW.y * 2, z: p.z + VIEW.z * 2 }, c = project(q.x, q.y, q.z);
    assert.ok(Math.abs(c.sx - a.sx) < 1e-9 && Math.abs(c.sy - a.sy) < 1e-9, 'same pixel');
    assert.ok(Math.abs(c.d - a.d - 2) < 1e-9, 'nearer the camera by the distance moved');
  }
});

test('a ball in the open is seen whole; one low behind a solid is not', () => {
  assert.equal(seenShare({ x: 0, y: 0, z: BALL_R }, BALL_R, OBSTACLES), 1);
  const scooter = OBSTACLES.find(o => o.name === 'scooter');
  // just behind the scooter, back along the line of sight from its middle
  assert.equal(seenShare({ x: (scooter.x0 + scooter.x1) / 2 - .45, y: scooter.y0 - .45, z: BALL_R }, BALL_R, OBSTACLES), 0);
  const wall = { kind: 'box', x0: WALL.x - 1, x1: WALL.x, y0: -20, y1: 20, h: WALL.h };
  assert.equal(seenShare({ x: WALL.x - 1.5, y: 0, z: 1 }, BALL_R, [wall]), 0, 'low behind the wall');
  assert.equal(seenShare({ x: WALL.x - 1.5, y: 0, z: WALL.h + 2 }, BALL_R, [wall]), 1, 'high over it');
});

test('pixelsSeen counts the pixels the engine draws: all of them in the open, none once every one is off the canvas or below the floor', async () => {
  const fake = { getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) };
  const eng = await import('../../src/engine.js');
  eng.useTarget(eng.createTarget(fake));
  // what the engine's sphere draws over an empty depth buffer
  const drawn = p => { eng.zb.fill(-1e9); eng.sphere(p.x, p.y, p.z, BALL_R, [200, 200, 200], 'solid'); return eng.zb.reduce((n, d) => n + (d > -1e8), 0); };
  for (const p of [{ x: 0, y: 0, z: BALL_R }, { x: -3, y: 4, z: 2 }]) assert.equal(pixelsSeen(p, BALL_R, []), drawn(p));
  // sliding off the canvas's left edge, a pixel at a time: it counts every last pixel the engine still draws
  const seen = new Set();
  for (let x = -15.5; x > -18.5; x -= .02) {
    const p = { x, y: -x - 8, z: 2 }, n = drawn(p);
    seen.add(n > 0);
    assert.equal(pixelsSeen(p, BALL_R, []) > 0, n > 0, `at x ${x.toFixed(2)}`);
  }
  assert.ok(seen.has(true) && seen.has(false), 'it crossed the edge');
  assert.equal(pixelsSeen({ x: -9, y: 0, z: -BALL_R - .01 }, BALL_R, []), 0, 'below the floor');
});
