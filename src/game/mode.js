// The mode: a match (the chase, at 1 to 5 stars) or chill mode (endless batting). Pure state and a getter/setter,
// with no DOM, so stories and scripted runs can set it before they draw or play. Where it is played is the location
// (./location.js), chosen apart from the mode.
import { G, setTeams } from './state.js';
import { difficulty, setDifficulty } from './difficulty.js';

/* chill mode: you bat against one bowler for as long as you like, in the Compound or the Park. There are no
   fielders and no watching kids, no target, score, overs or wickets. The bowler still swaps between fast and spin
   every over of 6 balls. Batting is as at 5 stars (no timing cue, no movement wedge, more movement off the pitch),
   so the bowler can also catch a soft hit straight back (caught and bowled). A hit ball plays out against the
   location: it comes back off a wall, fence, tree or gate, and one that clears a wall or fence is gone (never out).
   Nobody fetches it: the ball ends when it stops, leaves, or after liveMax seconds, and the next ball is a new one.
   Out (bowled, or caught and bowled) is shown, then the next ball comes as usual: nothing ends or pauses the
   session */
export const CHILL = {
  id: 'chill', name: 'chill mode', stars: 5, liveMax: 4,
  about: 'Endless batting, with no fielders and no score. Out is just the next ball. As 5 stars.',
};
export const MODES = ['match', 'chill'];

let current = 'match', squad = [], starsBefore = 1;
// the mode in play: 'match' or 'chill'
export const mode = () => current;
export const chill = () => current === 'chill';
/* set the mode ('match' or 'chill'). Chill mode takes the fielders off (they wait, dressed, until a match) and plays
   at 5 stars; a match brings them back, at the level in play before chill mode. It leaves the location (and the
   scene) as it is. Returns whether the mode changed. Setting the mode already in play changes nothing */
export function setMode(id) {
  if (!MODES.includes(id)) throw new Error('no mode ' + id + ' (match or chill)');
  if (id === current) return false;
  current = id;
  if (id === 'chill') {
    starsBefore = difficulty().stars;
    squad = G.fielders.splice(0);
    setDifficulty(CHILL.stars);
  } else {
    G.fielders.push(...squad);
    squad = [];
    if (G.you) setTeams(G.you.id, G.rival.id);
    setDifficulty(starsBefore);
  }
  return true;
}
