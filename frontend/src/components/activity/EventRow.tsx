import { SeverityDot } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import { formatEventMetadata } from "@/lib/format";
import type { Event } from "@/lib/stream/reducer";
import { eventLabel, eventSeverity } from "@/lib/vocabulary";

/**
 * One line of the event log. Reads as a sentence — *when*, *what*, *between
 * whom* — with the machine event type kept alongside the human label so the
 * log is still greppable against the backend's schema.
 */
export function EventRow({
  event,
  compact,
  onSelectAgent,
}: {
  event: Event;
  compact?: boolean;
  onSelectAgent?: (agentId: string) => void;
}) {
  const label = eventLabel(event.event_type, event.metadata ?? null);
  const severity = eventSeverity(event.event_type, event.metadata ?? null);
  const metadata = formatEventMetadata(event.metadata as Record<string, unknown> | null);
  const source = event.source_agent_id ?? event.agent_id ?? null;
  const target = event.target_agent_id ?? null;
  // Both ends of an attack have to fit a narrow row, so there an agent is just
  // its number ("000 → 012"); every other node type keeps its full id.
  const short = Boolean(compact && source && target);

  return (
    <li className={cn("flex items-center", compact ? "h-8 gap-2 max-sm:h-11" : "h-8 gap-2.5")}>
      <span className="w-8 shrink-0 font-mono text-xs tabular text-fg-subtle">t{event.sim_tick}</span>

      {/* The dot carries the severity; the label stays ink. */}
      <span className="flex shrink-0 items-center gap-2">
        <SeverityDot severity={severity} />
        <span className="text-xs font-medium text-fg">{label}</span>
      </span>

      {(source || target) && (
        <span
          className={cn(
            "truncate font-mono text-xs text-fg-muted",
            // Compact rows live in a narrow side panel and must give way; the
            // full-width log keeps ids intact and lets metadata truncate instead.
            compact ? "min-w-0 flex-1" : "shrink-0",
          )}
        >
          {source && <ClickableId id={source} short={short} onSelect={onSelectAgent} />}
          {source && target && <span className="text-fg-subtle"> → </span>}
          {target && <ClickableId id={target} short={short} onSelect={onSelectAgent} />}
        </span>
      )}

      {metadata && !compact && (
        <span className="ml-auto min-w-0 flex-1 truncate text-right font-mono text-2xs text-fg-subtle">
          {metadata}
        </span>
      )}
    </li>
  );
}

function ClickableId({
  id,
  short,
  onSelect,
}: {
  id: string;
  short?: boolean;
  onSelect?: (id: string) => void;
}) {
  const text = short ? id.replace(/^agent-/, "") : id;
  if (!onSelect) return <span title={id}>{text}</span>;
  return (
    <button
      type="button"
      onClick={() => onSelect(id)}
      title={id}
      aria-label={id}
      className="rounded-xs transition-colors hover:text-fg hover:underline"
    >
      {text}
    </button>
  );
}
