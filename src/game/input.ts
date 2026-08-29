export type InputState = {
  keys: Set<string>;
  injectedKeys: string[] | null;
  injectedSteer: number | null;
  lookYaw: number;
  lookPitch: number;
  touchThrust: number;
  touchSteer: number;
  touchLookHoldX: number;
  touchLookHoldY: number;
  pointerLocked: boolean;
};

const MOUSE_SENS = 0.00215;
const TOUCH_LOOK_SENS = 0.0032;
const GAME_CODES = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "KeyQ",
  "KeyE",
  "KeyN",
  "KeyF",
  "KeyR",
  "Space",
  "ShiftLeft",
  "ShiftRight",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Escape",
]);

export function createInput(): InputState {
  return {
    keys: new Set(),
    injectedKeys: null,
    injectedSteer: null,
    lookYaw: 0,
    lookPitch: 0,
    touchThrust: 0,
    touchSteer: 0,
    touchLookHoldX: 0,
    touchLookHoldY: 0,
    pointerLocked: false,
  };
}

function held(input: InputState) {
  if (input.injectedKeys) return new Set(input.injectedKeys);
  return input.keys;
}

function radialDeadzone(x: number, y: number, dz = 0.16) {
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const scale = (m - dz) / (1 - dz) / m;
  return { x: x * scale, y: y * scale };
}

function sampleGamepadLook(input: InputState) {
  const pads = typeof navigator !== "undefined" ? navigator.getGamepads?.() : null;
  if (!pads) return;
  for (const pad of pads) {
    if (!pad || pad.mapping !== "standard") continue;
    const stick = radialDeadzone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, 0.18);
    input.lookYaw -= stick.x * 0.045;
    input.lookPitch -= stick.y * 0.032;
    break;
  }
}

export function sampleActions(input: InputState) {
  sampleGamepadLook(input);

  const keys = held(input);
  let thrust = 0;
  let steer = 0;
  let boost = 0;

  if (keys.has("KeyW") || keys.has("ArrowUp")) thrust += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) thrust -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) steer += 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) steer -= 1;
  if (keys.has("Space")) boost += 1;
  if (keys.has("KeyQ")) steer += 0.35;
  if (keys.has("KeyE")) steer -= 0.35;

  const pads = typeof navigator !== "undefined" ? navigator.getGamepads?.() : null;
  if (pads && !input.injectedKeys) {
    for (const pad of pads) {
      if (!pad || pad.mapping !== "standard") continue;
      const left = radialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
      thrust += -left.y;
      steer += -left.x;
      if (pad.buttons[0]?.pressed || pad.buttons[7]?.pressed) boost += 1;
      break;
    }
  }

  thrust += input.touchThrust;
  steer += input.touchSteer;
  input.lookYaw -= input.touchLookHoldX * 0.042;
  input.lookPitch -= input.touchLookHoldY * 0.034;

  if (input.injectedSteer != null) steer = input.injectedSteer;

  const lookYaw = input.lookYaw;
  const lookPitch = input.lookPitch;
  input.lookYaw = 0;
  input.lookPitch = 0;

  const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));
  return {
    thrust: clamp1(thrust),
    steer: clamp1(steer),
    lookYaw,
    lookPitch,
    boost: clamp1(boost),
  };
}

export function attachInput(
  input: InputState,
  opts: {
    onToggleWire?: () => void;
    onToggleLight?: () => void;
    onPause?: () => void;
    onReset?: () => void;
    isPlaying: () => boolean;
  },
) {
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) {
      if (GAME_CODES.has(e.code)) e.preventDefault();
      return;
    }
    input.keys.add(e.code);
    if (GAME_CODES.has(e.code)) e.preventDefault();
    if (!opts.isPlaying()) return;
    if (e.code === "KeyF") opts.onToggleWire?.();
    if (e.code === "KeyN") opts.onToggleLight?.();
    if (e.code === "KeyR") opts.onReset?.();
    if (e.code === "Escape") opts.onPause?.();
  };
  const onKeyUp = (e: KeyboardEvent) => {
    input.keys.delete(e.code);
  };
  const clear = () => input.keys.clear();

  const onMouseMove = (e: MouseEvent) => {
    if (!input.pointerLocked) return;
    input.lookYaw -= e.movementX * MOUSE_SENS;
    input.lookPitch -= e.movementY * MOUSE_SENS;
  };

  const onLockChange = () => {
    input.pointerLocked = Boolean(document.pointerLockElement);
  };

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clear);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clear();
  });
  document.addEventListener("mousemove", onMouseMove);
  document.addEventListener("pointerlockchange", onLockChange);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    window.removeEventListener("keyup", onKeyUp);
    window.removeEventListener("blur", clear);
    document.removeEventListener("mousemove", onMouseMove);
    document.removeEventListener("pointerlockchange", onLockChange);
  };
}

export function applyTouchLook(input: InputState, dx: number, dy: number) {
  input.lookYaw -= dx * TOUCH_LOOK_SENS;
  input.lookPitch -= dy * TOUCH_LOOK_SENS;
}

export function setTouchStick(input: InputState, x: number, y: number) {
  input.touchSteer = -x;
  input.touchThrust = -y;
}

export function setTouchLookHold(input: InputState, x: number, y: number) {
  input.touchLookHoldX = x;
  input.touchLookHoldY = y;
}
