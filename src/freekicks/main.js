// Veranda Freekicks: boot, the pause rule, the frame loop and the test controls (window.__freekicks).
// The render target is made first, so the scene bakes into the page's canvas.
import './screen.js';
import './page.js';
import { canvas, ctx, fit, H, image, W } from '../engine.js';
import { loadAnalytics, track } from '../analytics.js';
import { bake } from './scene.js';
import { frameDt } from './clock.js';
import { reseed, rng } from './rng.js';
import { F, resetKick, startKick } from './state.js';
import { clockOf, update as advanceState } from './update.js';
import { drawFrame } from './draw.js';
import { ballOf } from './ball.js';
import { back, meterOf, playOn, press, setAim, setSpot, stageOf } from './turn.js';
import { inputInUse } from './input.js';
import { mountPrompt } from './prompt.js';
import { kickNumber, loadBest, makeSession, newSession, saveBest, totalOf } from './session.js';
import { mountHud } from './hud.js';
import { listen, setMuted } from './sound.js';

// the game's state is F (state.js): the clock, the kick playing, the marks on the wall and the player's turn
function update(dt) {
  advanceState(F, dt);
  playOn(F, dt);
  ended();
}
// the session (session.js) opens on the start card, with the best kept in the browser
F.session = makeSession(loadBest());
// Play (the start card's, or Play again on the result card): a new session, and only that
function play() {
  const st = F.session?.stage;
  if (st !== 'start' && st !== 'result') return false;
  newSession(F);
  return true;
}
// a session begun (by the Play button, or a press on the start card: turn.js), reported once; and one ended (its
// last kick has handed the taker back): a new best kept, and the result reported, once
let begun = null, reported = null;
function ended() {
  const ss = F.session;
  if (ss && ss.stage !== 'start' && begun !== ss) { begun = ss; track('Veranda Freekicks: Play'); }
  if (!ss || ss.stage !== 'result' || reported === ss) return;
  reported = ss;
  if (ss.newBest) saveBest(ss.best);
  track('Veranda Freekicks: Result', { total: totalOf(ss) });
}
// the one-line prompt in the canvas's corner (prompt.js), kept up to date with every drawn frame
let prompt = () => {}, hud = () => {};
function draw() {
  drawFrame(F);
  ctx.putImageData(image, 0, 0);
  prompt(F, inputInUse());
  hud(F);
}

/* ---------- boot ---------- */
addEventListener('resize', fit);
fit();
bake();
prompt = mountPrompt(canvas, W, H);
hud = mountHud({ canvas, W, H, onPlay: play });
// the sound button: the shell mutes the music on the same click; the label says which it is
const muteButton = document.getElementById('mute');
let muted = false;
muteButton.addEventListener('click', () => {
  muted = !muted;
  setMuted(muted);
  muteButton.textContent = muted ? 'sound off' : 'sound on';
  muteButton.setAttribute('aria-pressed', String(muted));
});
// pause while a popup is open or the tab is hidden: the clock stops
const pausedNow = () => document.hidden || !!document.querySelector('dialog[open]');
// the first frame after the page comes back into view counts no time (clock.js), nor does one after a long gap
let last = performance.now(), resumed = false;
document.addEventListener('visibilitychange', () => { if (!document.hidden) resumed = true; });
function frame(now) {
  F.paused = pausedNow();
  if (!F.paused && !F.frozen) { update(frameDt(now - last, resumed)); listen(F); }
  if (!F.paused) resumed = false;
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
// the ball and the marks and sets the taker waiting again.
// The player's turn (turn.js), as the keys, mouse and touch drive it: aim(y) aims at y along the wall
// (in the aim stage); press() is the one button (returns 'aim' | 'power' | 'strike' | 'skip' or null); back() steps
// back a stage (Escape); spot({ x, y }) changes the spot, inside geometry.js's KICK_AREA (for scripts: in play the
// session picks them); stage() says which stage the turn
// is at ('aim' | 'power' | 'strike' | 'kick'), with the meter's reading now and what is locked so far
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
  aim(y) { const ok = setAim(F, y); draw(); return ok; },
  press() { const did = press(F); ended(); draw(); return did; },
  // a new session now, on its first kick (as Play); session() is where it is: { stage, kick, total, best, newBest, kicks, spots }
  // (spots: the ten spots picked for it, in order)
  newSession() { newSession(F); ended(); draw(); return this.session(); },
  session() {
    const ss = F.session;
    return ss && { stage: ss.stage, kick: kickNumber(F), total: totalOf(ss), best: ss.best, newBest: ss.newBest, callout: ss.callout, kicks: ss.kicks.map(k => ({ ...k })), spots: (ss.spots ?? []).map(p => ({ ...p })) };
  },
  back() { const to = back(F); draw(); return to; },
  spot(p) { const ok = setSpot(F, p); draw(); return ok; },
  stage() {
    const T = F.turn;
    return { stage: stageOf(F), meter: meterOf(F), aim: T.aim, power: T.power, strike: T.strike, spot: { ...F.spot }, pending: !!F.pending, last: F.lastTurn };
  },
};
