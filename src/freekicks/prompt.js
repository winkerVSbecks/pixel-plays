// The one-line prompt in the corner of the canvas: which stage of the kick it is and what to do, in the words of the
// input in use. It goes once the player has taken their first PROMPT_KICKS kicks. promptOf is pure (it runs in Node);
// mountPrompt puts the line on the page.
import { clockOf } from './update.js';
import { stageOf } from './turn.js';

export const PROMPTS = {
  keys: { aim: 'aim: ← → then space', power: 'power: space', strike: 'strike: space', skip: 'skip: space' },
  mouse: { aim: 'aim: point, then click', power: 'power: click', strike: 'strike: click', skip: 'skip: click' },
  touch: { aim: 'tap the wall to aim', power: 'power: tap', strike: 'strike: tap', skip: 'skip: tap' },
};
export const PROMPT_KICKS = 2;

/* the line for game state S, with input 'keys' | 'mouse' | 'touch' in use and kicks taken so far: '' when there is
   nothing to do (the taker settling or running up, the ball in the air) or the player has had their first kicks */
export function promptOf(S, input, kicks) {
  if (kicks >= PROMPT_KICKS) return '';
  const words = PROMPTS[input] || PROMPTS.keys, st = stageOf(S);
  if (st !== 'kick') return words[st] || '';
  return S.kick && clockOf(S).phase === 'loose' ? words.skip : '';
}

/* the line to show now, kick by kick: returns line(S, input), to call every frame. It counts the kicks itself (each
   new S.kick), and the last of the first kicks keeps its lines (the skip) until it is done; later kicks have none */
export function promptLine() {
  let seen = null, kicks = 0;
  return (S, input) => {
    if (S.kick && S.kick !== seen) { seen = S.kick; kicks++; }
    return promptOf(S, input, kicks === PROMPT_KICKS && clockOf(S).phase !== 'done' ? 0 : kicks);
  };
}

/* the line on the page, in the status line's style, over the canvas's bottom-left corner: the white page below the
   veranda, which nothing in the scene or in play reaches (from native y 236 down). Returns update(S, input), to call
   every frame. It fades while there is nothing to do, and for good after the first kicks */
export const PROMPT_AT = { x: 8, bottom: 6 };   // native px in from the canvas's left and up from its bottom
export function mountPrompt(canvas, W, H) {
  const el = document.createElement('div');
  el.id = 'prompt';
  el.setAttribute('aria-hidden', 'true');   // the Controls popup says the same for a screen reader
  Object.assign(el.style, { position: 'fixed', color: 'var(--muted)', pointerEvents: 'none', whiteSpace: 'nowrap', transition: 'opacity .8s', zIndex: 1 });
  document.body.append(el);
  const place = () => {
    const r = canvas.getBoundingClientRect();
    el.style.left = `${r.left + r.width * PROMPT_AT.x / W}px`;
    el.style.bottom = `${innerHeight - r.bottom + r.height * PROMPT_AT.bottom / H}px`;
  };
  new ResizeObserver(place).observe(canvas);
  addEventListener('resize', place);
  place();
  const line = promptLine();
  let shown = '';
  return (S, input) => {
    const text = line(S, input);
    // with nothing to say the line fades out, keeping its last words while it goes
    if (text && text !== shown) el.textContent = shown = text;
    el.style.opacity = text ? '1' : '0';
  };
}
