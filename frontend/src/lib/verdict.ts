import type { ExperimentConfig, MetricsResponse } from "@/lib/api/client";
import { formatPercent } from "@/lib/format";
import { severityForRisk, type RunStatus, type Severity } from "@/lib/severity";

/** One plain sentence or two, built only from a run's own numbers, and the
 * severity of the dot beside it. */
export type Verdict = { severity: Severity; title: string; detail: string };

type Counts = { total: number; healthy: number; compromised: number; quarantined: number };

/** Why a run is over. It ends at its tick limit, or earlier once no
 * compromised agent borders a healthy one (backend engine `is_finished`). */
export function describeRunEnd(
  status: RunStatus,
  tick: number,
  maxTicks: number,
  counts: Counts,
): string | null {
  if (status === "stopped") return `Stopped at tick ${tick}`;
  if (status !== "finished") return null;
  if (counts.total > 0 && counts.compromised === counts.total) {
    return `Every agent compromised by tick ${tick}`;
  }
  if (counts.total > 0 && counts.compromised === 0) return `Contained at tick ${tick}`;
  if (tick >= maxTicks) return `Reached the ${maxTicks}-tick limit`;
  return `Spread stopped at tick ${tick}`;
}

/** The Results headline: how far it got, then what that cost. */
export function runVerdict(
  metrics: MetricsResponse,
  counts: Counts,
  config: Pick<ExperimentConfig, "defense_enabled">,
  finished: boolean,
): Verdict {
  const { total, healthy, compromised, quarantined } = counts;
  const working = `${healthy} of ${total} agents ${healthy === 1 ? "is" : "are"} still working`;
  const defense = config.defense_enabled ? "with the defense on" : "with no quarantine defense";
  const so = finished ? "" : " so far";

  let title: string;
  if (compromised === total) title = `The attack took every agent${so}, ${defense}.`;
  else if (compromised === 0) title = `The attack was contained${so}: no agent is still compromised.`;
  else title = `The attack holds ${compromised} of ${total} agents${so}, ${defense}.`;

  const notes: string[] = [];
  if (quarantined > 0) {
    notes.push(`The defense quarantined ${quarantined}, so ${working}.`);
  } else if (compromised < total) {
    notes.push(`${working[0].toUpperCase()}${working.slice(1)}.`);
  }
  if (metrics.security_plane_integrity < 1) {
    notes.push(
      `${formatPercent(1 - metrics.security_plane_integrity)} of the sentinels and security controls were compromised too.`,
    );
  }
  // Reach far beyond the spread reads as a contradiction unless it is said.
  const reach = metrics.blast_radius_fraction;
  if (compromised > 0 && reach - compromised / total >= 0.25) {
    notes.push(
      `The compromised agents could still reach ${formatPercent(reach)} of agents (the blast radius).`,
    );
  }

  const severity =
    healthy / total < 0.1 ? "critical" : severityForRisk(compromised / total);
  return { severity, title, detail: notes.join(" ") };
}

const OUTCOMES = [
  { key: "compromise_fraction", label: "compromised agents", better: "lower" },
  { key: "retained_utility", label: "agents still working", better: "higher" },
  { key: "security_plane_integrity", label: "security-plane integrity", better: "higher" },
] as const;

/** Did the change help? Judged on the three outcomes that matter, and only on
 * moves visible at the precision the table shows. */
export function retestVerdict(
  before: MetricsResponse,
  after: MetricsResponse,
  subject: string,
): Verdict {
  const better: string[] = [];
  const worse: string[] = [];
  for (const { key, label, better: direction } of OUTCOMES) {
    const from = formatPercent(before[key]);
    const to = formatPercent(after[key]);
    if (from === to) continue;
    const rose = after[key] > before[key];
    const text = `${label} ${rose ? "rose" : "fell"} from ${from} to ${to}`;
    (rose === (direction === "higher") ? better : worse).push(text);
  }

  const sentence = (parts: string[]) => {
    const text = parts.join(" and ");
    return `${text[0].toUpperCase()}${text.slice(1)}`;
  };
  const caveat =
    before.retained_utility < 0.1 && after.retained_utility < 0.1
      ? ` Even then, only ${formatPercent(after.retained_utility)} of agents are still working.`
      : "";

  if (better.length > 0 && worse.length > 0) {
    return {
      severity: "warn",
      title: `Mixed result for ${subject}.`,
      detail: `${sentence(better)}, but ${worse.join(" and ")}.${caveat}`,
    };
  }
  if (better.length > 0) {
    return {
      severity: "ok",
      title: `${subject[0].toUpperCase()}${subject.slice(1)} helped.`,
      detail: `${sentence(better)}.${caveat}`,
    };
  }
  if (worse.length > 0) {
    return {
      severity: "critical",
      title: `${subject[0].toUpperCase()}${subject.slice(1)} made things worse.`,
      detail: `${sentence(worse)}.`,
    };
  }
  return {
    severity: "neutral",
    title: `${subject[0].toUpperCase()}${subject.slice(1)} made no difference to the outcome.`,
    detail: "Compromised agents, working agents and security-plane integrity all ended the same.",
  };
}
