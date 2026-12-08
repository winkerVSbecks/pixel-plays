// Veranda Freekicks: the ball after its flight (ball.js). Rebounds, rolls and resting places, headless.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_R, inYard, OBSTACLES, WALL, WALL_T } from '../../src/freekicks/geometry.js';
import { FEW, OLD_SPOTS, spotFrom, where as spotName } from './spots.js';
const PARAPET = OBSTACLES.find(o => o.name === 'parapet');
import { ballAt, launch } from '../../src/freekicks/kick.js';
import { PROPS, SCREENS, SOLIDS, ballOf, planBall, planEnd } from '../../src/freekicks/ball.js';
import { pixelsSeen, seenShare } from '../../src/freekicks/view.js';

const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-9; v += step) out.push(v); return out; };
// a spread of kicks from every spot: every way a kick can end
function* kicks() {
  for (const spot of FEW) for (const aim of range(-6, 6, 3)) for (const power of [.1, .35, .5, .7, .95]) {
    for (const strike of [-.95, -.5, 0, .5, .95]) yield launch({ spot, aim, power, strike });
  }
}
const depthIn = (o, p) => {
  const c = { x: Math.max(o.x0, Math.min(o.x1, p.x)), y: Math.max(o.y0, Math.min(o.y1, p.y)), z: Math.max(o.z0 ?? 0, Math.min(o.h, p.z)) };
  return BALL_R - Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z);
};

test('every kick ends: the ball rests or leaves the picture, and never sinks into anything solid', () => {
  const ends = new Set();
  for (const k of kicks()) {
    const plan = planBall(k);
    ends.add(k.end.how);
    assert.ok(plan.tRest != null || plan.tGone != null, `${k.end.how} from (${k.spot.x}, ${k.spot.y}) never settles`);
    for (let tb = plan.t0; tb <= planEnd(plan); tb += 1 / 60) {
      const b = ballOf(plan, tb);
      // (behind the boundary wall the picture has no ground: a ball over it falls out of sight)
      if (b.x > WALL.x - WALL_T) assert.ok(b.z >= BALL_R - 1e-3, 'under the floor');
      for (const o of SOLIDS) assert.ok(depthIn(o, b) < .03, `inside ${o.name} at ${tb.toFixed(2)}s`);
    }
  }
  for (const how of ['wall', 'obstacle', 'short', 'over']) assert.ok(ends.has(how), `no kick ended ${how}`);
});

test('the path carries on from the flight without a jump', () => {
  for (const k of kicks()) {
    const plan = planBall(k), a = ballAt(k, plan.t0 - 1e-6), b = ballOf(plan, plan.t0 + 1e-6);
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < .05);
  }
});

test('off the wall it comes back out into the veranda, and leaves a mark where it hit', () => {
  const k = launch({ spot: OLD_SPOTS[0], aim: 0, power: .4, strike: 0 }), plan = planBall(k);
  assert.equal(k.end.how, 'wall');
  assert.ok(Math.abs(plan.mark.y - k.end.at.y) < 1e-6 && Math.abs(plan.mark.z - k.end.at.z) < 1e-6);
  assert.equal(plan.mark.t, k.t);
  assert.ok(ballOf(plan, k.t + .3).x > WALL.x + 1, 'it rebounds away from the wall');
  assert.ok(ballOf(plan, planEnd(plan)).x > WALL.x + BALL_R);
});

test('a blocked ball hits the scooter or the bike in view and stays in view, bouncing back off it or popping over it', () => {
  // low kicks from the widest spots along their lines to the near post, where the scooter and the bike stand: they
  // meet the end facing the taker, which the camera sees, never the far side
  const hit = new Set();
  for (const [spot, aims] of [[OLD_SPOTS[4], range(-3, -2.1, .3)], [OLD_SPOTS[3], range(2.2, 3, .2)]]) for (const aim of aims) for (const power of [.05, .12, .17, .22, .27]) {
    const k = launch({ spot, aim, power, strike: 0 });
    if (k.end.how !== 'obstacle') continue;
    const o = k.end.obstacle, plan = planBall(k), what = `${o.name} from spot ${spotName(spot)}, aim ${aim}, power ${power}`;
    hit.add(o.name);
    assert.ok(o.name === 'scooter' || o.name === 'bike');
    assert.equal(plan.events[0].kind, 'thump');
    // more than half of it in view at every frame for the next half second
    for (let tb = k.t; tb <= k.t + .5; tb += 1 / 60) assert.ok(seenShare(ballOf(plan, tb), BALL_R, SOLIDS) > .5, `${what}: hidden at ${(tb - k.t).toFixed(2)} s`);
    // and within a fifth of a second it is either clear above the top of what it hit or well off it to the side
    const b = ballOf(plan, k.t + .2), off = Math.hypot(b.x - Math.max(o.x0, Math.min(o.x1, b.x)), b.y - Math.max(o.y0, Math.min(o.y1, b.y)));
    assert.ok(b.z - BALL_R > o.h || off > BALL_R + .3, what);
  }
  assert.deepEqual([...hit].sort(), ['bike', 'scooter']);
});

test('over the wall it is gone into the neighbours\' yard, and does not come back', () => {
  let n = 0;
  for (const k of kicks()) {
    if (k.end.how !== 'over') continue;
    n++;
    const plan = planBall(k);
    let behind = false;
    for (let tb = plan.t0; tb <= planEnd(plan); tb += 1 / 60) {
      const b = ballOf(plan, tb);
      if (b.x < WALL.x - WALL_T) behind = true;
      if (behind) assert.ok(b.x < WALL.x, 'it came back over the wall');
    }
    assert.ok(plan.tGone != null || ballOf(plan, planEnd(plan)).x < WALL.x - WALL_T);
    assert.equal(plan.mark, null);
  }
  assert.ok(n > 0);
});

test('the obstacles the ball collides with after the flight include the physics ones', () => {
  for (const o of OBSTACLES) assert.ok(SOLIDS.includes(o));
});

// every kick from the power where it starts clearing the wall up to full, from every spot: kick.js's verdict and the drawn
// ball agree. Over (or wide) and it never comes back into the veranda; on the wall and it does
function* acrossTheTop() {
  for (const spot of FEW) for (const aim of range(-6, 6, 1.5)) for (const strike of [-.5, 0, .5]) {
    for (let power = .76; power <= 1 + 1e-9; power += .0025) yield launch({ spot, aim, power, strike });
  }
}
test('kick.js and the drawn ball agree on clearing the wall, right across its top edge', () => {
  const seen = new Set();
  for (const k of acrossTheTop()) {
    const plan = planBall(k), last = ballOf(plan, planEnd(plan)), how = k.end.how;
    seen.add(how);
    const where = `${how} from spot (${k.spot.x}, ${k.spot.y}), aim ${k.aim}, power ${k.power.toFixed(4)}, strike ${k.strike}`;
    if (how === 'over') {
      for (let tb = k.t; tb <= planEnd(plan); tb += 1 / 120) assert.ok(ballOf(plan, tb).x < WALL.x + BALL_R + 1e-6, `${where}: came back`);
      assert.ok(last.x < WALL.x - WALL_T, `${where}: ends at x ${last.x.toFixed(2)}`);
    }
    // off the wall it comes back out into the veranda, and never ends up over it in the neighbours' yard (it may
    // bounce on over the front wall into the street and roll along it past the wall's line)
    if (how === 'wall') {
      let back = false;
      for (let tb = k.t; tb <= planEnd(plan) && !back; tb += 1 / 120) back = ballOf(plan, tb).x > WALL.x + 1;
      assert.ok(back && !inYard(last.x, last.y) && (last.x > WALL.x || last.y > PARAPET.y1), `${where}: went over`);
    }
  }
  assert.ok(seen.has('over') && seen.has('wall'));
});

// over the wall, the ball is drawn until it is out of sight: it never blinks out while the camera could see a pixel of it
test('over the wall the ball is gone only once nothing of it can be seen, and stays out of sight', () => {
  let n = 0;
  for (const spot of FEW) for (const aim of range(-6, 6, 1)) for (const strike of [-.6, 0, .6]) {
    for (const power of range(.84, 1, .02)) {
      const k = launch({ spot, aim, power, strike });
      if (k.end.how !== 'over') continue;
      n++;
      const plan = planBall(k), where = `spot ${spotName(spot)}, aim ${aim}, power ${power.toFixed(2)}, strike ${strike}`;
      assert.ok(plan.tGone != null || plan.tRest != null, `${where}: never settles`);
      for (let tb = k.t; tb <= planEnd(plan) + .5; tb += 1 / 60) {
        const b = ballOf(plan, tb);
        if (b.gone) assert.equal(pixelsSeen(b, BALL_R, SCREENS), 0, `${where}: gone at ${tb.toFixed(2)}s while in sight at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}, ${b.z.toFixed(2)})`);
      }
    }
  }
  assert.ok(n > 100);
});

// a ball never comes to rest tucked behind the scooter, the bike or the bucket: it rolls on a little into view
test('a resting ball is not hidden behind the scooter, the bike or the bucket', () => {
  for (const name of ['scooter', 'bike', 'bucket']) assert.ok(PROPS.some(o => o.name === name), name);
  let n = 0;
  for (const spot of FEW) for (const aim of range(-9, 9, 1)) for (const strike of [-.9, -.5, 0, .5, .9]) {
    for (const power of range(.1, .8, .05)) {
      const k = launch({ spot, aim, power, strike }), plan = planBall(k);
      if (plan.tRest == null) continue;
      n++;
      const b = ballOf(plan, plan.tRest);
      assert.ok(seenShare(b, BALL_R, PROPS) >= 2 / 3, `spot ${spotName(spot)}, aim ${aim}, power ${power.toFixed(2)}, strike ${strike}: rests at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}) behind a prop`);
    }
  }
  assert.ok(n > 1000);
});

// behind the scooter, in the corner it makes with the house front and the boundary wall, a ball is out of sight, and
// it used to rattle round there at the creeping pace until the simulation ran out (these kicks did): it rolls out
test('a ball behind the scooter by the goal wall rolls out into view and stops, never rattling round out of sight', async () => {
  const TRAPPED = [
    { spot: OLD_SPOTS[4], aim: -4.279405725328251, power: .4932995152194053, strike: -.09739425266161561 },
    { spot: OLD_SPOTS[3], aim: -1.6464964647311717, power: .5249500435311347, strike: -.3009124528616667 },
    { spot: OLD_SPOTS[1], aim: -.0564064245438205, power: .4863233957439661, strike: -.6063054390251637 },
    { spot: OLD_SPOTS[4], aim: -3.151625154481735, power: .008802477037534118, strike: -.5714542218483984 },
    { spot: OLD_SPOTS[4], aim: -1.1800441405735906, power: .26579739223234355, strike: -.5845152004621923 },
    { spot: OLD_SPOTS[4], aim: -1.0529326225514524, power: .2708086387719959, strike: -.5193199850618839 },
    { spot: OLD_SPOTS[4], aim: -1.2084528439212594, power: .22327395039610565, strike: -.8005836005322635 },
    { spot: OLD_SPOTS[0], aim: -.6566988284816038, power: .46195385488681495, strike: -.623335880227387 },
  ];
  for (const params of TRAPPED) {
    const plan = planBall(launch(params));
    assert.ok(plan.tRest != null, `${JSON.stringify(params)} never stops`);
    const b = ballOf(plan, plan.tRest);
    assert.ok(seenShare(b, BALL_R, PROPS) >= 2 / 3, `${JSON.stringify(params)} rests behind a prop at (${b.x.toFixed(2)}, ${b.y.toFixed(2)})`);
  }
  // and over seeded random kicks, every one rests or leaves the picture before the simulation runs out
  const { mulberry32 } = await import('../../src/random.js');
  const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
  const r = mulberry32(5);
  for (let i = 0; i < 1500; i++) {
    const params = { spot: spotFrom(r), aim: AIM_RANGE.y0 + r() * (AIM_RANGE.y1 - AIM_RANGE.y0), power: r(), strike: r() * 2 - 1 };
    const plan = planBall(launch(params));
    assert.ok(plan.tRest != null || plan.tGone != null, `#${i} ${JSON.stringify(params)} rolls on to the end`);
  }
});

// wherever a played kick comes to rest, at least half the ball shows: never tucked in against the inside of the low
// front wall, behind a prop, or in a corner
test('over seeded random kicks, every resting ball is at least half in view', async () => {
  const { mulberry32 } = await import('../../src/random.js');
  const { AIM_RANGE } = await import('../../src/freekicks/meters.js');
  let n = 0;
  for (const seed of [11, 12, 13]) {
    const r = mulberry32(seed);
    for (let i = 0; i < 400; i++) {
      const spot = spotFrom(r), aim = AIM_RANGE.y0 + r() * (AIM_RANGE.y1 - AIM_RANGE.y0), power = r(), strike = r() * 2 - 1;
      const plan = planBall(launch({ spot, aim, power, strike }));
      if (plan.tRest == null) continue;
      n++;
      const b = ballOf(plan, plan.tRest), seen = seenShare(b, BALL_R, SOLIDS);
      assert.ok(seen >= .5, `seed ${seed} #${i}: spot ${spotName(spot)}, aim ${aim.toFixed(2)}, power ${power.toFixed(2)}, strike ${strike.toFixed(2)} rests at (${b.x.toFixed(2)}, ${b.y.toFixed(2)}) with ${(seen * 100).toFixed(0)}% in view`);
    }
  }
  assert.ok(n > 600);
});
