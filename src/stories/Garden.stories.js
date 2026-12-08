// The garden, an English back garden (game/scenes/garden.js): empty with the wind in the hedges, borders and tufts,
// and balls played there in chill mode: lofted into the net, lofted over the left hedge, and driven into the end hedge.
import { createTarget, H, STILL, useTarget, W } from '../engine.js';
import { bake, drawGround, setScene } from '../game/scene.js';
import { moment } from './harness/scenario.js';
import { stage, timeArgs, timeArgTypes } from './harness/view.js';

export default {
  title: 'Scene/Garden',
};

/* the garden with nobody in it. With wind on, the leaves and tufts sway from the time set (they stay still under
   prefers-reduced-motion, as in the game) */
const empty = ({ time, scale, wind }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The empty garden: a long striped lawn between hedges, a net down the right, a turf mat with plastic stumps, raised beds and trees at the far end');
  canvas.style.cssText = `display: block; width: ${W * scale}px; height: ${H * scale}px; image-rendering: pixelated;`;
  const target = createTarget(canvas);
  useTarget(target);
  setScene('garden');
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

/* a ball played in the garden, in chill mode as the game plays it there (5 stars, no fielders, nothing scored): the
   batter takes a fast ball on the stumps and plays it the way set */
const DEFAULTS = { ...timeArgs, scale: 2, difficulty: 5 };
const shot = (a, swing) => ({ seed: a.seed, mode: 'chill', difficulty: 5, location: 'garden', type: 'fast', line: 'stumps', move: 'none', length: 3.6, swing });
const story = (name, swing, plus, label) => ({
  name,
  // chill mode is always 5 stars, so the stars control is left out
  argTypes: { ...timeArgTypes(8), difficulty: { table: { disable: true } } },
  args: { ...DEFAULTS, time: +moment(shot(DEFAULTS, swing), 'contact', plus).toFixed(2) },
  render: a => stage(shot(a, swing), a, { label }),
});
export const IntoTheNet = story('Lofted into the net', { dir: 'NE', shot: 'air', timing: 'perfect' }, 1.2,
  'A lofted hit to the right that has run into the net and is dropping back off it');
export const OverTheHedge = story('Lofted over the hedge', { dir: 'SW', shot: 'air', timing: 'perfect' }, .4,
  'A lofted hit to the left, clearing the low hedge into the neighbour\'s garden');
export const IntoTheHedge = story('Driven into the end hedge', { dir: 'NW', shot: 'ground', timing: 'perfect' }, 1.6,
  'A drive along the ground straight past the bowler, coming back off the end hedge');
