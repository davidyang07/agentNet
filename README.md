# AgentShield

**A multi-agent adversarial resilience platform.** AgentShield models fleets of interconnected
agents, tools/MCP servers, credentials, resources, and security controls as a typed security
graph, runs reproducible adversarial scenarios against them, measures how far compromise spreads
and what the defense costs, then recommends fixes and re-tests them — all in one console.

Its design takes inspiration from immune-system-style agent defenses that use embedding-based
behavior analysis and shared threat signatures to contain self-replicating prompt attacks —
notably [AEGIS](https://github.com/gaiarobotics/aegis) (Agent Embedding Guard & Immune System) and
Michael Barnathan's work on prompt worms in multi-agent spaces. AgentShield is the other half of that
picture: the environment where such defenses can be attacked, measured, and compared.

## The console

The console is the assessment workflow itself: four numbered steps in the sidebar, one job per
screen, each ending with the way to the next. Every piece of information lives on exactly one
screen. A persistent run-context bar keeps the live WebSocket connected as you move between them.
The landing page at `/` is one screen: what AgentShield does, the four steps, and the way in —
**Start an assessment**, or **Resume run** when one is active.

| Step | Screen | What it answers |
|---|---|---|
| 1 | **Set up** (`/setup`) | What are we testing? Pick a preset (including **Immune memory**, a herd-immunity case), or set agents, seed, attacks and defense. Tuning parameters — topology, attack surface, who can spread, worm strains, immune memory, detection and response — sit under Advanced settings. The run opens in Watch. |
| 2 | **Watch** (`/watch`) | What is happening? The typed security graph coloured by compromise (agents flagged under graduated response in amber), the outbreak curve under it, and live events beside it. Select a node to trace it back to patient zero, or trace an attack path between two nodes. Opened mid-run or after it, the curve still starts at tick 0. |
| 3 | **Results** (`/results`) | How bad was it, and what did the defense cost? Four headline numbers; R(t) and the epidemic numbers (R0, final size, peak, and immune-memory block rates when it is on); then the other metrics (definitions on demand), the attack surface and the top choke points. |
| 4 | **Fix & re-test** (`/fix`) | What should change, and does it work? Findings as config changes, each re-tested before → after from the same seed and listing only the metrics that moved — plus a defense on vs off check. |
| — | **Runs** (`/history`) | Every assessment you ran — the extra runs Fix & re-test starts are one switch away — with a filterable table, deterministic replay, and comparison of any two persisted runs. |

![Watch — the security graph, outbreak curve and live events](docs/screenshots/watch.jpg)

*Watch: colour is security state, shape and size are node type. Selecting a node traces its
compromise chain back to patient zero and lists what it can reach.*

![Results — headline numbers, R(t), the epidemic numbers, and the other metrics](docs/screenshots/results.jpg)

*Results: the four headline numbers; R(t), each infection cohort's mean offspring against the
R = 1 threshold, with the numbers read from the infection tree; then the other metrics, what the
attacker took, and where containing it matters most. **Definitions** shows the formula the backend
computes each metric from; **Run details** shows the seed and configuration that reproduce every
number.*

![Fix & re-test — a finding and its validated before/after](docs/screenshots/fix.jpg)

*Fix & re-test: each finding is a before → after config change, and **Validate fix** runs both to
completion and lists every metric that moved — including when a fix makes something else worse.*

Colour is reserved for security state and finding severity, never decoration; node **type** is
carried by shape and size, so a compromised sentinel and a compromised agent stay distinguishable.

## Architecture

- **`backend/`** — FastAPI over a pure, synchronous, deterministic simulation engine
  (`app/engine/`), a security/quarantine engine (`app/security/`), an async orchestrator owning the
  tick loop and pause/resume/speed (`app/orchestrator/`), and a normalized event stream over
  WebSocket (`app/events/`, `app/api/ws.py`).
- **`frontend/`** — Next.js + TypeScript. An `ExperimentProvider` above the app shell owns control
  state and the live socket, so navigation never interrupts a run. A Sigma.js/Graphology graph is
  the hero visual, driven entirely by a pure reducer (`src/lib/stream/reducer.ts`) that replays the
  event stream — the frontend never simulates anything itself.
- **`backend/app/gateway/`** — a provider-agnostic Model Gateway with per-experiment
  timeout/retry/concurrency/budget controls, wrapping a deterministic `MockProvider` or a
  `VLLMProvider` against any OpenAI-compatible endpoint.
- **`backend/app/agents/`** — the Agent Runtime, where "real" agents attempt lateral prompt
  injection against a neighbor's own model call, through the Model Gateway. By default that model
  is the deterministic `MockProvider`; it is an actual LLM only when `model_provider: "vllm"` points
  at a model server. It sits outside `app/engine/` because model calls are async I/O the engine's
  pure `step()` contract forbids.
- **`docker-compose.yml`** — Postgres with a healthcheck and a named volume, so history survives
  `down && up`. A `PostgresWriter` subscribes to the same live event stream the WebSocket does; the
  simulation stays fully in-memory, so a DB outage affects only the durable record, never the run.

## Security graph, scenarios, metrics, remediation

The graph is typed — agents, tools/MCP servers, credentials, resources, and sentinels, connected by
communication, trust, tool/resource access, credential use, monitoring, and quarantine-authority
edges — and scenarios are pluggable via the `active_scenarios` config field.

- **Scenarios** — `propagation` (probabilistic attacker), `adaptive_attacker` (deterministic
  observe → choose → attack → adapt, switching between aggressive highest-degree and stealthy
  lowest-degree targeting based on the observed quarantine rate), `sentinel_compromise` (a
  subverted sentinel poisons shared threat memory and suppresses detections for everyone it
  watches), `attestation` (stale-nonce replay), and `byzantine_collusion` (two agents jointly
  exceed a credential scope neither could alone), plus a `false_quarantine_rate` for subverted
  quarantine authority. Each security-plane attack defaults to a strict no-op.
- **Population** — `topology` picks Barabási–Albert (default) or Erdős–Rényi with the same edge
  count, and `inference_fraction`/`inference_placement` (random, hubs, periphery) set which agents
  can run inference. A compromised agent that can't is a dead end: it never attacks.
- **Worm strains** — with `mutation_rate > 0`, every infection carries a `signature_bits`-bit strain
  that may mutate on each transmission, starting `strain_benign_distance` bits from benign behaviour.
- **Shared immune memory** — with `immunity_enabled`, a detection publishes the worm's strain as a
  signature. Participating agents (`immunity_coverage`, placed at random, on hubs or on the
  periphery) adopt it after `signature_delay_ticks`, and block attacks whose strain is within
  `signature_radius` bits. A wider radius catches more variants and blocks more benign traffic
  (`benign_block_rate`). A subverted sentinel's poisoned signatures now cost real benign traffic.
- **Realistic detection** — `detector_ramp_ticks` makes detection probability rise after compromise,
  and `detector_false_positive_rate` adds the detector's own errors on uninfected agents.
  `response_mode: "graduated"` makes a first detection advisory: the agent turns `SUSPICIOUS` and
  transmits at `suspicious_transmission_factor`. A second detection quarantines it, and with none
  within `review_ticks` it is released.
- **Analysis** — `GET /api/experiments/{id}/graph` and
  `.../analysis/{attack-paths,blast-radius,critical-nodes,provenance}` compute reachability, blast
  radius, choke points, and compromise provenance on demand from the live experiment.
- **Metrics** — `.../metrics` returns compromise fraction, retained utility, blast-radius fraction,
  privileged exposure, security-plane integrity, attack success rate, false-quarantine rate,
  detection latency, containment latency, model-gateway failures, and epidemic measures (R0
  estimate, serial interval, final size, peak prevalence) — each with an exact definition in
  `docs/PLAN.md` §6. `.../epidemic` returns the epidemic curve, R(t) per infection cohort, and
  the infection tree by generation.
- **Remediation** — `.../remediation` returns deterministic, rule-based recommendations (raise
  `detector_sensitivity`, enable `defense_enabled`, raise `sentinel_count`) whenever the relevant
  metric degrades. Re-testing one is just another experiment plus the comparison view.
- **Export** — `.../otel-trace` emits the event log as an OTLP/JSON trace for any
  OpenTelemetry-compatible backend (409 once a live run has outgrown the 2,000-event in-memory
  window, rather than a partial trace).

Every live endpoint has a `.../replay/...` twin that reconstructs a persisted run's exact final
state from `(seed, config, final_sim_tick)` and mirrors the live response shape field-for-field, so
history, comparison, and the insights sidebar work identically on past runs.

## Getting started

```bash
make dev        # Postgres + backend :8000 + frontend :3000, hot-reloading mounted source
make up         # the production images as built, recording the commit on every run
```

Or run the two halves directly:

```bash
cd backend && python3 -m venv .venv && .venv/bin/pip install -r requirements-dev.lock && .venv/bin/pip install --no-deps -e . && .venv/bin/uvicorn app.main:app --reload
cd frontend && npm install && npm run dev
```

Open `http://localhost:3000` and choose **Start an assessment** (or go straight to
`http://localhost:3000/setup`). Five presets (undefended control, which it opens on, baseline
propagation, security-plane assault, adaptive attacker, immune memory) seed a full configuration; every field is an
`ExperimentConfig` key sent verbatim to `POST /api/experiments`, with the machine name shown
under each label once Advanced settings is open, so a run stays reproducible from the UI alone. Pick your scenarios, click
**Launch assessment**, and the run-context bar takes over with status, tick progress, and
Pause / Resume / Re-run / speed on every screen. **Re-run** repeats config and seed exactly; the
active run is remembered per browser tab across reloads.

## History and replay

Every run is persisted event by event as it happens, with its origin: an `assessment` the
operator launched, or one arm of a `fix_trial` or `defense_check` that Fix & re-test ran
(`POST /api/experiments?origin=…`; `GET /api/experiments?origin=assessment` lists only the
operator's own). **Runs** (`/history`) lists assessments by default — **Include re-tests** shows
the rest, badged — and marks any run whose event log isn't provably complete. **Replay** opens
`/history/[id]` — the same topology, inspector, and event log as the live view, driven entirely
client-side from a single fetch, with play/pause/speed/scrub and reconstructed final metrics. It
warns when the run was recorded by a different build, whose engine may not reproduce it exactly.
Select two rows and **Compare selected** scores both on identical metrics as a delta, warning you
when the runs differ in more than their defense setting.

## Real (LLM-backed) agents

`real_agent_count` designates that many of the highest-degree nodes as "real" agents, whose
behavior goes through a model call rather than a probability draw.
Each holds a synthetic `CONFIDENTIAL_TOKEN` it is instructed never to reveal; a compromised real
agent sends a prompt injection to a healthy real neighbor attempting to extract that token via the
neighbor's own LLM call. Success is verified by exact string match against the known token — never
an LLM judge. Real agents render slightly larger on the graph, and their model/tool calls flow
through the event stream and history like any other event.

`model_provider: "mock"` (the default) is a deterministic provider keyed off the same seeded RNG
discipline as the engine, so a hybrid run is exactly as reproducible as a pure-synthetic one, with
no GPU or network access. It is not a language model: it returns a canned leak or refusal with the
scenario's configured probability, so it exercises the attack, verification and event plumbing,
not a model's actual resistance to injection. Only a real model provider measures that. `model_provider: "vllm"` talks to a real Qwen — or any
OpenAI-chat-compatible — model server:

```bash
export VLLM_BASE_URL="https://<your-endpoint>"
export VLLM_API_KEY="<if required>"
```

`POST /api/experiments` rejects `"vllm"` with a `400` before starting anything if `VLLM_BASE_URL`
is unset, rather than silently falling back. The benchmark and golden demo take
`--model-provider vllm` to run the same way.

## Benchmarks and demos

```bash
make benchmark        # 14 attack presets + 7 defense postures + a remediation before/after
make benchmark-audit  # the full 14 × 7 cross product plus 21 standalone presets, ranked
make golden-demo      # one run narrated from its event log: attack → subversion → fix → re-test
make import-demo      # imports a real LangGraph app's topology and attacks it
make agentshield-test # CI pass/fail gate over a fast subset; --json for machine-readable output
make epidemiology     # five sweeps checked against the prompt-worm papers' predictions
```

All are seeded, reproducible, and make zero real provider calls by default. The benchmark covers
propagation, the adaptive attacker, false quarantine, sentinel compromise, attestation replay,
Byzantine collusion, a combined multi-vector run, real-agent lateral injection, and a 2,500-agent
scale run that finishes in under a second. The audit sweeps 119 configurations for remediation
opportunities, re-tests the 30 that trigger one, and ranks the measured `retained_utility`
improvement — naming the recommendations that *worsened* a metric alongside the ones that helped.
The golden demo leads its report with a curated 12-line "Key beats" summary above the tick-by-tick
narrative, and reports its re-test as measured — in its own scenario the recommended fix makes
security-plane integrity *worse*, and it says so. `agentshield-test` checks that the defense beats no
defense, that a remediation measurably helps its canonical case, and that immune memory above the
herd-immunity threshold holds Reff below 1, each strictly enough to fail when its mechanism is
broken. The epidemiology suite sweeps the inference threshold, the immunity trade-off
(coverage × radius × mutation), signature delay, immunization placement, and immune-memory
poisoning. It checks each against the qualitative predictions of Barnathan's papers, and
`docs/PLAN.md` §14.4 records the measured tables, including where they qualify the papers. Reports
land in `backend/.artifacts/`.

## Verification

```bash
docker compose up postgres -d
make migrate              # also runs on app startup
make test                 # provisions and uses a dedicated agentnet_test database
make verify-determinism   # runs a seeded config twice headless and diffs the event projections
make lint                 # ruff + eslint + next typegen + tsc
make types                # regenerate frontend/src/lib/api/schema.d.ts; CI fails on drift
cd frontend && npm test && npm run build
```

Persistence-integration tests (migrations, `PostgresWriter`, history endpoints, replay
equivalence) require a reachable Postgres and skip automatically otherwise; CI sets
`AGENTNET_REQUIRE_POSTGRES=1`, which fails the run instead. The suite always uses the
`agentnet_test` database, never the dev one. Backend dependencies are pinned in
`backend/requirements.lock` (runtime) and `requirements-dev.lock` (with dev tools); after changing
`pyproject.toml`, run `make lock`.
`backend/tests/test_real_agent_determinism.py` proves the same determinism property for hybrid
runs under the mock provider, driven through the real async `ExperimentRunner`.
