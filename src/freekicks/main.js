// Veranda Freekicks: boot, the pause rule, the frame loop and the test controls (window.__freekicks).
// The render target is made first, so the scene bakes into the page's canvas.
import './screen.js';
import './page.js';
import { ctx, fit, image, pix, zb, bakedPix, bakedZ } from '../engine.js';
import { loadAnalytics } from '../analytics.js';
import { bake } from './scene.js';
import { reseed, rng } from './rng.js';

// the game's state. time is the game clock in seconds; frozen stops the frame loop moving it (tests step by hand)
const F = { time: 0, frozen: false, paused: false };

function update(dt) {
  F.time += dt;
}
function draw() {
  pix.set(bakedPix);
  zb.set(bakedZ);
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

// test controls. freeze() stops the frame loop advancing time so only step() moves the game; seed(n) starts the
// seeded sequence again from n; random() draws the next number from it
window.__freekicks = {
  F,
  freeze(on = true) { F.frozen = on; },
  step(dt, skipDraw) { update(dt); if (!skipDraw) draw(); return F.time; },
  seed(n) { reseed(n); },
  random: () => rng(),
};
