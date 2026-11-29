// The scene the game is played in (the lane, or the park), and the bake and ground passes every scene shares.
import {
  applyShadows, bakedPix, bakedZ, ctx, drawLeaves, drawTufts, flushShadows, ground, image, kinds, leaves,
  pendingShadows, pix, shadeEdges, shadowMask, staticShadow, STILL, tufts, WIND_FPS, zb,
} from '../engine.js';
import { LANE } from './scenes/lane.js';

/* ---------- scenes ----------
   A scene is one module under scenes/ that exports an object with:
   - id: its name ('lane').
   - bake(): draws its ground and art into the current target's background buffers, once. It must end with the
     same passes as the lane's bake (flushShadows, bakeOcclusion, staticShadow, applyShadows, then bakedPix and
     bakedZ are set). Grass tufts (KIND_GRASS) and leaves (growTree) sway with the wind by themselves.
   - bounds, for the loose ball (ball.js) and the ball after the stumps (match.js):
     - walls: [{ axis, at, facing, top(a) }]. A wall stands on the line axis = at ('x': x = at, 'y': y = at), and
       the field lies on its facing side (1: towards +axis, -1: towards -axis). top(a) is its height at a, the
       position along it. A ball below the top bounces back off it; one clear above it is over (the batter is out).
     - boundary: { x, y }. A ball past x or past y has reached the boundary on an open side (4 or 6), and rolls to
       a stop quickly there. Infinity for none.
     - edge: { x, y }. Where the ground fades into the white page on the open sides: a ball settles there, and is
       gone 3 units past it.
   - props: what a loose ball hits besides the walls: upright drums { x, y, r, h } and boxes { x0, y0, x1, y1, h },
     each with an optional bounce (a prop without one ends the ball like a wall: it counts as the wall behind it).
     The stack of bricks the batter defends must be one of them.
   - spots: where the batter, the bowler, the stumps ({ x, y }: the middle of the brick stack's base) and the
     backstop (a drum { x, y, r, h } a ball that beats the bat runs on into) stand. The pitch is the same in every
     scene for now (bowling, batting and the field placings still read PITCH_Y, BATTER and BOWLER from constants.js),
     so a scene repeats the lane's batter, bowler and stumps; the backstop may move.
   - spectators: figures drawn every frame that react to the play ({ x, y, yaw, pose, cheer, palette }, see draw.js's
     drawKids). [] for none.
   The game reads the scene in play through scene(), at the moment it needs it: never keep scene() or anything in it
   in a module-level constant, since the scene can change after the modules load. */
export const SCENES = { lane: LANE };
let current = LANE;
export const scene = () => current;

/* bake the scene in play into the current target, from clean buffers, so a target can be baked again with
   another scene. (On a new target the buffers are already clear and this changes nothing) */
export function bake() {
  ground.fill(0); kinds.fill(0); shadowMask.fill(0); staticShadow.fill(0);
  tufts.length = 0; leaves.length = 0;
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
