// Veranda Freekicks' sounds, made with Web Audio as Gully Cricket's sound.js makes its own (no files): the boot on the
// ball, the ball on the wall, a knock off the scooter, the bike or the bucket, its bounces on the floor, and a small
// flourish for top bins. Its own module, so the page takes none of the cricket game's sounds or state.
// listen(S) is called after every update: it plays what the kick playing has reached since the last call.
// A page that sets globalThis.__silent (Storybook's preview) never makes a context, so it never plays a sound
import { score } from './score.js';
import { STRIKE } from './state.js';

let audio = null, noise = null, muted = false;
export const setMuted = on => { muted = !!on; };

function ensureAudio() {
  if (globalThis.__silent) return;
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = new AC();
  noise = audio.createBuffer(1, audio.sampleRate / 2, audio.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
// browsers allow sound only after a gesture
if (typeof addEventListener === 'function') {
  addEventListener('pointerdown', ensureAudio, true);
  addEventListener('keydown', ensureAudio, true);
}

const jit = (a, b) => a + Math.random() * (b - a);   // sound only: never the game's seeded rng
// filtered noise, struck and dying away: a slap, a scuff
function hiss(at, length, level, freq, q = 1, type = 'bandpass') {
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = noise;
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(.0005, at);
  g.gain.exponentialRampToValueAtTime(level, at + Math.min(.004, length / 4));
  g.gain.exponentialRampToValueAtTime(.0005, at + length);
  src.connect(f).connect(g).connect(audio.destination);
  src.start(at, Math.random() * .2); src.stop(at + length + .02);
}
// a pitch glide from f0 to f1, fading out: a thud, a note
function glide(at, f0, f1, length, level, type = 'sine', attack = .004) {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, at);
  o.frequency.exponentialRampToValueAtTime(f1, at + length);
  g.gain.setValueAtTime(.0005, at);
  g.gain.exponentialRampToValueAtTime(level, at + attack);
  g.gain.exponentialRampToValueAtTime(.0005, at + length);
  o.connect(g).connect(audio.destination);
  o.start(at); o.stop(at + length + .02);
}

/* kind: 'boot' (amount: how clean, 0 to 1), 'wall' and 'thump' and 'bounce' (amount: how hard, about 0 to 1),
   'bins' (the top-bins flourish) */
export function sfx(kind, amount = 1, delay = 0) {
  if (!audio || muted || audio.state !== 'running') return;
  const now = audio.currentTime + .005 + delay, a = Math.max(.15, Math.min(1, amount));
  if (kind === 'boot') {
    // a laced boot on a pumped-up ball: a hollow pock with a slap on top
    const p = jit(.96, 1.04);
    glide(now, 190 * p, 95 * p, .09, .4 * a, 'sine', .002);
    hiss(now, .035, .22 * a, 1500 * p, 1.2);
    hiss(now, .012, .12, 3800 * p, 2);
  } else if (kind === 'wall') {
    // the ball on a cement wall: a flat smack and a short low thud
    glide(now, 150, 70, .12, .3 * a, 'triangle');
    hiss(now, .06, .2 * a, 900, 1);
    hiss(now, .02, .1 * a, 2600, 2);
  } else if (kind === 'thump') {
    // off the scooter's panel, the bike's frame or the bucket's plastic: a duller, ringing knock
    glide(now, 320, 260, .18, .14 * a, 'sine', .002);
    glide(now, 130, 80, .1, .22 * a, 'triangle');
    hiss(now, .05, .12 * a, 700, 1.5);
  } else if (kind === 'bounce') {
    glide(now, 160, 90, .06, .05 + .15 * a, 'sine');
    hiss(now, .02, .04 * a, 1200);
  } else if (kind === 'bins') {
    // two kids' whistle, rising: a small flourish
    for (const [d, f] of [[0, 880], [.09, 1175], [.18, 1568]]) glide(now + d, f, f * 1.02, .16, .05, 'triangle', .01);
  }
}

/* play what kick k has reached since the last call: the strike, then its events (ball.js) in order, with the
   top-bins flourish on the wall hit of a top-bins kick. A kick skipped to its end plays nothing more */
let heard = null, lastTb = -Infinity;
export function listen(S) {
  const k = S.kick;
  if (!k) { heard = null; return; }
  const tb = S.time - k.t0 - STRIKE;
  if (k !== heard) { heard = k; lastTb = tb; k.bins ??= score(k.launch).topBins; }
  if (k.over || tb <= lastTb) { lastTb = tb; return; }
  if (lastTb < 0 && tb >= 0) sfx('boot', 1 - .6 * Math.abs(k.strike));
  for (const e of k.plan.events) {
    if (e.t <= lastTb || e.t > tb) continue;
    const hard = Math.min(1, (e.speed || 4) / 18);
    sfx(e.kind === 'wall' ? 'wall' : e.kind === 'thump' ? 'thump' : 'bounce', hard);
    if (e.kind === 'wall' && k.bins && !k.binsPlayed) { k.binsPlayed = true; sfx('bins', 1, .08); }
  }
  lastTb = tb;
}
