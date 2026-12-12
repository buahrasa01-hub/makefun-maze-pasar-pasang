export function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

export function sfc32(a, b, c, d) {
  return function () {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

export function seededRng(seed) {
  const seedFn = xmur3(String(seed));
  return sfc32(seedFn(), seedFn(), seedFn(), seedFn());
}

export function hashCode(n) {
  let x = (n | 0);
  x = Math.imul(x ^ (x >>> 16), 2246822507);
  x = Math.imul(x ^ (x >>> 13), 3266489909);
  return (x ^= x >>> 16) >>> 0;
}

export function rngFromInt(n) {
  const h1 = hashCode(n ^ 0x9e3779b9);
  const h2 = hashCode(n ^ 0x85ebca6b);
  return sfc32(h1, h2, h1 ^ 0x27d4eb2f, h2 ^ 0x165667b1);
}

export function pick(rng, arr) { return arr[Math.floor(rng() * arr.length) % arr.length]; }
export function ri(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
export function rf(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function chance(rng, p) { return rng() < p; }
