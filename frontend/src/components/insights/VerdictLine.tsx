import { SeverityDot } from "@/components/ui/Badge";
import { cn } from "@/lib/cn";
import type { Verdict } from "@/lib/verdict";

/** The answer in words, above the numbers it was read from. */
export function VerdictLine({
  verdict,
  large,
  className,
}: {
  verdict: Verdict;
  /** A screen's headline rather than a note on one table. */
  large?: boolean;
  className?: string;
}) {
  return (
    <div role="status" className={cn("flex items-start gap-2.5", className)}>
      <SeverityDot severity={verdict.severity} className={large ? "mt-2.5" : "mt-1.5"} />
      <div className="min-w-0">
        <p className={cn("text-fg", large ? "text-xl font-semibold" : "text-sm font-medium")}>{verdict.title}</p>
        {verdict.detail && <p className="mt-1 max-w-3xl text-sm text-fg-muted">{verdict.detail}</p>}
      </div>
    </div>
  );
}
