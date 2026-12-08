// the page chrome around the game: the Controls, Rules and About popups and the music
import { mount } from './shell.js';
import { location } from './game/location.js';
import { onVarunCa } from './analytics.js';

// the About popup, one paragraph per line: text, and [text, url] for a link
const ABOUT = [
  ['Gully Cricket by ', ['Varun', 'https://varun.ca']],
  ['Based on the original concept by ', ['abhi', 'https://x.com/awwbhi2'], ' and games by ', ['AmirMushich', 'https://x.com/AmirMushich']],
  /* on varun.ca the freekicks page has its own address; elsewhere (localhost, the netlify.app address, deploy
     previews) it sits in a folder beside this page, so a relative link works at the root and under a prefix */
  ['Also try ', ['Veranda Freekicks', onVarunCa() ? 'https://varun.ca/veranda-freekicks/' : './veranda-freekicks/'], ', a second game drawn by the same code.'],
  [['Pixel Plays on GitHub', 'https://github.com/amirmushichge/pixel-plays']],
];

/* the house rules that differ between the locations (the Rules popup shows the ones where you play, chosen on the
   welcome screen): how the aerial shot can get you out, how a hit scores, and how you are out */
const HOUSE = {
  compound: {
    aerial: 'Aerial shots can go for 6, but can be caught, or sail over the houses for out.',
    scoring: 'Scoring in the Compound: a house wall (or past the chalk line) is 4 if the ball bounces first, 6 on the full. Ground shots are 4 even on the full. A ball a fielder stops is worth 0 to 3, more the further it went, so find the gaps.',
    out: 'You\'re out if the ball hits the bricks, or is caught before touching the ground or a wall. You\'re also out if it clears the houses. From 3 stars, the bowler can catch soft hits straight back at him. Hard-hit catches are sometimes dropped.',
  },
  park: {
    aerial: 'Aerial shots can go for 6, but can be caught, or clear the houses across the road for out.',
    scoring: 'Scoring in the Park: a railing or the gate is 4, after a bounce or on the full. Over a railing on the full, onto the road, is 6. Behind the batter there are no houses, only garden walls: over those on the full is still 6. On the open side, past the rope is 4 if the ball bounces first, 6 on the full. Ground shots are 4 at most. A tree is in play: the ball comes back off it and can be fielded. A ball a fielder stops is worth 0 to 3, more the further it went, so find the gaps.',
    out: 'You\'re out if the ball hits the bricks, or is caught before touching the ground, a railing or a tree (a ball off a tree can\'t be caught). You\'re also out if it clears the houses across the road. From 3 stars, the bowler can catch soft hits straight back at him. Hard-hit catches are sometimes dropped.',
  },
  garden: {
    aerial: 'Aerial shots can go for 6 over the end hedge, but can be caught, or go over a side hedge or the net for out.',
    scoring: 'Scoring in the Garden: the net or a side hedge is 4, after a bounce or on the full. The end hedge behind the bowler is 4; over it on the full is 6. Behind the batter, onto the patio is 4 if the ball bounces first, 6 on the full. A ball that stops in a flower border before a fielder reaches it is 2 (the borders soon stop a ball). Ground shots are 4 at most. A ball a fielder stops is worth 0 to 3, more the further it went, so find the gaps.',
    out: 'You\'re out if the ball hits the stumps, or is caught before touching the ground, a hedge or the net. The Garden has a wicketkeeper behind the stumps, who can catch an edge. You\'re also out if it goes over a side hedge or the net into a neighbour\'s garden: the ball is lost. From 3 stars, the bowler can catch soft hits straight back at him. Hard-hit catches are sometimes dropped.',
  },
  backyard: {
    aerial: 'Aerial shots can go for 6 off the Hills Hoist, but can be caught, or go over the fence for out.',
    scoring: 'Scoring in the Backyard: a fence or the house is 4, after a bounce or on the full. The Hills Hoist on the full is 6; after a bounce it plays on, and a ball off it can\'t be caught. On the open sides, off the edge of the lawn is 4 if the ball bounces first, 6 on the full. Ground shots are 4 at most. A ball a fielder stops is worth 0 to 3, more the further it went, so find the gaps.',
    out: 'You\'re out if the ball hits the bricks, or is caught before touching the ground, a fence or the Hoist (no one hand, one bounce: catches are on the full only). Over the fence or onto the roof on the full is out: the ball is lost. An edge that goes behind the stumps is out, caught by the automatic keeper. From 3 stars, the bowler can catch soft hits straight back at him. Hard-hit catches are sometimes dropped.',
  },
};

mount({
  music: 'cricket.mp3',
  about: ABOUT,
  // the Controls popup: a bold label, then its text
  controls: [
    ['Aim:', 'arrow keys (two for a diagonal), Q W E A D Z X C, or the mouse. The dotted line shows where. With no key held, you hit straight past the bowler.'],
    ['Ground shot:', 'Space, Enter, or click.'],
    ['Aerial shot:', 'hold Shift as you hit.'],
    ['Touch:', 'tap around the batter to aim and hit along the ground. Tap aerial first to hit the next ball in the air.'],
    ['Location:', 'pick the Compound, the Park, the Garden or the Backyard on the welcome screen (change team opens it). A match and chill mode play at any of them.'],
    ['Chill mode:', 'the same controls. To leave it, tap change team and pick a star level on the welcome screen.'],
  ],
  // the Rules popup, numbered: text, or { text, items } for a rule with a list under it. The house rules are the
  // location's in play
  rules: (house = HOUSE[location().id]) => [
    'Chase the target in 5 overs of 6 balls. Lose 3 wickets and you\'re all out. The bowler alternates fast and spin each over.',
    'Swing when the two ticks close into a bar. The closer to the bar, the harder and straighter the hit. Well off it, the ball pops up softly for little or nothing.',
    'Ground shots can\'t be caught unless you mistime or edge them, but score 4 at most. ' + house.aerial,
    'The wedge on the landing ring shows which way and how far the ball will move. Hit with it for more runs and more risk. Hit across it and the ball slows, goes off line, or edges to a catch. The bigger the wedge, the worse. A moving ball scores one step less unless timed perfectly; hitting across it always does.',
    house.scoring,
    house.out,
    'Location, chosen before each match: the Compound, a paved space between houses; the Park, grass and trees inside railings; the Garden, a long English back lawn between hedges; or the Backyard, a Melbourne backyard with a Hills Hoist. These rules are for the ' + location().name + '; pick another on the welcome screen to see its own.',
    {
      text: 'Difficulty, chosen before each match. Each level adds to the last:',
      items: [
        '2 stars: higher target',
        '3 stars: quicker fielders, bowler can catch, hitting across the movement costs more',
        '4 stars: no ticks, so you judge timing yourself',
        '5 stars: no wedge (the ring stays), and the ball moves more',
      ],
    },
    {
      text: 'Chill mode, chosen instead of the stars: bat at any location for as long as you like.',
      items: [
        'Just you and the bowler: no fielders, no target, no score, no overs or wickets. He still alternates fast and spin each over.',
        'Batting is as at 5 stars: no ticks, no wedge, and the ball moves more.',
        'A ball off a wall, fence, hedge or tree comes back and rolls on. One that clears the houses in the Compound, a fence in the Park or the Backyard, or a hedge in the Garden is gone, never out. Either way the bowler starts the next ball with a new one.',
        'Bowled, or caught and bowled, is out, but the next ball comes as usual.',
      ],
    },
  ],
});
