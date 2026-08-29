/** Deterministic 2D value noise + FBM for the ridgeline. */

function fade(t: number) {
  return t * t * (3 - 2 * t);
}

function hash2(ix: number, iz: number, seed: number) {
  const n = Math.sin(ix * 127.1 + iz * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function valueNoise(x: number, z: number, seed = 0) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fade(fx);
  const uz = fade(fz);
  const a = hash2(ix, iz, seed);
  const b = hash2(ix + 1, iz, seed);
  const c = hash2(ix, iz + 1, seed);
  const d = hash2(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

export function fbm(x: number, z: number, octaves = 5, seed = 0) {
  let v = 0;
  let a = 0.5;
  let f = 1;
  let s = 0;
  for (let i = 0; i < octaves; i++) {
    v += a * valueNoise(x * f, z * f, seed + i * 19);
    s += a;
    a *= 0.5;
    f *= 2.03;
  }
  return v / s;
}

export function ridgeNoise(x: number, z: number, octaves = 4, seed = 11) {
  const n = fbm(x, z, octaves, seed);
  return 1 - Math.abs(2 * n - 1);
}

export function rand2(ix: number, iz: number, seed: number) {
  return hash2(ix, iz, seed);
}
