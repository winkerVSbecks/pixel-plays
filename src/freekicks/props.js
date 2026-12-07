// Small props for the veranda (see ./scene.js).
import { box, capture, castShadow, hash, leaves, setCapture, sphere } from '../engine.js';

const POT = [176, 92, 62], POT_LEAF = [[64, 108, 60], [92, 132, 70], [124, 156, 82]];

// a terracotta pot standing at height base, whose leaves sway with the wind (their sway height is lifted so low pots
// still move). The same pot as the lane's, raised so one can sit on the parapet
export function potPlant(x, y, r, seed, base = 0) {
  box(x - r * .75, y - r * .75, base, x + r * .75, y + r * .75, base + r * 1.3, POT, seed);
  castShadow(x, y, base + r * .7, r * .9);
  for (let n = 0; n < 16; n++) {
    const a = hash(n, seed) * 6.283, d = Math.sqrt(hash(n, seed + 1)) * r * 1.05, z = base + r * 1.55 + hash(n, seed + 2) * r * 1.2;
    setCapture([]);
    sphere(x + Math.cos(a) * d, y + Math.sin(a) * d, z, .17 + hash(n, seed + 3) * .1, POT_LEAF[(hash(n, seed + 4) * 3) | 0], 'rough');
    leaves.push({ x, y, z: 4.4, k: 2 * n + 1, r: .2, pixels: capture });
    setCapture(null);
    castShadow(x + Math.cos(a) * d, y + Math.sin(a) * d, z, .2);
  }
}
