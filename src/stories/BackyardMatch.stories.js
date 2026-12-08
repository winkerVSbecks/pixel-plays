// A scored match in the Backyard (game/scenes/backyard-match.js): its house rules played out (the fence, the house,
// the Hills Hoist, over the fence, the automatic keeper), a catch, and each of its field settings. The outcome stories
// search from the seed control (and the aim, then the other directions) for a ball that ends that way.
import { findBall, moment } from './harness/scenario.js';
import { stage, timeArgs, timeArgTypes } from './harness/view.js';
import { DIRS } from '../game/constants.js';
import { LOCATIONS } from '../game/location.js';
import { hidesView } from '../game/match.js';

const BACKYARD = LOCATIONS.backyard.fields, BACKYARD_FIELDS = BACKYARD.FIELD_NAMES;
const argTypes = {
  field: { control: 'select', options: BACKYARD_FIELDS, description: 'Field setting (the Backyard\'s FIELDS)', table: { category: 'Field' } },
  dir: { control: 'select', options: DIRS, description: 'Aim of the shot', table: { category: 'Shot' } },
  shot: { control: 'inline-radio', options: ['ground', 'air'], table: { category: 'Shot' } },
  timing: { control: 'select', options: ['perfect', 'good', 'mistimed'], table: { category: 'Shot' } },
};
const DEFAULTS = { ...timeArgs, field: 'ring', dir: 'N', shot: 'ground', timing: 'perfect', focus: 'lane', zoom: 1 };
// the line, movement and length are left to the seed, so the search below has a variety of balls to choose from
const scenario = (a, force) => ({ seed: a.seed, difficulty: a.difficulty, location: 'backyard', field: a.field, type: 'fast', swing: { dir: a.dir, shot: a.shot, timing: a.timing }, ...force ? { force } : {} });

export default {
  title: 'Backyard match',
  argTypes: { ...timeArgTypes(8), ...argTypes },
};

/* a story whose ball must end in a given way: pred(G.last, G). Its time is when that happened, plus `plus` */
function outcome(name, pred, args, plus, label, force) {
  const sc = a => findBall(scenario(a, force), pred, { anyDir: true });
  const a0 = { ...DEFAULTS, ...args };
  return { name, args: { ...a0, time: +moment(sc(a0), 'done', plus).toFixed(2) }, render: a => stage(sc(a), a, { label }) };
}

export const FourOffTheFence = outcome('Four off the fence', o => o.say === 'four, off the fence', { dir: 'N' }, .3,
  'A drive along the ground that has reached the side fence: four');
export const FourOffTheHouse = outcome('Four off the house', o => o.say === 'four, off the house', { dir: 'NE' }, .3,
  'A hit along the ground that has reached the back wall of the house: four');
export const SixOffTheHoist = outcome('Six off the Hills Hoist', o => o.how === 'hoist' && o.runs === 6, { shot: 'air', dir: 'N' }, .2,
  'A lofted drive that has hit the Hills Hoist on the full: six');
export const OffTheHoistFielded = outcome('Off the Hoist after a bounce, fielded', o => o.how === 'fielded' && !o.dropped && o.tree, { shot: 'air', dir: 'N', timing: 'good' }, -.2,
  'A ball that bounced and then came back off the Hills Hoist, being fielded: off the Hoist it can no longer be caught');
export const OverTheFence = outcome('Over the fence, out', o => o.how === 'over the fence', { shot: 'air', dir: 'N' }, .2,
  'A lofted hit over the fence on the full into the neighbour\'s yard: the ball is lost, and the batter is out');
export const AutomaticKeeper = outcome('Caught by the automatic keeper', o => o.how === 'keeper', { dir: 'E' }, .1,
  'An edge that has gone behind the stumps: out, caught by the automatic keeper', { edge: true });
export const Catch = outcome('Catch', o => o.how === 'caught' && o.by !== 'bowler', { shot: 'air', dir: 'NE' }, .3,
  'A fielder in the Backyard taking a catch');

/* the Backyard's placings with nobody moving, one story each. Each asserts that no fielder stands in the batter's
   view, or clear of the Hills Hoist, as match.js nudges them on load */
const setting = field => ({
  name: `Field: ${field}`,
  args: { ...timeArgs, field, focus: 'lane', zoom: 1, time: 0 },
  argTypes: { dir: { table: { disable: true } }, shot: { table: { disable: true } }, timing: { table: { disable: true } } },
  render: a => {
    const bad = BACKYARD.FIELDS[a.field].filter(s => hidesView(s.x, s.y) || !BACKYARD.stand(s.x, s.y));
    if (bad.length) throw new Error(`In the Backyard's ${a.field} field, ${bad.map(s => s.name).join(', ')} stand in the batter's view or under the Hills Hoist`);
    return stage({ seed: a.seed, location: 'backyard', field: a.field, bowl: false, length: 2 }, a, { label: `The fielders set in the Backyard's ${a.field} field` });
  },
});
export const FieldRing = setting('ring');
export const FieldOff = setting(BACKYARD_FIELDS[1]);
export const FieldLeg = setting(BACKYARD_FIELDS[2]);
export const FieldDeep = setting('deep');
