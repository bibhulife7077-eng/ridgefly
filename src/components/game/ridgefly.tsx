import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Compass, Moon, Spline, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FlightOverlay, SkyFallback } from "@/components/game/overlay";
import { RidgeScene } from "@/components/game/scene";
import { attachInput, applyTouchLook, setTouchLookHold, setTouchStick } from "@/game/input";
import { installControlsTest } from "@/game/controls-test";
import { getSession, resetFlyer } from "@/game/session";
import { useGame } from "@/game/store";
import { cn } from "@/lib/utils";

if (typeof window !== "undefined") {
  const boot = getSession();
  installControlsTest(boot.flyer, boot.input);
}

function fmt(n: number, digits = 0) {
  return n.toFixed(digits);
}

function headingLabel(deg: number) {
  const d = ((Math.round(deg) % 360) + 360) % 360;
  return d.toString().padStart(3, "0");
}

function lockPointer() {
  const canvas = document.querySelector("canvas");
  if (!canvas) return;
  const req = canvas.requestPointerLock as
    | ((opts?: { unadjustedMovement?: boolean }) => void)
    | undefined;
  try {
    req?.({ unadjustedMovement: true });
  } catch {
    canvas.requestPointerLock?.();
  }
}

function launch(kind: "start" | "resume" | "reset") {
  if (kind === "start" || kind === "reset") resetFlyer();
  if (kind === "resume") useGame.getState().resume();
  else useGame.getState().start();
  if (!useGame.getState().isTouch) {
    window.setTimeout(lockPointer, 30);
  }
}


function Hud() {
  const phase = useGame((s) => s.phase);
  const hud = useGame((s) => s.hud);
  const lighting = useGame((s) => s.lighting);
  const wireframe = useGame((s) => s.wireframe);
  const isTouch = useGame((s) => s.isTouch);

  if (phase === "intro") return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-10 p-3 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-fg/80 uppercase">Ridgefly</p>
          <p className="mt-1 flex items-center gap-1.5 font-mono text-xs text-fg">
            <Compass className="size-3.5 opacity-70" />
            <span className="tabular-nums">{headingLabel(hud.heading)}</span>
            <span className="text-muted">°</span>
          </p>
        </div>
        {isTouch ? (
          <div className="pointer-events-auto flex gap-2">
            <Button
              size="icon"
              variant="secondary"
              aria-label={lighting === "day" ? "Switch to night" : "Switch to day"}
              onClick={() => useGame.getState().toggleLighting()}
            >
              {lighting === "day" ? <Moon /> : <Sun />}
            </Button>
            <Button
              size="icon"
              variant={wireframe ? "default" : "secondary"}
              aria-label="Toggle wireframe"
              onClick={() => useGame.getState().toggleWireframe()}
            >
              <Spline />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="absolute bottom-28 left-3 right-3 flex items-end justify-between gap-3 sm:bottom-5 sm:left-5 sm:right-5">
        <div
          className={cn(
            "min-w-32 rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2",
            hud.warning && "border-danger/50",
          )}
        >
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Alt AGL</p>
          <p className={cn("font-mono text-2xl tabular-nums leading-none whitespace-nowrap", hud.warning ? "text-danger" : "text-fg")}>
            {fmt(Math.max(0, hud.agl))}
            <span className="ml-1 text-xs text-muted">m</span>
          </p>
        </div>
        <div className="min-w-32 rounded-[var(--radius-md)] border border-border bg-surface px-3 py-2 text-right">
          <p className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">Speed</p>
          <p className="font-mono text-2xl tabular-nums leading-none whitespace-nowrap text-fg">
            {fmt(hud.speed)}
            <span className="ml-1 text-xs text-muted">m/s</span>
          </p>
        </div>
      </div>

      <div className="pointer-events-none absolute left-1/2 top-1/2 size-3 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute inset-0 rounded-full border border-accent/70" />
      </div>
    </div>
  );
}

function Stick({
  side,
  onVector,
}: {
  side: "left" | "right";
  onVector: (x: number, y: number, ended: boolean) => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const pid = useRef<number | null>(null);

  const setFrom = (clientX: number, clientY: number) => {
    const el = root.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const cy = r.top + r.height / 2;
    let x = (clientX - cx) / (r.width / 2);
    let y = (clientY - cy) / (r.height / 2);
    const m = Math.hypot(x, y);
    if (m > 1) {
      x /= m;
      y /= m;
    }
    setKnob({ x, y });
    onVector(x, y, false);
  };

  return (
    <div
      ref={root}
      className={cn(
        "relative size-[108px] touch-none rounded-full border border-border bg-surface/90",
        side === "right" && "opacity-90",
      )}
      onPointerDown={(e) => {
        pid.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setFrom(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pid.current !== e.pointerId) return;
        setFrom(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pid.current !== e.pointerId) return;
        pid.current = null;
        setKnob({ x: 0, y: 0 });
        onVector(0, 0, true);
      }}
      onPointerCancel={() => {
        pid.current = null;
        setKnob({ x: 0, y: 0 });
        onVector(0, 0, true);
      }}
    >
      <div
        className="absolute left-1/2 top-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full bg-accent/90"
        style={{
          transform: `translate(calc(-50% + ${knob.x * 28}px), calc(-50% + ${knob.y * 28}px))`,
        }}
      />
    </div>
  );
}

function TouchControls() {
  const phase = useGame((s) => s.phase);
  const isTouch = useGame((s) => s.isTouch);
  if (!isTouch || phase === "intro") return null;
  const input = getSession().input;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex items-end justify-between px-4">
      <div className="pointer-events-auto">
        <Stick
          side="left"
          onVector={(x, y, ended) => {
            if (ended) setTouchStick(input, 0, 0);
            else setTouchStick(input, x, y);
          }}
        />
        <p className="mt-1 text-center font-mono text-[10px] text-muted">Thrust / bank</p>
      </div>
      <div className="pointer-events-auto">
        <Stick
          side="right"
          onVector={(x, y, ended) => {
            if (ended) setTouchLookHold(input, 0, 0);
            else setTouchLookHold(input, x, y);
          }}
        />
        <p className="mt-1 text-center font-mono text-[10px] text-muted">Look</p>
      </div>
    </div>
  );
}

export function RidgeflyApp() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const session = getSession();
    installControlsTest(session.flyer, session.input);
    if (useGame.getState().phase === "playing") {
      resetFlyer();
    }
    useGame.getState().setFlags({
      reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      isTouch: window.matchMedia("(pointer: coarse)").matches,
    });

    const cleanup = attachInput(session.input, {
      isPlaying: () => useGame.getState().phase === "playing",
      onToggleWire: () => useGame.getState().toggleWireframe(),
      onToggleLight: () => useGame.getState().toggleLighting(),
      onPause: () => {
        if (document.pointerLockElement) document.exitPointerLock();
        useGame.getState().pause();
      },
      onReset: () => resetFlyer(),
    });

    const onDrag = (e: PointerEvent) => {
      const st = useGame.getState();
      if (st.phase !== "playing" || session.input.pointerLocked || st.isTouch) return;
      if (e.buttons !== 1) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("button, a, [role='button']")) return;
      applyTouchLook(session.input, e.movementX, e.movementY);
    };
    window.addEventListener("pointermove", onDrag);

    return () => {
      cleanup();
      window.removeEventListener("pointermove", onDrag);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="relative h-dvh w-full overflow-hidden bg-bg text-fg"
      style={{ touchAction: "none" }}
    >
      <SkyFallback />
      <Canvas
        className="absolute inset-0"
        shadows="basic"
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
        camera={{ fov: 60, near: 0.25, far: 900, position: [140, 70, 140] }}
        onCreated={({ gl }) => {
          gl.shadowMap.enabled = window.innerWidth >= 640;
        }}
        onPointerDown={() => {
          const st = useGame.getState();
          if (st.phase === "playing" && !st.isTouch && !getSession().input.pointerLocked) {
            lockPointer();
          }
        }}
      >
        <RidgeScene />
      </Canvas>
      <Hud />
      <TouchControls />
      <FlightOverlay onLaunch={launch} />
    </div>
  );
}
