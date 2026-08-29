import { CRAFT_CLEARANCE, WORLD_SIZE } from "./world";

export type FlyerState = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  roll: number;
  speed: number;
  throttle: number;
  grounded: boolean;
  agl: number;
  altitude: number;
  heading: number;
  scraped: boolean;
};

export type Actions = {
  thrust: number;
  steer: number;
  boost: number;
};

export const FIXED_DT = 1 / 60;
const THRUST = 42;
const BOOST = 28;
const DRAG = 0.55;
const GRAVITY = 14;
const MAX_ROLL = 0.92;
const ROLL_LERP = 9;
const BANK_TURN = 1.65;
export const PITCH_MIN = -1.12;
export const PITCH_MAX = 1.12;
const MAX_SPEED = 96;
const EDGE = WORLD_SIZE * 0.47;

export function createFlyer(spawn: { x: number; y: number; z: number; yaw: number }): FlyerState {
  return {
    x: spawn.x,
    y: spawn.y,
    z: spawn.z,
    vx: 0,
    vy: 0,
    vz: -12,
    yaw: spawn.yaw,
    pitch: -0.08,
    roll: 0,
    speed: 12,
    throttle: 0,
    grounded: false,
    agl: 36,
    altitude: spawn.y,
    heading: 0,
    scraped: false,
  };
}

function clamp(v: number, a: number, b: number) {
  return Math.max(a, Math.min(b, v));
}

export function forwardFrom(yaw: number, pitch: number) {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}

export function applyLook(s: FlyerState, lookYaw: number, lookPitch: number) {
  s.yaw += lookYaw;
  s.pitch = clamp(s.pitch + lookPitch, PITCH_MIN, PITCH_MAX);
}

export function stepFlyer(
  s: FlyerState,
  a: Actions,
  dt: number,
  heightAt: (x: number, z: number) => number,
) {
  const targetRoll = clamp(a.steer, -1, 1) * MAX_ROLL;
  const k = 1 - Math.exp(-ROLL_LERP * dt);
  s.roll += (targetRoll - s.roll) * k;

  const spdFactor = 0.32 + 0.68 * Math.min(s.speed / 42, 1);
  s.yaw += s.roll * BANK_TURN * spdFactor * dt;

  const f = forwardFrom(s.yaw, s.pitch);
  const thrust = clamp(a.thrust, -1, 1) * THRUST + Math.max(0, a.boost) * BOOST;
  s.throttle = clamp(a.thrust + a.boost * 0.5, -1, 1);

  s.vx += f.x * thrust * dt;
  s.vy += f.y * thrust * dt;
  s.vz += f.z * thrust * dt;

  s.vy -= GRAVITY * dt;

  const damp = Math.exp(-DRAG * dt);
  s.vx *= damp;
  s.vy *= damp;
  s.vz *= damp;

  const sp = Math.hypot(s.vx, s.vy, s.vz);
  if (sp > MAX_SPEED) {
    const scale = MAX_SPEED / sp;
    s.vx *= scale;
    s.vy *= scale;
    s.vz *= scale;
  }

  s.x += s.vx * dt;
  s.y += s.vy * dt;
  s.z += s.vz * dt;

  if (s.x > EDGE) {
    s.x = EDGE;
    s.vx *= -0.2;
  } else if (s.x < -EDGE) {
    s.x = -EDGE;
    s.vx *= -0.2;
  }
  if (s.z > EDGE) {
    s.z = EDGE;
    s.vz *= -0.2;
  } else if (s.z < -EDGE) {
    s.z = -EDGE;
    s.vz *= -0.2;
  }

  const ground = heightAt(s.x, s.z);
  const minY = ground + CRAFT_CLEARANCE;
  s.scraped = false;
  if (s.y < minY) {
    const impact = minY - s.y;
    s.y = minY;
    if (s.vy < 0) {
      s.scraped = impact > 0.15 || s.speed > 18;
      s.vy *= -0.18;
    }
    s.vx *= 0.82;
    s.vz *= 0.82;
    s.grounded = true;
  } else {
    s.grounded = s.y < minY + 0.45;
  }

  s.speed = Math.hypot(s.vx, s.vy, s.vz);
  s.agl = s.y - ground;
  s.altitude = s.y;
  let hdg = (-s.yaw * 180) / Math.PI;
  hdg = ((hdg % 360) + 360) % 360;
  s.heading = hdg;
}
