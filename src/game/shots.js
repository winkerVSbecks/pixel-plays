// Where each of the 8 aims sends the ball, and how hard a drive comes off the bat, at the location in play.
/* A location may carry shots: { fan, drive } (see ./location.js); without it every aim plays as constants.js has it.
   - fan: for each aim (an index into DIRS), its angle in degrees from straight down the lane (STRAIGHT, 0) round to
     straight behind (180). The aim keeps its side (DIR_WORLD's sign of y), so a fan of [45, 90, 135, 180, 135, 90, 45,
     0] is the usual compass. A narrow ground squeezes the aims in towards straight, so more of them go down it.
   - drive: how much harder a connecting drive (STRAIGHT and the aim either side of it) leaves the bat: a factor on
     its speed, ground or air, perfect or good (a mistimed shot is weak whatever it was meant to be).
   The same 8 aims are pressed (keys, mouse, touch); only where they send the ball changes. The swing, the dotted aim
   line and the bots (scripts/tune-targets.js plays through swingAt) all read it here. */
import { DIR_WORLD, STRAIGHT } from './constants.js';
import { location } from './location.js';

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
