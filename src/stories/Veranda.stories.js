// The veranda, Veranda Freekicks' scene (freekicks/scene.js): empty, the goal chalked on the house wall, the
// pillars, the parapet and gate, the pots swaying, and the five spots marked on the floor. No taker, no ball.
import { createTarget, ctx, H, image, STILL, useTarget, W } from '../engine.js';
import { bake, drawGround } from '../freekicks/scene.js';

export default {
  title: 'Freekicks/Veranda',
};

const empty = ({ time, scale, wind }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The empty veranda: a red-oxide floor, a goal chalked on the blue house wall with a square in each top corner, two pillars, a parapet with pots and a gate, and five faint spots on the floor');
  canvas.style.cssText = `display: block; width: ${W * scale}px; height: ${H * scale}px; image-rendering: pixelated;`;
  const target = createTarget(canvas);
  useTarget(target);
  bake();
  const draw = t => { drawGround(t); ctx.putImageData(image, 0, 0); };
  draw(time);
  if (wind && !STILL) {
    const start = performance.now();
    const tick = now => {
      if (!canvas.isConnected && now - start > 500) return;  // the story was re-rendered or left
      useTarget(target);
      draw(time + (now - start) / 1000);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  return canvas;
};
export const Veranda = {
  name: 'Empty',
  args: { time: 0, scale: 2, wind: true },
  argTypes: {
    time: { control: { type: 'range', min: 0, max: 10, step: .125 }, description: 'Wind time, in seconds' },
    scale: { control: { type: 'range', min: 1, max: 4, step: 1 }, description: 'Whole-pixel upscale' },
    wind: { control: 'boolean', description: 'Sway the pot plants and grass in the wind from the time set' },
  },
  render: empty,
};
