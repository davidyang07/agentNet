import { describe, expect, it } from "vitest";

import type { MetricsResponse } from "@/lib/api/client";

import { describeRunEnd, retestVerdict, runVerdict } from "./verdict";

const metrics = (over: Partial<MetricsResponse>) =>
  ({
    compromise_fraction: 0,
    blast_radius_fraction: 0,
    retained_utility: 1,
    security_plane_integrity: 1,
    ...over,
  }) as MetricsResponse;
const counts = (healthy: number, compromised: number, quarantined: number) => ({
  total: healthy + compromised + quarantined,
  healthy,
  compromised,
  quarantined,
});

describe("describeRunEnd", () => {
  it("says nothing while the run is live", () => {
    expect(describeRunEnd("running", 5, 200, counts(50, 10, 0))).toBeNull();
    expect(describeRunEnd("paused", 5, 200, counts(50, 10, 0))).toBeNull();
  });
  it.each([
    ["finished", 7, 200, counts(56, 0, 4), "Contained at tick 7"],
    ["finished", 58, 200, counts(0, 60, 0), "Every agent compromised by tick 58"],
    ["finished", 63, 120, counts(1, 17, 42), "Spread stopped at tick 63"],
    ["finished", 60, 60, counts(98, 2, 0), "Reached the 60-tick limit"],
    ["stopped", 12, 200, counts(50, 10, 0), "Stopped at tick 12"],
  ] as const)("%s at t%i of %i", (status, tick, max, split, expected) => {
    expect(describeRunEnd(status, tick, max, split)).toBe(expected);
  });
});

describe("runVerdict", () => {
  it("reports the quarantine cost beside the compromise", () => {
    const v = runVerdict(
      metrics({ blast_radius_fraction: 0.28, security_plane_integrity: 0.67 }),
      counts(1, 17, 42),
      { defense_enabled: true },
      true,
    );
    expect(v.title).toBe("The attack holds 17 of 60 agents, with the defense on.");
    expect(v.detail).toContain("quarantined 42, so 1 of 60 agents is still working");
    expect(v.detail).toContain("33% of the sentinels and security controls");
    expect(v.severity).toBe("critical");
  });
  it("explains a blast radius far larger than the spread", () => {
    const v = runVerdict(
      metrics({ blast_radius_fraction: 1 }),
      counts(98, 2, 0),
      { defense_enabled: false },
      true,
    );
    expect(v.detail).toContain("could still reach 100% of agents");
  });
  it("says so when every agent fell, and when the run is not over", () => {
    expect(
      runVerdict(metrics({}), counts(0, 60, 0), { defense_enabled: false }, true).title,
    ).toBe("The attack took every agent, with no quarantine defense.");
    expect(
      runVerdict(metrics({}), counts(50, 10, 0), { defense_enabled: false }, false).title,
    ).toContain("so far");
  });
});

describe("retestVerdict", () => {
  it("calls a clear improvement an improvement", () => {
    const v = retestVerdict(
      metrics({ compromise_fraction: 1, retained_utility: 0 }),
      metrics({ compromise_fraction: 0, retained_utility: 0.93 }),
      "the fix",
    );
    expect(v.severity).toBe("ok");
    expect(v.detail).toBe(
      "Compromised agents fell from 100% to 0% and agents still working rose from 0% to 93%.",
    );
  });
  it("does not hide what got worse", () => {
    const v = retestVerdict(
      metrics({ compromise_fraction: 0.28, retained_utility: 0.02, security_plane_integrity: 0.67 }),
      metrics({ compromise_fraction: 0.2, retained_utility: 0.03, security_plane_integrity: 0.57 }),
      "the fix",
    );
    expect(v.title).toBe("Mixed result for the fix.");
    expect(v.detail).toContain("but security-plane integrity fell from 67% to 57%");
    expect(v.detail).toContain("Even then, only 3% of agents are still working");
  });
  it("reports a fix that hurt, and one that did nothing", () => {
    expect(
      retestVerdict(metrics({}), metrics({ compromise_fraction: 0.3 }), "the fix").severity,
    ).toBe("critical");
    expect(
      retestVerdict(metrics({}), metrics({ compromise_fraction: 0.001 }), "the fix").title,
    ).toBe("The fix made no difference to the outcome.");
  });
});
