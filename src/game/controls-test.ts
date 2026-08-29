import type { FlyerState } from "./sim";
import type { InputState } from "./input";

export type ControlsProbe = {
  getYaw: () => number;
  getSpeed: () => number;
  setSteer?: (v: number) => void;
  setKeys?: (codes: string[]) => void;
};

declare global {
  interface Window {
    __controlsTest?: ControlsProbe;
  }
}

export function installControlsTest(flyer: FlyerState, input: InputState) {
  window.__controlsTest = {
    getYaw: () => flyer.yaw,
    getSpeed: () => flyer.speed,
    setSteer: (v: number) => {
      input.injectedSteer = v;
    },
    setKeys: (codes: string[]) => {
      input.injectedKeys = codes;
      input.injectedSteer = null;
    },
  };
}
