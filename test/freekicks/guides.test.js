// Veranda Freekicks: the turn's guides against the baked veranda, headless (a stand-in canvas: the engine only needs
// buffers).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia ??= () => ({ matches: false });
const eng = await import('../../src/engine.js');
eng.useTarget(eng.createTarget({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }));
const { bake, beginFrame, endFrame } = await import('../../src/freekicks/scene.js');
const { drawPlay } = await import('../../src/freekicks/draw.js');
const { BAR, drawGuides, drawPanel, ICON_R, iconColumn, ZONE_PX } = await import('../../src/freekicks/guides.js');
const { AIM_RANGE, powerAt, strikeAt, zoneOf } = await import('../../src/freekicks/meters.js');
const { SPOTS, WALL } = await import('../../src/freekicks/geometry.js');
const { newTurn } = await import('../../src/freekicks/turn.js');
const { stanceAt, walkerAt } = await import('../../src/freekicks/walker.js');
bake();
const PAGE = eng.bakedPix[0];

// the taker standing at the top of his run-up from spot, aiming at aim, in the stage given (the meter part way)
function stateAt(spot, aim, stage) {
  return {
    time: 10, frozen: true, paused: false, spot, kick: null, marks: [], lastTurn: null, pending: null, steer: 0,
    turn: { ...newTurn(aim), stage, t0: 9.6, power: stage === 'strike' ? .5 : null }, walk: walkerAt(stanceAt(SPOTS[spot], aim), 0),
  };
}

test('from every spot and aim, the power bar and strike icon cover only the white page: no part of the veranda, the scooter, the bike, the bucket, the goal or the taker', () => {
  for (let spot = 0; spot < SPOTS.length; spot++) for (let aim = AIM_RANGE.y0; aim <= AIM_RANGE.y1; aim += .5) for (const stage of ['power', 'strike']) {
    const S = stateAt(spot, aim, stage);
    beginFrame(); drawPlay(S); endFrame(S.time);
    const before = Uint32Array.from(eng.pix), was = Float32Array.from(eng.zb);
    drawPanel(S);
    let n = 0;
    for (let i = 0; i < eng.W * eng.H; i++) {
      if (eng.pix[i] === before[i]) continue;
      n++;
      const at = `spot ${spot}, aim ${aim.toFixed(1)}, ${stage}: pixel (${i % eng.W}, ${Math.floor(i / eng.W)})`;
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

test('the aim line lies on the floor only where the floor shows: the scooter, the bike and the taker break it', () => {
  // from every spot, aims all along the wall, the far-bin lines from spots 3 and 4 among them (the stand and the
  // scooter stand in their way; aimed far to the left from spot 3 most of it runs behind the front wall)
  for (let spot = 0; spot < SPOTS.length; spot++) for (let aim = AIM_RANGE.y0; aim <= AIM_RANGE.y1; aim += .5) {
    const S = stateAt(spot, aim, 'aim');
    beginFrame(); drawPlay(S); endFrame(S.time);
    const before = Uint32Array.from(eng.pix);
    drawGuides(S);
    const foot = eng.project(WALL.x, aim, 0).sy;
    let dots = 0, hidden = 0;
    for (let i = 0; i < eng.W * eng.H; i++) {
      if (eng.pix[i] === before[i]) continue;
      const y = Math.floor(i / eng.W);
      if (y < foot - 1) continue;   // up the wall: the dotted column and the marker
      dots++;
      if (!(eng.ground[i] === 1 && eng.bakedZ[i] === eng.groundZ[i] && eng.zb[i] === eng.bakedZ[i])) hidden++;
    }
    assert.equal(hidden, 0, `spot ${spot}, aim ${aim.toFixed(1)}: ${hidden} dots drawn over something standing on the floor`);
    assert.ok(dots >= 8, `spot ${spot}, aim ${aim.toFixed(1)}: the line shows (${dots} px)`);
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
