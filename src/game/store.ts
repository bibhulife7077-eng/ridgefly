import { create } from "zustand";

export type Phase = "intro" | "playing" | "paused";
export type Lighting = "day" | "night";

export type HudSnapshot = {
  altitude: number;
  agl: number;
  speed: number;
  heading: number;
  throttle: number;
  grounded: boolean;
  warning: boolean;
};

type GameStore = {
  phase: Phase;
  lighting: Lighting;
  wireframe: boolean;
  hud: HudSnapshot;
  reducedMotion: boolean;
  isTouch: boolean;
  start: () => void;
  pause: () => void;
  resume: () => void;
  toggleWireframe: () => void;
  setLighting: (l: Lighting) => void;
  toggleLighting: () => void;
  setHud: (h: HudSnapshot) => void;
  setFlags: (f: { reducedMotion?: boolean; isTouch?: boolean }) => void;
};

const LIGHT_KEY = "ridgefly.lighting";
const WIRE_KEY = "ridgefly.wireframe";

function readLighting(): Lighting {
  try {
    return localStorage.getItem(LIGHT_KEY) === "night" ? "night" : "day";
  } catch {
    return "day";
  }
}

function readWire(): boolean {
  try {
    return localStorage.getItem(WIRE_KEY) === "1";
  } catch {
    return false;
  }
}

const idleHud: HudSnapshot = {
  altitude: 0,
  agl: 0,
  speed: 0,
  heading: 0,
  throttle: 0,
  grounded: false,
  warning: false,
};

export const useGame = create<GameStore>((set, get) => ({
  phase: "intro",
  lighting: typeof window === "undefined" ? "day" : readLighting(),
  wireframe: typeof window === "undefined" ? false : readWire(),
  hud: idleHud,
  reducedMotion: false,
  isTouch: false,
  start: () => set({ phase: "playing" }),
  pause: () => {
    if (get().phase === "playing") set({ phase: "paused" });
  },
  resume: () => set({ phase: "playing" }),
  toggleWireframe: () => {
    const wireframe = !get().wireframe;
    try {
      localStorage.setItem(WIRE_KEY, wireframe ? "1" : "0");
    } catch {
      /* ignore */
    }
    set({ wireframe });
  },
  setLighting: (lighting) => {
    try {
      localStorage.setItem(LIGHT_KEY, lighting);
    } catch {
      /* ignore */
    }
    set({ lighting });
  },
  toggleLighting: () => {
    get().setLighting(get().lighting === "day" ? "night" : "day");
  },
  setHud: (hud) => set({ hud }),
  setFlags: (f) => set(f),
}));
