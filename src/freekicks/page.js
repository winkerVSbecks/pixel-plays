// The page chrome around Veranda Freekicks: the Controls, Rules and About popups and the music (shell.js).
// The rules are placeholders until the session is in.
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
    ['Aim:', 'Left and Right (or A and D), or move the mouse, to slide the marker along the wall. Space, Enter or a click locks it. On a touch screen, tap the wall.'],
    ['Power:', 'press again as the bar fills. The yellow band puts the ball in the top bins; the red top clears the wall.'],
    ['Strike:', 'press again as the marker crosses the ball. The middle goes straight, the yellow sides bend it (struck on the right it bends left), the red edges shank it.'],
    ['Step back:', 'Escape or a right-click, before the kick.'],
    ['Skip:', 'once the ball is loose, press to see the next kick.'],
  ],
  rules: [
    'Take 10 freekicks, two from each of five spots, at a goal chalked on the veranda wall.',
    'The nearer a top corner the ball finishes, the more it scores. Bend it on target for a bonus.',
  ],
});
