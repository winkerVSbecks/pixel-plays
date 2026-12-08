// The page UI over Veranda Freekicks (freekicks/hud.js): the scores, the callout after a kick, and the start and
// result cards. Each story builds a session with the game's own code (session.js, turn.js: the presses timed on the
// meters, the kick played out frame by frame), draws the veranda at that moment, and mounts the real HUD over it with
// the page's own markup and styles from veranda-freekicks/index.html, scoped to the story.
import page from 'virtual:freekicks-page';
import { createTarget, ctx, H, image, useTarget, W } from '../engine.js';
import { bake } from '../freekicks/scene.js';
import { drawFrame } from '../freekicks/draw.js';
import { HOME } from '../freekicks/geometry.js';
import { reseed } from '../freekicks/rng.js';
import { POWER_SWEEP, STRIKE_SWEEP } from '../freekicks/meters.js';
import { newTurn, playOn, press, stageOf } from '../freekicks/turn.js';
import { update } from '../freekicks/update.js';
import { stanceAt, walkerAt } from '../freekicks/walker.js';
import { KICKS, makeSession, newSession } from '../freekicks/session.js';
import { mountHud } from '../freekicks/hud.js';

/* the page's stylesheet, every rule scoped to the story's root (#fk-ui), so it styles this story's HUD and nothing
   else in Storybook's frame: :root's colours and body's type go on the root itself, the rules for the whole page
   (html, body: height, overflow) are left out */
const SCOPE = '#fk-ui';
if (!document.getElementById('freekicks-page-css')) {
  const css = new DOMParser().parseFromString(page, 'text/html').querySelector('style').textContent.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, sel, body]) => {
    sel = sel.trim();
    if (sel === 'html, body') return '';
    const scoped = sel.split(',').map(s => s.trim()).map(s => s === ':root' || s === 'body' ? SCOPE : s === '*' ? `${SCOPE}, ${SCOPE} *` : `${SCOPE} ${s}`);
    return `${scoped.join(', ')} {${body}}`;
  });
  const style = document.createElement('style');
  style.id = 'freekicks-page-css';
  style.textContent = `${SCOPE} { background: var(--paper); color: var(--ink); }\n` + rules.join('\n');
  document.head.append(style);
}

/* ---------- a session, played by the game's own code ---------- */

// the game's state as main.js keeps it (state.js F), with the frame loop stopped: the story moves the clock. The
// seeded sequence starts again from the same number, so a session's random spots are the same every time
const SEED = 2026;
const fresh = best => {
  reseed(SEED);
  return {
    time: 0, frozen: true, paused: false, spot: HOME, kick: null, marks: [], session: makeSession(best),
    turn: newTurn(), lastTurn: null, walk: walkerAt(stanceAt(HOME, 0)), pending: null, steer: 0, walking: false,
  };
};
const TICK = 1 / 60;
// on dt seconds, a frame at a time, as main.js's update()
function run(S, dt) {
  for (let left = dt; left > 1e-9; left -= TICK) { const d = Math.min(TICK, left); update(S, d); playOn(S, d); }
}
const until = (S, ok, max = 15) => { for (let t = 0; !ok() && t < max; t += TICK) run(S, TICK); };
// one kick by the three presses: aim at y, then each meter stopped where it reads power and strike
function kick(S, { aim, power, strike }) {
  until(S, () => stageOf(S) === 'aim');
  S.turn.aim = aim;
  press(S);
  run(S, power * POWER_SWEEP);
  press(S);
  run(S, (strike + 1) / 2 * STRIKE_SWEEP);
  press(S);
}
// a kick played out: the taker handed back, and walking to the next one
const played = (S, params) => { kick(S, params); until(S, () => S.kick?.handed); };

// the kicks the stories play: a ball bent into the top bin, a straight one low in the goal, and one over the wall.
// Where a kick meets the wall comes from its aim, power and strike alone, so each does the same from any spot
const BENT = { aim: -1.4, power: .5, strike: .5 };
const LOW = { aim: 0, power: .35, strike: 0 };
const OVER = { aim: 0, power: .9, strike: 0 };

/* ---------- the story frame ---------- */

/* the page around the canvas: the canvas in the middle of the frame, the scores in its top-left corner, and the HUD
   (callout and cards, which mountHud puts on the page's body) moved into the root, so they go when the story does */
function render(S, label) {
  const root = document.createElement('div');
  root.id = 'fk-ui';
  root.style.cssText = 'position: fixed; inset: 0;';
  root.innerHTML = '<div id="scores"><div id="total" aria-label="total"></div><div id="kick"></div><div id="best"></div></div>';
  const stageBox = document.createElement('div');
  stageBox.style.cssText = 'position: fixed; inset: 0; display: grid; place-items: center;';
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', label);
  canvas.style.cssText = `width: ${W * S.scale}px; height: ${H * S.scale}px;`;
  stageBox.append(canvas);
  root.prepend(stageBox);

  const target = createTarget(canvas);
  useTarget(target);
  bake();
  drawFrame(S);
  ctx.putImageData(image, 0, 0);

  // the ids mountHud looks up must be this story's: the root goes in the document first
  for (const id of ['callout', 'start-card', 'result-card']) document.getElementById(id)?.remove();
  document.body.append(root);
  const hud = mountHud({ canvas, W, H, onPlay: () => {} });
  for (const id of ['callout', 'start-card', 'result-card']) root.append(document.getElementById(id));
  hud(S);
  root.remove();
  return root;
}

export default {
  title: 'Freekicks/UI',
  parameters: { layout: 'fullscreen' },
  argTypes: {
    scale: { control: { type: 'range', min: 1, max: 4, step: 1 }, description: 'Whole-pixel upscale' },
    best: { control: { type: 'number', min: 0, max: 1000, step: 1 }, description: 'The best kept in the browser (0: none yet)' },
  },
};

/* the scores mid-session: three kicks played (a bent top bin, a low goal, one over the wall), and the fourth on its
   power meter, the guides up on the canvas */
export const Hud = {
  name: 'HUD',
  args: { scale: 2, best: 240 },
  render: ({ scale, best }) => {
    const S = fresh(best);
    newSession(S);
    played(S, BENT); played(S, LOW); played(S, { ...OVER, aim: -1 });
    until(S, () => stageOf(S) === 'aim');
    S.turn.aim = -2.2;
    press(S);
    run(S, .4);
    return render(Object.assign(S, { scale }), 'Kick 4 of 10 on its power meter: the total and the best in the top-left corner, the aim arrow on the floor at the ball, and the power bar filling in the bottom-right corner');
  },
};

/* the callout after a goal bent into the top bin: where it went in, and the bend bonus under it */
export const CalloutBend = {
  name: 'Callout, bend bonus',
  args: { scale: 2, best: 240 },
  render: ({ scale, best }) => {
    const S = fresh(best);
    newSession(S);
    kick(S, BENT);
    until(S, () => S.kick?.scored);
    run(S, .4);
    return render(Object.assign(S, { scale }), 'The first kick bent into the top bin: under the veranda the callout says +70 top bins, and +21 bend under it');
  },
};

/* the start card: before Play, only the best (if there is one) shows; the card says the rest */
export const StartCard = {
  name: 'Start card',
  args: { scale: 2, best: 240 },
  render: ({ scale, best }) => render(Object.assign(fresh(best), { scale }),
    'The start card over the veranda: the game\'s name, where it is set, how a kick works, the best so far and Play'),
};

/* the result card: the total out of 1000, the verdict for it, and the best (or a new best). The ten kicks are made
   up to add to the total; the card shows once the last kick's callout has had its moment */
export const ResultCard = {
  name: 'Result card',
  args: { scale: 2, best: 240, total: 520 },
  argTypes: { total: { control: { type: 'range', min: 0, max: KICKS * 100, step: 1 }, description: 'The session\'s total' } },
  render: ({ scale, best, total }) => {
    const S = fresh(best);
    const ss = newSession(S);
    const each = Math.floor(total / KICKS);
    ss.kicks = Array.from({ length: KICKS }, (_, i) => ({ spot: Math.floor(i / 2), points: each + (i < total - each * KICKS ? 1 : 0) }));
    ss.stage = 'result';
    ss.endedAt = S.time;
    ss.newBest = total > ss.best;
    if (ss.newBest) ss.best = total;
    S.walking = false;
    return render(Object.assign(S, { scale }), 'The result card over the veranda: the total out of 1000, a verdict, the best and Play again');
  },
};
