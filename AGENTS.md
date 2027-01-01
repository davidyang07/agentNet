# AgentShield (repo name: agentNet)

## Which document wins
- `docs/PLAN.md` governs product direction, architecture, domain model, migrations and roadmap.
- `docs/SPEC.md` governs the low-level mechanism: event schema, derived-keyed RNG, fixed-tick engine, snapshot/delta protocol.
- `docs/BRIEF.md` is background. If it conflicts with PLAN on product or SPEC on mechanism, they win.
- If the work needs a material deviation from SPEC, stop and explain why before making it.

## Scope
- Build only the phase or scope the user asked for. PLAN describes later phases too; leave those alone.
- Keep the dependency set small. Add a dependency only for a concrete requirement.

## Commands
- Backend tests: `make test`. It needs Postgres running (`docker compose up -d postgres`) and uses a separate `agentnet_test` database.
- One backend test file: `cd backend && .venv/bin/pytest tests/<file>.py`. Run `make test` once first, because it creates that database.
- Frontend tests: `cd frontend && npm test`. `make test` doesn't run these.
- Lint and types for both: `make lint`.
- After an engine change: `make verify-determinism`.

## Gotchas
- `frontend/src/lib/api/schema.d.ts` is generated. After an API change, run `make types` with the backend up on port 8000; CI fails on drift.
- After changing `backend/pyproject.toml`, run `make lock`, because Docker and CI install from the lockfiles.
- The product is AgentShield, but the lowercase `agentnet` identifiers (database, telemetry, package) stay as they are.
- Linux/WSL is the canonical development environment.

## Limits
- Don't weaken, skip or delete a test to make a change pass. Fix the cause, or say why the test is wrong.
- Never commit secrets, `.env` files or local machine configuration.
