// Where each of the 8 aims sends the ball, and how hard a drive comes off the bat, at the location in play.
/* A location may carry shots: { fan, drive } (see ./location.js); without it every aim plays as constants.js has it.
   - fan: for each aim (an index into DIRS), its angle in degrees from straight down the lane (STRAIGHT, 0) round to
     straight behind (180). The aim keeps its side (DIR_WORLD's sign of y), so a fan of [45, 90, 135, 180, 135, 90, 45,
     0] is the usual compass. A narrow ground squeezes the aims in towards straight, so more of them go down it.
   - drive: how much harder a connecting drive (STRAIGHT and the aim either side of it) leaves the bat: a factor on
     its speed, ground or air, perfect or good (a mistimed shot is weak whatever it was meant to be).
   The same 8 aims are pressed (keys, mouse, touch); only where they send the ball changes. The swing, the dotted aim
   line and the bots (scripts/tune-targets.js plays through swingAt) all read it here. */
import { project } from '../engine.js';
import { DIR_WORLD, STRAIGHT } from './constants.js';
import { location } from './location.js';
import { scene } from './scene.js';

// the straight drive and the drive either side of it
export const DRIVES = [(STRAIGHT + 7) % 8, STRAIGHT, (STRAIGHT + 1) % 8];

// the way aim k sends the ball, as a flat world (x, y) direction (not of unit length when there is no fan: DIR_WORLD's)
export function shotWorld(k) {
  const fan = location().shots && location().shots.fan;
  if (!fan) return DIR_WORLD[k];
  const a = fan[k] * Math.PI / 180, w = DIR_WORLD[STRAIGHT];
  return [w[0] * Math.cos(a), Math.sign(DIR_WORLD[k][1]) * Math.sin(a)];
}
// the factor on a connecting shot's speed for aim k at grade (0 perfect, 1 good)
export function shotPace(k, grade) {
  const drive = location().shots && location().shots.drive;
  return drive && grade < 2 && DRIVES.includes(k) ? drive : 1;
}

/* Aiming on screen. The dotted aim line points aim k along aimSpoke(k), and the mouse and a tap pick the aim whose
   spoke they point along (aimFromScreen). Without a fan that is the screen's compass: N up is world (-1, -1), and the
   pointer snaps to the nearest of 8 even spokes. With one, each spoke follows the ball's real way across the ground,
   projected, and each aim owns the screen sector halfway to the spokes either side of it. The front three are fiddly
   that way (the Garden's drives are only 6 to 8 degrees off straight on screen), so straight and then each drive is
   widened towards FRONT_MIN of screen, taken from the gaps beside them; but no edge comes within SPOKE_GAP of a spoke,
   so pointing along any aim's line (straight down the lawn, at either far corner) always picks that aim */
const FRONT_MIN = 20 * Math.PI / 180, SPOKE_GAP = 2 * Math.PI / 180;
const fanned = () => !!(location().shots && location().shots.fan);
// the screen way (a unit sx, sy) aim k points from the batter
export function aimSpoke(k) {
  if (!fanned()) return [Math.sin(k * Math.PI / 4), -Math.cos(k * Math.PI / 4)];
  const w = shotWorld(k), b = scene().spots.batter, c = project(b.x, b.y, 1.05), q = project(b.x + w[0], b.y + w[1], 1.05);
  const l = Math.hypot(q.sx - c.sx, q.sy - c.sy);
  return [(q.sx - c.sx) / l, (q.sy - c.sy) / l];
}
// a screen way's bearing (clockwise from up), and an angle brought into (-PI, PI]
const bearing = (sx, sy) => Math.atan2(sx, -sy), wrap = a => a - 2 * Math.PI * Math.ceil((a - Math.PI) / (2 * Math.PI));
// each aim's screen sector, as bearings measured from straight's spoke: [{ k, lo, hi }] in bearing order, lo < hi
export function aimSectors() {
  const s0 = bearing(...aimSpoke(STRAIGHT));
  const spokes = [...Array(8).keys()].map(k => ({ k, a: wrap(bearing(...aimSpoke(k)) - s0) })).sort((p, q) => p.a - q.a);
  const at = j => spokes[(j + 8) % 8].a + (j < 0 ? -2 * Math.PI : j > 7 ? 2 * Math.PI : 0);
  // the edge after spoke j, halfway to the next one round (the last wraps past behind to the first)
  const edge = spokes.map((p, j) => (at(j) + at(j + 1)) / 2);
  // move edge j towards v, but keep it SPOKE_GAP clear of the spokes either side (or halfway, if they are closer)
  const keep = (j, v) => {
    const lo = at(j) + SPOKE_GAP, hi = at(j + 1) - SPOKE_GAP;
    edge[j] = lo < hi ? Math.min(Math.max(v, lo), hi) : edge[j];
  };
  // straight is at 0, so with 8 spokes it sits well inside the list (the wrap is behind, at 180)
  const i = spokes.findIndex(p => p.k === STRAIGHT);
  if (i >= 2 && i <= 5) {
    keep(i - 1, Math.min(edge[i - 1], -FRONT_MIN / 2));
    keep(i, Math.max(edge[i], FRONT_MIN / 2));
    keep(i - 2, Math.min(edge[i - 2], edge[i - 1] - FRONT_MIN));
    keep(i + 1, Math.max(edge[i + 1], edge[i] + FRONT_MIN));
  }
  return spokes.map((p, j) => ({ k: p.k, lo: j ? edge[j - 1] : edge[7] - 2 * Math.PI, hi: edge[j] }));
}
// the aim a pointer at screen offset (dx, dy) from the batter picks
export function aimFromScreen(dx, dy) {
  if (!fanned()) return (Math.round(bearing(dx, dy) / (Math.PI / 4)) + 8) % 8;
  const t = wrap(bearing(dx, dy) - bearing(...aimSpoke(STRAIGHT)));
  const turn = 2 * Math.PI;
  for (const s of aimSectors()) if (((t - s.lo) % turn + turn) % turn < s.hi - s.lo) return s.k;
  return STRAIGHT;
}
