// The mode: a match (the chase, at 1 to 5 stars, in the lane) or chill mode (endless batting in the park). Pure state
// and a getter/setter, with no DOM, so stories and scripted runs can set it before they draw or play.
import { G, setTeams } from './state.js';
import { difficulty, setDifficulty } from './difficulty.js';
import { scene, setScene } from './scene.js';

/* chill mode: you bat in the park against one bowler for as long as you like. There are no fielders and no kids,
   no target, score, overs or wickets. The bowler still swaps between fast and spin every over of 6 balls. Batting is
   as at 5 stars (no timing cue, no movement wedge, more movement off the pitch), so the bowler can also catch a
   soft hit straight back (caught and bowled). A hit ball plays out against the park: it comes back off a fence,
   tree or gate, and one that clears a fence is gone onto the road. Nobody fetches it: the ball ends when it stops,
   leaves, or after liveMax seconds, and the next ball is a new one. Out (bowled, or caught and bowled) is shown,
   then the next ball comes as usual: nothing ends or pauses the session */
export const CHILL = {
  id: 'chill', name: 'chill mode', stars: 5, scene: 'park', liveMax: 4,
  about: 'Bat in the park for as long as you like. No fielders, no score, and out is just the next ball. Plays as 5 stars.',
};
export const MODES = ['match', 'chill'];

let current = 'match', squad = [], starsBefore = 1;
// the mode in play: 'match' or 'chill'
export const mode = () => current;
export const chill = () => current === 'chill';
/* set the mode ('match' or 'chill'). Chill mode takes the fielders off (they wait, dressed, until a match), plays at
   5 stars and in the park; a match brings them back, at the level in play before chill mode, in the lane. It changes
   the scene but draws nothing: bake() it where it is shown (as window.__cricket.setMode and the welcome screen do).
   Returns whether the scene changed. Setting the mode already in play changes nothing */
export function setMode(id) {
  if (!MODES.includes(id)) throw new Error('no mode ' + id + ' (match or chill)');
  if (id === current) return false;
  current = id;
  const was = scene();
  if (id === 'chill') {
    starsBefore = difficulty().stars;
    squad = G.fielders.splice(0);
    setDifficulty(CHILL.stars);
    setScene(CHILL.scene);
  } else {
    G.fielders.push(...squad);
    squad = [];
    if (G.you) setTeams(G.you.id, G.rival.id);
    setDifficulty(starsBefore);
    setScene('lane');
  }
  return scene() !== was;
}
