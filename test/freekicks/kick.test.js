// Veranda Freekicks' kick physics and scoring, headless. Expectations come from geometry.js, so the scene can move
// things without breaking these.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALL_R, BINS, GOAL, OBSTACLES, SPOTS, WALL } from '../../src/freekicks/geometry.js';
import { BEND, FULL_BEND, SHANK, ballAt, launch, powerForHeight } from '../../src/freekicks/kick.js';
import { score } from '../../src/freekicks/score.js';

const MID = (GOAL.left + GOAL.right) / 2;
const range = (a, b, step) => { const out = []; for (let v = a; v <= b + 1e-9; v += step) out.push(v); return out; };
const binCentre = b => ({ y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2 });
const inBin = (b, at) => at.y >= b.y0 && at.y <= b.y1 && at.z >= b.z0 && at.z <= b.z1;
// aims along the goal's centre and near half as the taker on a spot sees it (from the centre spot, just the centre):
// nothing solid should stand in the way of these
function openAims(spot) {
  const side = Math.sign(SPOTS[spot].y), post = side > 0 ? GOAL.right : GOAL.left;
  return side === 0 ? [MID] : range(0, 1, .1).map(f => MID + (post - MID) * f);
}
// the low things left near the goal wall (geometry.js OBSTACLES): the bike on the street side (y > 0), the scooter on
// the house side. Each stands on the low lines from the widest spot on its side to the near post, and nothing else
const BLOCKERS = ['scooter', 'bike'];
const CENTRAL = [0, 1, 2], WIDEST = [SPOTS.length - 2, SPOTS.length - 1];
const blockerOf = spot => SPOTS[spot].y > 0 ? 'bike' : 'scooter';
const nearPost = spot => SPOTS[spot].y > 0 ? GOAL.right : GOAL.left;
// a low kick: one that meets the wall's plane no higher than this, if nothing stops it (well under the top bins)
const LOW_KICK = .7;
// from this height at the wall up, nothing low stops a straight kick at the goal: still under the top bins' bottom
const CLEAR_FROM = 1.7;
// the aims, from the near post in, along which a widest spot's blocker stops every low kick
const blockedAims = spot => range(0, .5, .1).map(d => nearPost(spot) - Math.sign(SPOTS[spot].y) * d);
// the top bin across the goal from a spot
const farBin = spot => BINS.reduce((a, b) => Math.abs(binCentre(b).y - SPOTS[spot].y) > Math.abs(binCentre(a).y - SPOTS[spot].y) ? b : a);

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

test('a straight centred kick hits the middle of the goal', () => {
  const kick = launch({ spot: 0, aim: MID, power: powerForHeight(GOAL.bar / 2), strike: 0 });
  assert.equal(kick.end.how, 'wall');
  assert.ok(Math.abs(kick.end.at.y - MID) < .01, `y ${kick.end.at.y}`);
  assert.ok(Math.abs(kick.end.at.z - GOAL.bar / 2) < .01, `z ${kick.end.at.z}`);
  assert.equal(kick.bend, 0);
  const s = score(kick);
  assert.ok(s.onTarget && !s.topBins && s.points >= 10 && s.points < 70 && s.bonus === 0, JSON.stringify(s));
});

test('the path starts at the spot, ends where the kick ended, and flies on when gone', () => {
  const kick = launch({ spot: 1, aim: MID, power: .4, strike: .3 });
  const start = ballAt(kick, 0), end = ballAt(kick, kick.t), later = ballAt(kick, kick.t + 1);
  assert.deepEqual(start, { x: SPOTS[1].x, y: SPOTS[1].y, z: BALL_R });
  assert.ok(Math.hypot(end.x - kick.end.at.x, end.y - kick.end.at.y, end.z - kick.end.at.z) < 1e-9);
  assert.deepEqual(later, end);
  const over = launch({ spot: 0, aim: MID, power: 1, strike: 0 });
  assert.ok(ballAt(over, over.t + .2).x < WALL.x, 'a ball over the wall carries on past it');
});

test('left and right strikes bend opposite ways, by the same amount', () => {
  const power = powerForHeight(GOAL.bar / 2);
  const right = launch({ spot: 0, aim: MID, power, strike: .5 }), left = launch({ spot: 0, aim: MID, power, strike: -.5 });
  assert.ok(right.end.at.y > MID + .5, `right strike ends at ${right.end.at.y}`);
  assert.ok(left.end.at.y < MID - .5, `left strike ends at ${left.end.at.y}`);
  assert.ok(Math.abs((right.end.at.y - MID) + (left.end.at.y - MID)) < .01);
  assert.ok(right.bend > 0 && Math.abs(right.bend - left.bend) < 1e-9);
  // further off bends more, and takes a little pace off
  const more = launch({ spot: 0, aim: MID, power, strike: .8 });
  assert.ok(more.end.at.y > right.end.at.y);
  assert.ok(more.t > right.t && right.t > launch({ spot: 0, aim: MID, power, strike: 0 }).t);
});

test('a shank misses, whatever the aim and power', () => {
  for (const spot of SPOTS.keys()) for (const strike of [SHANK + .01, .92, 1, -SHANK - .01, -.92, -1]) {
    for (const aim of range(WALL.y0, WALL.y1, .25)) for (const power of range(0, 1, .05)) {
      const kick = launch({ spot, aim, power, strike });
      assert.ok(kick.shank);
      assert.equal(score(kick).points, 0, `spot ${spot} aim ${aim} power ${power} strike ${strike}: ${kick.end.how}`);
    }
  }
});

test('low power falls short', () => {
  // or, from a widest spot along a line its blocker stands on, the blocker stops it first: never a goal either way
  for (const spot of SPOTS.keys()) for (const aim of openAims(spot)) {
    const kick = launch({ spot, aim, power: 0, strike: 0 });
    assert.equal(score(kick).points, 0);
    if (kick.end.how === 'obstacle' && WIDEST.includes(spot)) { assert.equal(kick.end.obstacle.name, blockerOf(spot), `spot ${spot} aim ${aim}`); continue; }
    assert.equal(kick.end.how, 'short', `spot ${spot} aim ${aim}`);
    assert.ok(kick.end.at.x > WALL.x + BALL_R && Math.abs(kick.end.at.z - BALL_R) < 1e-9);
  }
});

test('full power clears the wall', () => {
  for (const spot of SPOTS.keys()) for (const aim of openAims(spot)) {
    const kick = launch({ spot, aim, power: 1, strike: 0 });
    assert.equal(kick.end.how, 'over', `spot ${spot} aim ${aim}`);
    assert.ok(kick.end.at.z > WALL.h);
    assert.equal(score(kick).points, 0);
  }
});

test('from the three central spots the straight lines to the goal\'s centre and near half are open at every height; from the widest, the centre and far half', () => {
  // (the far half inside its post: a ball centred on the post is half outside it)
  // straight kicks at every height up to the bar
  const heights = range(BALL_R + .1, GOAL.bar - .1, .2);
  const lines = spot => CENTRAL.includes(spot) ? openAims(spot) : range(0, .9, .1).map(f => MID - (nearPost(spot) - MID) * f);
  for (const spot of SPOTS.keys()) for (const aim of lines(spot)) for (const h of heights) {
    const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 });
    assert.equal(kick.end.how, 'wall', `spot ${spot} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: ${kick.end.how} ${kick.end.obstacle?.name ?? ''}`);
    assert.equal(score(kick).onTarget, true);
  }
});

test('the scooter and the bike stop only low kicks from the widest spot on their own side, along its lines to the near post', () => {
  // every straight kick at the goal from every spot, at every height up to the bar: anything low that stops one is
  // the widest spot's own blocker, within 1.3 of its near post, and the kick was low
  const seen = new Set();
  for (const spot of SPOTS.keys()) for (const aim of range(GOAL.left, GOAL.right, .1)) for (const h of range(BALL_R, GOAL.bar, .1)) {
    const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 }), name = kick.end.obstacle?.name;
    if (!BLOCKERS.includes(name)) continue;
    const what = `spot ${spot} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: off the ${name}`;
    assert.ok(WIDEST.includes(spot) && name === blockerOf(spot), what);
    assert.ok(Math.abs(aim - nearPost(spot)) < 1.3, what);
    assert.ok(h < CLEAR_FROM, what);
    seen.add(name);
  }
  assert.deepEqual([...seen].sort(), [...BLOCKERS].sort(), 'each of them stops some low kick');
  // and along those lines it stops every low kick, under-hit ones included, while a kick from CLEAR_FROM up gets past
  for (const spot of WIDEST) for (const aim of blockedAims(spot)) {
    for (const h of range(BALL_R, LOW_KICK, .05)) {
      const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 });
      assert.equal(kick.end.how, 'obstacle', `spot ${spot} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: ${kick.end.how}`);
      assert.equal(kick.end.obstacle.name, blockerOf(spot));
      assert.equal(score(kick).points, 0);
    }
    for (const h of range(CLEAR_FROM, GOAL.bar - .1, .1)) {
      const kick = launch({ spot, aim, power: powerForHeight(h), strike: 0 });
      assert.equal(kick.end.how, 'wall', `spot ${spot} aim ${aim.toFixed(2)} height ${h.toFixed(2)}: ${kick.end.how}`);
    }
  }
  assert.ok(CLEAR_FROM < Math.min(...BINS.map(b => b.z0)), 'a kick high enough to clear them is still under the top bins');
});

test('a properly struck kick at either top bin clears the scooter and the bike, bent or straight, from every spot', () => {
  // every kick with at least the power for a top bin's bottom, aimed anywhere along the wall and struck anywhere
  // short of a shank: none ends on either
  const from = Math.min(...BINS.map(b => powerForHeight(b.z0)));
  for (const spot of SPOTS.keys()) for (const aim of range(WALL.y0, WALL.y1, .2)) for (const strike of range(-.8, .8, .1)) {
    for (const power of range(from, 1, .02)) {
      const kick = launch({ spot, aim, power, strike });
      assert.ok(!BLOCKERS.includes(kick.end.obstacle?.name), `spot ${spot} aim ${aim.toFixed(1)} strike ${strike.toFixed(1)} power ${power.toFixed(2)}: off the ${kick.end.obstacle?.name}`);
    }
  }
});

test('from the widest spots a straight kick goes in the far top bin too: bend is a bonus, not a must', () => {
  for (const spot of WIDEST) {
    const far = farBin(spot), c = binCentre(far);
    for (const dz of [-.3, 0, .3]) {
      const straight = launch({ spot, aim: c.y, power: powerForHeight(c.z + dz), strike: 0 });
      assert.equal(straight.end.how, 'wall', `spot ${spot}: straight kick ended ${straight.end.how}`);
      assert.deepEqual(score(straight), { points: 70, onTarget: true, topBins: true, goal: 70, bonus: 0 });
    }
    // on a fine grid of aims across it and powers for every height in it, straight kicks reach it
    assert.ok(straightIntoBin(spot, far).length > 100, `spot ${spot}: few straight kicks reach the far bin`);
    // and bent in, it scores more
    const bent = findBinKick(spot, far, range(.5, .8, .05).flatMap(s => [s, -s]));
    assert.ok(bent && score(bent).points > 70, `spot ${spot}: no bent kick reached the far bin`);
  }
});

test('from every spot some kick reaches each top bin', () => {
  for (const spot of SPOTS.keys()) for (const [i, b] of BINS.entries()) {
    const kick = findBinKick(spot, b);
    assert.ok(kick, `spot ${spot} cannot reach bin ${i}`);
    const s = score(kick);
    assert.ok(s.topBins && s.goal === 70, JSON.stringify(s));
  }
});

test('a top-bin hit with strong bend scores 100', () => {
  const strong = range(FULL_BEND / BEND, SHANK, .025).flatMap(s => [s, -s]);
  for (const b of BINS) {
    const kick = findBinKick(0, b, strong);
    assert.ok(kick, 'no strongly bent kick reached the bin');
    assert.ok(kick.bend >= FULL_BEND - 1e-9);
    assert.deepEqual(score(kick), { points: 100, onTarget: true, topBins: true, goal: 70, bonus: 30 });
  }
});

test('scores: a miss is 0, a goal is 10 to 70 by the nearer top corner, and the bonus only on target', () => {
  const power = powerForHeight(GOAL.bar / 2);
  // on the wall but outside the posts, even bent hard
  const wide = launch({ spot: 0, aim: GOAL.right + 1 - BEND * .6, power, strike: .6 });
  assert.equal(wide.end.how, 'wall');
  assert.ok(wide.bend > 0);
  assert.deepEqual(score(wide), { points: 0, onTarget: false, topBins: false, goal: 0, bonus: 0 });
  // above the bar
  const high = launch({ spot: 0, aim: MID, power: powerForHeight((GOAL.bar + WALL.h) / 2), strike: 0 });
  assert.equal(high.end.how, 'wall');
  assert.equal(score(high).points, 0);
  // nearer a top corner scores more than the middle; every goal scores 10 to 70, never over 100 with bonus
  const low = score(launch({ spot: 0, aim: MID, power: powerForHeight(BALL_R + .05), strike: 0 }));
  const middle = score(launch({ spot: 0, aim: MID, power, strike: 0 }));
  const corner = score(launch({ spot: 0, aim: GOAL.right - .9, power: powerForHeight(GOAL.bar - .9), strike: 0 }));
  assert.ok(low.onTarget && low.goal >= 10 && low.goal < middle.goal && middle.goal < corner.goal && corner.goal <= 70);
  for (const aim of range(GOAL.left - 1, GOAL.right + 1, .2)) for (const h of range(0, GOAL.bar + .5, .2)) {
    for (const strike of [-.8, -.3, 0, .3, .8]) {
      const s = score(launch({ spot: 0, aim: aim - BEND * strike, power: powerForHeight(h), strike }));
      assert.ok(s.points === 0 || (s.goal >= 10 && s.goal <= 70 && s.bonus <= 30 && s.points <= 100), JSON.stringify(s));
    }
  }
});


test('the charpai and the bucket stop no kick that would have scored', () => {
  const out = ['charpai', 'bucket'], scored = new Map(), key = (s, a, st, p) => `${s} ${a} ${st} ${p}`;
  const sweep = fn => { for (const spot of SPOTS.keys()) for (const aim of range(-5.7, 5.7, .3)) for (const strike of range(-.8, .8, .2)) for (const power of range(0, .65, .05)) fn(spot, aim, strike, power); };
  const kept = OBSTACLES.filter(o => out.includes(o.name));
  assert.equal(kept.length, 2);
  for (const o of kept) OBSTACLES.splice(OBSTACLES.indexOf(o), 1);
  try { sweep((s, a, st, p) => { if (score(launch({ spot: s, aim: a, power: p, strike: st })).onTarget) scored.set(key(s, a, st, p), true); }); }
  finally { OBSTACLES.push(...kept); }
  assert.ok(scored.size > 1000);
  sweep((s, a, st, p) => {
    if (!scored.has(key(s, a, st, p))) return;
    const k = launch({ spot: s, aim: a, power: p, strike: st });
    assert.ok(!out.includes(k.end.obstacle?.name), `spot ${s} aim ${a.toFixed(1)} strike ${st.toFixed(1)} power ${p.toFixed(2)}: off the ${k.end.obstacle?.name}`);
  });
});
