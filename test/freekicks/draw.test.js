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
const { BALL_R, FRONT_X, OBSTACLES, WALL } = await import('../../src/freekicks/geometry.js');
const { FEW, OLD_SPOTS, spotFrom, where: spotName } = await import('./spots.js');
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
  // resting all along the inside of the front wall and of the planter, and in the air beside them
  for (const o of [PARAPET, OBSTACLES.find(o => o.name === 'planter')]) for (let x = o.x0 + .4; x < o.x1 - .4; x += .05) for (const z of [BALL_R, 1]) {
    const s = shadowOf({ x, y: o.y0 - BALL_R, z });
    assert.equal(s.off, 0, `shadow on the ${o.name} at x ${x.toFixed(2)}, z ${z}`);
  }
  // played kicks, from the strike to rest (the last two off the scooter and the bike near the goal wall)
  for (const params of [{ spot: OLD_SPOTS[4], aim: 0, power: .4, strike: 0 }, { spot: OLD_SPOTS[4], aim: 2.6, power: .4, strike: 0 }, { spot: OLD_SPOTS[3], aim: 0, power: .4, strike: 0 }, { spot: OLD_SPOTS[0], aim: 0, power: .4, strike: 0 }, { spot: OLD_SPOTS[4], aim: -2.7, power: .15, strike: 0 }, { spot: OLD_SPOTS[3], aim: 2.7, power: .15, strike: 0 }]) {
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
  const plan = planBall(launch({ spot: OLD_SPOTS[4], aim: -3, power: .96, strike: 0 }));
  for (let tb = 2.2; tb <= 2.6; tb += 1 / 60) {
    const b = ballOf(plan, tb);
    if (!b.gone) assert.equal(ballPixels(b).n, 0, `drawn at ${tb.toFixed(2)}s, z ${b.z.toFixed(2)}`);
  }
  let n = 0;
  for (const spot of FEW) for (const aim of range(-7.5, 7.5, 2.5)) for (const strike of [-.6, 0, .6]) for (const power of range(.76, 1, .04)) {
    const k = launch({ spot, aim, power, strike });
    if (k.end.how !== 'over' && !(k.end.how === 'wide' && !k.end.house)) continue;
    n++;
    const plan = planBall(k);
    for (let tb = k.t; tb <= planEnd(plan); tb += 1 / 30) {
      const b = ballOf(plan, tb);
      if (b.gone) break;
      const px = ballPixels(b);
      assert.equal(px.under, 0, `spot ${spotName(spot)}, aim ${aim}, power ${power.toFixed(2)}, strike ${strike}: ${px.under} pixels below the floor at ${tb.toFixed(2)}s`);
    }
  }
  assert.ok(n > 100);
});

test('over the wall, the ball is gone only once not one pixel of it would show, at the canvas edge or anywhere', () => {
  let n = 0;
  for (const spot of FEW) for (const aim of range(-7.5, 7.5, 2.5)) for (const strike of [-.6, 0, .6]) for (const power of range(.76, 1, .04)) {
    const k = launch({ spot, aim, power, strike });
    if (k.end.how !== 'over' && !(k.end.how === 'wide' && !k.end.house)) continue;
    const plan = planBall(k);
    if (plan.tGone == null) continue;
    n++;
    for (let tb = plan.tGone; tb <= plan.tGone + .5; tb += 1 / 60) {
      const b = ballOf(plan, tb), px = ballPixels(b);
      assert.equal(px.n, 0, `spot ${spotName(spot)}, aim ${aim}, power ${power.toFixed(2)}, strike ${strike}: gone at ${tb.toFixed(2)}s with ${px.n} pixels showing at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)})`);
    }
  }
  assert.ok(n > 100);
});

// the share of a ball at b the camera sees over the baked veranda, pixel by pixel as the engine draws it: its pixels
// in front of whatever is baked there, of all its pixels on the canvas above the floor's level
function sceneShare(b) {
  const p = eng.project(b.x, b.y, b.z), rp = BALL_R * eng.S;
  let seen = 0, all = 0;
  for (let iy = Math.floor(p.sy - rp); iy <= Math.ceil(p.sy + rp); iy++) for (let ix = Math.floor(p.sx - rp); ix <= Math.ceil(p.sx + rp); ix++) {
    if (ix < 0 || iy < 0 || ix >= eng.W || iy >= eng.H) continue;
    const dx = (ix + .5 - p.sx) / rp, dy = (iy + .5 - p.sy) / rp, nn = dx * dx + dy * dy;
    if (nn > 1) continue;
    const nz = Math.sqrt(1 - nn);
    if (b.z + BALL_R * (nz * eng.SIN - dy * eng.COS) < 0) continue;
    all++;
    if (p.d + BALL_R * nz > eng.bakedZ[iy * eng.W + ix]) seen++;
  }
  return all ? seen / all : 0;
}

// measured on the drawn veranda, not the physics' boxes: the gateposts, their canopy, the grille gates, the pots on
// the front wall and the near neighbours' ragged wall top all hide a ball as much as the boxes do
test('over seeded random kicks, every resting ball shows at least half its pixels over the drawn veranda', async () => {
  const { mulberry32 } = await import('../../src/random.js');
  const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
  let n = 0;
  const bad = [];
  for (const seed of [11, 12, 13, 14]) {
    const r = mulberry32(seed);
    for (let i = 0; i < 400; i++) {
      const spot = spotFrom(r), aim = AIM_RANGE.y0 + r() * (AIM_RANGE.y1 - AIM_RANGE.y0), power = r(), strike = r() * 2 - 1;
      const plan = planBall(launch({ spot, aim, power, strike }));
      if (plan.tRest == null) continue;
      n++;
      const b = ballOf(plan, plan.tRest), seen = sceneShare(b);
      if (seen < .5) bad.push(`seed ${seed} #${i}: spot ${spotName(spot)}, aim ${aim.toFixed(2)}, power ${power.toFixed(3)}, strike ${strike.toFixed(3)} rests at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}) ${(seen * 100).toFixed(0)}% in view`);
    }
  }
  assert.deepEqual(bad, []);
  assert.ok(n > 800);
});

test('the review\'s examples rest in view: behind the left gatepost, and behind the near corner post', () => {
  for (const params of [{ spot: OLD_SPOTS[4], aim: -4.39, power: .498, strike: .258 }, { spot: OLD_SPOTS[0], aim: 7.86, power: .613, strike: -.539 }]) {
    const plan = planBall(launch(params));
    if (plan.tRest == null) continue;
    const b = ballOf(plan, plan.tRest);
    assert.ok(sceneShare(b) >= .5, `${JSON.stringify(params)} rests at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}) ${(sceneShare(b) * 100).toFixed(0)}% in view`);
  }
});

// the ball drawn alone over the baked veranda: its pixels, and how many of them are on the blank page
function drawnOn(b, fade = 1) {
  beginFrame();
  const before = Float32Array.from(eng.zb);
  drawBall(b, fade);
  let n = 0, blank = 0;
  for (let i = 0; i < eng.W * eng.H; i++) if (eng.zb[i] !== before[i]) { n++; if (eng.bakedZ[i] === -1e9) blank++; }
  return { n, blank };
}
// the review's examples: off the street side of the shared wall, back out over the front wall to the camera, and
// past the near neighbours' floor at about z 1.4, over the ground's ragged edge
const EXITS = [{ spot: OLD_SPOTS[2], aim: -2.66, power: .698, strike: .01 }, { spot: OLD_SPOTS[4], aim: -6.58, power: .76, strike: -.4 }, { spot: OLD_SPOTS[4], aim: 4.56, power: .757, strike: .698 }];
/* balls past the ground's ragged edge at about z 1.3 to 1.5 that planBall marks gone with a pixel or two of their
   undithered sphere still over the ground (the known caveat from the frayed-exit fix: ball.js treats the fray's edge
   as possibly drawn). draw.js has faded each out (GONE_FADE, GONE_LEAD) before then, so as the game draws them nothing
   shows: the frame-by-frame test below checks these too. Found from random spots in the kick area */
const FADED_EXITS = [
  { spot: { x: 4.215712889062706, y: 1.7524580056080596 }, aim: 1.228491320263129, power: .8353768552071414, strike: .16377705289050937 },
  { spot: { x: 4.074803119234275, y: -4.064047559098108 }, aim: 4.223039731988683, power: .6943687081802636, strike: -.0754795540124178 },
  { spot: { x: 4.122146847366821, y: -3.379460187105578 }, aim: 2.4872880461509332, power: .6738529139664025, strike: .1270850826986134 },
];
test('a ball that leaves the veranda is never on the blank page near the floor, and is gone only once none of it shows', async () => {
  const { mulberry32 } = await import('../../src/random.js');
  const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
  const kicks = [...EXITS];
  const r = mulberry32(21);
  for (let i = 0; i < 500; i++) kicks.push({ spot: spotFrom(r), aim: AIM_RANGE.y0 + r() * (AIM_RANGE.y1 - AIM_RANGE.y0), power: .15 + r() * .85, strike: r() * 2 - 1 });
  const bad = [];
  let left = 0;
  for (const params of kicks) {
    const plan = planBall(launch(params)), name = `spot ${spotName(params.spot)}, aim ${params.aim.toFixed(2)}, power ${params.power.toFixed(3)}, strike ${params.strike.toFixed(3)}`;
    let outside = false;
    for (let tb = 0; tb <= planEnd(plan) + 1 / 60; tb += 1 / 60) {
      const b = ballOf(plan, tb);
      if (b.x > FRONT_X + .5 || b.y > PARAPET.y1 || b.x < WALL.x) outside = true;
      if (b.gone) {
        const n = drawnOn({ ...b, gone: false }).n;
        // (a frayed exit high over the ground's edge may keep a pixel or two: draw.js has faded it out by then)
        const faded = plan.frayed && n <= 2 && b.z > 1.2 && b.z < 1.5;
        if (n && !faded) bad.push(`${name}: gone at ${tb.toFixed(2)}s with ${n} pixels showing at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)})`);
        break;
      }
      const d = drawnOn(b);
      if (d.blank && b.z < 1.5) { bad.push(`${name}: ${d.blank} pixels on the blank page at ${tb.toFixed(2)}s, (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)})`); break; }
    }
    if (outside) left++;
  }
  assert.deepEqual(bad.slice(0, 12), []);
  assert.ok(left > 40, `only ${left} kicks left the veranda`);
});

// frame by frame as the game draws it (draw.js ballsOf), at 60 fps and at the longest frame main.js counts (clock.js
// MAX_DT), from any phase: the last frame before the ball is removed draws none of it, unless it left over the
// canvas's edge. (A ball falling past the street fades into the page with height; one frame can drop it from a few
// dithered pixels to gone)
test('a ball that leaves past the ground is drawn with no pixels on the frame before it is removed', async () => {
  const { mulberry32 } = await import('../../src/random.js');
  const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
  const { ballsOf } = await import('../../src/freekicks/draw.js');
  const { makeKick, STRIKE } = await import('../../src/freekicks/state.js');
  const { MAX_DT } = await import('../../src/freekicks/clock.js');
  const r = mulberry32(5), kicks = [...EXITS, ...FADED_EXITS];
  for (let i = 0; i < 600; i++) kicks.push({ spot: spotFrom(r), aim: AIM_RANGE.y0 + r() * (AIM_RANGE.y1 - AIM_RANGE.y0), power: .15 + r() * .85, strike: r() * 2 - 1 });
  const bad = [];
  let exits = 0;
  for (const params of kicks) {
    const kick = makeKick(params, 0);
    if (kick.plan.tGone == null) continue;
    exits++;
    for (const dt of [1 / 60, MAX_DT]) for (const phase of [0, .3, .7]) {
      const S = { time: 0, spot: params.spot, kick, marks: [], walk: null };
      let last = null;
      for (let tb = kick.plan.tGone - .6 + phase * dt; ; tb += dt) {
        S.time = STRIKE + tb;
        const [ball] = ballsOf(S);
        if (ball.b.gone) {
          const q = eng.project(last.b.x, last.b.y, last.b.z), edge = q.sx < 6 || q.sx > eng.W - 6 || q.sy < 6 || q.sy > eng.H - 6;
          if (last.n && !edge) bad.push(`spot ${spotName(params.spot)}, aim ${params.aim.toFixed(2)}, power ${params.power.toFixed(3)}, strike ${params.strike.toFixed(3)}, dt ${dt.toFixed(3)}: ${last.n} pixels at ${last.tb.toFixed(3)}s, z ${last.b.z.toFixed(2)}, then gone`);
          break;
        }
        last = { b: ball.b, tb, n: drawnOn(ball.b, ball.fade).n };
      }
    }
  }
  assert.ok(exits > 100, `only ${exits} exits`);
  assert.deepEqual(bad.slice(0, 8), [], `${bad.length} removed in view`);
});

// a skip with the ball still rolling when the taker is back on his spot: the old ball goes on rolling and fades out
// over several frames, as the fresh one is placed; it never blinks out
test('after a skip the old ball fades out over several frames once the fresh ball is placed, never blinking out', async () => {
  const { ballsOf } = await import('../../src/freekicks/draw.js');
  const { makeKick } = await import('../../src/freekicks/state.js');
  const { newTurn, playOn, press } = await import('../../src/freekicks/turn.js');
  const { clockOf } = await import('../../src/freekicks/update.js');
  const { stanceAt, walkerAt } = await import('../../src/freekicks/walker.js');
  let checked = 0;
  for (const params of [{ spot: OLD_SPOTS[0], aim: 0, power: .55, strike: 0 }, { spot: OLD_SPOTS[2], aim: -1.14, power: .733, strike: -.31 }, { spot: OLD_SPOTS[4], aim: 2.6, power: .45, strike: 0 }]) {
    const S = { time: 0, spot: params.spot, kick: null, marks: [], turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(params.spot, 0)), pending: null, steer: 0, walking: false, session: null };
    S.kick = makeKick(params, 0);
    const old = S.kick;
    while (clockOf(S).phase !== 'loose') { S.time += 1 / 60; playOn(S, 1 / 60); }
    S.time += .05; playOn(S, 1 / 60);
    assert.equal(press(S), 'skip');
    const fades = [];
    for (let i = 0; i < 60 * 6; i++) {
      S.time += 1 / 60; playOn(S, 1 / 60);
      const balls = ballsOf(S), mine = balls.find(x => x.kick === old);
      fades.push(mine ? mine.fade : 0);
      if (old.cleared) assert.ok(balls.some(x => !x.kick), 'a fresh ball on the spot once he is back');
    }
    assert.ok(old.cleared, 'the taker got back');
    const gone = fades.indexOf(0);
    assert.ok(gone > 0, 'the old ball goes in the end');
    assert.ok(fades.slice(0, gone).filter(f => f < 1).length >= 3, `the old ball fades over at least 3 frames, not at once: ${fades.slice(gone - 5, gone + 1)}`);
    checked++;
  }
  assert.equal(checked, 3);
});

// Play again with the last kick's ball still out (at the result the taker doesn't walk back, so it is never cleared):
// it fades out over several frames as the fresh ball is placed on the first spot, never blinking out
test('Play again fades the last ball out over several frames, never blinking out', async () => {
  const { ballsOf } = await import('../../src/freekicks/draw.js');
  const { makeKick } = await import('../../src/freekicks/state.js');
  const { makeSession, newSession } = await import('../../src/freekicks/session.js');
  const { newTurn, playOn } = await import('../../src/freekicks/turn.js');
  const { clockOf } = await import('../../src/freekicks/update.js');
  const { stanceAt, walkerAt } = await import('../../src/freekicks/walker.js');
  const params = { spot: OLD_SPOTS[4], aim: 2.6, power: .45, strike: 0 };
  const S = { time: 0, spot: OLD_SPOTS[4], kick: null, marks: [], turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(OLD_SPOTS[4], 0)), pending: null, steer: 0, walking: false, session: null };
  S.session = { ...makeSession(), stage: 'play', kicks: Array.from({ length: 9 }, () => ({ points: 0 })) };
  S.kick = makeKick(params, 0);
  const old = S.kick;
  while (!old.handed) { S.time += 1 / 60; playOn(S, 1 / 60); }
  assert.equal(S.session.stage, 'result');
  for (let i = 0; i < 60; i++) { S.time += 1 / 60; playOn(S, 1 / 60); }
  assert.ok(ballsOf(S).some(x => x.kick === old && x.fade === 1), 'the last ball is out at the result');
  newSession(S);
  const fades = [];
  for (let i = 0; i < 60; i++) {
    const balls = ballsOf(S), mine = balls.find(x => x.kick === old);
    fades.push(mine ? mine.fade : 0);
    assert.ok(balls.some(x => !x.kick), 'a fresh ball on the spot');
    S.time += 1 / 60; playOn(S, 1 / 60);
  }
  const gone = fades.indexOf(0);
  assert.ok(gone > 0, `the old ball shows on Play again's frame and goes in the end: ${fades.slice(0, 4)}`);
  assert.ok(fades.slice(0, gone).filter(f => f < 1).length >= 3, `the old ball fades over at least 3 frames: ${fades.slice(0, gone + 1)}`);
  assert.equal(clockOf(S).phase, 'waiting');
});

// the fray hides only what would be on the page: a ball low over it still shows over the near wall, a house front or
// the floor behind it (the review's example, flying out over the near wall: it was dropped there, its shadow left alone)
test('a ball going out over the near wall stays drawn over the wall behind it', () => {
  const plan = planBall(launch(EXITS[0]));
  for (const tb of [2.05, 2.1, 2.15]) {
    const b = ballOf(plan, tb);
    assert.ok(!b.gone && drawnOn(b).n > 20, `at ${tb}s (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)}) only ${drawnOn(b).n} pixels`);
  }
});

// a ball rolling out past the drawn ground's edge (down the street, or past the right-hand neighbours' house) is not
// left rolling on out there unseen: it is gone soon after the last frame that draws any of it
test('a ball rolling out past the ground\'s edge is gone soon after none of it is drawn, not seconds later', async () => {
  const { FRAY, inYard, pastGround } = await import('../../src/freekicks/geometry.js');
  const { mulberry32 } = await import('../../src/random.js');
  const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
  // how long before it goes (or the simulation ends) the ball, out past the ground, draws no pixels
  const hiddenFor = params => {
    const plan = planBall(launch(params));
    if (plan.tRest != null) return 0;
    const end = planEnd(plan);
    let hidden = 0;
    for (let tb = end - 1e-6; tb > plan.t0; tb -= 1 / 60) {
      const b = ballOf(plan, tb);
      if (inYard(b.x, b.y) || pastGround(b.x, b.y) < FRAY.solid || drawnOn({ ...b, gone: false }).n > 0) break;
      hidden = end - tb;
    }
    return hidden;
  };
  // past the right-hand house (it was unseen 1.25 s), and down the street (1.65 s and 1.6 s): the ragged edge of the
  // ground there is not solid, so a ball can be over it, undrawn, a little before it is wholly past it
  for (const [params, most] of [
    [{ spot: OLD_SPOTS[1], aim: -5.706887223047669, power: .8031254415400326, strike: .5230082119815052 }, .4],
    [{ spot: OLD_SPOTS[3], aim: 5.663952371256892, power: .2995241966564208, strike: .06015854887664318 }, 1.1],
    [{ spot: OLD_SPOTS[0], aim: 4.598747585248201, power: .2791181621141732, strike: .22760089114308357 }, 1.1],
  ]) {
    const h = hiddenFor(params);
    assert.ok(h <= most, `${JSON.stringify(params)}: unseen for ${h.toFixed(2)} s before it goes`);
  }
  const r = mulberry32(3);
  let worst = 0;
  for (let i = 0; i < 300; i++) worst = Math.max(worst, hiddenFor({ spot: spotFrom(r), aim: AIM_RANGE.y0 + r() * (AIM_RANGE.y1 - AIM_RANGE.y0), power: r(), strike: r() * 2 - 1 }));
  assert.ok(worst <= 1.1, `a ball unseen for ${worst.toFixed(2)} s before it goes`);
});
