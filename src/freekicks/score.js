// A kick's points, from how it ended: no DOM and no engine, so it runs in Node.
//   off target (short, over, wide, off an obstacle, on the wall outside the goal): 0
//   inside the chalk goal: 10 to 70, more the nearer a top corner; inside a top-bin square: 70, "top bins"
//   plus, on target only, a bend bonus up to 30 by how much the ball curved. 100 a kick at most.
import { BINS, GOAL } from './geometry.js';
import { FULL_BEND } from './kick.js';

export const MIN_GOAL = 10, MAX_GOAL = 70, MAX_BONUS = 30;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const inGoal = at => at.y >= GOAL.left && at.y <= GOAL.right && at.z >= 0 && at.z <= GOAL.bar;
const inBin = (b, at) => at.y >= b.y0 && at.y <= b.y1 && at.z >= b.z0 && at.z <= b.z1;

// the points for a point inside the goal, by its distance to the nearer top corner: 70 there, 10 at the farthest
// any point in the goal can be from both corners (the middle of the goal line)
export function closeness(at) {
  const d = Math.min(Math.hypot(at.y - GOAL.left, at.z - GOAL.bar), Math.hypot(at.y - GOAL.right, at.z - GOAL.bar));
  const far = Math.hypot((GOAL.right - GOAL.left) / 2, GOAL.bar);
  return Math.round(MAX_GOAL - (MAX_GOAL - MIN_GOAL) * clamp(d / far, 0, 1));
}

// score(kick) => { points, onTarget, topBins, goal, bonus }: goal is the 10 to 70 for where it went in, bonus the bend
export function score(kick) {
  const { end } = kick;
  if (end.how !== 'wall' || !inGoal(end.at)) return { points: 0, onTarget: false, topBins: false, goal: 0, bonus: 0 };
  const topBins = BINS.some(b => inBin(b, end.at));
  const goal = topBins ? MAX_GOAL : closeness(end.at);
  const bonus = Math.round(MAX_BONUS * clamp(kick.bend / FULL_BEND, 0, 1));
  return { points: goal + bonus, onTarget: true, topBins, goal, bonus };
}
