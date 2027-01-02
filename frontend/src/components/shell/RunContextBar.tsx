"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { SpeedSelect } from "@/components/run/SpeedSelect";
import { Badge, RunStatusBadge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { BrandMark, IconPause, IconPlay, IconRestart } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/States";
import { cn } from "@/lib/cn";
import { useExperiment } from "@/lib/experiment/ExperimentProvider";
import { shortId } from "@/lib/format";
import { selectMetrics } from "@/lib/stream/reducer";
import { describeRunEnd } from "@/lib/verdict";

// Icon-only 44px squares on a phone, so the bar stays one row.
const PHONE_ICON = "max-sm:w-11 max-sm:px-0";

/**
 * Always-visible answer to "what am I looking at, and is it still moving?".
 * The transport controls live here rather than on any one screen because they
 * apply to the run, not to a view of it.
 */
export function RunContextBar() {
  const {
    control,
    stream,
    settled,
    schemaError,
    hydrating,
    canPause,
    canResume,
    canReset,
    canSetSpeed,
    pause,
    resume,
    reset,
    changeSpeed,
  } = useExperiment();

  const pathname = usePathname();
  const config = control.activeConfig;
  const progress = config ? Math.min(1, stream.tick / config.max_ticks) : 0;

  const outcome = config && settled
    ? describeRunEnd(control.status, stream.tick, config.max_ticks, selectMetrics(stream))
    : null;
  // With no run to show, the screen itself explains a failed launch.
  const error = schemaError ?? (control.experimentId ? control.error : null);

  return (
    <section aria-label="Current run" className="shrink-0 border-b border-line">
      <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2 max-sm:flex-nowrap max-sm:gap-x-3 max-sm:py-0.5 lg:px-4">
        <Link href="/" className="flex items-center gap-2 text-fg lg:hidden">
          <BrandMark className="size-4.5" />
          <span className={control.experimentId ? "sr-only sm:not-sr-only sm:text-sm sm:font-semibold" : "text-sm font-semibold"}>
            AgentShield
          </span>
        </Link>

        {hydrating ? (
          <span className="flex items-center gap-2 text-xs text-fg-muted">
            <Spinner /> Restoring session…
          </span>
        ) : control.experimentId && config ? (
          <>
            <div className={cn("flex min-w-0 items-center gap-2.5", outcome && "max-sm:hidden")}>
              {/* On a phone the outcome alone says the run is over. */}
              {/* Not "Complete" until the last events are on screen. */}
              <RunStatusBadge
                status={control.status === "finished" && !settled ? "running" : control.status}
              />
              <span
                className="hidden font-mono text-2xs text-fg-subtle sm:inline"
                title={control.experimentId}
              >
                {shortId(control.experimentId)}
              </span>
            </div>

            {/* A finished run has an outcome, not progress: a part-filled bar
                would read as stuck. */}
            {outcome ? (
              <span className="min-w-0 truncate text-xs text-fg-muted">{outcome}</span>
            ) : (
              <div className="flex min-w-20 max-w-56 flex-1 items-center gap-2">
                <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-line">
                  <div
                    className="h-full rounded-full bg-fg-subtle transition-[width] duration-300"
                    style={{ width: `${progress * 100}%` }}
                  />
                </div>
                <span className="shrink-0 font-mono text-2xs tabular text-fg-muted">
                  t{stream.tick}
                  <span className="text-fg-subtle">/{config.max_ticks}</span>
                </span>
              </div>
            )}

            <div className="ml-auto flex shrink-0 items-center gap-2 max-sm:gap-1">
              {control.status === "paused" ? (
                <Button size="sm" className={PHONE_ICON} onClick={resume} disabled={!canResume}>
                  <IconPlay className="size-3.5" />
                  <span className="max-sm:sr-only">Resume</span>
                </Button>
              ) : (
                <Button size="sm" className={cn(PHONE_ICON, outcome && "max-sm:hidden")} onClick={pause} disabled={!canPause}>
                  <IconPause className="size-3.5" />
                  <span className="max-sm:sr-only">Pause</span>
                </Button>
              )}
              <Button
                size="sm"
                className={PHONE_ICON}
                onClick={reset}
                disabled={!canReset}
                title="Stop this run and start an identical one from the same seed"
              >
                <IconRestart className="size-3.5" />
                <span className="max-sm:sr-only">Re-run</span>
              </Button>
              <SpeedSelect
                value={control.speed}
                disabled={!canSetSpeed}
                onChange={changeSpeed}
                className="hidden sm:block"
              />
            </div>
          </>
        ) : (
          <>
            <Badge severity="neutral">No active assessment</Badge>
            {pathname !== "/setup" && (
              <div className="ml-auto">
                <Link
                  href="/setup"
                  className="text-xs font-medium text-fg-muted transition-colors hover:text-fg"
                >
                  Go to Set up →
                </Link>
              </div>
            )}
          </>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="border-t border-critical-line bg-critical-soft px-4 py-1.5 text-xs text-fg"
        >
          {error}
        </p>
      )}
    </section>
  );
}
