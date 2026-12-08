// The on-canvas guides for the player's turn (turn.js), drawn over the finished frame in screen pixels, in
// cricket's signal style (yellow on an ink outline, so they read on any surface):
//   aim     a short arrow on the floor at the ball, turning as he steers; nothing on the wall, and nothing that shows
//           where the ball will meet it
//   power   a bar in the corner that fills and empties, the goal's band on it pale and the top-bin band (the sweet
//           zone) yellow
//   strike  a large ball with a marker sweeping across it: the straight middle, the curl zones either side with an
//           arrow for the way each bends the ball, the shank zones at the edges
import { bakedZ, clamp, ground, groundZ, H, INK, PAPER, pix, project, rgb, SIGNAL, W } from '../engine.js';
import { WALL } from './geometry.js';
import { CURL_FROM, POWER_MARKS, POWER_SWEET } from './meters.js';
import { SHANK } from './kick.js';
import { meterOf, stageOf } from './turn.js';

const PALE = rgb(255, 246, 196), RED = rgb(214, 74, 52), RED_PALE = rgb(246, 196, 184), GREY = rgb(214, 210, 200);
const FILL = rgb(236, 128, 44), CURL = rgb(255, 230, 128);

const put = (x, y, c) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < W && y < H) pix[y * W + x] = c;
};
const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); };
// a pixel over the floor where nothing baked stands in front of it (the scooter, a wall), whatever is drawn this frame
function overFloor(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = y * W + x;
  if (ground[i] === 1 && bakedZ[i] === groundZ[i]) pix[i] = c;
}
// a sprite from rows of characters: o ink, X signal, w paper, anything else see-through
function sprite(rows, left, top, colors = { o: INK, X: SIGNAL, w: PAPER }) {
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (colors[ch] != null) put(left + x, top + y, colors[ch]); }));
}

/* ---------- aim ----------
   A short arrow on the floor from the ball, pointing the way the kick sets off: it turns as he steers, and stops
   ARROW_SHARE of the way to the wall's foot, so it never shows where the ball will meet the wall. A yellow shaft and
   head held by an ink edge, wherever the floor is baked in view (overFloor): it lies over the taker where he stands
   over it on screen (aiming well across, his body rises over the ball and the floor in front of it), but never over
   the scooter, the bike or a wall. Bright while aiming, pale once the aim is locked */
export const ARROW_SHARE = .2;
const ARROW_FROM = 4, HEAD = 4;                     // px: the gap left round the ball, and the head's length
// the arrow's pixels (screen x, y) for a kick from spot aimed at aim along the wall
export function arrowPixels(spot, aim) {
  const a = project(spot.x, spot.y, 0), b = project(WALL.x, aim, 0);
  const dx = (b.sx - a.sx) * ARROW_SHARE, dy = (b.sy - a.sy) * ARROW_SHARE, len = Math.hypot(dx, dy);
  const ux = dx / len, uy = dy / len, out = new Map();
  const add = (x, y) => { x = Math.round(x); y = Math.round(y); out.set(`${x},${y}`, [x, y]); };
  for (let d = ARROW_FROM; d <= len; d += .5) add(a.sx + ux * d, a.sy + uy * d);
  // the head: a filled triangle back from the tip, HEAD long and as wide
  for (let t = 0; t <= HEAD; t += .5) for (let w = -t / 2; w <= t / 2; w += .5) add(a.sx + ux * (len - t) - uy * w, a.sy + uy * (len - t) + ux * w);
  return [...out.values()];
}
function aimArrow(S, aim, live) {
  const px = arrowPixels(S.spot, aim), on = new Set(px.map(([x, y]) => `${x},${y}`));
  for (const [x, y] of px) for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!on.has(`${x + ox},${y + oy}`)) overFloor(x + ox, y + oy, INK);
  }
  for (const [x, y] of px) overFloor(x, y, live ? SIGNAL : PALE);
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
  aimArrow(S, S.turn.aim, st === 'aim');
  if (st === 'aim') return;
  drawPanel(S);
}
// the power bar, and in the strike stage the strike icon
export function drawPanel(S) {
  const st = stageOf(S), T = S.turn, v = meterOf(S), o = panelAt();
  powerBar(o, st === 'power' ? v : T.power, st === 'power');
  if (st === 'strike') strikeIcon(o.x + BAR.w + 6 + ICON_R, o.y + 14 + ICON_R, v, true);
}
