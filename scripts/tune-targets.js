// Plays whole matches headless with bots, to tune each location's chase targets (run with `npm run tune`).
// The game runs in Node on the stand-ins in engine-node.js, as `npm run art` does.
//
// The bots read the field and the ball: before they play, each one learns, for every field placing at the location
// and level, how many runs and how many outs each of the 8 directions brings with each shot type, played with its own
// timing, for each kind of ball the landing ring shows (its line, and which way it will move). In a match it plays the
// shot that does best for the placing set and the ball coming, weighing a wicket by what it still has to do: early on
// a wicket costs a lot and it keeps the ball down, near the end it swings. Three bots differ only in timing (the
// press, measured from the moment the ball is in the ideal spot, is spread evenly over):
//   sharp:   halfway between the bowler's 'perfect' and 'good' windows
//   average: his 'good' window
//   loose:   halfway between his 'good' and 'mistimed' windows
// The same bots play in every location, so a location's targets can be set to give each bot the same chance there
// as in the Compound.
//
//   node scripts/tune-targets.js                    the win-rate table, every location in LOCATIONS, at its targets
//   node scripts/tune-targets.js --loc park,backyard   the table for only these locations (the Compound always comes
//                                                    first, as the one the others are tuned against)
//   node scripts/tune-targets.js --curve park 1     a bot's win rate against fixed targets (for tuning a range)
//   --matches N (default 2000), --jobs N (parallel processes, default the CPU count less 2)
// A location with no match of its own (fields, target and rules null) plays the Compound's, in its own scene.
import { fork } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

export const SKILLS = { sharp: w => (w[0] + w[1]) / 2, average: w => w[1], loose: w => (w[1] + w[2]) / 2 };
const STEP = 1 / 120;

// a small seeded generator apart from the game's, for the bots' presses
function presses(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// one job, in a child process: { loc, stars, skill, targets: [T] (fixed) or null (the level's range), matches, seed }
async function job({ loc, stars, skill, targets, matches, seed }) {
  await import('./engine-node.js');
  const root = new URL('../src/', import.meta.url);
  await import(new URL('game.js', root));
  const c = window.__cricket, G = c.G;
  const { reseed } = await import(new URL('game/rng.js', root));
  const { bowl, swingAt } = await import(new URL('game/delivery.js', root));
  const { update } = await import(new URL('game/update.js', root));
  const { newMatch, placings, setField, nextField } = await import(new URL('game/match.js', root));
  const { BOWLERS, DIRS, SHOT_TYPES, OVERS, WICKETS } = await import(new URL('game/constants.js', root));
  c.freeze(); c.chooseTeam('ind'); c.setTeams('ind', 'eng');
  c.setLocation(loc); c.setDifficulty(stars);
  const spread = SKILLS[skill], press = presses(seed * 31 + 7);
  // play the ball in flight: press at its ideal moment plus the bot's error, then let it play out
  function play(dir, shot) {
    const d = G.del, w = BOWLERS[d.type].window, at = d.tContact + (press() * 2 - 1) * spread(w);
    while (G.time < at - 1e-9) update(Math.min(STEP, at - G.time));
    swingAt(dir, G.time, shot);
    for (let n = 0; G.del.stage !== 'done' && n < 4000; n++) update(STEP);
    return G.last;
  }
  // a fresh ball to the fielders set on their spots (opts as bowl()'s, to learn from a given kind of ball)
  function ready(field, opts) {
    G.del = { stage: 'wait', timer: 0 }; G.ball = null; G.batter.swing = null; G.stumps.down = false; G.phase = 'idle';
    setField(field, true);
    return bowl(opts);
  }
  // what the landing ring tells the batter about a ball: its line, and which way it will move off the pitch
  const LINE_NAMES = ['stumps', 'off', 'leg'], MOVES = ['none', 'in', 'away'];
  const kindOf = d => d.line + ' ' + (d.move === 'none' || !d.amount ? 'none' : d.move);
  // learn: runs and outs per ball for each placing, kind of ball, direction and shot type
  const LEARN = 24, table = {};
  reseed(seed); newMatch(); G.match = null;
  let k = 0;
  for (const field of placings().FIELD_NAMES) for (const line of LINE_NAMES) for (const move of MOVES) {
    table[field + ' ' + line + ' ' + move] = DIRS.map((_, dir) => Object.fromEntries(SHOT_TYPES.map(shot => {
      let runs = 0, outs = 0;
      for (let i = 0; i < LEARN; i++) {
        reseed(seed + 100000 + k++);
        // (a spinner always turns it: a ball that holds its line comes from the fast bowler)
        ready(field, { line, move, ...move === 'none' ? { type: 'fast' } : {} });
        const o = play(dir, shot); runs += o.runs; outs += o.out ? 1 : 0;
      }
      return [shot, { rpb: runs / LEARN, out: outs / LEARN }];
    })));
  }
  // the shot for the placing set and the ball coming, with a wicket worth the runs the bot would expect from its share
  // of the balls left
  function choose(field, d, m) {
    const left = OVERS * 6 - m.balls, wkts = WICKETS - m.wkts, worth = left * 2.2 / wkts;
    let best = null, score = -Infinity;
    table[field + ' ' + kindOf(d)].forEach((row, dir) => SHOT_TYPES.forEach(shot => {
      const s = row[shot].rpb - worth * row[shot].out;
      if (s > score) { score = s; best = [dir, shot]; }
    }));
    return best;
  }
  const out = {};
  for (const T of targets || [null]) {
    let won = 0, tied = 0, balls = 0, timeouts = G.timeouts;
    for (let i = 0; i < matches; i++) {
      reseed(seed + i * 977 + (T || 0) * 7919);
      newMatch(T || undefined);
      const m = G.match;
      while (!m.result) {
        const d = ready(nextField());
        const [dir, shot] = choose(G.field, d, m);
        play(dir, shot);
        balls++;
      }
      if (m.result === 'win') won++;
      if (m.result === 'tie') tied++;
    }
    out[T || 'range'] = { win: won / matches, tie: tied / matches, balls, timeouts: G.timeouts - timeouts };
  }
  return out;
}

// run jobs over a pool of child processes
function pool(jobs, n) {
  const results = new Array(jobs.length);
  let next = 0;
  return new Promise((resolve, reject) => {
    let running = 0;
    const start = () => {
      if (next >= jobs.length) { if (!running) resolve(results); return; }
      const i = next++, child = fork(fileURLToPath(import.meta.url), ['--job'], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
      running++;
      child.on('message', r => { results[i] = r; });
      child.on('exit', code => { running--; if (code) reject(new Error('job ' + JSON.stringify(jobs[i]) + ' failed')); else start(); });
      child.send(jobs[i]);
    };
    for (let k = 0; k < n; k++) start();
  });
}

if (process.argv[2] === '--job') {
  process.once('message', async spec => { process.send(await job(spec)); process.exit(0); });
} else {
  const args = process.argv.slice(2), opt = (name, dflt) => { const i = args.indexOf(name); return i < 0 ? dflt : args[i + 1]; };
  const matches = +opt('--matches', 2000), jobs = +opt('--jobs', Math.max(1, availableParallelism() - 2));
  const curve = args.indexOf('--curve');
  if (curve >= 0) {
    const loc = args[curve + 1], stars = +args[curve + 2], targets = [];
    for (let T = +opt('--from', 40); T <= +opt('--to', 160); T += +opt('--by', 10)) targets.push(T);
    // (a job learns the field once and plays a few targets, so the learning is not repeated for every one)
    const chunks = [];
    for (let i = 0; i < targets.length; i += 4) chunks.push(targets.slice(i, i + 4));
    const specs = Object.keys(SKILLS).flatMap(skill => chunks.map(ts => ({ loc, stars, skill, targets: ts, matches, seed: 1 })));
    const res = await pool(specs, jobs), win = {};
    specs.forEach((s, i) => { for (const T of s.targets) (win[s.skill] ||= {})[T] = res[i][T].win; });
    console.log(JSON.stringify(win));
  } else {
    await import('./engine-node.js');
    const { LOCATIONS } = await import(new URL('../src/game/location.js', import.meta.url));
    const asked = opt('--loc', null)?.split(',') ?? Object.keys(LOCATIONS);
    for (const id of asked) if (!LOCATIONS[id]) throw new Error('no location ' + id + ' (' + Object.keys(LOCATIONS).join(', ') + ')');
    const locs = ['compound', ...asked.filter(id => id !== 'compound')];
    const specs = [];
    for (const loc of locs) for (const stars of [1, 2, 3, 4, 5]) for (const skill of Object.keys(SKILLS)) specs.push({ loc, stars, skill, targets: null, matches, seed: 1 });
    const res = await pool(specs, jobs), pct = v => (100 * v).toFixed(1).padStart(5);
    const col = loc => LOCATIONS[loc].name.padStart(9);
    console.log('stars  bot     ' + locs.map(col).join('') + '   (win %, ' + matches + ' matches each; timeouts)');
    for (const stars of [1, 2, 3, 4, 5]) for (const skill of Object.keys(SKILLS)) {
      const r = loc => res[specs.findIndex(s => s.loc === loc && s.stars === stars && s.skill === skill)].range;
      console.log(`${stars}★     ${skill.padEnd(8)}` + locs.map(loc => pct(r(loc).win).padStart(9)).join('') + '   (' + locs.map(loc => r(loc).timeouts).join(', ') + ')');
    }
  }
}
