// The page chrome around Veranda Freekicks: the Controls, Rules and About popups and the music (shell.js).
// The controls and rules are placeholders until the kick is in.
import { mount } from '../shell.js';

const ABOUT = [
  ['Veranda Freekicks by ', ['Varun', 'https://varun.ca']],
  ['A second game beside ', ['Gully Cricket', '../'], ', on the same pixel renderer.'],
  [['Pixel Plays on GitHub', 'https://github.com/amirmushichge/pixel-plays']],
];

mount({
  // the track is at the site's root, one folder up from this page
  music: '../cricket.mp3',
  about: ABOUT,
  controls: [
    ['Kick:', 'Space, Enter, click or tap, three times: once to aim, once for power, once for where the boot meets the ball.'],
  ],
  rules: [
    'Take 10 freekicks, two from each of five spots, at a goal chalked on the veranda wall.',
    'The nearer a top corner the ball finishes, the more it scores. Bend it on target for a bonus.',
  ],
});
