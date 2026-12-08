// The scene the game is played in (the lane, or the park): which one is in play, and baking and drawing it.
import {
  applyShadows, bakedPix, bakedZ, ctx, drawLeaves, drawTufts, flushShadows, GRASS, ground, image, kinds, leaves,
  pendingShadows, pix, shadeEdges, shadowMask, staticShadow, STILL, tuftColors, tufts, WIND_FPS, zb,
} from '../engine.js';
import { LANE } from './scenes/lane.js';
import { PARK } from './scenes/park.js';
import { GARDEN } from './scenes/garden.js';
import { BACKYARD } from './scenes/backyard.js';

/* ---------- scenes ----------
   A scene is one module under scenes/ that exports an object with:
   - id: its name, its key in SCENES ('lane', 'park').
   - bake(): draws its ground and art into the current target's background buffers, once: bakeGround(colorAt), then
     its art, then finishBake() (both in scenes/common.js). Grass tufts (kinds[i] = KIND_GRASS) and leaves
     (growTree) sway with the wind by themselves.
   - bounds, for the loose ball (ball.js) and the ball after the stumps (match.js):
     - walls: [{ axis, at, facing, top(a) }]. A wall stands on the line axis = at ('x': x = at, 'y': y = at), and
       the field lies on its facing side (1: towards +axis, -1: towards -axis). top(a) is its height at a, the
       position along it. A ball below the top bounces back off it; one clear above it is over (the batter is out).
       Optional: span [a0, a1], the stretch of the line it stands on (the whole line if left out); id, a name the
       ball's event reports as event.wall; far { at, top }, for a wall you can see past (a railing): a ball clear
       over it drops to the ground on the far side and thumps back off what stands at units past the line (house
       fronts), unless it clears top, when it is gone. With no far, a ball that clears the wall is gone as soon as
       it drops behind it.
     - boundary: { x, y }. A ball past x or past y has reached the boundary on an open side (4 or 6), and rolls to
       a stop quickly there. Infinity for none.
     - matchBoundary (optional): { x, y }, the boundary in a match when it differs from boundary (the park's rope
       along its open side: chill mode plays with none there).
     - edge: { x, y }. Where the ground fades into the white page on the open sides: a ball settles there, and is
       gone 3 units past it.
   - props: what a loose ball hits besides the walls: upright drums { x, y, r, h } and boxes { x0, y0, x1, y1, h },
     each with an optional bounce (a prop without one ends the ball like a wall: it counts as the wall behind it),
     an optional z0 (raised off the ground: a ball runs under it, and one coming up into it from below knocks back
     down off its underside, as off the backyard's Hills Hoist lines) and an optional id a rule can recognise it by.
     The stack of bricks the batter defends must be one of them. A spectator's own prop is marked spectator: true,
     and is only in play while the spectators are there (not in chill mode).
   - spots: where the batter, the bowler, the stumps ({ x, y }: the middle of the brick stack's base) and the
     backstop (a drum { x, y, r, h } a ball that beats the bat runs on into) stand. The pitch is the same in every
     scene for now (bowling, batting and the field placings still read PITCH_Y, BATTER and BOWLER from constants.js),
     so a scene repeats the lane's batter, bowler and stumps; the backstop may move.
   - tufts (optional): the five-step ramp of colours its grass tufts are drawn in; the engine's GRASS if left out.
   - spectators: figures drawn every frame that react to the play ({ x, y, yaw, pose, cheer, palette }, see draw.js's
     drawKids). [] for none. Chill mode has nobody watching: they are not drawn, and their props are left out.
   - drawStumps (optional): drawStumps(at, u, seed) draws the stumps at spots.stumps in place of the lane's brick
     stack (draw.js), knocked over by u (0 standing, 1 down) with seed for the scatter: the garden's plastic stumps.
   - matchMarks (optional): draws what is only there in a match into each frame, on the ground before the figures
     (the park's boundary rope); left out in chill mode, so it is not baked.
   The game reads the scene in play through scene(), at the moment it needs it: never keep scene() or anything in it
   in a module-level constant, since the scene can change after the modules load. */
export const SCENES = { lane: LANE, park: PARK, garden: GARDEN, backyard: BACKYARD };
let current = LANE;
export const scene = () => current;
/* change the scene in play (an id in SCENES). It does not draw anything: bake() it into each target that shows it
   (the game's screen; the stories' harness does its own when it sees the scene has changed) */
export function setScene(id) {
  if (!SCENES[id]) throw new Error('no scene ' + id);
  current = SCENES[id];
  return current;
}

/* bake the scene in play into the current target, from clean buffers, so a target can be baked again with
   another scene. (On a new target the buffers are already clear and this changes nothing) */
export function bake() {
  ground.fill(0); kinds.fill(0); shadowMask.fill(0); staticShadow.fill(0);
  tufts.length = 0; leaves.length = 0;
  tuftColors(current.tufts || GRASS);
  current.bake();
}
/* the baked scene on its own, with no figures or ball: the frame draw() starts from, with the wind at time t (seconds)
   and the same shadow and edge passes. For a canvas that only shows the ground, such as a story */
export function drawGround(t = 0) {
  pix.set(bakedPix);
  zb.set(bakedZ);
  pendingShadows.length = 0;
  const windT = STILL ? 0 : Math.floor(t * WIND_FPS) / WIND_FPS;
  drawLeaves(windT);
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  ctx.putImageData(image, 0, 0);
}
