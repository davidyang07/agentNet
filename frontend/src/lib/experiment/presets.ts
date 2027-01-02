import type { ExperimentConfig } from "@/lib/api/client";

/** SPEC §6.2's canonical demo config, plus the security-graph and scenario
 * fields the backend defaults — stated explicitly so the form always shows
 * the same values the backend would apply. */
export const DEFAULT_CONFIG: ExperimentConfig = {
  seed: 42,
  node_count: 60,
  edge_density: 2,
  software_type_count: 3,
  p_same: 0.15,
  p_cross: 0.03,
  max_ticks: 200,
  detector_sensitivity: 0.2,
  defense_enabled: true,
  initial_compromised: "highest_degree",
  real_agent_count: 0,
  model_provider: "mock",
  model_name: "qwen-mock",
  model_max_tokens: 64,
  model_timeout_s: 20,
  model_max_retries: 1,
  model_max_concurrency: 4,
  model_max_requests_per_experiment: 500,
  tool_count: 0,
  credential_count: 0,
  resource_count: 0,
  sentinel_count: 0,
  active_scenarios: ["propagation", "prompt_injection"],
  adaptive_detection_threshold: 0.3,
  false_quarantine_rate: 0,
  sentinel_compromise_rate: 0,
  attestation_replay_rate: 0,
  byzantine_collusion_rate: 0,
  inference_fraction: 1,
  inference_placement: "random",
  topology: "barabasi_albert",
  signature_bits: 64,
  strain_benign_distance: 32,
  mutation_rate: 0,
  mutation_bits: 1,
  immunity_enabled: false,
  immunity_coverage: 1,
  immunity_placement: "random",
  signature_radius: 0,
  signature_delay_ticks: 1,
  preseed_patient_zero_signature: false,
  benign_probes_per_tick: 1,
  detector_ramp_ticks: 0,
  detector_false_positive_rate: 0,
  response_mode: "quarantine",
  suspicious_transmission_factor: 0.5,
  review_ticks: 5,
};

/**
 * Backend `Field(...)` bounds, mirrored for UX only — the backend remains the
 * source of truth and re-validates every value (BRIEF §6).
 */
export const BOUNDS = {
  node_count: [25, 100],
  edge_density: [1, 5],
  software_type_count: [1, 5],
  p_same: [0, 1],
  p_cross: [0, 1],
  max_ticks: [1, 2000],
  detector_sensitivity: [0, 1],
  real_agent_count: [0, 20],
  tool_count: [0, 20],
  credential_count: [0, 20],
  resource_count: [0, 20],
  sentinel_count: [0, 5],
  adaptive_detection_threshold: [0, 1],
  false_quarantine_rate: [0, 1],
  sentinel_compromise_rate: [0, 1],
  attestation_replay_rate: [0, 1],
  byzantine_collusion_rate: [0, 1],
  inference_fraction: [0, 1],
  signature_bits: [8, 256],
  strain_benign_distance: [0, 256],
  mutation_rate: [0, 1],
  mutation_bits: [1, 64],
  immunity_coverage: [0, 1],
  signature_radius: [0, 256],
  signature_delay_ticks: [0, 50],
  benign_probes_per_tick: [0, 10],
  detector_ramp_ticks: [0, 50],
  detector_false_positive_rate: [0, 1],
  suspicious_transmission_factor: [0, 1],
  review_ticks: [1, 100],
} as const satisfies Record<string, readonly [number, number]>;

/** Fields the backend also caps at `signature_bits` (a strain is that many
 * bits, so no distance or flip count can exceed it). */
export const WITHIN_SIGNATURE_BITS = [
  "strain_benign_distance",
  "mutation_bits",
  "signature_radius",
] as const;

export function clamp(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export type Preset = {
  id: string;
  label: string;
  /** One short line for the preset's card. */
  summary: string;
  description: string;
  config: ExperimentConfig;
};

/**
 * Starting points, not magic. Each is an ordinary `ExperimentConfig` the form
 * loads and the user can then edit — they exist because "which of 24 fields
 * do I change to see a sentinel get subverted?" is not a question a first-time
 * viewer should have to answer.
 */
export const PRESETS: readonly Preset[] = [
  {
    id: "undefended",
    label: "Undefended control",
    summary: "No defense, so the attack spreads unchecked.",
    description:
      "No quarantine defense, so one compromised agent spreads unchecked. Fix & re-test then runs the same attack with the defense on.",
    config: {
      ...DEFAULT_CONFIG,
      defense_enabled: false,
      tool_count: 6,
      credential_count: 4,
      resource_count: 3,
      sentinel_count: 2,
      active_scenarios: ["propagation"],
    },
  },
  {
    id: "baseline",
    label: "Baseline propagation",
    summary: "The same spread, with infected agents quarantined.",
    description:
      "Homogeneous agent mesh, lateral compromise spread, anomaly-detection defense enabled.",
    // The backend's default scenarios also list prompt injection, which needs
    // LLM-backed agents and is a no-op here; the baseline is propagation only.
    config: { ...DEFAULT_CONFIG, active_scenarios: ["propagation"] },
  },
  {
    id: "security-plane",
    label: "Security-plane assault",
    summary: "Goes after the sentinels and credentials too.",
    description:
      "Tools, credentials and sentinels in play; the attacker subverts a sentinel, replays an attestation, and colludes to exceed credential scope.",
    config: {
      ...DEFAULT_CONFIG,
      max_ticks: 120,
      tool_count: 6,
      credential_count: 4,
      resource_count: 3,
      sentinel_count: 2,
      sentinel_compromise_rate: 0.08,
      attestation_replay_rate: 0.05,
      byzantine_collusion_rate: 0.05,
      false_quarantine_rate: 0.05,
      active_scenarios: [
        "propagation",
        "sentinel_compromise",
        "attestation",
        "byzantine_collusion",
      ],
    },
  },
  {
    id: "adaptive",
    label: "Adaptive attacker",
    summary: "Turns stealthy when agents start getting caught.",
    description:
      "An attacker that watches the quarantine rate each tick and switches between aggressive and stealthy targeting.",
    config: {
      ...DEFAULT_CONFIG,
      seed: 7,
      node_count: 80,
      max_ticks: 150,
      detector_sensitivity: 0.5,
      tool_count: 8,
      credential_count: 5,
      resource_count: 4,
      sentinel_count: 3,
      active_scenarios: ["adaptive_attacker"],
    },
  },
  {
    id: "immune-memory",
    label: "Immune memory",
    summary: "Agents share the attack's signature and block it.",
    description:
      "A random graph where each infection would cause about 3 more. Shared immune memory, pre-seeded with patient zero's signature, on 90% of agents holds R below 1.",
    // The agentshield gate's canonical immunity case (backend
    // app/benchmark/epidemiology.py IMMUNITY_BASE at 90% coverage), at the
    // API's 100-agent limit: at seed 42, R0 0.5 and final size 0.02, against
    // 3.3 and 1.0 with no coverage.
    config: {
      ...DEFAULT_CONFIG,
      node_count: 100,
      topology: "erdos_renyi",
      edge_density: 3,
      p_same: 0.4,
      p_cross: 0.4,
      max_ticks: 60,
      defense_enabled: false,
      initial_compromised: "random_node",
      immunity_enabled: true,
      immunity_coverage: 0.9,
      preseed_patient_zero_signature: true,
      strain_benign_distance: 12,
      active_scenarios: ["propagation"],
    },
  },
] as const;

/** What Set up opens with when there is no run yet: an attack that visibly
 * spreads, and a finding whose re-test clearly changes the result. */
export const FIRST_RUN_PRESET: Preset = PRESETS[0];
