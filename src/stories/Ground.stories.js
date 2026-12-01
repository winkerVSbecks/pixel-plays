// Smoke story: a scene with nobody in it, baked and drawn into a canvas of its own.
import { createTarget, H, useTarget, W } from '../engine.js';
import { bake, drawGround, SCENES, setScene } from '../game/scene.js';

export default {
  title: 'Scene/Ground',
  args: { scene: 'lane', time: 0, scale: 2 },
  argTypes: {
    scene: { control: 'select', options: Object.keys(SCENES), description: 'Which scene (game/scenes/)' },
    time: { control: { type: 'range', min: 0, max: 10, step: .125 }, description: 'Wind time, in seconds' },
    scale: { control: { type: 'range', min: 1, max: 4, step: 1 }, description: 'Whole-pixel upscale' },
  },
};

const LABELS = {
  lane: 'The empty Compound: houses along two sides, the pitch, props and trees, no players',
  park: 'The empty park, no players',
};
const render = ({ scene, time, scale }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-label', LABELS[scene] || scene);
  canvas.style.cssText = `display: block; width: ${W * scale}px; height: ${H * scale}px; image-rendering: pixelated;`;
  useTarget(createTarget(canvas));
  setScene(scene);
  bake();
  drawGround(time);
  return canvas;
};

export const EmptyGround = { render };
export const EmptyPark = { render, args: { scene: 'park' } };
