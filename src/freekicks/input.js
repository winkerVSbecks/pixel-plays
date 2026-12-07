// Input for Veranda Freekicks: keys, the mouse and touch, mapped onto the player's turn (turn.js). A kick is three
// presses of the same button: aim, power, strike.
//   Keyboard: Left and Right (or A and D) slide the aim along the wall; Space or Enter is the press; Escape steps
//     back one stage before the kick. On the result card, Space or Enter is Play again.
//   Mouse: the aim follows the pointer across the wall; a click is the press; a right-click steps back.
//   Touch (and a pen): a tap aims at the wall above or below it and locks it at once; after that a tap anywhere is
//     the press.
// Once the ball is loose, the press skips to the end of the kick instead. Nothing reaches the game while a popup is
// open; the meters run on the game clock, which stops while a popup is open or the page is hidden.
import './screen.js';
import { canvas, OX, S as SCALE, W } from '../engine.js';
import { F } from './state.js';
import { aimFromColumn } from './meters.js';
import { back, press, setAim, stageOf } from './turn.js';

const isPressKey = e => e.code === 'Space' || e.key === ' ' || e.key === 'Enter';
// screen left along the wall is +y
const STEER = { ArrowLeft: 1, KeyA: 1, ArrowRight: -1, KeyD: -1 };
const held = new Map();      // steering keys held now, by code, in the order pressed: the last one wins
const steerNow = () => { F.steer = held.size ? [...held.values()].pop() : 0; };

// the input in use, for the prompt's words (prompt.js): 'keys' | 'mouse' | 'touch'. A touch screen starts on touch
let using = matchMedia('(hover: none)').matches ? 'touch' : 'keys';
export const inputInUse = () => using;
const pointerKind = e => e.pointerType === 'mouse' ? 'mouse' : 'touch';

const blocked = () => !!document.querySelector('dialog[open]');
// the tap, click or key that closes a popup must not also act: input is ignored for GUARD ms after one closes
const GUARD = 300;
let guardUntil = 0;

// the wall's y under a pointer event (the screen column it is in)
function aimOf(e) {
  const r = canvas.getBoundingClientRect();
  return aimFromColumn((e.clientX - r.left) * W / r.width, OX, SCALE);
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || blocked()) return;
  using = 'mouse';
  setAim(F, aimOf(e));
});
canvas.addEventListener('pointerdown', e => {
  canvas.focus({ preventScroll: true });
  if (blocked() || performance.now() < guardUntil) return;
  using = pointerKind(e);
  if (e.button === 2) { back(F); return; }
  if (e.button !== 0) return;
  // a tap or a click in the aim stage aims where it is first; in any other stage it is only the press
  if (stageOf(F) === 'aim') setAim(F, aimOf(e));
  press(F);
});
canvas.addEventListener('contextmenu', e => e.preventDefault());

/* keys work wherever focus is on the page, except in a text field or on a link. Space belongs to the game outside a
   popup: it never scrolls and never presses a focused button (the browser presses a button on Space's keyup, so that
   is cancelled too). Enter on a button still presses it. Heard in the capture phase, before a popup's own Escape
   closes it, so the Escape that closes a popup does not also step back */
let spaceTaken = false;
addEventListener('keydown', e => {
  if (blocked() || performance.now() < guardUntil || e.altKey || e.ctrlKey || e.metaKey || e.target.closest('input, textarea, select, a')) return;
  if (STEER[e.code] != null || e.key === 'Escape' || isPressKey(e)) using = 'keys';
  if (STEER[e.code] != null) {
    e.preventDefault();
    held.delete(e.code); held.set(e.code, STEER[e.code]); steerNow();
    return;
  }
  // one step back for each press: a held Escape's auto-repeat does nothing more
  if (e.key === 'Escape') { if (!e.repeat) back(F); return; }
  if (!isPressKey(e)) return;
  if (e.key === 'Enter' && e.target.closest('button')) return;
  e.preventDefault();
  if (e.key !== 'Enter') spaceTaken = true;
  if (e.repeat) return;
  // on the result card, Space or Enter is its Play again button (which waits until the card has been up a moment)
  if (stageOf(F) === 'result') { document.querySelector('#result-card:not([hidden]) button')?.click(); return; }
  press(F);
}, true);
addEventListener('keyup', e => {
  if (held.delete(e.code)) steerNow();
  if (spaceTaken && (e.code === 'Space' || e.key === ' ')) { spaceTaken = false; e.preventDefault(); }
});
const letGo = () => { held.clear(); steerNow(); };
addEventListener('blur', letGo);
document.addEventListener('visibilitychange', letGo);
// a popup opening lets go of the keys too (its keyup goes to the popup); the last one closing starts the guard
let wasOpen = false;
new MutationObserver(() => {
  const open = blocked();
  if (open) letGo();
  else if (wasOpen) guardUntil = performance.now() + GUARD;
  wasOpen = open;
}).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'] });
