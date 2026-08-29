import { Moon, Spline, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGame } from "@/game/store";

export function FlightOverlay({
  onLaunch,
}: {
  onLaunch?: (kind: "start" | "resume" | "reset") => void;
}) {
  const phase = useGame((s) => s.phase);
  const lighting = useGame((s) => s.lighting);
  const wireframe = useGame((s) => s.wireframe);
  const start = useGame((s) => s.start);
  const resume = useGame((s) => s.resume);
  const toggleWireframe = useGame((s) => s.toggleWireframe);
  const setLighting = useGame((s) => s.setLighting);
  const isTouch = useGame((s) => s.isTouch);

  if (phase === "playing") return null;

  const paused = phase === "paused";

  const begin = (kind: "start" | "resume" | "reset") => {
    if (onLaunch) {
      onLaunch(kind);
      return;
    }
    if (kind === "resume") resume();
    else start();
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto p-4 sm:p-8">
      <div className="absolute inset-0 bg-bg/55" />
      <section className="relative w-full max-w-lg rounded-2xl border border-border bg-surface p-5 sm:p-7">
        <p className="font-mono text-xs tracking-[0.22em] text-muted uppercase">Low-poly scout</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-fg sm:text-5xl">
          {paused ? "Paused" : "Ridgefly"}
        </h1>
        <p className="mt-3 max-w-sm text-pretty text-sm leading-relaxed text-muted">
          {paused
            ? "Pointer released. Resume to lock the mouse and keep flying the valley."
            : "Mouse looks. W thrusts. Bank with A and D. The ridgeline is faceted and colored by height — stay above it."}
        </p>

        <dl className="mt-5 grid grid-cols-2 gap-2 font-mono text-xs text-subtle">
          <div className="rounded-sm bg-bg px-3 py-2">
            <dt className="text-muted">Thrust</dt>
            <dd className="mt-0.5 text-fg">W / S</dd>
          </div>
          <div className="rounded-sm bg-bg px-3 py-2">
            <dt className="text-muted">Bank</dt>
            <dd className="mt-0.5 text-fg">A / D</dd>
          </div>
          <div className="rounded-sm bg-bg px-3 py-2">
            <dt className="text-muted">Look</dt>
            <dd className="mt-0.5 text-fg">{isTouch ? "Right pad" : "Mouse"}</dd>
          </div>
          <div className="rounded-sm bg-bg px-3 py-2">
            <dt className="text-muted">Boost</dt>
            <dd className="mt-0.5 text-fg">Space</dd>
          </div>
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          <Button size="lg" onClick={() => begin(paused ? "resume" : "start")} className="min-w-40">
            {paused ? "Resume flight" : "Start flight"}
          </Button>
          {paused ? (
            <Button size="lg" variant="secondary" onClick={() => begin("reset")}>
              Reset
            </Button>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            size="default"
            variant={lighting === "day" ? "default" : "secondary"}
            onClick={() => setLighting("day")}
            aria-pressed={lighting === "day"}
          >
            <Sun />
            Day
          </Button>
          <Button
            size="default"
            variant={lighting === "night" ? "default" : "secondary"}
            onClick={() => setLighting("night")}
            aria-pressed={lighting === "night"}
          >
            <Moon />
            Night
          </Button>
          <Button
            size="default"
            variant={wireframe ? "default" : "secondary"}
            onClick={toggleWireframe}
            aria-pressed={wireframe}
          >
            <Spline />
            Wireframe
          </Button>
        </div>

        <p className="mt-4 font-mono text-xs text-subtle">
          F wireframe · N day/night · R reset · Esc pause
        </p>
      </section>
    </div>
  );
}

export function SkyFallback() {
  return (
    <div
      className="absolute inset-0"
      aria-hidden="true"
      style={{
        background:
          "linear-gradient(180deg, var(--color-sky-hi) 0%, var(--color-sky-mid) 42%, var(--color-bg) 100%)",
      }}
    />
  );
}
