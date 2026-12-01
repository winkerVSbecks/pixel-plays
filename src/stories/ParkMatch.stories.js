// A scored match in the Park (game/scenes/park-match.js): its house rules played out, a catch, a ball off a tree, and
// each of its field settings. The outcome stories search from the seed control (and the aim, then the other
// directions) for a ball that ends that way.
import { findBall, moment } from './harness/scenario.js';
import { stage, timeArgs, timeArgTypes } from './harness/view.js';
import { DIRS } from '../game/constants.js';
import { LOCATIONS } from '../game/location.js';

const PARK_FIELDS = LOCATIONS.park.fields.FIELD_NAMES;
const argTypes = {
  field: { control: 'select', options: PARK_FIELDS, description: 'Field setting (the Park\'s FIELDS)', table: { category: 'Field' } },
  dir: { control: 'select', options: DIRS, description: 'Aim of the shot', table: { category: 'Shot' } },
  shot: { control: 'inline-radio', options: ['ground', 'air'], table: { category: 'Shot' } },
  timing: { control: 'select', options: ['perfect', 'good', 'mistimed'], table: { category: 'Shot' } },
};
const DEFAULTS = { ...timeArgs, field: 'ring', dir: 'N', shot: 'ground', timing: 'perfect', focus: 'lane', zoom: 1 };
// the line, movement and length are left to the seed, so the search below has a variety of balls to choose from
const scenario = a => ({ seed: a.seed, difficulty: a.difficulty, location: 'park', field: a.field, type: 'fast', swing: { dir: a.dir, shot: a.shot, timing: a.timing } });

export default {
  title: 'Park match',
  argTypes: { ...timeArgTypes(8), ...argTypes },
};

/* a story whose ball must end in a given way: pred(G.last, G). Its time is when that happened, plus `plus` */
function outcome(name, pred, args, plus, label) {
  const sc = a => findBall(scenario(a), pred, { anyDir: true });
  const a0 = { ...DEFAULTS, ...args };
  return { name, args: { ...a0, time: +moment(sc(a0), 'done', plus).toFixed(2) }, render: a => stage(sc(a), a, { label }) };
}
// the ball knocked a tree trunk on its way (see fielding.js)
const offTree = o => !!o.tree;

export const FourOffTheRailing = outcome('Four off the railing', o => o.how === 'wall' && o.runs === 4, { dir: 'NE' }, .3,
  'A drive along the ground that has reached a railing: four');
export const SixOntoTheRoad = outcome('Six onto the road', o => o.how === 'road', { shot: 'air', dir: 'N' }, .2,
  'A lofted drive that has carried the railing on the full and come down on the road: six');
export const OverTheHouses = outcome('Over the houses, out', o => o.how === 'over the houses', { shot: 'air', dir: 'NW' }, .2,
  'A lofted hit clean over the houses across the road: lost, and out');
export const SixOverTheRope = outcome('Six over the rope', o => o.how === 'chalk' && o.runs === 6, { shot: 'air', dir: 'SW' }, .2,
  'A lofted hit over the rope on the open side, on the full: six');
export const Catch = outcome('Catch', o => o.how === 'caught' && o.by !== 'bowler', { shot: 'air', dir: 'NE' }, .3,
  'A fielder in the Park taking a catch, both hands over his head');
export const TreeRebound = outcome('Off a tree, fielded', o => o.how === 'fielded' && !o.dropped && offTree(o), { shot: 'air', dir: 'NE', field: 'deep', focus: 'fielder', zoom: 2 }, -.2,
  'A ball that has come back off a tree trunk being fielded: off the tree, it can no longer be caught');

/* the Park's placings with nobody moving, one story each */
const setting = field => ({
  name: `Field: ${field}`,
  args: { ...timeArgs, field, focus: 'lane', zoom: 1, time: 0 },
  argTypes: { dir: { table: { disable: true } }, shot: { table: { disable: true } }, timing: { table: { disable: true } } },
  render: a => stage({ seed: a.seed, location: 'park', field: a.field, bowl: false, length: 2 }, a, { label: `The fielders set in the Park's ${a.field} field` }),
});
export const FieldRing = setting('ring');
export const FieldOff = setting(PARK_FIELDS[1]);
export const FieldLeg = setting(PARK_FIELDS[2]);
export const FieldDeep = setting('deep');
