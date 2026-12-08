// A seeded random sequence (mulberry32), shared by the games. Each game keeps its own sequence over it.
// next() is the next number in [0, 1); next.state() is where the sequence is, and next.state(s) puts it back there,
// so a game can draw the same numbers again (cricket's takeBack does this for a paused ball)
export function mulberry32(a) {
  const next = () => {
    a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  next.state = to => to == null ? a : (a = to);
  return next;
}
// a seed for a fresh, unseeded sequence
export const randomSeed = () => Math.random() * 2 ** 32 >>> 0;
