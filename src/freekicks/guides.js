// The on-canvas guides for the player's turn (turn.js), drawn over the finished frame in screen pixels, in
// cricket's signal style (yellow on an ink outline, so they read on any surface):
//   aim     a marker on the boundary wall above the goal, and a dotted line on the floor from the ball to the foot of
//           the wall below it
//   power   a bar beside the taker that fills and empties, the goal's band on it pale and the top-bin band (the
//           sweet zone) yellow; on the wall, a ring where this power would put the ball
//   strike  a large ball with a marker sweeping across it: the straight middle, the curl zones either side with an
//           arrow for the way each bends the ball, the shank zones at the edges; the ring on the wall moves with
//           the bend
import { bakedZ, clamp, ground, groundZ, H, INK, PAPER, pix, project, rgb, SIGNAL, STILL, W, zb } from '../engine.js';
import { BALL_R, SPOTS, WALL } from './geometry.js';
import { CURL_FROM, landingOf, POWER_MARKS, POWER_SWEET } from './meters.js';
import { SHANK } from './kick.js';
import { meterOf, stageOf } from './turn.js';
import { stanceAt } from './walker.js';

// the aim marker's height on the wall: above the crossbar and the top bins, below the coping
export const MARK_Z = 4.95;
const PALE = rgb(255, 246, 196), RED = rgb(214, 74, 52), RED_PALE = rgb(246, 196, 184), GREY = rgb(214, 210, 200);
const FILL = rgb(236, 128, 44), CURL = rgb(255, 230, 128);

const put = (x, y, c) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < W && y < H) pix[y * W + x] = c;
};
const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); };
// a pixel on the floor only where the floor itself shows: nothing baked in front of it (the scooter, the tulsi stand,
// a wall) and nothing drawn over it this frame (the taker, the ball)
function onFloor(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  if (ground[i] === 1 && bakedZ[i] === groundZ[i] && zb[i] === bakedZ[i]) pix[i] = c;
}
// a sprite from rows of characters: o ink, X signal, w paper, anything else see-through
function sprite(rows, left, top, colors = { o: INK, X: SIGNAL, w: PAPER }) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (colors[ch] != null) put(left + x, top + y, colors[ch]); }));
}

/* ---------- aim ---------- */
const MARKER = [
  'wwwwwwwww',
  'wooooooow',
  'woXXXXXow',
  'wwoXXXoww',
  '.wwoXoww.',
  '..wwoww..',
  '...www...',
];
function aimGuide(S, aim, live) {
  const spot = SPOTS[S.spot], m = project(WALL.x, aim, MARK_Z);
  // the floor: dots from the ball to the foot of the wall, every 5 px on screen, each a 2x2 block (a yellow pixel with
  // ink below and right of it: the ink holds on the sunlit cream, the yellow in the shade). Only where the floor itself
  // shows: the scooter, the tulsi stand or the taker standing in the way hide the line behind them
  const a = project(spot.x, spot.y, 0), b = project(WALL.x + .05, aim, 0);
  const n = Math.floor(Math.hypot(b.sx - a.sx, b.sy - a.sy) / 5);
  for (let i = 2; i <= n; i++) {
    const u = i / n, x = Math.round(a.sx + (b.sx - a.sx) * u), y = Math.round(a.sy + (b.sy - a.sy) * u);
    onFloor(x, y, live ? SIGNAL : PALE); onFloor(x + 1, y, INK); onFloor(x, y + 1, INK); onFloor(x + 1, y + 1, INK);
  }
  // up the wall: a faint dotted column from its foot to the marker, every 3 px
  for (let y = b.sy - 2; y > m.sy + 3; y -= 3) put(b.sx, y, PALE);
  const bob = live && !STILL ? Math.floor(S.time * 3) % 2 : 0;
  sprite(MARKER, Math.round(m.sx) - 4, Math.round(m.sy) - 3 + bob);
}
// the ring on the wall where the ball would meet it, as kick.js works it out (power for height, the strike for the
// bend), if nothing is in the way: a signal-yellow ring held by an ink edge outside it, open in the middle (with an
// ink dot at the very centre) so a top bin's chalk shows through it
const RING_PX = [], RING_INK = [];
for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
  const d = Math.hypot(dx, dy);
  if (d > 1.5 && d <= 2.3) RING_PX.push([dx, dy]);
  else if (d > 2.3 && d <= 3.2) RING_INK.push([dx, dy]);
}
function landingRing(at) {
  if (!at || at.z > WALL.h + BALL_R) return;
  const p = project(WALL.x, at.y, at.z), cx = Math.round(p.sx), cy = Math.round(p.sy);
  for (const [dx, dy] of RING_INK) put(cx + dx, cy + dy, INK);
  for (const [dx, dy] of RING_PX) put(cx + dx, cy + dy, SIGNAL);
  put(cx, cy, INK);
}

/* ---------- power ---------- */
export const BAR = { w: 5, h: 41 };
/* where the bar and the strike icon go: one place for every spot, in the white page's empty corner below the house
   and right of the front wall (nearest the taker, who always stands bottom right). The veranda never reaches it, from
   any spot or aim the taker stands clear of it, and nothing in play ever goes there (guides.test.js checks) */
export const PANEL = { x: 286, y: 198 };
const panelAt = () => PANEL;
function powerBar(o, power, live) {
  const { w, h } = BAR, inner = h - 2, yOf = v => o.y + h - 2 - Math.round(v * (inner - 1));
  rect(o.x - 1, o.y - 1, w + 2, h + 2, PAPER);
  rect(o.x, o.y, w, h, INK);
  for (let i = 0; i < inner; i++) {
    const v = i / (inner - 1), y = o.y + h - 2 - i, filled = power != null && v <= power + 1e-9;
    const zone = v >= POWER_MARKS.over ? 'over' : v >= POWER_SWEET[0] && v <= POWER_SWEET[1] ? 'sweet' : v >= POWER_MARKS.goal && v <= POWER_MARKS.bar ? 'goal' : 'off';
    const bg = zone === 'over' ? RED_PALE : zone === 'sweet' ? CURL : zone === 'goal' ? PAPER : GREY;
    const fill = zone === 'sweet' ? SIGNAL : zone === 'over' ? RED : FILL;
    rect(o.x + 1, y, w - 2, 1, filled ? fill : bg);
  }
  // notches on the right edge at either end of the sweet zone
  for (const v of POWER_SWEET) { put(o.x + w, yOf(v), INK); put(o.x + w + 1, yOf(v), INK); }
  // the level: an ink tick across, poking out on the left
  if (power != null) {
    const y = yOf(power);
    rect(o.x - 2, y, w + 2, 1, INK);
    if (!live) put(o.x - 3, y, INK);
  }
}

/* ---------- strike ---------- */
/* The ball, ICON_R px in radius, read across by columns: the straight middle (paper), a curl zone either side
   (yellow) and a shank zone at each edge (red). The zones are not to scale: so that each reads at native size, the
   straight middle takes 7 columns, each curl zone 5 and each shank zone 3 (ZONE_PX). The marker goes to the column
   of the zone it is in, along the same uneven scale (iconColumn), so it always shows the zone the strike lands in */
export const ICON_R = 12;
export const ZONE_PX = { straight: 3, curl: 8, shank: 11 };   // the last column of each zone, out from the middle
// the column (out from the middle, signed) for a strike from -1 to 1
export function iconColumn(strike) {
  const a = Math.min(1, Math.abs(strike)), sg = strike < 0 ? -1 : 1, { straight, curl, shank } = ZONE_PX;
  const span = (u, c0, c1) => Math.max(c0, Math.min(c1, Math.round(c0 - .5 + u * (c1 - c0 + 1))));
  const col = a < CURL_FROM ? span(a / CURL_FROM, 0, straight) : a <= SHANK ? span((a - CURL_FROM) / (SHANK - CURL_FROM), straight + 1, curl)
    : span((a - SHANK) / (1 - SHANK), curl + 1, shank);
  return sg * col;
}
const zoneAt = col => Math.abs(col) > ZONE_PX.curl ? 'shank' : Math.abs(col) > ZONE_PX.straight ? 'curl' : 'straight';
/* the arrow over each curl zone, the path the ball takes struck there: up away from him, then hooking off to the side
   it bends to. Struck right of centre it bends to the left */
const HOOK_LEFT = ['..o....', '.oo....', 'oooooo.', '.oo...o', '..o...o', '......o'];
const HOOK_RIGHT = HOOK_LEFT.map(r => [...r].reverse().join(''));
function strikeIcon(cx, cy, strike, live) {
  const r = ICON_R;
  for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
    const d = Math.hypot(x, y);
    if (d > r + 1.5) continue;
    if (d > r - .5) { put(cx + x, cy + y, d > r + .5 ? PAPER : INK); continue; }
    const z = zoneAt(x);
    put(cx + x, cy + y, z === 'shank' ? RED : z === 'curl' ? CURL : PAPER);
  }
  // the middle: a solid ink tick top and bottom
  for (const y of [-r + 1, -r + 2, r - 2, r - 1]) put(cx, cy + y, INK);
  // the ball's patch in the middle, so it reads as a ball
  sprite(['.ooo.', 'ooooo', '.ooo.'], cx - 2, cy - 1, { o: rgb(120, 116, 124) });
  // the hooks, just above the ball over each curl zone: the right side bends left, the left side bends right
  const ax = Math.round((ZONE_PX.straight + 1 + ZONE_PX.curl) / 2);
  sprite(HOOK_LEFT, cx + ax - 3, cy - r - 8);
  sprite(HOOK_RIGHT, cx - ax - 3, cy - r - 8);
  // the marker: where the boot meets the ball
  if (strike == null) return;
  const mx = cx + iconColumn(clamp(strike, -1, 1));
  for (let y = -r - 2; y <= r + 2; y++) { put(mx - 1, cy + y, INK); put(mx, cy + y, live ? SIGNAL : INK); put(mx + 1, cy + y, INK); }
}

/* ---------- the turn ---------- */
export function drawGuides(S) {
  if (!S.turn) return;
  const st = stageOf(S);
  if (st !== 'aim' && st !== 'power' && st !== 'strike') return;
  const T = S.turn, v = meterOf(S);
  // the ring under the aim marker, so the marker stays whole when a high ball's ring reaches it
  if (st !== 'aim') landingRing(landingOf(T.aim, st === 'power' ? v : T.power, st === 'strike' ? v : 0));
  aimGuide(S, T.aim, st === 'aim');
  if (st === 'aim') return;
  drawPanel(S);
}
// the power bar, and in the strike stage the strike icon
export function drawPanel(S) {
  const st = stageOf(S), T = S.turn, v = meterOf(S), o = panelAt();
  powerBar(o, st === 'power' ? v : T.power, st === 'power');
  if (st === 'strike') strikeIcon(o.x + BAR.w + 6 + ICON_R, o.y + 14 + ICON_R, v, true);
}
