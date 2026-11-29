// The park, the chill-mode scene (game/scenes/park.js): empty with the wind in the trees, shrubs and tufts, and a
// ball played in it, lofted over the railing onto the road and driven along the ground into the gate.
import { createTarget, H, STILL, useTarget, W } from '../engine.js';
import { bake, drawGround, setScene } from '../game/scene.js';
import { moment } from './harness/scenario.js';
import { stage, timeArgs, timeArgTypes } from './harness/view.js';

export default {
  title: 'Scene/Park',
};

/* the park with nobody in it. With wind on, the leaves and tufts sway from the time set (they stay still under
   prefers-reduced-motion, as in the game) */
const empty = ({ time, scale, wind }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The empty park: dry grass inside railings on three sides, a red gate, three trees, then a road and houses all round');
  canvas.style.cssText = `display: block; width: ${W * scale}px; height: ${H * scale}px; image-rendering: pixelated;`;
  const target = createTarget(canvas);
  useTarget(target);
  setScene('park');
  bake();
  drawGround(time);
  if (wind && !STILL) {
    const start = performance.now();
    const tick = now => {
      if (!canvas.isConnected && now - start > 500) return;  // the story was re-rendered or left
      useTarget(target);
      drawGround(time + (now - start) / 1000);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  return canvas;
};
export const Empty = {
  args: { time: 0, scale: 2, wind: true },
  argTypes: {
    time: { control: { type: 'range', min: 0, max: 10, step: .125 }, description: 'Wind time, in seconds' },
    scale: { control: { type: 'range', min: 1, max: 4, step: 1 }, description: 'Whole-pixel upscale' },
    wind: { control: 'boolean', description: 'Sway the leaves and tufts in the wind from the time set' },
  },
  render: empty,
};

/* a ball played in the park, in chill mode as the game plays it there (5 stars, no fielders, nothing scored): the
   batter takes a fast ball on the stumps and plays it the way set */
const DEFAULTS = { ...timeArgs, scale: 2, difficulty: 5 };
const shot = (a, swing) => ({ seed: a.seed, mode: 'chill', difficulty: 5, scene: 'park', type: 'fast', line: 'stumps', move: 'none', length: 3.6, swing });
const story = (name, swing, plus, label) => ({
  name,
  // chill mode is always 5 stars, so the stars control is left out
  argTypes: { ...timeArgTypes(8), difficulty: { table: { disable: true } } },
  args: { ...DEFAULTS, time: +moment(shot(DEFAULTS, swing), 'contact', plus).toFixed(2) },
  render: a => stage(shot(a, swing), a, { label }),
});
export const OverTheRailing = story('Lofted over the railing', { dir: 'N', shot: 'air', timing: 'perfect' }, 1.75,
  'A lofted drive that has carried the right-hand railing and come down on the road');
export const IntoTheGate = story('Driven into the gate', { dir: 'N', shot: 'ground', timing: 'perfect' }, 1,
  'A drive along the ground that has run into the gate and is coming back off it');
