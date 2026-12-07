// What the camera sees of the ball, in world terms: no DOM and no engine, so ball.js can tell, headless, when the
// ball has gone out of sight (behind the boundary wall, the neighbours' house, off the canvas) and keep drawing it
// until then. The projection is the engine's (engine.js project(); a test pins the two together): a point is drawn
// at its screen spot, and anything on the line from it towards the camera, VIEW, is drawn over it.
const SIN = .5, COS = Math.sqrt(3) / 2, R2 = Math.SQRT2;
const W = 360, H = 280, S = 10, OX = W / 2, OY = H / 2 + 17;

// towards the camera (a unit vector), and the screen's right and up, as world directions
export const VIEW = { x: COS / R2, y: COS / R2, z: SIN };
const RIGHT = { x: 1 / R2, y: -1 / R2, z: 0 }, UP = { x: -SIN / R2, y: -SIN / R2, z: COS };

// where the engine draws world point p, in canvas pixels
export function screenOf(p) {
  const u = (p.x - p.y) / R2, v = (p.x + p.y) / R2;
  return { sx: OX + u * S, sy: OY + (v * SIN - p.z * COS) * S };
}
const onCanvas = p => { const s = screenOf(p); return s.sx >= 0 && s.sy >= 0 && s.sx < W && s.sy < H; };

// does the line from p towards the camera pass through box o (from o.z0, or the floor, up to o.h)?
function blocks(o, p) {
  let near = 1e-6, far = Infinity;
  for (const [lo, hi, a, d] of [[o.x0, o.x1, p.x, VIEW.x], [o.y0, o.y1, p.y, VIEW.y], [o.z0 ?? 0, o.h, p.z, VIEW.z]]) {
    const t0 = (lo - a) / d, t1 = (hi - a) / d;
    near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
    if (near > far) return false;
  }
  return true;
}

/* how much of a ball of radius r centred at p the camera sees, 0 to 1, with solids (boxes) in the way: the share of
   nine points on its face (its middle and eight round its edge) that are on the canvas, at or above the floor's level,
   with nothing drawn over them. Nothing below the floor's level is drawn (draw.js drawBall): in front of the boundary
   wall the floor hides it, and behind it the picture has only the page, so a ball falling there sinks out of sight */
export function seenShare(p, r, solids) {
  let seen = 0;
  for (let k = 0; k < 9; k++) {
    const a = k * Math.PI / 4, e = k === 8 ? 0 : .8, f = Math.sqrt(1 - e * e);
    const q = {
      x: p.x + r * (e * (Math.cos(a) * RIGHT.x + Math.sin(a) * UP.x) + f * VIEW.x),
      y: p.y + r * (e * (Math.cos(a) * RIGHT.y + Math.sin(a) * UP.y) + f * VIEW.y),
      z: p.z + r * (e * (Math.cos(a) * RIGHT.z + Math.sin(a) * UP.z) + f * VIEW.z),
    };
    if (q.z >= 0 && onCanvas(q) && !solids.some(o => blocks(o, q))) seen++;
  }
  return seen / 9;
}

/* how many pixels of a ball of radius r centred at p the engine would draw with the solids in the way, from the pixels
   its sphere covers on the canvas (each pixel's middle within its screen circle, as engine.js sphere draws it): those
   that show a point of its face at or above the floor's level with no solid between it and the camera. Exact at the
   canvas's edges, so a ball counts as off the canvas only once all of its circle is off */
export function pixelsSeen(p, r, solids) {
  const s = screenOf(p), rp = Math.max(r * S, .75);
  const y0 = Math.max(0, Math.floor(s.sy - rp)), y1 = Math.min(H - 1, Math.ceil(s.sy + rp));
  const x0 = Math.max(0, Math.floor(s.sx - rp)), x1 = Math.min(W - 1, Math.ceil(s.sx + rp));
  let seen = 0;
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const dx = (ix + .5 - s.sx) / rp, dy = (iy + .5 - s.sy) / rp, nn = dx * dx + dy * dy;
    if (nn > 1) continue;
    const nz = Math.sqrt(1 - nn), q = {
      x: p.x + r * (dx * RIGHT.x - dy * UP.x + nz * VIEW.x),
      y: p.y + r * (dx * RIGHT.y - dy * UP.y + nz * VIEW.y),
      z: p.z + r * (dx * RIGHT.z - dy * UP.z + nz * VIEW.z),
    };
    if (q.z >= 0 && !solids.some(o => blocks(o, q))) seen++;
  }
  return seen;
}

// does the line from p away from the camera (-VIEW) pass through box o before it reaches the floor's level?
export function behind(o, p) {
  let near = 1e-6, far = p.z / VIEW.z;
  for (const [lo, hi, a, d] of [[o.x0, o.x1, p.x, -VIEW.x], [o.y0, o.y1, p.y, -VIEW.y], [o.z0 ?? 0, o.h, p.z, -VIEW.z]]) {
    const t0 = (lo - a) / d, t1 = (hi - a) / d;
    near = Math.max(near, Math.min(t0, t1)); far = Math.min(far, Math.max(t0, t1));
    if (near > far) return false;
  }
  return true;
}
// the floor point straight behind p, away from the camera
export const floorBehind = p => ({ x: p.x - VIEW.x * p.z / VIEW.z, y: p.y - VIEW.y * p.z / VIEW.z });
/* how many pixels of a ball of radius r centred at p the engine would draw over the picture, not over the blank page:
   of the pixels pixelsSeen counts (solids hide them), those whose point q on the ball's face has something drawn
   behind it, as over(q) says. Low past the ground's edge draw.js draws a ball only over what is there; from height
   high up it comes back over the page as well, so there every pixel pixelsSeen counts is counted */
export function pixelsOver(p, r, solids, over, high) {
  if (p.z >= high) return pixelsSeen(p, r, solids);
  const s = screenOf(p), rp = Math.max(r * S, .75);
  const y0 = Math.max(0, Math.floor(s.sy - rp)), y1 = Math.min(H - 1, Math.ceil(s.sy + rp));
  const x0 = Math.max(0, Math.floor(s.sx - rp)), x1 = Math.min(W - 1, Math.ceil(s.sx + rp));
  let n = 0;
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const dx = (ix + .5 - s.sx) / rp, dy = (iy + .5 - s.sy) / rp, nn = dx * dx + dy * dy;
    if (nn > 1) continue;
    const nz = Math.sqrt(1 - nn), q = {
      x: p.x + r * (dx * RIGHT.x - dy * UP.x + nz * VIEW.x),
      y: p.y + r * (dx * RIGHT.y - dy * UP.y + nz * VIEW.y),
      z: p.z + r * (dx * RIGHT.z - dy * UP.z + nz * VIEW.z),
    };
    if (q.z >= 0 && !solids.some(o => blocks(o, q)) && over(q)) n++;
  }
  return n;
}
