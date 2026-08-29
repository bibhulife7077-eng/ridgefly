import { createFlyer, type FlyerState } from "./sim";
import { createInput, type InputState } from "./input";
import { getWorld, type World } from "./world";

export type Session = {
  world: World;
  flyer: FlyerState;
  input: InputState;
  acc: number;
  shake: number;
  introT: number;
  hudClock: number;
  snapCamera: boolean;
};

let session: Session | null = null;

export function getSession(): Session {
  if (session) return session;
  const world = getWorld();
  const flyer = createFlyer(world.spawn);
  flyer.vz = -16;
  flyer.speed = 16;
  session = {
    world,
    flyer,
    input: createInput(),
    acc: 0,
    shake: 0,
    introT: 0.8,
    hudClock: 0,
    snapCamera: true,
  };
  return session;
}

export function resetFlyer() {
  const s = getSession();
  const fresh = createFlyer(s.world.spawn);
  fresh.vz = -18;
  fresh.speed = 18;
  Object.assign(s.flyer, fresh);
  s.acc = 0;
  s.shake = 0;
  s.snapCamera = true;
  s.input.lookYaw = 0;
  s.input.lookPitch = 0;
  s.input.touchThrust = 0;
  s.input.touchSteer = 0;
  s.input.touchLookHoldX = 0;
  s.input.touchLookHoldY = 0;
  s.input.injectedKeys = null;
  s.input.injectedSteer = null;
}
