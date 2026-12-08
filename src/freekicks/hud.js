// What Veranda Freekicks shows on the page around the canvas, from the session (session.js): the scores at the top
// left (the total, the kick, the best), the callout after each kick, and the start and result cards. mountHud()
// builds it once; the render(S) it returns is called after every drawn frame and touches the page only on a change.
//
// Where things go, so nothing overlaps at any size: the scores in the page's top-left corner (as Gully Cricket's),
// the guides in the canvas's bottom-right corner (guides.js PANEL), the prompt in its bottom-left (prompt.js). The
// callout hangs from CALLOUT_AT, in the white page below the veranda between the two, and is only up while there
// are no guides (the kick and the walk to the next one) and the prompt is at most the short skip line. The cards sit
// over the middle of the canvas while neither guides nor prompt show. The last kick's callout stays up on its own
// for a moment before the result card covers it (session.js cardAt).
import { againReady, cardUp, KICKS, kickNumber, totalOf, verdictOf } from './session.js';
import { stageOf } from './turn.js';

export const CALLOUT_AT = { x: 206, y: 241 };   // native px: the callout's top middle

export const START = {
  title: 'Veranda Freekicks',
  origin: 'Front veranda, Delhi, 1990s. Ten freekicks, each from a new spot, at a goal chalked on the neighbours\' wall.',
  how: 'Three presses a kick: aim, power, strike. The top corners score most, and a ball bent in scores more.',
};

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  Object.assign(e, props);
  e.append(...kids);
  return e;
};

// the callout's lines for the session's last kick, while the ball plays out and he walks back (the next kick's
// number is in the scores, top left). After the last kick, its callout stays until the result card is up
export function calloutLines(S) {
  const ss = S.session, st = stageOf(S);
  if (!ss) return null;
  if (ss.stage === 'result' ? cardUp(S) : ss.stage !== 'play' || (st !== 'kick' && st !== 'walk')) return null;
  // a kick locked and waiting for him to settle at his run-up is the next kick: S.kick is still the last one, so its
  // callout would come back until the run-up starts
  if (S.pending) return null;
  const c = ss.callout, k = S.kick, lines = [];
  // this kick's callout once it is counted (k.scored), and on the walk after it
  if (c && k && k.scored) {
    // a goal shows its parts: where it went in, and under it the bend bonus when there is one (they add up to points)
    if (c.points) {
      lines.push({ main: true, text: `+${c.goal}${c.said ? ' ' + c.said : ''}` });
      if (c.bonus) lines.push({ main: true, text: `+${c.bonus} bend` });
    } else lines.push({ main: true, text: c.said });
    if (c.extra) lines.push({ text: c.extra });
  }
  return lines.length ? lines : null;
}

/* show one card of cards (or none, for card null), with focus on its button whenever it is showing, as it does at
   the start (the start card is up from the first frame, before anything else has focus) and when the result card
   comes up; focus (active) inside a card that goes away goes back to the canvas */
export function switchCards(cards, card, canvas, active) {
  for (const c of cards) {
    const on = c === card;
    if (c.hidden === on) {
      if (!on && c.contains(active)) canvas.focus({ preventScroll: true });
      c.hidden = !on;
    }
    if (on && !c.contains(active)) c.querySelector('button').focus({ preventScroll: true });
  }
}

export function mountHud({ canvas, W, H, onPlay }) {
  const total = document.getElementById('total'), kick = document.getElementById('kick'), best = document.getElementById('best');

  const callout = el('div', { id: 'callout', className: 'fk-callout' });
  callout.setAttribute('role', 'status');

  const startPlay = el('button', { type: 'button', className: 'fk-play', textContent: 'Play' });
  const startBest = el('p', { className: 'fk-best' });
  const start = el('section', { id: 'start-card', className: 'fk-card' },
    el('h1', { id: 'start-title', textContent: START.title }),
    el('p', { className: 'fk-origin', textContent: START.origin }),
    el('p', { textContent: START.how }),
    startBest,
    el('div', { className: 'fk-actions' }, startPlay));
  start.setAttribute('aria-labelledby', 'start-title');

  const resultTotal = el('h1', { id: 'result-title' });
  const verdict = el('p', { className: 'fk-verdict' }), resultBest = el('p', { className: 'fk-best' });
  const again = el('button', { type: 'button', className: 'fk-play', textContent: 'Play again' });
  const result = el('section', { id: 'result-card', className: 'fk-card', hidden: true },
    resultTotal, verdict, resultBest, el('div', { className: 'fk-actions' }, again));
  result.setAttribute('aria-labelledby', 'result-title');
  document.body.append(callout, start, result);

  // Play again (its button, or Space or Enter: input.js clicks it) only once the card has been up a moment
  let last = null;
  startPlay.addEventListener('click', () => onPlay());
  again.addEventListener('click', () => { if (last && againReady(last)) onPlay(); });

  // the callout's top middle at CALLOUT_AT on the canvas, and each card over the canvas's middle
  const place = () => {
    const r = canvas.getBoundingClientRect();
    callout.style.left = `${r.left + r.width * CALLOUT_AT.x / W}px`;
    callout.style.top = `${r.top + r.height * CALLOUT_AT.y / H}px`;
    for (const card of [start, result]) {
      card.style.left = `${r.left + r.width / 2}px`;
      card.style.top = `${r.top + r.height / 2}px`;
    }
  };
  new ResizeObserver(place).observe(canvas);
  addEventListener('resize', place);
  place();

  let was = {};
  const set = (node, text) => { if (node.textContent !== text) node.textContent = text; };
  const showCard = card => switchCards([start, result], card, canvas, document.activeElement);
  return S => {
    const ss = S.session;
    if (!ss) return;
    last = S;
    const sum = totalOf(ss), n = kickNumber(S);
    // before Play, only the best: the start card says the rest
    set(total, ss.stage === 'start' ? '' : String(sum));
    set(kick, ss.stage === 'start' ? '' : `kick ${n} of ${KICKS}`);
    set(best, ss.best && ss.stage !== 'start' ? `best ${ss.best}` : '');

    const lines = calloutLines(S), key = JSON.stringify(lines);
    if (key !== was.callout) {
      was.callout = key;
      callout.replaceChildren(...(lines || []).map(l => el('div', { className: l.main ? 'fk-main' : 'fk-more', textContent: l.text })));
      callout.hidden = !lines;
    }

    const card = ss.stage === 'start' ? 'start' : ss.stage === 'result' && cardUp(S) ? 'result' : null;
    if (card !== was.card) {
      was.card = card;
      if (card === 'start') set(startBest, ss.best ? `best ${ss.best}` : '');
      if (card === 'result') {
        set(resultTotal, `${sum} out of ${KICKS * 100}`);
        set(verdict, verdictOf(sum));
        set(resultBest, ss.newBest ? 'a new best' : ss.best ? `best ${ss.best}` : '');
      }
      showCard(card === 'start' ? start : card === 'result' ? result : null);
    }
  };
}
