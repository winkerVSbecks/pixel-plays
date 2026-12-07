// The veranda, Veranda Freekicks' scene (freekicks/scene.js): empty. A 1990s Delhi house's terrazzo veranda, the goal
// chalked on the boundary wall, the row of three houses (the family's white framed house from the photograph between
// the lower brick-red neighbours' and the cut-away grey-pink one), the slender tree, the parked scooter and the tulsi
// on its stand, the front wall with its gates, the plants swaying, and the five spots marked on the floor.
// No taker, no ball.
import { createTarget, ctx, H, image, STILL, useTarget, W } from '../engine.js';
import { bake, drawGround } from '../freekicks/scene.js';

export default {
  title: 'Freekicks/Veranda',
};

const empty = ({ time, scale, wind }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The empty veranda of a 1990s Delhi house: a pale terrazzo floor, a goal chalked on the grey boundary wall with a square in each top corner, the family\'s white house with a porch, pots on a ledge, bands of teal windows, a full-width white balcony railing and a railed roof terrace, a slender tree in front of it, the lower brick-red neighbours\' house beyond the wall and the grey-pink neighbours\' house cut away on the near side, a parked blue scooter, a tulsi plant on its stand, a low front wall with grille gates between stone-chip posts, and five spots scratched on the floor');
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
    wind: { control: 'boolean', description: 'Sway the plants and weeds in the wind from the time set' },
  },
  render: empty,
};
