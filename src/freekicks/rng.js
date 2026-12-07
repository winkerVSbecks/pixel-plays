// Veranda Freekicks' own seeded random sequence (cricket keeps its own in game/rng.js). window.__freekicks.seed(n)
// starts it again from n, so a test sees the same kicks every time.
import { mulberry32, randomSeed } from '../random.js';

export let rng = mulberry32(randomSeed());
export function reseed(n) { rng = mulberry32(n); }
