// Spots to test from, now that every kick starts from a random spot in geometry.js's KICK_AREA: a grid over the whole
// patch (its corners and edges included), and seeded random points in it. Not a test file itself (npm test runs
// *.test.js only).
import { HOME, KICK_AREA } from '../../src/freekicks/geometry.js';
import { mulberry32 } from '../../src/random.js';

const { x0, x1, y0, y1 } = KICK_AREA;
// nx by ny points evenly over the patch, edges included
export function areaGrid(nx, ny) {
  const out = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) out.push({ x: x0 + (x1 - x0) * i / (nx - 1), y: y0 + (y1 - y0) * j / (ny - 1) });
  return out;
}
// n points at random in the patch, from seed
export function randomSpots(n, seed = 1) {
  const r = mulberry32(seed);
  return Array.from({ length: n }, () => ({ x: x0 + (x1 - x0) * r(), y: y0 + (y1 - y0) * r() }));
}
// the patch's widest corners, furthest back: on the house side (y < 0, the scooter's) and the street side (the bike's)
export const HOUSE_CORNER = { x: x1, y: y0 }, STREET_CORNER = { x: x1, y: y1 };
// its four corners and the home spot (nearest and most central)
export const CORNERS = [{ x: x0, y: y0 }, { x: x0, y: y1 }, HOUSE_CORNER, STREET_CORNER];
export const FEW = [HOME, ...CORNERS];
// a grid over the patch (3 deep, 7 across) and 10 random points: what most area tests sweep
export const AREA = [...areaGrid(3, 7), ...randomSpots(10, 2026)];
export const where = p => `(${p.x.toFixed(2)}, ${p.y.toFixed(2)})`;
// a spot at random in the patch from a random source r (two numbers from it)
export const spotFrom = r => ({ x: x0 + (x1 - x0) * r(), y: y0 + (y1 - y0) * r() });
// the five fixed spots the game had before the random ones (two kicks from each), for the regression cases found
// kicking from them: the ball's physics doesn't care where a kick starts
const K = 1.45;
export const OLD_SPOTS = [{ x: 2.5 * K, y: 0 }, { x: 3 * K, y: .7 * K }, { x: 3 * K, y: -.7 * K }, { x: 3.4 * K, y: 2.8 * K }, { x: 3.5 * K, y: -3.5 * K }];
