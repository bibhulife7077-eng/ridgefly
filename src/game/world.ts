import * as THREE from "three";
import { fbm, rand2, ridgeNoise } from "./noise";

export const WORLD_SIZE = 420;
export const TERRAIN_SEGS = 72;
export const WATER_LEVEL = 1.35;
export const CRAFT_CLEARANCE = 1.55;

export type PropInstance = {
  x: number;
  y: number;
  z: number;
  scale: number;
  rot: number;
};

export type World = {
  size: number;
  res: number;
  heights: Float32Array;
  terrainGeo: THREE.BufferGeometry;
  trees: PropInstance[];
  rocks: PropInstance[];
  spawn: { x: number; y: number; z: number; yaw: number };
  heightAt: (x: number, z: number) => number;
};

function sampleHeight(x: number, z: number) {
  const nx = x / 118;
  const nz = z / 118;

  let h = fbm(nx * 0.72, nz * 0.72, 5, 3) * 34;

  const ridge = ridgeNoise(nx * 1.05 + 6.2, nz * 1.05 - 2.4, 4, 17);
  h += Math.pow(ridge, 2.15) * 46;

  const wrinkle = fbm(nx * 3.4, nz * 3.4, 3, 29);
  h += (wrinkle - 0.5) * 7;

  const riverX = Math.sin(z * 0.012) * 42 + Math.sin(z * 0.031) * 12;
  const dist = x - riverX;
  const carve = Math.exp(-(dist * dist) / (2 * 30 * 30)) * 20;
  h -= carve;

  const lake = Math.hypot(x - 70, z + 40);
  if (lake < 38) {
    h -= (1 - lake / 38) * (1 - lake / 38) * 16;
  }

  const r = Math.hypot(x, z) / (WORLD_SIZE * 0.5);
  if (r > 0.74) {
    h += Math.pow((r - 0.74) / 0.26, 1.45) * 62;
  }

  return h - 5.5;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function colorFace(h: number, slope: number, salt: number, out: THREE.Color) {
  const jitter = (salt - 0.5) * 0.06;

  if (slope > 0.58) {
    out.setRGB(0.4 + jitter, 0.39 + jitter * 0.6, 0.37);
    return;
  }
  if (h < 0.2) {
    out.setRGB(0.11, 0.26 + jitter * 0.4, 0.29);
    return;
  }
  if (h < WATER_LEVEL + 0.4) {
    out.setRGB(0.16, 0.38, 0.4 + jitter * 0.3);
    return;
  }
  if (h < WATER_LEVEL + 2.4) {
    out.setRGB(0.7 + jitter, 0.62, 0.46);
    return;
  }
  if (h < 13) {
    out.setRGB(0.42 + jitter, 0.56, 0.3);
    return;
  }
  if (h < 26) {
    out.setRGB(0.26, 0.44 + jitter, 0.31);
    return;
  }
  if (h < 42) {
    if (slope > 0.32) {
      out.setRGB(0.48, 0.46, 0.42 + jitter);
    } else {
      out.setRGB(0.55 + jitter, 0.54, 0.5);
    }
    return;
  }
  out.setRGB(0.86 + jitter * 0.2, 0.88, 0.9);
}

function buildHeights(res: number, size: number) {
  const heights = new Float32Array(res * res);
  const cell = size / (res - 1);
  const half = size / 2;
  for (let iz = 0; iz < res; iz++) {
    for (let ix = 0; ix < res; ix++) {
      const x = -half + ix * cell;
      const z = -half + iz * cell;
      heights[iz * res + ix] = sampleHeight(x, z);
    }
  }
  return heights;
}

function makeHeightAt(heights: Float32Array, res: number, size: number) {
  const cell = size / (res - 1);
  const half = size / 2;
  const last = res - 2;
  return (x: number, z: number) => {
    const gx = (x + half) / cell;
    const gz = (z + half) / cell;
    if (gx < 0 || gz < 0 || gx > res - 1 || gz > res - 1) {
      return 80;
    }
    const x0 = Math.min(Math.max(Math.floor(gx), 0), last);
    const z0 = Math.min(Math.max(Math.floor(gz), 0), last);
    const tx = Math.min(Math.max(gx - x0, 0), 1);
    const tz = Math.min(Math.max(gz - z0, 0), 1);
    const h00 = heights[z0 * res + x0]!;
    const h10 = heights[z0 * res + x0 + 1]!;
    const h01 = heights[(z0 + 1) * res + x0]!;
    const h11 = heights[(z0 + 1) * res + x0 + 1]!;
    return lerp(lerp(h00, h10, tx), lerp(h01, h11, tx), tz);
  };
}

function buildTerrainGeometry(heights: Float32Array, res: number, size: number) {
  let geo: THREE.BufferGeometry = new THREE.PlaneGeometry(size, size, res - 1, res - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setY(i, heights[i]!);
  }
  pos.needsUpdate = true;
  geo = geo.toNonIndexed();

  const p = geo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(p.count * 3);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();
  const nrm = new THREE.Vector3();
  const col = new THREE.Color();

  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    nrm.crossVectors(ab, ac).normalize();
    const slope = 1 - Math.abs(nrm.y);
    const h = (a.y + b.y + c.y) / 3;
    const salt = rand2(Math.round(a.x * 3), Math.round(a.z * 3), 41);
    colorFace(h, slope, salt, col);
    for (let k = 0; k < 3; k++) {
      const idx = (i + k) * 3;
      colors[idx] = col.r;
      colors[idx + 1] = col.g;
      colors[idx + 2] = col.b;
    }
  }

  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function scatterProps(heightAt: (x: number, z: number) => number) {
  const trees: PropInstance[] = [];
  const rocks: PropInstance[] = [];
  const half = WORLD_SIZE * 0.46;

  for (let i = 0; i < 900; i++) {
    const x = (rand2(i, 3, 71) - 0.5) * 2 * half;
    const z = (rand2(i, 9, 83) - 0.5) * 2 * half;
    const y = heightAt(x, z);
    const yL = heightAt(x - 2, z);
    const yR = heightAt(x + 2, z);
    const slope = Math.abs(yR - yL) / 4;
    if (y < WATER_LEVEL + 2.2 || y > 27 || slope > 0.55) continue;
    if (Math.hypot(x, z) > half * 0.92) continue;
    trees.push({
      x,
      y,
      z,
      scale: 0.75 + rand2(i, 1, 12) * 1.35,
      rot: rand2(i, 4, 19) * Math.PI * 2,
    });
    if (trees.length >= 220) break;
  }

  for (let i = 0; i < 700; i++) {
    const x = (rand2(i, 14, 101) - 0.5) * 2 * half;
    const z = (rand2(i, 21, 107) - 0.5) * 2 * half;
    const y = heightAt(x, z);
    const yL = heightAt(x - 2.5, z);
    const yR = heightAt(x + 2.5, z);
    const slope = Math.abs(yR - yL) / 5;
    if (y < WATER_LEVEL + 1 || y > 58) continue;
    if (slope < 0.22 && y < 30) continue;
    rocks.push({
      x,
      y,
      z,
      scale: 0.5 + rand2(i, 2, 5) * 2.2,
      rot: rand2(i, 8, 6) * Math.PI * 2,
    });
    if (rocks.length >= 140) break;
  }

  return { trees, rocks };
}

function pickSpawn(heightAt: (x: number, z: number) => number) {
  let best = { x: 0, z: 24, score: -Infinity };
  for (let i = 0; i < 80; i++) {
    const z = 10 + (i % 10) * 8;
    const x = Math.sin(z * 0.012) * 42;
    const y = heightAt(x, z);
    const open = heightAt(x, z - 12) + heightAt(x, z + 12);
    const score = (y > 3 && y < 18 ? 20 : 0) - Math.abs(y - 8) - open * 0.02;
    if (score > best.score) best = { x, z, score };
  }
  const y = heightAt(best.x, best.z) + 36;
  return { x: best.x, y, z: best.z, yaw: 0 };
}

let cached: World | null = null;

export function getWorld(): World {
  if (cached) return cached;
  const res = TERRAIN_SEGS + 1;
  const heights = buildHeights(res, WORLD_SIZE);
  const heightAt = makeHeightAt(heights, res, WORLD_SIZE);
  const terrainGeo = buildTerrainGeometry(heights, res, WORLD_SIZE);
  const { trees, rocks } = scatterProps(heightAt);
  cached = {
    size: WORLD_SIZE,
    res,
    heights,
    terrainGeo,
    trees,
    rocks,
    spawn: pickSpawn(heightAt),
    heightAt,
  };
  return cached;
}
