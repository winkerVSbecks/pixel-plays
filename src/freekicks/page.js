// The page chrome around Veranda Freekicks: the Controls, Rules and About popups and the music (shell.js).
// The numbers in the rules come from score.js and session.js, so they stay true if those change.
import { mount } from '../shell.js';
import { onVarunCa } from '../analytics.js';
import { MAX_BONUS, MAX_GOAL, MIN_GOAL } from './score.js';
import { KICKS, MAX_TOTAL } from './session.js';

const ABOUT = [
  ['Veranda Freekicks by ', ['Varun', 'https://varun.ca']],
  ['Based on the original concept by ', ['abhi', 'https://x.com/awwbhi2'], ' and games by ', ['AmirMushich', 'https://x.com/AmirMushich']],
  // on varun.ca each game has its own address; elsewhere this page sits in a folder beside Gully Cricket's
  ['A second game beside ', ['Gully Cricket', onVarunCa() ? 'https://varun.ca/gully-cricket/' : '../'], ', drawn by the same code.'],
  [['Pixel Plays on GitHub', 'https://github.com/amirmushichge/pixel-plays']],
];

mount({
  // Gully Cricket's track: the build copies it beside this page, so the page works served on its own
  music: 'cricket.mp3',
  about: ABOUT,
  controls: [
    ['Play:', 'Space, Enter, a click or a tap on the start card.'],
    ['Aim:', 'Left and Right (or A and D), or move the mouse, to turn the arrow at the ball. Space, Enter or a click locks it. On a touch screen, tap the wall where you want it to go.'],
    ['Power:', 'press again as the bar fills. The yellow band puts the ball in the top bins; the red top clears the wall.'],
    ['Strike:', 'press again as the marker crosses the ball. The middle goes straight, the yellow sides bend it (struck on the right it bends left), the red edges shank it.'],
    ['Step back:', 'Escape or a right-click, before the kick.'],
    ['Skip:', 'once the ball has hit something, press to move on to the next kick.'],
    ['Between kicks:', 'the taker walks to the next spot. Press to hurry him.'],
    ['Play again:', 'Space or Enter once the result card is up, or click or tap its button.'],
  ],
  rules: [
    `Take ${KICKS} freekicks at a goal chalked on the wall, each from a new spot on the floor, picked at random: some near and straight on, some further back or out wide.`,
    `A goal scores ${MIN_GOAL} to ${MAX_GOAL}, more the nearer a top corner it goes in. A ball in either chalked square (the top bins) scores ${MAX_GOAL}.`,
    `Bend it in for up to ${MAX_BONUS} more: the more it bends, the more it adds. A miss scores nothing, bent or not.`,
    'Short, wide, over the bar, shanked, over the wall into the neighbours\' yard, or off the scooter, the bike, the bucket, the charpai, the planter, or the front wall, its gates, gateposts and canopy: all misses. The scooter and the bike stand near the wall, so only a low or under-hit kick hits them: one with the power for a top corner clears them, straight or bent.',
    'After every kick the taker walks to the next spot. Only the arrow at the ball shows the way you are aiming: nothing marks where it will hit the wall.',
    `The most a session can score is ${MAX_TOTAL}. Your best is kept in this browser.`,
  ],
});
