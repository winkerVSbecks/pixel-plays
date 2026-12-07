// Veranda Freekicks: draw.js against the baked veranda, headless (a stand-in canvas: the engine only needs buffers).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia ??= () => ({ matches: false });
const eng = await import('../../src/engine.js');
eng.useTarget(eng.createTarget({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }));
const { bake, beginFrame } = await import('../../src/freekicks/scene.js');
const { ballShadow, drawBall } = await import('../../src/freekicks/draw.js');
const { SOLIDS, ballOf, planBall, planEnd } = await import('../../src/freekicks/ball.js');
const { launch } = await import('../../src/freekicks/kick.js');
const { BALL_R, FRONT_X, OBSTACLES, SPOTS, WALL } = await import('../../src/freekicks/geometry.js');
const { VIEW } = await import('../../src/freekicks/view.js');
bake();

const PARAPET = OBSTACLES.find(o => o.name === 'parapet');
// a floor point the camera sees with room to spare: nothing solid on its line of sight, or within .4 of it (.6 above:
// the gateposts stand that much above the front wall). Away from the house front, where the door step and other
// dressing that isn't solid stand on the floor
function open(x, y) {
  if (y < WALL.y0 + 1.2) return false;
  for (let d = 0; d < 30; d += .05) {
    const q = { x: x + VIEW.x * d, y: y + VIEW.y * d, z: VIEW.z * d };
    if (SOLIDS.some(o => q.x > o.x0 - .4 && q.x < o.x1 + .4 && q.y > o.y0 - .4 && q.y < o.y1 + .4 && q.z < o.h + .6)) return false;
  }
  return true;
}
// the ball's shadow pixels: how many, and how many of them are not the floor showing (they would darken whatever is
// baked there: the front wall's face, the gate, a stand)
function shadowOf(b) {
  eng.shadowMask.fill(0);
  ballShadow(b);
  let n = 0, off = 0;
  for (let i = 0; i < eng.W * eng.H; i++) {
    if (!eng.shadowMask[i]) continue;
    n++;
    if (!eng.ground[i] || eng.bakedZ[i] !== eng.groundZ[i]) off++;
  }
  eng.shadowMask.fill(0);
  return { n, off };
}

test('on open floor the ball always has a shadow, low or in the air, so it never flickers', () => {
  let n = 0;
  for (let x = WALL.x + .5; x < FRONT_X - .5; x += .13) for (let y = WALL.y0 + .5; y < PARAPET.y0 - .5; y += .12) {
    if (!open(x, y)) continue;
    n++;
    for (const z of [BALL_R, BALL_R + .2, 1.5]) {
      // the ball over the spot its shadow falls on
      const b = { x: x - eng.SHADOW_X * (z - BALL_R), y: y - eng.SHADOW_Y * (z - BALL_R), z };
      if (b.x < WALL.x + BALL_R) continue;
      assert.ok(shadowOf(b).n > 0, `no shadow for the ball at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${z.toFixed(2)})`);
    }
  }
  assert.ok(n > 1000);
});

test('the ball\'s shadow lands only on the floor: never on the front wall, its gate or anything baked over the floor', () => {
  // resting all along the inside of the front wall, and in the air beside it
  for (let x = PARAPET.x0 + .4; x < PARAPET.x1 - .4; x += .05) for (const z of [BALL_R, 1]) {
    const s = shadowOf({ x, y: PARAPET.y0 - BALL_R, z });
    assert.equal(s.off, 0, `shadow on the front wall at x ${x.toFixed(2)}, z ${z}`);
  }
  // played kicks, from the strike to rest
  for (const params of [{ spot: 4, aim: 0, power: .4, strike: 0 }, { spot: 4, aim: 2.6, power: .4, strike: 0 }, { spot: 3, aim: 0, power: .4, strike: 0 }, { spot: 0, aim: 0, power: .4, strike: 0 }]) {
    const plan = planBall(launch(params));
    for (let tb = 0; tb <= planEnd(plan); tb += 1 / 60) {
      const b = ballOf(plan, tb);
      if (!b.gone) assert.equal(shadowOf(b).off, 0, `${JSON.stringify(params)}: shadow off the floor at ${tb.toFixed(2)}s`);
    }
  }
});

// the ball's pixels, drawn over the baked veranda: how many, and how many show a part of it below the floor's level,
// where the picture has nothing (in front of the boundary wall the floor; behind it, only the white page)
function ballPixels(b) {
  beginFrame();
  const before = Float32Array.from(eng.zb);
  drawBall(b);
  const p = eng.project(b.x, b.y, b.z), rp = BALL_R * eng.S;
  let n = 0, under = 0;
  for (let i = 0; i < eng.W * eng.H; i++) {
    if (eng.zb[i] === before[i]) continue;
    n++;
    // the point of the ball's face that pixel shows (as the engine's sphere: its middle is nz towards the camera)
    const dx = (i % eng.W + .5 - p.sx) / rp, dy = ((i / eng.W | 0) + .5 - p.sy) / rp, nz = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    if (b.z + BALL_R * (-dy * eng.COS + nz * eng.SIN) < -1e-6) under++;
  }
  return { n, under };
}
const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-9; v += step) out.push(v); return out; };

test('over the wall, no part of the ball is drawn once it is below the floor\'s level: never on the page under the scene', () => {
  // the reviewer's example: it fell behind the wall and was drawn whole on the page below the floor, 2.2 to 2.6 s on
  const plan = planBall(launch({ spot: 4, aim: -3, power: .96, strike: 0 }));
  for (let tb = 2.2; tb <= 2.6; tb += 1 / 60) {
    const b = ballOf(plan, tb);
    if (!b.gone) assert.equal(ballPixels(b).n, 0, `drawn at ${tb.toFixed(2)}s, z ${b.z.toFixed(2)}`);
  }
  let n = 0;
  for (let spot = 0; spot < SPOTS.length; spot++) for (const aim of range(-7.5, 7.5, 2.5)) for (const strike of [-.6, 0, .6]) for (const power of range(.76, 1, .04)) {
    const k = launch({ spot, aim, power, strike });
    if (k.end.how !== 'over' && !(k.end.how === 'wide' && !k.end.house)) continue;
    n++;
    const plan = planBall(k);
    for (let tb = k.t; tb <= planEnd(plan); tb += 1 / 30) {
      const b = ballOf(plan, tb);
      if (b.gone) break;
      const px = ballPixels(b);
      assert.equal(px.under, 0, `spot ${spot}, aim ${aim}, power ${power.toFixed(2)}, strike ${strike}: ${px.under} pixels below the floor at ${tb.toFixed(2)}s`);
    }
  }
  assert.ok(n > 100);
});

test('over the wall, the ball is gone only once not one pixel of it would show, at the canvas edge or anywhere', () => {
  let n = 0;
  for (let spot = 0; spot < SPOTS.length; spot++) for (const aim of range(-7.5, 7.5, 2.5)) for (const strike of [-.6, 0, .6]) for (const power of range(.76, 1, .04)) {
    const k = launch({ spot, aim, power, strike });
    if (k.end.how !== 'over' && !(k.end.how === 'wide' && !k.end.house)) continue;
    const plan = planBall(k);
    if (plan.tGone == null) continue;
    n++;
    for (let tb = plan.tGone; tb <= plan.tGone + .5; tb += 1 / 60) {
      const b = ballOf(plan, tb), px = ballPixels(b);
      assert.equal(px.n, 0, `spot ${spot}, aim ${aim}, power ${power.toFixed(2)}, strike ${strike}: gone at ${tb.toFixed(2)}s with ${px.n} pixels showing at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)})`);
    }
  }
  assert.ok(n > 100);
});
