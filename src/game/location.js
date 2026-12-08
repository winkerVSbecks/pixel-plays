// The location: where you play: the Compound (the lane between the houses), the Park, the Garden or the Backyard.
// Pure state and a getter/setter, with no DOM, so stories and scripted runs can set it before they draw or play. The
// mode (a match or chill mode, ./mode.js) and the location are independent: any mode can be played at any location.
import { scene, setScene } from './scene.js';
import { PARK_MATCH } from './scenes/park-match.js';
import { GARDEN_MATCH } from './scenes/garden-match.js';
import { BACKYARD_MATCH } from './scenes/backyard-match.js';

/* each location is shown in a scene (../scene.js), and carries what differs from place to place:
   - id: its name ('compound', 'park', 'garden' or 'backyard'): the key in LOCATIONS, what is saved and what analytics reports.
   - name, about: its label and its line on the welcome screen (a few words: at most 15 characters, so it fits on
     one line in half of a 320px wide screen). The house rules for each are in the Rules dialog (shell.js).
   - scene: the SCENES id it is played in. The Compound's scene keeps its old code id, 'lane'.
   - chill: chill mode's words for a ball there (see fielding.js's CHILL_TEXT): over (clear over a wall or fence:
     gone, never out), off (off a wall or fence), offWall (optional: words for a wall with that id in place of
     off, as the Backyard's house), offProp (off a prop with a bounce of its own: a tree), lost (away off the open side).
   - fields, target, rules: what a scored match there plays to. null is the Compound's: the lane's field placings
     (constants.js FIELDS), the level's target range (difficulty.js) and the lane's house rules (fielding.js
     compoundRules: a wall is 4 or 6, clear over a house is out). The Park's are in scenes/park-match.js:
     - fields: { FIELDS, FIELD_NAMES } in constants.js's shape (read by match.js placings())
     - target(level): the [lo, hi] range the chase target is drawn from at a level (read by match.js newMatch)
     - rules(e, b): how the event that ends a hit ball scores, as an outcome { runs, out, how }, or null to play on
       until it can be told (read by fielding.js stepLive). An outcome may carry its words for the status line (say)
     - rest(b), optional: how a ball that has stopped before anyone gathered it scores, or null to field it as usual
       (the Garden's flower borders; read by fielding.js stepLive). The Garden's are in scenes/garden-match.js
     - watch(b, d), optional: called on every step of a hit ball before anything else can end it; an outcome ends it
       now, null plays on (the Backyard's Hills Hoist and automatic keeper; read by fielding.js stepLive). The
       Backyard's are in scenes/backyard-match.js
   - shots, optional: { fan, drive }, where the 8 aims send the ball and how much harder a drive comes off the bat (read
     by shots.js; the Garden's narrow V is in scenes/garden-match.js). Without it the aims are constants.js's compass */
export const LOCATIONS = {
  compound: {
    id: 'compound', name: 'Compound', scene: 'lane',
    about: 'Between houses',
    chill: { over: 'over the roofs, gone', off: 'off the wall', offProp: 'off the wall', lost: 'away past the chalk' },
    fields: null, target: null, rules: null,
  },
  park: {
    id: 'park', name: 'Park', scene: 'park',
    about: 'Inside railings',
    chill: { over: 'over the fence, onto the road', off: 'off the fence', offProp: 'off a tree', lost: 'away across the grass' },
    ...PARK_MATCH,
  },
  garden: {
    id: 'garden', name: 'Garden', scene: 'garden',
    about: 'Long back lawn',
    chill: { over: 'over the hedge, gone', off: 'off the hedge', offProp: 'off the veg patch', lost: 'away onto the patio' },
    ...GARDEN_MATCH,
  },
  backyard: {
    id: 'backyard', name: 'Backyard', scene: 'backyard',
    about: 'Over the fence',
    chill: { over: 'over the fence, gone', off: 'off the fence', offWall: { house: 'off the house' }, offProp: 'off the Hills Hoist', lost: 'away off the lawn' },
    ...BACKYARD_MATCH,
  },
};
export const LOCATION_IDS = Object.keys(LOCATIONS);
export const DEFAULT_LOCATION = 'compound';
// an id as saved or typed, made current: the scene's code id 'lane' is the Compound (or null if it is none)
export const locationId = id => {
  const k = id === 'lane' ? 'compound' : id;
  return LOCATIONS[k] ? k : null;
};

let current = LOCATIONS[DEFAULT_LOCATION];
// the location in play (an entry of LOCATIONS)
export const location = () => current;
/* set the location (an id in LOCATIONS; 'lane' is taken as the Compound). It sets the scene but draws nothing:
   bake() it where it is shown (as window.__cricket.setLocation and the welcome screen do). Returns whether the scene
   changed */
export function setLocation(id) {
  const k = locationId(id);
  if (!k) throw new Error('no location ' + id + ' (' + LOCATION_IDS.join(' or ') + ')');
  current = LOCATIONS[k];
  const was = scene();
  setScene(current.scene);
  return scene() !== was;
}
