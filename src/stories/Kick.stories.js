// A kick on the veranda, Veranda Freekicks (freekicks/taker.js, ball.js, draw.js): the taker runs up and strikes,
// and the ball flies, bends and hits something. Each story is one scripted kick, drawn at the time set (seconds from
// the start of the run-up; the boot meets the ball at 0.8 s), or played on a loop from there.
import { createTarget, ctx, H, image, useTarget, W } from '../engine.js';
import { bake } from '../freekicks/scene.js';
import { makeKick, STRIKE } from '../freekicks/state.js';
import { planEnd } from '../freekicks/ball.js';
import { drawFrame } from '../freekicks/draw.js';
import { SETTLE } from '../freekicks/update.js';

export default {
  title: 'Freekicks/Kick',
  argTypes: {
    time: { control: { type: 'range', min: 0, max: 5, step: 1 / 60 }, description: 'Seconds from the start of the run-up (the strike is at 0.8)' },
    scale: { control: { type: 'range', min: 1, max: 4, step: 1 }, description: 'Whole-pixel upscale' },
    play: { control: 'boolean', description: 'Play the kick on a loop from the time set' },
  },
};

const render = (params, label) => ({ time, scale, play }) => {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  canvas.style.cssText = `display: block; width: ${W * scale}px; height: ${H * scale}px; image-rendering: pixelated;`;
  const target = createTarget(canvas);
  useTarget(target);
  bake();
  const kick = makeKick(params, 0);
  const S = { time, frozen: true, paused: false, spot: params.spot, kick, marks: [] };
  const draw = t => { S.time = t; drawFrame(S); ctx.putImageData(image, 0, 0); };
  draw(time);
  if (play) {
    const length = STRIKE + planEnd(kick.plan) + SETTLE, start = performance.now();
    const tick = now => {
      if (!canvas.isConnected && now - start > 500) return;  // the story was re-rendered or left
      useTarget(target);
      draw(time + ((now - start) / 1000) % Math.max(.1, length - time));
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  return canvas;
};
const story = (name, params, time, label) => ({ name, args: { time, scale: 2, play: false }, render: render(params, label), parameters: { kick: params } });

export const Straight = story('Straight', { spot: 0, aim: 0, power: .4, strike: 0 }, 1.2,
  'The taker in a red shirt has struck the ball from the centre spot; it flies straight at the chalk goal on the boundary wall, its shadow on the floor below');
export const BentIntoTopBin = story('Bent into a top bin', { spot: 1, aim: 1.25, power: .5, strike: -.6 }, 1.25,
  'Struck on its left side from a spot on the street side, the ball curls across the goal towards the top bin on the house side');
export const Shank = story('Shank', { spot: 2, aim: 0, power: .5, strike: .95 }, 1.05,
  'Struck off the edge of the boot, the ball sprays low and wide towards the front wall, nowhere near the goal');
export const OverTheWall = story('Over the wall', { spot: 0, aim: 0, power: .9, strike: 0 }, 1.3,
  'Struck far too hard, the ball sails over the top of the boundary wall and drops into the neighbours\' yard behind it');
export const OffTheScooter = story('Off the scooter', { spot: 4, aim: -2.7, power: .15, strike: 0 }, 1.35,
  'Under-hit from the widest spot on the house side at the near post, the ball stays low and thumps into the scooter parked near the goal wall, a flash where it hit, and bounces back off it');
export const OffTheBike = story('Off the bike', { spot: 3, aim: 2.7, power: .15, strike: 0 }, 1.35,
  'Under-hit from the widest spot on the street side at the near post, the ball stays low and thumps into the child\'s tricycle left near the goal wall, and bounces back off it');
