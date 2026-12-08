// The veranda, Veranda Freekicks' scene (freekicks/scene.js): empty. A 1990s Delhi house's terrazzo veranda, the goal
// chalked on the boundary wall, the row of three houses (the family's white framed house from the photograph between
// the lower brick-red neighbours' and the cut-away pink one), the parked scooter, a child's tricycle and a
// bucket, the front wall with its gates and the plants swaying. No spots are marked on the floor (each kick's is
// picked at random), and there is no taker and no ball.
import { createTarget, ctx, H, image, STILL, useTarget, W } from '../engine.js';
import { bake, drawGround } from '../freekicks/scene.js';

export default {
  title: 'Freekicks/Veranda',
};

const empty = ({ time, scale, wind }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'The empty veranda of a 1990s Delhi house: a light, warm terrazzo floor, a goal chalked on the warm yellow colour-washed boundary wall with a square in each top corner, the family\'s bright white house with a porch, a bare ledge, bands of teal windows, a full-width white balcony railing and a railed roof terrace, the lower brick-red neighbours\' house beyond the wall and the pink neighbours\' house cut away on the near side, a parked blue scooter, a child\'s red tricycle, a blue bucket and a metal charpai against the house, and a low front wall with green grille gates between stone-chip posts');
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
