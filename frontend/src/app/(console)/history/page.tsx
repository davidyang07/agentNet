"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { PageHeader } from "@/components/shell/AppShell";
import { Badge, ConfigChip } from "@/components/ui/Badge";
import { Button, ButtonLink, SegmentedControl } from "@/components/ui/Button";
import { Panel } from "@/components/ui/Panel";
import { Mono, TableWrap, Td, Th, Tr } from "@/components/ui/Table";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/States";
import { listExperiments, type ExperimentListItem, type RunOrigin } from "@/lib/api/client";
import { formatTimestamp, shortId } from "@/lib/format";
import { scenarioMeta } from "@/lib/vocabulary";
import { cn } from "@/lib/cn";
import { explainError } from "@/lib/errors";

type StatusFilter = "all" | "finished" | "stopped" | "incomplete";
type DefenseFilter = "all" | "true" | "false";
type ScopeFilter = "assessments" | "all";

// Fix & re-test starts two runs per re-test; listing them by default would
// bury the assessments an operator launched.
const SCOPE_OPTIONS = [
  { value: "assessments" as const, label: "Assessments" },
  { value: "all" as const, label: "Include re-tests" },
];

const ORIGIN_LABEL: Record<Exclude<RunOrigin, "assessment">, string> = {
  fix_trial: "Fix re-test",
  defense_check: "Defense check",
};

const STATUS_OPTIONS = [
  { value: "all" as const, label: "All" },
  { value: "finished" as const, label: "Completed" },
  { value: "stopped" as const, label: "Stopped" },
  { value: "incomplete" as const, label: "Incomplete" },
];

const DEFENSE_OPTIONS = [
  { value: "all" as const, label: "Any defense" },
  { value: "true" as const, label: "Defended" },
  { value: "false" as const, label: "Undefended" },
];

function toListParams(status: StatusFilter, defenseEnabled: DefenseFilter, scope: ScopeFilter) {
  return {
    status: status === "all" ? undefined : status,
    defenseEnabled: defenseEnabled === "all" ? undefined : defenseEnabled === "true",
    origin: scope === "assessments" ? ("assessment" as const) : undefined,
  };
}

// Keyed by `${status}-${defenseEnabled}` in the parent so a filter change
// remounts this fresh -- mirrors the remount-by-key convention used for the
// live view, and keeps the mount effect's only setState calls inside the
// fetch's resolution callbacks (react-hooks/set-state-in-effect).
function HistoryList({
  status,
  defenseEnabled,
  scope,
  selected,
  onToggleSelect,
  onRetry,
}: {
  status: StatusFilter;
  defenseEnabled: DefenseFilter;
  scope: ScopeFilter;
  selected: string[];
  onToggleSelect: (id: string) => void;
  onRetry: () => void;
}) {
  const [items, setItems] = useState<ExperimentListItem[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    listExperiments(toListParams(status, defenseEnabled, scope)).then(
      (resp) => {
        if (cancelled) return;
        setItems(resp.items);
        setNextCursor(resp.next_cursor);
        setLoading(false);
      },
      (err: unknown) => {
        if (cancelled) return;
        setError(explainError(err));
        setLoading(false);
      },
    );
    return () => {
      cancelled = true;
    };
    // status/defenseEnabled are fixed props for this component's lifetime --
    // the parent remounts it (via `key`) when a filter changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMore() {
    if (!nextCursor) return;
    setLoading(true);
    try {
      const resp = await listExperiments({
        ...toListParams(status, defenseEnabled, scope),
        cursor: nextCursor,
      });
      setItems((prev) => [...prev, ...resp.items]);
      setNextCursor(resp.next_cursor);
    } catch (err) {
      setError(explainError(err));
    } finally {
      setLoading(false);
    }
  }

  if (error) {
    return (
      <ErrorState
        className="m-4"
        title="Run history isn't available"
        detail={error}
        action={
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={onRetry}>
              Try again
            </Button>
            <ButtonLink size="sm" href="/setup">
              Launch an assessment
            </ButtonLink>
          </div>
        }
      />
    );
  }

  if (loading && items.length === 0) {
    return (
      <div className="flex flex-col gap-2 p-4">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="No persisted runs match"
        description="Every assessment is persisted event by event as it runs. Launch one, or widen the filters above."
        action={
          <ButtonLink href="/setup" size="sm" variant="primary">
            Launch an assessment
          </ButtonLink>
        }
      />
    );
  }

  return (
    <>
      {/* A phone gets one block per run: the table's outcome and Replay columns
          would be off-screen there. */}
      <ul className="divide-y divide-line sm:hidden">
        {items.map((item) => {
          const isSelected = selected.includes(item.experiment_id);
          const scenarios = item.config.active_scenarios ?? [];
          return (
            <li
              key={item.experiment_id}
              className={cn("flex items-center gap-1 py-2 pr-3", isSelected && "bg-accent-soft")}
            >
              <label className="flex size-11 shrink-0 items-center justify-center">
                <input
                  type="checkbox"
                  className="size-4 accent-accent"
                  checked={isSelected}
                  onChange={() => onToggleSelect(item.experiment_id)}
                  aria-label={`Select ${item.experiment_id} for comparison`}
                />
              </label>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-fg">
                  {scenarios.length > 0 ? scenarioMeta(scenarios[0]).label : "No attack"}
                  {scenarios.length > 1 && ` +${scenarios.length - 1}`}
                </p>
                <p className="text-xs text-fg-muted">
                  {outcomeLabel(item)} · defense {item.config.defense_enabled ? "on" : "off"}
                  {item.is_complete !== true && " · incomplete log"}
                </p>
                <p className="truncate text-xs text-fg-subtle">
                  <span className="font-mono">{shortId(item.experiment_id)}</span> ·{" "}
                  {formatTimestamp(item.created_at)}
                  {item.origin !== "assessment" && ` · ${ORIGIN_LABEL[item.origin]}`}
                </p>
              </div>
              <ButtonLink size="sm" href={`/history/${item.experiment_id}`}>
                Replay
              </ButtonLink>
            </li>
          );
        })}
      </ul>

      <TableWrap className="hidden sm:block">
        <thead>
          <tr>
            <Th className="w-9">
              <span className="sr-only">Select for comparison</span>
            </Th>
            <Th>Run</Th>
            <Th>Started</Th>
            <Th className="text-right">Seed</Th>
            <Th className="text-right">Agents</Th>
            <Th>Attack</Th>
            <Th>Defense</Th>
            <Th>Outcome</Th>
            <Th className="w-20">
              <span className="sr-only">Replay</span>
            </Th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const isSelected = selected.includes(item.experiment_id);
            const scenarios = item.config.active_scenarios ?? [];
            return (
              <Tr key={item.experiment_id} selected={isSelected}>
                <Td>
                  <input
                    type="checkbox"
                    className="accent-accent"
                    checked={isSelected}
                    onChange={() => onToggleSelect(item.experiment_id)}
                    aria-label={`Select ${item.experiment_id} for comparison`}
                  />
                </Td>
                <Td className="whitespace-nowrap">
                  <Mono>{shortId(item.experiment_id)}</Mono>
                  {item.origin !== "assessment" && (
                    <Badge severity="neutral" className="ml-2">
                      {ORIGIN_LABEL[item.origin]}
                    </Badge>
                  )}
                </Td>
                <Td className="whitespace-nowrap">{formatTimestamp(item.created_at)}</Td>
                <Td className="text-right font-mono text-fg">{item.seed}</Td>
                <Td className="text-right font-mono text-fg">{item.config.node_count}</Td>
                <Td>
                  {/* One line per run: on a narrow screen the table scrolls
                      sideways rather than growing every row. */}
                  <span className="flex items-center gap-1">
                    {scenarios.length === 0 ? (
                      <span className="text-fg-subtle">—</span>
                    ) : (
                      <Badge severity="neutral">{scenarioMeta(scenarios[0]).label}</Badge>
                    )}
                    {scenarios.length > 1 && (
                      <span
                        className="text-2xs text-fg-subtle"
                        title={scenarios.slice(1).map((s) => scenarioMeta(s).label).join(", ")}
                      >
                        +{scenarios.length - 1}
                      </span>
                    )}
                  </span>
                </Td>
                <Td>
                  {item.config.defense_enabled ? (
                    <Badge severity="ok">On</Badge>
                  ) : (
                    <Badge severity="warn">Off</Badge>
                  )}
                </Td>
                <Td className="whitespace-nowrap">
                  {outcomeLabel(item)}
                  {/* Log integrity is only worth a mark when it fails. */}
                  {item.is_complete !== true && (
                    <Badge
                      severity="warn"
                      className="ml-2"
                      title="A gap was detected in this run's persisted event log, or it was never finalized"
                    >
                      Incomplete log
                    </Badge>
                  )}
                </Td>
                <Td className="whitespace-nowrap text-right">
                  <Link
                    href={`/history/${item.experiment_id}`}
                    className="text-xs font-medium text-fg-muted transition-colors hover:text-fg"
                  >
                    Replay →
                  </Link>
                </Td>
              </Tr>
            );
          })}
        </tbody>
      </TableWrap>

      {nextCursor && (
        <div className="border-t border-line px-4 py-3">
          <Button size="sm" onClick={() => void loadMore()} disabled={loading}>
            {loading ? "Loading…" : "Load more"}
          </Button>
        </div>
      )}
    </>
  );
}

/** "Completed at t57" — the same words as the outcome filter above the list. */
function outcomeLabel(item: ExperimentListItem): string {
  const status =
    item.final_status === "finished"
      ? "Completed"
      : item.final_status === "stopped"
        ? "Stopped"
        : "In progress";
  return item.final_sim_tick === null ? status : `${status} at t${item.final_sim_tick}`;
}

export default function HistoryPage() {
  // Bumped by "Try again", which remounts the list and so refetches it.
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<StatusFilter>("all");
  const [defenseEnabled, setDefenseEnabled] = useState<DefenseFilter>("all");
  const [scope, setScope] = useState<ScopeFilter>("assessments");
  // Selection for comparison -- at most two, FIFO eviction on a third pick,
  // deliberately a plain list rather than a Set for stable A/B ordering.
  const [selected, setSelected] = useState<string[]>([]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  return (
    <div className="flex flex-col">
      <PageHeader
        title="Runs"
        description="Every assessment, kept as it ran. Replay one, or select two to compare."
        actions={
          selected.length === 2 ? (
            <ButtonLink
              variant="primary"
              href={`/history/compare?a=${selected[0]}&b=${selected[1]}`}
            >
              Compare selected
            </ButtonLink>
          ) : (
            <span className="text-2xs text-fg-subtle">
              Select two runs to compare {selected.length === 1 && "(1 selected)"}
            </span>
          )
        }
      />

      <div className="p-4 lg:p-5">
        <Panel flush>
          <div className="flex flex-wrap items-center gap-3 border-b border-line px-3 py-2">
            <SegmentedControl
              ariaLabel="Which runs to list"
              value={scope}
              onChange={setScope}
              options={SCOPE_OPTIONS}
            />
            <SegmentedControl
              ariaLabel="Filter by outcome"
              value={status}
              onChange={setStatus}
              options={STATUS_OPTIONS}
            />
            <SegmentedControl
              ariaLabel="Filter by defense posture"
              value={defenseEnabled}
              onChange={setDefenseEnabled}
              options={DEFENSE_OPTIONS}
            />
            {selected.length > 0 && (
              <div className="ml-auto flex items-center gap-1.5">
                {selected.map((id, index) => (
                  <ConfigChip key={id} label={index === 0 ? "A" : "B"} value={shortId(id)} />
                ))}
                <Button size="sm" variant="ghost" onClick={() => setSelected([])}>
                  Clear
                </Button>
              </div>
            )}
          </div>

          <HistoryList
            key={`${status}-${defenseEnabled}-${scope}-${attempt}`}
            status={status}
            defenseEnabled={defenseEnabled}
            scope={scope}
            selected={selected}
            onToggleSelect={toggleSelect}
            onRetry={() => setAttempt((n) => n + 1)}
          />
        </Panel>
      </div>
    </div>
  );
}
