import { SeverityDot } from "@/components/ui/Badge";
import { SEVERITY_BG, type Severity } from "@/lib/severity";
import { cn } from "@/lib/cn";

/** Every agent in one bar: who the attacker holds, who the defense isolated,
 * and who is still working. */
export function OutcomeBar({
  counts,
  className,
}: {
  counts: { total: number; healthy: number; compromised: number; quarantined: number };
  className?: string;
}) {
  const parts: Array<{ label: string; value: number; severity: Severity }> = [
    { label: "Compromised", value: counts.compromised, severity: "critical" },
    { label: "Quarantined", value: counts.quarantined, severity: "contained" },
    { label: "Still working", value: counts.healthy, severity: "neutral" },
  ];
  return (
    <div className={className}>
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full">
        {parts
          .filter((part) => part.value > 0)
          .map((part) => (
            <span
              key={part.label}
              className={cn("h-full min-w-1", SEVERITY_BG[part.severity])}
              style={{ flexGrow: part.value, flexBasis: 0 }}
            />
          ))}
      </div>
      <ul className="mt-2.5 flex flex-wrap gap-x-5 gap-y-1 text-xs">
        {parts.map((part) => (
          <li key={part.label} className="flex items-center gap-1.5">
            <SeverityDot severity={part.severity} />
            <span className="font-mono tabular text-fg">{part.value}</span>
            <span className="text-fg-muted">{part.label}</span>
          </li>
        ))}
        <li className="text-fg-subtle">of {counts.total} agents</li>
      </ul>
    </div>
  );
}
