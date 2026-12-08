// Veranda Freekicks' kick physics and scoring, headless. Expectations come from geometry.js, so the scene can move
// things without breaking these. Every kick starts from a random spot in KICK_AREA, so the rules are checked from
// all over it: a grid with its corners and edges, and seeded random spots (spots.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_R, BINS, GOAL, HOME, KICK_AREA, OBSTACLES, WALL } from '../../src/freekicks/geometry.js';
import { BEND, FULL_BEND, SHANK, ballAt, launch, powerForHeight } from '../../src/freekicks/kick.js';
import { score } from '../../src/freekicks/score.js';
import { AREA, areaGrid, CORNERS, FEW, HOUSE_CORNER, randomSpots, STREET_CORNER, where } from './spots.js';

const MID = (GOAL.left + GOAL.right) / 2;
const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-9; v += step) out.push(v); return out; };
const binCentre = b => ({ y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 });
const inBin = (b, at) => at.y >= b.y0 && at.y <= b.y1 && at.z >= b.z0 && at.z <= b.z1;
// spots this near the middle (|y|) have every straight line at the goal open, at every height
const CENTRAL_Y = 1.4;
const central = spot => Math.abs(spot.y) <= CENTRAL_Y;
const side = spot => Math.sign(spot.y);
// aims along the goal's centre and near half as the taker on a spot sees it (from a spot dead centre, just the
// centre): from the central band nothing solid stands in the way of these
function openAims(spot) {
  const post = side(spot) > 0 ? GOAL.right : GOAL.left;
  return side(spot) === 0 ? [MID] : range(0, 1, .1).map(f => MID + (post - MID) * f);
}
// the low things left near the goal wall (geometry.js OBSTACLES): the bike on the street side (y > 0), the scooter on
// the house side. Each stands on the low lines from the wider spots on its side to the near post, and nothing else
const BLOCKERS = ['scooter', 'bike'];
const blockerOf = spot => spot.y > 0 ? 'bike' : 'scooter';
const nearPost = spot => spot.y > 0 ? GOAL.right : GOAL.left;
// a low kick: one that meets the wall's plane no higher than this, if nothing stops it (well under the top bins)
const LOW_KICK = .7;
// from this height at the wall up, nothing low stops a straight kick at the goal: still under the top bins' bottom
const CLEAR_FROM = 1.7;
// the aims, from the near post in, along which a widest corner's blocker stops every low kick
const blockedAims = spot => range(0, .5, .1).map(d => nearPost(spot) - side(spot) * d);
// the top bin across the goal from a spot
const farBin = spot => BINS.reduce((a, b) => Math.abs(binCentre(b).y - spot.y) > Math.abs(binCentre(a).y - spot.y) ? b : a);
// the spots out wide, beyond the central band: a grid and random ones on each side
const WIDE = [...areaGrid(4, 13), ...randomSpots(12, 9)].filter(p => !central(p));

// the first kick from a spot that ends in bin b, searching aim and strike (and a spread of powers around its height)
function findBinKick(spot, b, strikes = range(-SHANK, SHANK, .05)) {
  const c = binCentre(b), half = (b.z1 - b.z0) / 2;
  for (const strike of strikes) for (const aim of range(WALL.y0, WALL.y1, .1)) {
    for (const dz of [0, -half / 2, half / 2]) {
      const kick = launch({ spot, aim, power: powerForHeight(c.z + dz), strike });
      if (kick.end.how === 'wall' && inBin(b, kick.end.at)) return kick;
    }
  }
  return null;
}

// every straight kick from a spot, on a fine grid (aim step .02, power step .005), that ends in bin b
function straightIntoBin(spot, b) {
  const out = [], p0 = powerForHeight(b.z0) - .02, p1 = powerForHeight(b.z1) + .02;
  for (const aim of range(b.y0 - 1, b.y1 + 1, .02)) for (const power of range(p0, p1, .005)) {
    const kick = launch({ spot, aim, power, strike: 0 });
    if (kick.end.how === 'wall' && inBin(b, kick.end.at)) out.push(`aim ${aim.toFixed(2)} power ${power.toFixed(3)}`);
  }
  return out;
}

test('the kick area is about the five old spots\' box: 10.9 to 12.3 from the wall, at most 25 degrees off the goal\'s middle', () => {
  const d0 = KICK_AREA.x0 - WALL.x, d1 = KICK_AREA.x1 - WALL.x;
  assert.ok(d0 > 10.8 && d1 < 12.4, `${d0.toFixed(2)} to ${d1.toFixed(2)}`);
  for (const p of CORNERS) assert.ok(Math.atan2(Math.abs(p.y), p.x - WALL.x) * 180 / Math.PI < 25.1, where(p));
});

test('a straight centred kick hits the middle of the goal', () => {
  const kick = launch({ spot: HOME, aim: MID, power: powerForHeight(GOAL.bar / 2), strike: 0 });
  assert.equal(kick.end.how, 'wall');
  assert.ok(Math.abs(kick.end.at.y - MID) < .01, `y ${kick.end.at.y}`);
  assert.ok(Math.abs(kick.end.at.z - GOAL.bar / 2) < .01, `z ${kick.end.at.z}`);
  assert.equal(kick.bend, 0);
  const s = score(kick);
  assert.ok(s.onTarget && !s.topBins && s.points >= 10 && s.points < 70 && s.bonus === 0, JSON.stringify(s));
});

test('the path starts at the spot, ends where the kick ended, and flies on when gone', () => {
  const spot = { x: 4.3, y: 1.01 }, kick = launch({ spot, aim: MID, power: .4, strike: .3 });
  const start = ballAt(kick, 0), end = ballAt(kick, kick.t), later = ballAt(kick, kick.t + 1);
  assert.deepEqual(start, { x: spot.x, y: spot.y, z: BALL_R });
  assert.ok(Math.hypot(end.x - kick.end.at.x, end.y - kick.end.at.y, end.z - kick.end.at.z) < 1e-9);
  assert.deepEqual(later, end);
  const over = launch({ spot: HOME, aim: MID, power: 1, strike: 0 });
  assert.ok(ballAt(over, over.t + .2).x < WALL.x, 'a ball over the wall carries on past it');
});

test('left and right strikes bend opposite ways, by the same amount', () => {
  const power = powerForHeight(GOAL.bar / 2);
  const right = launch({ spot: HOME, aim: MID, power, strike: .5 }), left = launch({ spot: HOME, aim: MID, power, strike: -.5 });
  assert.ok(right.end.at.y > MID + .5, `right strike ends at ${right.end.at.y}`);
  assert.ok(left.end.at.y < MID - .5, `left strike ends at ${left.end.at.y}`);
  assert.ok(Math.abs((right.end.at.y - MID) + (left.end.at.y - MID)) < .01);
  assert.ok(right.bend > 0 && Math.abs(right.bend - left.bend) < 1e-9);
  // further off bends more, and takes a little pace off
  const more = launch({ spot: HOME, aim: MID, power, strike: .8 });
  assert.ok(more.end.at.y > right.end.at.y);
  assert.ok(more.t > right.t && right.t > launch({ spot: HOME, aim: MID, power, strike: 0 }).t);
});

test('a shank misses, whatever the aim and power, from anywhere in the area', () => {
  for (const spot of AREA) for (const strike of [SHANK + .01, .92, 1, -SHANK - .01, -.92, -1]) {
    for (const aim of range(WALL.y0, WALL.y1, .25)) for (const power of range(0, 1, .05)) {
      const kick = launch({ spot, aim, power, strike });
      assert.ok(kick.shank);
      assert.equal(score(kick).points, 0, `spot ${where(spot)} aim ${aim} power ${power} strike ${strike}: ${kick.end.how}`);
    }
  }
});

test('low power falls short', () => {
  // or, from out wide along a line its own side's blocker stands on, the blocker stops it first: never a goal
  for (const spot of AREA) for (const aim of openAims(spot)) {
    const kick = launch({ spot, aim, power: 0, strike: 0 }), at = `spot ${where(spot)} aim ${aim.toFixed(2)}`;
    assert.equal(score(kick).points, 0);
    if (kick.end.how === 'obstacle' && !central(spot)) { assert.equal(kick.end.obstacle.name, blockerOf(spot), at); continue; }
    assert.equal(kick.end.how, 'short', at);
    assert.ok(kick.end.at.x > WALL.x + BALL_R && Math.abs(kick.end.at.z - BALL_R) < 1e-9);
  }
});

test('full power clears the wall', () => {
  for (const spot of AREA) for (const aim of openAims(spot)) {
    const kick = launch({ spot, aim, power: 1, strike: 0 });
    assert.equal(kick.end.how, 'over', `spot ${where(spot)} aim ${aim}`);
    assert.ok(kick.end.at.z > WALL.h);
    assert.equal(score(kick).points, 0);
  }
});

test('from the middle of the area every straight line at the goal is open at every height; from anywhere, the centre and far half', () => {
  // (the far half inside its post: a ball centred on the post is half outside it)
  const heights = range(BALL_R + .1, GOAL.bar - .1, .2);
  const farHalf = spot => range(0, .9, .1).map(f => MID - (nearPost(spot) - MID) * f);
  const lines = spot => central(spot) ? range(GOAL.left + .1, GOAL.right - .1, .2) : farHalf(spot);
  for (const spot of [...AREA, ...areaGrid(2, 5).map(p => ({ x: p.x, y: p.y * CENTRAL_Y / 5.1 }))]) for (const aim of lines(spot)) for (const h of heights) {
    const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 });
    assert.equal(kick.end.how, 'wall', `spot ${where(spot)} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: ${kick.end.how} ${kick.end.obstacle?.name ?? ''}`);
    assert.equal(score(kick).onTarget, true);
  }
});

test('the scooter and the bike stop only low kicks from out wide on their own side, along its lines to the near post', () => {
  // every straight kick at the goal from all over the area, at every height up to the bar: anything low that stops
  // one is the blocker on the spot's own side, the spot is out of the central band, the line is within 1.4 of its
  // near post, and the kick was low
  const seen = new Set();
  for (const spot of [...AREA, ...WIDE]) for (const aim of range(GOAL.left, GOAL.right, .1)) for (const h of range(BALL_R, GOAL.bar, .1)) {
    const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 }), name = kick.end.obstacle?.name;
    if (!BLOCKERS.includes(name)) continue;
    const what = `spot ${where(spot)} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: off the ${name}`;
    assert.ok(!central(spot) && name === blockerOf(spot), what);
    assert.ok(Math.abs(aim - nearPost(spot)) < 1.4, what);
    assert.ok(h < CLEAR_FROM, what);
    seen.add(name);
  }
  assert.deepEqual([...seen].sort(), [...BLOCKERS].sort(), 'each of them stops some low kick');
  // and from the widest corners, along those lines it stops every low kick, under-hit ones included, while a kick
  // from CLEAR_FROM up gets past
  for (const spot of [HOUSE_CORNER, STREET_CORNER]) for (const aim of blockedAims(spot)) {
    for (const h of range(BALL_R, LOW_KICK, .05)) {
      const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 });
      assert.equal(kick.end.how, 'obstacle', `spot ${where(spot)} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: ${kick.end.how}`);
      assert.equal(kick.end.obstacle.name, blockerOf(spot));
      assert.equal(score(kick).points, 0);
    }
    for (const h of range(CLEAR_FROM, GOAL.bar - .1, .1)) {
      const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 });
      assert.equal(kick.end.how, 'wall', `spot ${where(spot)} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: ${kick.end.how}`);
    }
  }
  assert.ok(CLEAR_FROM < Math.min(...BINS.map(b => b.z0)), 'a kick high enough to clear them is still under the top bins');
});

test('a properly struck kick at either top bin clears the scooter and the bike, bent or straight, from anywhere in the area', () => {
  // every kick with at least the power for a top bin's bottom, aimed anywhere along the wall and struck anywhere
  // short of a shank, from a grid over the area and seeded random spots in it: none ends on either
  const from = Math.min(...BINS.map(b => powerForHeight(b.z0)));
  for (const spot of [...areaGrid(3, 7), ...randomSpots(12, 31)]) for (const aim of range(WALL.y0, WALL.y1, .2)) for (const strike of range(-.8, .8, .1)) {
    for (const power of range(from, 1, .02)) {
      const kick = launch({ spot, aim, power, strike });
      assert.ok(!BLOCKERS.includes(kick.end.obstacle?.name), `spot ${where(spot)} aim ${aim.toFixed(1)} strike ${strike.toFixed(1)} power ${power.toFixed(2)}: off the ${kick.end.obstacle?.name}`);
    }
  }
});

test('from out wide a straight kick goes in the far top bin too: bend is a bonus, not a must', () => {
  for (const spot of [...CORNERS, ...randomSpots(4, 5).filter(p => !central(p))]) {
    const far = farBin(spot), c = binCentre(far);
    for (const dz of [-.3, 0, .3]) {
      const straight = launch({ spot, aim: c.y, power: powerForHeight(c.z + dz), strike: 0 });
      assert.equal(straight.end.how, 'wall', `spot ${where(spot)}: straight kick ended ${straight.end.how}`);
      assert.deepEqual(score(straight), { points: 70, onTarget: true, topBins: true, goal: 70, bonus: 0 });
    }
    // on a fine grid of aims across it and powers for every height in it, straight kicks reach it
    assert.ok(straightIntoBin(spot, far).length > 100, `spot ${where(spot)}: few straight kicks reach the far bin`);
    // and bent in, it scores more
    const bent = findBinKick(spot, far, range(.5, .8, .05).flatMap(s => [s, -s]));
    assert.ok(bent && score(bent).points > 70, `spot ${where(spot)}: no bent kick reached the far bin`);
  }
});

test('from anywhere in the area some kick reaches each top bin, straight, and bent in for 100', () => {
  const strong = range(FULL_BEND / BEND, SHANK, .025).flatMap(s => [s, -s]);
  for (const spot of AREA) for (const [i, b] of BINS.entries()) {
    const kick = findBinKick(spot, b, [0]);
    assert.ok(kick, `spot ${where(spot)} cannot reach bin ${i} straight`);
    const s = score(kick);
    assert.ok(s.topBins && s.goal === 70, JSON.stringify(s));
    const bent = findBinKick(spot, b, strong);
    assert.ok(bent, `spot ${where(spot)}: no strongly bent kick reached bin ${i}`);
    assert.deepEqual(score(bent), { points: 100, onTarget: true, topBins: true, goal: 70, bonus: 30 }, `spot ${where(spot)} bin ${i}`);
  }
});

test('a top-bin hit with strong bend scores 100', () => {
  const strong = range(FULL_BEND / BEND, SHANK, .025).flatMap(s => [s, -s]);
  for (const b of BINS) {
    const kick = findBinKick(HOME, b, strong);
    assert.ok(kick, 'no strongly bent kick reached the bin');
    assert.ok(kick.bend >= FULL_BEND - 1e-9);
    assert.deepEqual(score(kick), { points: 100, onTarget: true, topBins: true, goal: 70, bonus: 30 });
  }
});

test('scores: a miss is 0, a goal is 10 to 70 by the nearer top corner, and the bonus only on target', () => {
  const power = powerForHeight(GOAL.bar / 2);
  // on the wall but outside the posts, even bent hard
  const wide = launch({ spot: HOME, aim: GOAL.right + 1 - BEND * .6, power, strike: .6 });
  assert.equal(wide.end.how, 'wall');
  assert.ok(wide.bend > 0);
  assert.deepEqual(score(wide), { points: 0, onTarget: false, topBins: false, goal: 0, bonus: 0 });
  // above the bar
  const high = launch({ spot: HOME, aim: MID, power: powerForHeight((GOAL.bar + WALL.h) / 2), strike: 0 });
  assert.equal(high.end.how, 'wall');
  assert.equal(score(high).points, 0);
  // nearer a top corner scores more than the middle; every goal scores 10 to 70, never over 100 with bonus
  const low = score(launch({ spot: HOME, aim: MID, power: powerForHeight(BALL_R + .05), strike: 0 }));
  const middle = score(launch({ spot: HOME, aim: MID, power, strike: 0 }));
  const corner = score(launch({ spot: HOME, aim: GOAL.right - .9, power: powerForHeight(GOAL.bar - .9), strike: 0 }));
  assert.ok(low.onTarget && low.goal >= 10 && low.goal < middle.goal && middle.goal < corner.goal && corner.goal <= 70);
  for (const aim of range(GOAL.left - 1, GOAL.right + 1, .2)) for (const h of range(0, GOAL.bar + .5, .2)) {
    for (const strike of [-.8, -.3, 0, .3, .8]) {
      const s = score(launch({ spot: HOME, aim: aim - BEND * strike, power: powerForHeight(h), strike }));
      assert.ok(s.points === 0 || (s.goal >= 10 && s.goal <= 70 && s.bonus <= 30 && s.points <= 100), JSON.stringify(s));
    }
  }
});


test('the charpai and the bucket stop no kick that would have scored', () => {
  const out = ['charpai', 'bucket'], scored = new Map(), key = (s, a, st, p) => `${where(s)} ${a} ${st} ${p}`;
  const sweep = fn => { for (const spot of AREA) for (const aim of range(-5.7, 5.7, .3)) for (const strike of range(-.8, .8, .2)) for (const power of range(0, .65, .05)) fn(spot, aim, strike, power); };
  const kept = OBSTACLES.filter(o => out.includes(o.name));
  assert.equal(kept.length, 2);
  for (const o of kept) OBSTACLES.splice(OBSTACLES.indexOf(o), 1);
  try { sweep((s, a, st, p) => { if (score(launch({ spot: s, aim: a, power: p, strike: st })).onTarget) scored.set(key(s, a, st, p), true); }); }
  finally { OBSTACLES.push(...kept); }
  assert.ok(scored.size > 1000);
  sweep((s, a, st, p) => {
    if (!scored.has(key(s, a, st, p))) return;
    const k = launch({ spot: s, aim: a, power: p, strike: st });
    assert.ok(!out.includes(k.end.obstacle?.name), `spot ${where(s)} aim ${a.toFixed(1)} strike ${st.toFixed(1)} power ${p.toFixed(2)}: off the ${k.end.obstacle?.name}`);
  });
});
