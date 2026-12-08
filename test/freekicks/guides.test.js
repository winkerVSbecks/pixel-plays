// Veranda Freekicks: the turn's guides against the baked veranda, headless (a stand-in canvas: the engine only needs
// buffers).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia ??= () => ({ matches: false });
const eng = await import('../../src/engine.js');
eng.useTarget(eng.createTarget({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }));
const { bake, beginFrame, endFrame } = await import('../../src/freekicks/scene.js');
const { drawPlay } = await import('../../src/freekicks/draw.js');
const { ARROW_SHARE, arrowPixels, BAR, drawGuides, drawPanel, ICON_R, iconColumn, PANEL, ZONE_PX } = await import('../../src/freekicks/guides.js');
const { AIM_RANGE, powerAt, strikeAt, zoneOf } = await import('../../src/freekicks/meters.js');
const { HOME, WALL } = await import('../../src/freekicks/geometry.js');
const { AREA, where } = await import('./spots.js');
const { newTurn } = await import('../../src/freekicks/turn.js');
const { stanceAt, walkerAt } = await import('../../src/freekicks/walker.js');
bake();
const PAGE = eng.bakedPix[0];

// the taker standing at the top of his run-up from spot, aiming at aim, in the stage given (the meter part way)
function stateAt(spot, aim, stage) {
  return {
    time: 10, frozen: true, paused: false, spot, kick: null, marks: [], lastTurn: null, pending: null, steer: 0,
    turn: { ...newTurn(aim), stage, t0: 9.6, power: stage === 'strike' ? .5 : null }, walk: walkerAt(stanceAt(spot, aim), 0),
  };
}

test('from anywhere in the kick area and every aim, the power bar and strike icon cover only the white page: no part of the veranda, the scooter, the bike, the bucket, the goal or the taker', () => {
  for (const spot of AREA) for (let aim = AIM_RANGE.y0; aim <= AIM_RANGE.y1; aim += .5) for (const stage of ['power', 'strike']) {
    const S = stateAt(spot, aim, stage);
    beginFrame(); drawPlay(S); endFrame(S.time);
    const before = Uint32Array.from(eng.pix), was = Float32Array.from(eng.zb);
    drawPanel(S);
    let n = 0;
    for (let i = 0; i < eng.W * eng.H; i++) {
      if (eng.pix[i] === before[i]) continue;
      n++;
      const at = `spot ${where(spot)}, aim ${aim.toFixed(1)}, ${stage}: pixel (${i % eng.W}, ${Math.floor(i / eng.W)})`;
      assert.equal(eng.bakedPix[i], PAGE, `${at} covers the veranda`);
      assert.equal(was[i], eng.bakedZ[i], `${at} covers the taker or the ball`);
    }
    assert.ok(n > 100, 'the panel is drawn');
  }
});

test('the strike icon reads at native size: each shank zone at least 3 px wide, and the marker always in the zone the strike is in', () => {
  assert.ok(ZONE_PX.shank - ZONE_PX.curl >= 3, 'shank zone');
  assert.ok(ZONE_PX.curl - ZONE_PX.straight >= 3, 'curl zone');
  assert.ok(ZONE_PX.shank < ICON_R, 'inside the ball');
  const zone = col => Math.abs(col) > ZONE_PX.curl ? 'shank' : Math.abs(col) > ZONE_PX.straight ? 'curl' : 'straight';
  let last = iconColumn(-1);
  for (let v = -1; v <= 1; v += .001) {
    const col = iconColumn(v);
    assert.equal(zone(col), zoneOf(v), `strike ${v.toFixed(3)} at column ${col}`);
    assert.ok(col >= last && col - last <= 1, 'the marker steps a column at a time');
    last = col;
  }
  assert.equal(iconColumn(-1), -ZONE_PX.shank);
  assert.equal(iconColumn(1), ZONE_PX.shank);
});

// the guide's pixels that changed: drawn over the frame as it was before the guides
function guidePixels(S) {
  beginFrame(); drawPlay(S); endFrame(S.time);
  const before = Uint32Array.from(eng.pix);
  drawGuides(S);
  const out = [];
  for (let i = 0; i < eng.W * eng.H; i++) if (eng.pix[i] !== before[i]) out.push(i);
  return out;
}
const inPanel = i => { const x = i % eng.W, y = Math.floor(i / eng.W); return x >= PANEL.x - 4 && y >= PANEL.y - 16; };

test('the aim is a short arrow on the floor at the ball: only over the floor (never a wall or the scooter), a fifth of the way to the wall at most, and nothing on the wall', () => {
  // from all over the kick area, aims all along the wall, while aiming and once it is locked (power, strike)
  for (const spot of AREA) for (let aim = AIM_RANGE.y0; aim <= AIM_RANGE.y1; aim += .5) for (const stage of ['aim', 'power', 'strike']) {
    const S = stateAt(spot, aim, stage), at = `spot ${where(spot)}, aim ${aim.toFixed(1)}, ${stage}`;
    const ball = eng.project(spot.x, spot.y, 0), foot = eng.project(WALL.x, aim, 0);
    const reach = Math.hypot(foot.sx - ball.sx, foot.sy - ball.sy) * ARROW_SHARE + 2;
    let arrow = 0;
    for (const i of guidePixels(S)) {
      if (stage !== 'aim' && inPanel(i)) continue;
      arrow++;
      const x = i % eng.W, y = Math.floor(i / eng.W);
      assert.ok(eng.ground[i] === 1 && eng.bakedZ[i] === eng.groundZ[i], `${at}: pixel (${x}, ${y}) drawn over something standing on the floor, or off it`);
      assert.ok(Math.hypot(x - ball.sx, y - ball.sy) <= reach, `${at}: pixel (${x}, ${y}) is more than a fifth of the way to the wall`);
    }
    assert.ok(arrow >= 20, `${at}: the arrow shows (${arrow} px)`);
  }
});

test('the arrow turns with the aim, and points at it', () => {
  for (const spot of [HOME, ...AREA.slice(0, 7)]) {
    const ball = eng.project(spot.x, spot.y, 0);
    let last = null;
    for (let aim = AIM_RANGE.y0; aim <= AIM_RANGE.y1; aim += 1) {
      const px = arrowPixels(spot, aim), foot = eng.project(WALL.x, aim, 0);
      // its far end: the pixel furthest from the ball, which lies on the line to the aim's foot of the wall
      const tip = px.reduce((a, b) => Math.hypot(b[0] - ball.sx, b[1] - ball.sy) > Math.hypot(a[0] - ball.sx, a[1] - ball.sy) ? b : a);
      const want = Math.atan2(foot.sy - ball.sy, foot.sx - ball.sx), got = Math.atan2(tip[1] - ball.sy, tip[0] - ball.sx);
      assert.ok(Math.abs(Math.atan2(Math.sin(got - want), Math.cos(got - want))) < .2, `spot ${where(spot)}, aim ${aim}: the arrow points ${got.toFixed(2)}, the aim is ${want.toFixed(2)}`);
      if (last) assert.notDeepEqual(tip, last, 'it turns');
      last = tip;
    }
  }
});

test('at 60 fps the power level and the strike marker move at most 2 px a frame, so the meters look smooth, not stepped', () => {
  // the power bar's level as powerBar draws it (BAR.h - 2 rows), and the marker's column across the strike icon
  const level = v => Math.round(v * (BAR.h - 3));
  let bar = 0, col = 0;
  for (let t = 0; t < 3; t += 1 / 60) {
    bar = Math.max(bar, Math.abs(level(powerAt(t + 1 / 60)) - level(powerAt(t))));
    col = Math.max(col, Math.abs(iconColumn(strikeAt(t + 1 / 60)) - iconColumn(strikeAt(t))));
  }
  assert.ok(bar <= 2, `the power level jumps ${bar} px in a frame`);
  assert.ok(col <= 2, `the strike marker jumps ${col} columns in a frame`);
});
