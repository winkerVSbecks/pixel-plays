// Veranda Freekicks: the turn's guides against the baked veranda, headless (a stand-in canvas: the engine only needs
// buffers).
import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.matchMedia ??= () => ({ matches: false });
const eng = await import('../../src/engine.js');
eng.useTarget(eng.createTarget({ getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) }) }));
const { bake, beginFrame, endFrame } = await import('../../src/freekicks/scene.js');
const { drawPlay } = await import('../../src/freekicks/draw.js');
const { drawPanel } = await import('../../src/freekicks/guides.js');
const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
const { SPOTS } = await import('../../src/freekicks/geometry.js');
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

test('from every spot and aim, the power bar and strike icon cover only the white page: no part of the veranda, the scooter, the tulsi stand, the goal or the taker', () => {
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
