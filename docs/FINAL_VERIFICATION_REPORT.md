# Final verification

This is a competition-ready research prototype. It is not production banking software. There is no live payment integration, no regulatory approval, and no independent security assessment.

## What works

- True net income, unique hours, duplicate payout removal, and overlap warning. Demo worker statement on a fresh database: total income $4,201.00, true net $2,148.93, net hourly $12.64.
- Income forecast from the XGBoost bundle with a numeric interval.
- OR-Tools schedule with solver status, constraints, and a rest day.
- RiskShield on synthetic events: rules, forest probability, isolation forest, hybrid score, SHAP list, alert, case, audit chain.
- Roles: worker blocked from rules, worker blocked from another statement, coach blocked from the non-consenting worker.

## Tests

- `pytest backend/tests`: 16 passed.
- `vitest`: 2 passed.
- `tsc --noEmit` and `vite build`: succeeded.

## Models

See `docs/MODEL_EVALUATION_REPORT.md`. Fraud champion is random forest (validation PR-AUC 0.7418). Income champion is XGBoost (test MAE 3.098).

## Latency

HTTP single-score p95 was 15.63 ms on this VM, n=30, zero failures. Details are in `docs/LATENCY_BENCHMARK_REPORT.md`.

## Routes

The React app registers `/`, `/app`, `/demo-user`, `/demo-analyst`, `/demo-admin`, the worker tools, the risk pages, and the documentation routes listed in the brief.

## Demo sign-in

| Persona | Email | Password |
| --- | --- | --- |
| Worker | amina.rahman@demo.gigpulse.test | WorkerDemo#2026 |
| Private worker | rahul.sen@demo.gigpulse.test | RahulDemo#2026 |
| Coach | karim.hassan@demo.gigpulse.test | CoachDemo#2026 |
| Analyst | nusrat.analyst@demo.gigpulse.test | AnalystDemo#2026 |
| Admin | platform.admin@demo.gigpulse.test | AdminDemo#2026 |

Login-free demos: `/demo-user`, `/demo-analyst`, `/demo-admin`.

## Gaps

Redis, Alembic revisions, PaySim, OCR, live FX, and a distributed rate limit are not in this build. Hybrid F2 is lower than supervised F2. The night-mule probability scale is poor. Hash chaining is not immutable storage.

## V2 addendum

The sentences above describe the first build. V2 added a preference migration, role-aware pages, a sentence-based copilot, and a hybrid comparison that did not change the champion. Backend tests after V2: 19 passed. Frontend unit tests: 2 passed. Typecheck passed. Warm HTTP p95 on 1,000 scores: 24.03 ms. Concurrent p95 exceeded 50 ms. Details are in `docs/BASELINE_VS_V2_REPORT.md`.
