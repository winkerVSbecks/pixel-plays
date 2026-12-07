// Veranda Freekicks: boot, the pause rule, the frame loop and the test controls (window.__freekicks).
// The render target is made first, so the scene bakes into the page's canvas.
import './screen.js';
import './page.js';
import { ctx, fit, image } from '../engine.js';
import { loadAnalytics } from '../analytics.js';
import { bake } from './scene.js';
import { reseed, rng } from './rng.js';
import { F, resetKick, startKick } from './state.js';
import { clockOf, update as advanceState } from './update.js';
import { drawFrame } from './draw.js';
import { ballOf } from './ball.js';
import { playOn } from './turn.js';
import './input.js';

// the game's state is F (state.js): the clock, the kick playing, the marks on the wall and the player's turn
function update(dt) {
  advanceState(F, dt);
  playOn(F, dt);
}
function draw() {
  drawFrame(F);
  ctx.putImageData(image, 0, 0);
}

/* ---------- boot ---------- */
addEventListener('resize', fit);
fit();
bake();
// the sound button: the shell mutes the music on the same click; the label says which it is
const muteButton = document.getElementById('mute');
let muted = false;
muteButton.addEventListener('click', () => {
  muted = !muted;
  muteButton.textContent = muted ? 'sound off' : 'sound on';
  muteButton.setAttribute('aria-pressed', String(muted));
});
// pause while a popup is open or the tab is hidden: the clock stops
const pausedNow = () => document.hidden || !!document.querySelector('dialog[open]');
let last = performance.now();
function frame(now) {
  F.paused = pausedNow();
  if (!F.paused && !F.frozen) update(Math.min(.04, (now - last) / 1000));
  last = now;
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
loadAnalytics();

// test controls. freeze() stops the frame loop advancing time so only step(), advance() and until() move the game;
// seed(n) starts the seeded sequence again from n; random() draws the next number from it.
// kick({ spot, aim, power, strike }) starts a kick now (the run-up first; the strike is STRIKE seconds in) and
// returns how its flight ends; advance(dt) moves the clock on in 60 fps steps; until(phase or test, max) moves it
// on until the kick reaches a phase ('runup', 'flight', 'loose', 'done', or 'strike' / 'hit' for those moments)
// or test(F, clock) is true, at most max seconds; state() says where the kick and the ball are; resetKick() clears
// the ball and the marks and sets the taker waiting again
const TICK = 1 / 60;
const reached = (want, c) => typeof want === 'function' ? want(F, c)
  : want === 'strike' ? c.tb >= 0 : want === 'hit' ? c.phase === 'loose' || c.phase === 'done'
  : ['waiting', 'runup', 'flight', 'loose', 'done'].indexOf(c.phase) >= ['waiting', 'runup', 'flight', 'loose', 'done'].indexOf(want);
function state() {
  const c = clockOf(F), k = F.kick;
  return { time: F.time, ...c, ball: k ? ballOf(k.plan, c.tb) : null, end: k ? k.launch.end.how : null, obstacle: k?.launch.end.obstacle?.name ?? null };
}
window.__freekicks = {
  F,
  freeze(on = true) { F.frozen = on; },
  step(dt, skipDraw) { update(dt); if (!skipDraw) draw(); return F.time; },
  seed(n) { reseed(n); },
  random: () => rng(),
  kick(params = {}) {
    const k = startKick(F, params);
    draw();
    return { how: k.launch.end.how, obstacle: k.launch.end.obstacle?.name ?? null, flight: k.launch.t, rest: k.plan.tRest, gone: k.plan.tGone };
  },
  // no ball in play and no marks on the wall: the taker waits at his spot, as at the start
  resetKick() { resetKick(F); draw(); return state(); },
  advance(dt) {
    for (let left = dt; left > 1e-9; left -= TICK) update(Math.min(TICK, left));
    draw();
    return state();
  },
  until(want, max = 10) {
    const t0 = F.time;
    while (!reached(want, clockOf(F)) && F.time - t0 < max) update(TICK);
    draw();
    return state();
  },
  state,
};
