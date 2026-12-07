// The on-canvas guides for the player's turn (turn.js), drawn over the finished frame in screen pixels, in
// cricket's signal style (yellow on an ink outline, so they read on any surface):
//   aim     a marker on the boundary wall above the goal, and a dotted line on the floor from the ball to the foot of
//           the wall below it
//   power   a bar beside the taker that fills and empties, the goal's band on it pale and the top-bin band (the
//           sweet zone) yellow; on the wall, a faint ring where this power would put the ball
//   strike  a large ball with a marker sweeping across it: the straight middle, the curl zones either side with an
//           arrow for the way each bends the ball, the shank zones at the edges; the ring on the wall moves with
//           the bend
import { clamp, H, INK, PAPER, pix, project, rgb, SIGNAL, STILL, W } from '../engine.js';
import { BALL_R, SPOTS, WALL } from './geometry.js';
import { CURL_FROM, landingOf, POWER_MARKS, POWER_SWEET } from './meters.js';
import { SHANK } from './kick.js';
import { meterOf, stageOf } from './turn.js';
import { stanceAt } from './walker.js';

// the aim marker's height on the wall: above the crossbar and the top bins, below the coping
export const MARK_Z = 4.95;
const PALE = rgb(255, 246, 196), RED = rgb(214, 74, 52), RED_PALE = rgb(246, 196, 184), GREY = rgb(214, 210, 200);
const FILL = rgb(236, 128, 44), RING = rgb(255, 240, 150), CURL = rgb(255, 230, 128);

const put = (x, y, c) => {
  x = Math.round(x); y = Math.round(y);
  if (x >= 0 && y >= 0 && x < W && y < H) pix[y * W + x] = c;
};
const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) put(x, y, c); };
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
  // the floor: dots from the ball to the foot of the wall, every 4 px on screen
  const a = project(spot.x, spot.y, 0), b = project(WALL.x + .05, aim, 0);
  const n = Math.floor(Math.hypot(b.sx - a.sx, b.sy - a.sy) / 4);
  for (let i = 2; i <= n; i++) {
    const u = i / n, x = a.sx + (b.sx - a.sx) * u, y = a.sy + (b.sy - a.sy) * u;
    put(x, y, live ? SIGNAL : PALE); put(x + 1, y, INK);
  }
  // up the wall: a faint dotted column from its foot to the marker, every 3 px
  for (let y = b.sy - 2; y > m.sy + 3; y -= 3) put(b.sx, y, PALE);
  const bob = live && !STILL ? Math.floor(S.time * 3) % 2 : 0;
  sprite(MARKER, Math.round(m.sx) - 4, Math.round(m.sy) - 3 + bob);
}
// the faint ring on the wall where the ball would meet it, as kick.js works it out (power for height, the strike for
// the bend), if nothing is in the way
function landingRing(at) {
  if (!at || at.z > WALL.h + BALL_R) return;
  const p = project(WALL.x, at.y, at.z), cx = Math.round(p.sx), cy = Math.round(p.sy);
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2], [-1, -1], [1, -1], [-1, 1], [1, 1]]) put(cx + dx, cy + dy, RING);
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
export const ICON_R = 11;
// the arrow over each curl zone, the way that side bends the ball: struck right of centre it bends to the left
const LEFT = ['..o', '.oo', 'ooo', '.oo', '..o'], RIGHT = ['o..', 'oo.', 'ooo', 'oo.', 'o..'];
function strikeIcon(cx, cy, strike, live) {
  const r = ICON_R;
  for (let y = -r - 2; y <= r + 2; y++) for (let x = -r - 2; x <= r + 2; x++) {
    const d = Math.hypot(x, y), off = Math.abs(x / r);
    if (d > r + 1.5) continue;
    if (d > r - .5) { put(cx + x, cy + y, d > r + .5 ? PAPER : INK); continue; }
    put(cx + x, cy + y, off > SHANK ? RED_PALE : off >= CURL_FROM ? CURL : PAPER);
  }
  // the zones' edges: dotted lines where curl starts and shank starts, the middle a solid tick top and bottom
  for (const e of [CURL_FROM, SHANK]) for (const sg of [-1, 1]) {
    const x = Math.round(sg * e * r), hh = Math.floor(Math.sqrt(Math.max(0, r * r - x * x)));
    for (let y = -hh + 1; y < hh; y += 2) put(cx + x, cy + y, e === SHANK ? RED : GREY);
  }
  for (const y of [-r + 1, -r + 2, r - 2, r - 1]) put(cx, cy + y, INK);
  // the ball's patch in the middle, so it reads as a ball
  sprite(['.ooo.', 'ooooo', '.ooo.'], cx - 2, cy - 1, { o: rgb(120, 116, 124) });
  // the arrows, just above the ball over each curl zone: the right side bends left, the left side bends right
  const ax = Math.round((CURL_FROM + SHANK) / 2 * r);
  sprite(LEFT, cx + ax - 1, cy - r - 8);
  sprite(RIGHT, cx - ax - 1, cy - r - 8);
  // the marker: where the boot meets the ball
  if (strike == null) return;
  const mx = cx + Math.round(clamp(strike, -1, 1) * r);
  for (let y = -r - 2; y <= r + 2; y++) { put(mx - 1, cy + y, INK); put(mx, cy + y, live ? SIGNAL : INK); put(mx + 1, cy + y, INK); }
}

/* ---------- the turn ---------- */
export function drawGuides(S) {
  if (!S.turn) return;
  const st = stageOf(S);
  if (st === 'kick') return;
  const T = S.turn, v = meterOf(S);
  aimGuide(S, T.aim, st === 'aim');
  if (st === 'aim') return;
  const power = st === 'power' ? v : T.power, strike = st === 'strike' ? v : null;
  landingRing(landingOf(T.aim, power, strike ?? 0));
  drawPanel(S);
}
// the power bar, and in the strike stage the strike icon
export function drawPanel(S) {
  const st = stageOf(S), T = S.turn, v = meterOf(S), o = panelAt();
  powerBar(o, st === 'power' ? v : T.power, st === 'power');
  if (st === 'strike') strikeIcon(o.x + BAR.w + 4 + ICON_R, o.y + 10 + ICON_R, v, true);
}
