// A scored match in the Garden (game/scenes/garden-match.js): its house rules played out, a catch, and each of its
// field settings. The outcome stories search from the seed control (and the aim, then the other directions) for a
// ball that ends that way.
import { findBall, moment } from './harness/scenario.js';
import { stage, timeArgs, timeArgTypes } from './harness/view.js';
import { DIRS } from '../game/constants.js';
import { LOCATIONS } from '../game/location.js';
import { hidesView } from '../game/match.js';

const GARDEN = LOCATIONS.garden.fields, GARDEN_FIELDS = GARDEN.FIELD_NAMES;
const argTypes = {
  field: { control: 'select', options: GARDEN_FIELDS, description: 'Field setting (the Garden\'s FIELDS)', table: { category: 'Field' } },
  dir: { control: 'select', options: DIRS, description: 'Aim of the shot', table: { category: 'Shot' } },
  shot: { control: 'inline-radio', options: ['ground', 'air'], table: { category: 'Shot' } },
  timing: { control: 'select', options: ['perfect', 'good', 'mistimed'], table: { category: 'Shot' } },
};
const DEFAULTS = { ...timeArgs, field: 'ring', dir: 'N', shot: 'ground', timing: 'perfect', focus: 'lane', zoom: 1 };
// the line, movement and length are left to the seed, so the search below has a variety of balls to choose from
const scenario = a => ({ seed: a.seed, difficulty: a.difficulty, location: 'garden', field: a.field, type: 'fast', swing: { dir: a.dir, shot: a.shot, timing: a.timing } });

export default {
  title: 'Garden match',
  argTypes: { ...timeArgTypes(8), ...argTypes },
};

/* a story whose ball must end in a given way: pred(G.last, G). Its time is when that happened, plus `plus` */
function outcome(name, pred, args, plus, label) {
  const sc = a => findBall(scenario(a), pred, { anyDir: true });
  const a0 = { ...DEFAULTS, ...args };
  return { name, args: { ...a0, time: +moment(sc(a0), 'done', plus).toFixed(2) }, render: a => stage(sc(a), a, { label }) };
}

export const FourIntoTheNet = outcome('Four into the net', o => o.say === 'four, into the net', { dir: 'NE' }, .3,
  'A drive along the ground that has reached the net down the right: four');
export const FourIntoTheHedge = outcome('Four into the side hedge', o => o.say === 'four, into the hedge', { dir: 'SW' }, .3,
  'A drive along the ground that has reached the low hedge on the left: four');
export const InTheFlowerBed = outcome('In the flower bed, 2', o => o.how === 'flower bed', { dir: 'SW', timing: 'mistimed' }, .3,
  'A ball that has stopped in a flower border before a fielder got to it: 2');
export const SixOverTheEndHedge = outcome('Six over the end hedge', o => o.how === 'over the end hedge', { shot: 'air', dir: 'NW' }, .2,
  'A lofted hit straight down the lawn, over the end hedge on the full: six');
export const OverTheHedge = outcome('Over the hedge, out', o => o.how === 'over the hedge', { shot: 'air', dir: 'SW' }, .2,
  'A lofted hit over the side hedge into the neighbour\'s garden: the ball is lost, and the batter is out');
export const Catch = outcome('Catch', o => o.how === 'caught' && o.by !== 'bowler', { shot: 'air', dir: 'W' }, .3,
  'A fielder in the Garden taking a catch');

/* the Garden's placings with nobody moving, one story each: the keeper behind the stumps and three spread down the
   lawn. Each asserts that the placing has a keeper first, that no fielder stands in the batter's view or off the lawn
   (as match.js nudges them on load), and that no two stand within a few strides of each other */
const GAP = 4;
const setting = field => ({
  name: `Field: ${field}`,
  args: { ...timeArgs, field, focus: 'lane', zoom: 1, time: 0 },
  argTypes: { dir: { table: { disable: true } }, shot: { table: { disable: true } }, timing: { table: { disable: true } } },
  render: a => {
    const spots = GARDEN.FIELDS[a.field];
    if (spots[0].name !== 'keeper') throw new Error(`The Garden's ${a.field} field has no keeper first`);
    const bad = spots.filter(s => hidesView(s.x, s.y) || !GARDEN.stand(s.x, s.y));
    if (bad.length) throw new Error(`In the Garden's ${a.field} field, ${bad.map(s => s.name).join(', ')} stand in the batter's view or off the lawn`);
    const close = spots.flatMap((s, i) => spots.slice(i + 1).filter(t => Math.hypot(s.x - t.x, s.y - t.y) < GAP).map(t => s.name + ' and ' + t.name));
    if (close.length) throw new Error(`In the Garden's ${a.field} field, ${close.join(', ')} stand too close together`);
    return stage({ seed: a.seed, location: 'garden', field: a.field, bowl: false, length: 2 }, a, { label: `The fielders set in the Garden's ${a.field} field` });
  },
});
export const FieldRing = setting('ring');
export const FieldOff = setting(GARDEN_FIELDS[1]);
export const FieldLeg = setting(GARDEN_FIELDS[2]);
export const FieldDeep = setting('deep');
