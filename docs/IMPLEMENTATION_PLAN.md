# Implementation plan

The repository contained only `README.md` and `LICENSE` at `d6a828b`. There was no application to preserve. This plan was executed in the same change, not left as a proposal.

## Phase 1 — Foundation

- SQLite by default, PostgreSQL when `DATABASE_URL` points at it.
- Users, worker profiles, earnings, expenses, events, rules, alerts, cases, audit rows.
- bcrypt passwords, JWT access and refresh tokens, server-side roles.
- Integer-cent income math with overlap-aware hours.

## Phase 2 — RiskShield

- Synthetic event generator, 102,370 rows, seed 42.
- Validated rule conditions. No `eval`.
- Random forest champion, isolation forest, hybrid score, SHAP on the forest.
- Alerts, cases, and a SHA-256 audit chain.

## Phase 3 — Gig work

- XGBoost hourly-net forecast compared with a median baseline.
- OR-Tools week planner with a rest day and hour caps.
- Educational US tax reserve using the IRS pages retrieved on 2026-11-30.
- Labeled remittance simulation. No live transfer.

## Phase 4 — Interface

- React, TypeScript, Vite, Tailwind.
- Worker, analyst, and admin demos.
- English, Bangla, and Spanish labels for the six dashboard figures.
- Deterministic agents. No external LLM.

## Phase 5 — Verification

- Pytest: 16 passed.
- Frontend vitest: 2 passed. `tsc --noEmit` and `vite build` succeeded.
- HTTP scoring benchmark recorded in `docs/LATENCY_BENCHMARK_REPORT.md`.

## Not done

- Redis is not wired. Velocity features are computed from SQLite or Postgres.
- Alembic revisions are not generated. Startup uses `metadata.create_all`.
- PaySim was not downloaded.
- OCR, live FX, and real payment networks are absent on purpose.
- Playwright browser automation was not added. The UI was checked in a browser session separately.
