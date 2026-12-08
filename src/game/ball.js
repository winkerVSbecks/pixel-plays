// The loose ball after the hit: fixed-step physics against the ground, and the scene's walls and props.
import { clamp } from '../engine.js';
import { BALL_R, BED_BOUNCE, BED_ROLL, BOUNCE, BOUNCE_MIN, GRAVITY, PROP_BOUNCE, ROLL, SKID, VERGE_ROLL, WALL_BOUNCE } from './constants.js';
import { scene } from './scene.js';
import { chill } from './mode.js';

// the props in play: a spectator's own (the kids on the step) only while they are there to watch, not in chill mode
let propsOf = null, noSpectators = null;
function propsInPlay(props) {
  if (!chill()) return props;
  if (propsOf !== props) { propsOf = props; noSpectators = props.filter(p => !p.spectator); }
  return noSpectators;
}

// the boundary on the open sides: a scene may mark one for a match only (the park's rope; chill mode plays without it)
const boundaryInPlay = bounds => !chill() && bounds.matchBoundary || bounds.boundary;
// whether the ball is over soft ground: a flower border (a scene's bounds.beds, the garden's), where a bounce dies and
// a rolling ball soon stops
const inBeds = (beds, b) => !!beds && beds.some(r => b.x >= r.x0 && b.x <= r.x1 && b.y >= r.y0 && b.y <= r.y1);
// where the loose ball is resting or bouncing: the paving, or the top of a prop it is above
function floorUnder(b, props) {
  let floor = 0;
  for (const p of props) {
    if (b.z - BALL_R < p.h - .05) continue;
    const inside = p.r != null ? Math.hypot(b.x - p.x, b.y - p.y) < p.r : b.x > p.x0 && b.x < p.x1 && b.y > p.y0 && b.y < p.y1;
    if (inside) floor = Math.max(floor, p.h);
  }
  return floor;
}
// push the ball out of a prop's side and send it back off the face it hit
function hitProps(b, props, walls) {
  for (const p of props) {
    if (b.z - BALL_R >= p.h - .05) continue;
    if (p.z0 != null && b.z + BALL_R <= p.z0) continue;     // under a raised prop (the Hills Hoist's lines)
    const e = p.bounce != null ? p.bounce : PROP_BOUNCE;
    // a ball that comes up into a raised prop from below, inside its footprint, knocks back off its underside
    if (p.z0 != null && b.z < p.z0 && (p.r != null ? Math.hypot(b.x - p.x, b.y - p.y) < p.r : b.x > p.x0 && b.x < p.x1 && b.y > p.y0 && b.y < p.y1)) {
      b.z = p.z0 - BALL_R;
      if (b.vz > 0) {
        if (p.bounce != null) b.propHit = { prop: p, speed: b.vz, at: { x: b.x, y: b.y, z: b.z } };
        b.vz = -b.vz * e; b.touched = true;
      }
      continue;
    }
    let nx, ny, gap;
    if (p.r != null) {
      const dx = b.x - p.x, dy = b.y - p.y, dist = Math.hypot(dx, dy) || 1e-6;
      gap = dist - p.r - BALL_R; nx = dx / dist; ny = dy / dist;
    } else {
      const cx = clamp(b.x, p.x0, p.x1), cy = clamp(b.y, p.y0, p.y1), dx = b.x - cx, dy = b.y - cy, dist = Math.hypot(dx, dy);
      if (dist > 0) { gap = dist - BALL_R; nx = dx / dist; ny = dy / dist; }
      else {
        // the centre got inside: leave by the nearest face
        const faces = [[b.x - p.x0, -1, 0], [p.x1 - b.x, 1, 0], [b.y - p.y0, 0, -1], [p.y1 - b.y, 0, 1]].sort((a, c) => a[0] - c[0]);
        gap = -faces[0][0] - BALL_R; nx = faces[0][1]; ny = faces[0][2];
      }
    }
    if (gap >= 0) continue;
    b.x -= nx * gap; b.y -= ny * gap;
    const vn = b.vx * nx + b.vy * ny;
    if (vn < 0) { b.vx -= (1 + e) * vn * nx; b.vy -= (1 + e) * vn * ny; }
    // a prop with its own bounce raises no event, so a real knock on it is only noted (chill mode hears tree knocks by it)
    if (vn < 0 && p.bounce != null) b.propHit = { prop: p, speed: -vn, at: { x: b.x, y: b.y, z: b.z } };
    if (p.bounce == null && !b.event) b.event = { how: 'wall', side: nearestWall(b, walls), touched: b.touched, prop: true, at: { x: b.x, y: b.y, z: b.z } };
    b.touched = true;
  }
}
// the axis of the wall the ball is nearest (a prop without a bounce of its own counts as that wall), or null
function nearestWall(b, walls) {
  let side = null, gap = Infinity;
  for (const w of walls) {
    if (!spans(w, b)) continue;
    const d = ((w.axis === 'x' ? b.x : b.y) - w.at) * w.facing;
    if (d <= gap) { gap = d; side = w.axis; }
  }
  return side;
}
const along = (w, b) => w.axis === 'x' ? b.y : b.x;
// whether the ball is level with a wall (a wall with no span runs the whole length of its line)
const spans = (w, b) => !w.span || along(w, b) >= w.span[0] && along(w, b) <= w.span[1];
// how far the ball is past a wall, on the side away from the field
const pastWall = (w, b) => ((w.axis === 'x' ? b.x : b.y) - w.at) * -w.facing;
/* one fixed step of the loose ball. It notes the first thing that ends the ball as b.event: 'wall' (a wall, below its
   top), 'over' (clear over a wall), or 'chalk' (over the boundary line on an open side), each with
   b.touched telling whether it had bounced (or hit something) on the way */
export function stepBall(b, dt) {
  b.t += dt;
  if (b.gone) return;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vz -= GRAVITY * dt;
  const { bounds: { walls, edge } } = scene(), props = propsInPlay(scene().props), boundary = boundaryInPlay(scene().bounds);
  const floor = floorUnder(b, props), past = b.x > boundary.x || b.y > boundary.y, soft = !floor && inBeds(scene().bounds.beds, b);
  if (b.z < floor + BALL_R) {
    b.z = floor + BALL_R;
    if (b.vz < -BOUNCE_MIN) {
      b.vz *= -(soft ? BED_BOUNCE : BOUNCE); b.vx *= SKID * (soft ? BED_BOUNCE / BOUNCE : 1); b.vy *= SKID * (soft ? BED_BOUNCE / BOUNCE : 1);
      if (!b.touched) b.first = { x: b.x, y: b.y };
      b.touched = true; b.bounces++;
    } else {
      b.vz = 0; b.touched = true;
      const sp = Math.hypot(b.vx, b.vy), next = Math.max(0, sp - (past ? VERGE_ROLL : soft ? BED_ROLL : ROLL) * dt);
      if (sp > 0) { b.vx *= next / sp; b.vy *= next / sp; }
    }
  }
  hitProps(b, props, walls);
  // the walls: a ball clear above the top sails over; anything lower thumps the wall and comes back (b.over is the
  // wall it went over)
  if (!b.over) for (const w of walls) {
    const x = w.axis === 'x', pos = x ? b.x : b.y;
    if (w.facing > 0 ? pos > w.at + BALL_R : pos < w.at - BALL_R) continue;
    if (!spans(w, b)) continue;
    if (b.z - BALL_R > w.top(along(w, b))) {
      b.over = w;
      if (!b.event) { b.event = { how: 'over', side: w.axis, touched: b.touched, at: { x: b.x, y: b.y, z: b.z } }; if (w.id) b.event.wall = w.id; }
      break;
    }
    if (!b.event) { b.event = { how: 'wall', side: w.axis, touched: b.touched, at: { x: b.x, y: b.y, z: b.z } }; if (w.id) b.event.wall = w.id; }
    b.touched = true;
    if (x) { b.x = w.at + w.facing * BALL_R; b.vx = w.facing * Math.abs(b.vx) * WALL_BOUNCE; }
    else { b.y = w.at + w.facing * BALL_R; b.vy = w.facing * Math.abs(b.vy) * WALL_BOUNCE; }
    b.vx *= .7; b.vy *= .7;
  }
  if (past && !b.event) b.event = { how: 'chalk', touched: b.touched, at: { x: b.x, y: b.y, z: b.z } };
  // out of sight: dropped behind a wall, or off the edge of the ground into the white. A wall you can see past (a
  // railing, with far set) lets the ball drop to the ground on the far side, where it stays between the wall and
  // whatever stands far.at past it (the house fronts across the road), bouncing off either; one that clears far.top
  // is gone over the roofs
  const o = b.over;
  if (o && !o.far) { if (b.z < o.top(along(o, b)) - .3) b.gone = true; }
  else if (o) {
    const d = pastWall(o, b), back = d > o.far.at;
    if (back && b.z - BALL_R > o.far.top) b.gone = true;
    else if (back || d < BALL_R) {
      const at = o.at - o.facing * (back ? o.far.at : BALL_R), out = back ? o.facing : -o.facing;
      // (a real knock, off the house fronts or the back of the railing, touches it: the park's house rules score a ball
      // that came down short of the roofs as over onto the road)
      if ((o.axis === 'x' ? b.vx : b.vy) * out < 0) b.touched = true;
      if (o.axis === 'x') { b.x = at; b.vx = out * Math.abs(b.vx) * WALL_BOUNCE; } else { b.y = at; b.vy = out * Math.abs(b.vy) * WALL_BOUNCE; }
    }
  }
  if (b.x > edge.x - .4 || b.y > edge.y - .4) {
    if (b.z <= BALL_R + .01) { b.vx = b.vy = 0; } // settles in the weeds
    if (b.x > edge.x + 3 || b.y > edge.y + 3) b.gone = true;
  }
  b.still = !b.gone && b.vz === 0 && b.vx === 0 && b.vy === 0;
}
