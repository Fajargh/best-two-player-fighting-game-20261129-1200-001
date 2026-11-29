// A seeded random number generator, so a screenshot scene staged with a fixed seed always
// plays out the same way. Mulberry32: small, fast, deterministic.

/** Make a random function seeded by `seed` (any integer). */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [min, max] from `random`. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick a float in [min, max) from `random`. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
