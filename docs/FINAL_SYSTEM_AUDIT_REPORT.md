# Final system audit

Audit date: 30 November 2026, evening, Asia/Dhaka. Branch `main`. Models were not retrained.

## Status

The worker statement, RiskShield idempotency, role checks, and the dashboard layout were exercised against the running API and Playwright. Modules below are marked only where that evidence exists.

| Module | Result |
| --- | --- |
| Financial statement | Passed |
| Chart units and duplicate handling | Passed |
| Fraud and income artifacts | Passed, with the documented hybrid and night-mule weaknesses |
| RiskShield ingest, score, case, audit | Passed |
| AML / watchlist as certified compliance | Not claimed. Educational screens only. Passed as a demo, not as a compliance system |
| Shift optimizer | Passed on existing unit and API coverage. A rest day is required in the solver |
| Copilot | Passed as a tool router. No external model. Unsupported questions get a fixed reply |
| Auth and cross-account isolation | Passed |
| Frontend layout | Passed at 320, 375, 768, 1024, 1366, and 1920 px |
| Postgres | Not verified in this pass |
| Redis | Not implemented |
| Full Alembic schema | Partially implemented. Only `preferences` has a revision. Startup uses `create_all` |

## Header

The top bar no longer says “Synthetic educational demo. Not a LEADS product.” It shows the workspace name, menu, language, theme, and the signed-in name. The landing page, documentation, and copilot answers still say this is an independent research prototype and not a LEADS product.

## Financial logic

Live `GET /api/v1/earnings/statement` for the seeded worker returned:

- Gross `$4201.00`
- True net `$2148.93`
- True net hourly `$12.64`
- Operating expenses on earning rows `$718.00`
- Tax reserve `$652.05`
- Taxable profit `$2094.63`
- Duplicate rows excluded: 1
- Overlap minutes counted once: 300
- Unique online minutes: 10200

True net and taxable profit are different. Zero online minutes leave the hourly figure empty instead of dividing by zero. Reserve is true net floored at zero. Platform charts and the income trend now drop the same duplicate and missing rows as the statement. A regression test checks that platform gross cents equal the statement gross. Forecast requests outside 0–60 hours are rejected so a huge hour count is not presented as a plan.

## Models

Hashes before and after this audit:

- `fraud_bundle.joblib` `70957d7c9f861707fab27e70ab60f69acf38d1f057318570ca6190f0b081cd68`
- `income_bundle.joblib` `eac8bba47b21544ba14c847e59ecd66977eab49e86e3757c6facb5289cbd1568`

Saved test metrics, not re-computed in this pass: supervised F2 0.834, PR-AUC 0.645, ROC-AUC 0.919. Weighted hybrid test F2 0.465, PR-AUC 0.699. The hybrid score is a review priority. It is not the champion detector, and its lower F2 is not a reporting error. Stacking test F2 0.339 was rejected. Validation PR-AUC values (random forest 0.7418) are not compared with the test PR-AUC as if they were the same split. `night_mule` is an all-positive slice: recall 0.833, Brier 0.905, ROC-AUC undefined.

## RiskShield

`POST /api/v1/transactions` with the same idempotency key returns the same event. A changed body for that key returns 409. Scores stay in range, account numbers are masked, and a case can move to `under_review`, then `false_positive`, then `closed`. A blank decision is rejected. Audit verify returned ok. High scores are described as review requests.

## Security

Worker calls to rule management return 403. A worker statement for another user id returns 403. No new secrets were added. Demo passwords stay in the README as synthetic-only credentials. The sample JWT secret is labeled as a local default.

## Latency

Measured on this machine after 10 model warm-up calls and 20 HTTP warm-up posts. The HTTP sample is 100 sequential score requests, 0 failures. Benchmark rows were removed afterward so they would not inflate the demo alert list. Audit hash rows from those scores were left in place.

| Measure | p50 | p95 | p99 | max |
| --- | --- | --- | --- | --- |
| Model-only fraud score, ms | 4.867 | 5.028 | 5.152 | 5.404 |
| Same call including SHAP, ms | 4.936 | 5.098 | 5.233 | 5.471 |
| HTTP score, ms | 13.624 | 14.276 | 14.372 | 15.593 |
| Worker dashboard GET, n=20, ms | 11.894 | 13.256 | 14.259 | 14.259 |

HTTP throughput on the 100 scores was about 74 requests per second. The warm single-request HTTP p95 is under 50 ms. This is not the earlier concurrent benchmark. Model latency and HTTP latency are separate.

## Tests

- Backend pytest: 20 passed
- Frontend vitest: 3 passed
- `tsc --noEmit` and `vite build` completed
- Playwright: 6 passed, including the `/demo-user` to `/app` width check, header text, themes, languages, and the six viewport widths

## Fixes in this pass

- Removed the LEADS disclaimer from the workspace header in English, Bangla, and Spanish.
- Aligned platform and trend totals with the statement’s duplicate rules.
- Rejected forecast hour counts outside 0–60.
- Ignored `frontend/.vite/`.
- Expanded the README so install, demo, model, and limitation statements match the code.

## Limits that remain

Postgres was not started here. Redis is absent. Alembic does not own the full schema. The main JavaScript bundle is about 637 kB before gzip. Open alert counts still grow when someone replays a scenario, because each new synthetic event can create a real alert. Thresholds were not changed to shrink that count.
