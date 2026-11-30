# GigPulse AI

Independent research prototype for immigrant gig workers: true net income, shift planning, and a Detectra-inspired review of synthetic financial events.

GigPulse is not a LEADS Corporation product, not a bank connection, and not certified compliance or tax software. Detectra is a public industry reference at [leads.com.bd](https://leads.com.bd/core-banking-solutions/detectra). The risk workflow here was implemented separately.

## Problem

Gig payouts show gross pay. Fees, fuel, maintenance, depreciation, tolls, instant-payout fees, and a tax reserve are easy to miss, and overlapping sessions can inflate hours. A separate review path scores synthetic transfers without treating a high score as proof of fraud.

## What is implemented

- Worker dashboard, earnings ledger, CSV import, expenses, mileage, tax reserve, savings, cash flow, and remittance quotes.
- OR-Tools week planner with a required rest day. Forecasts are estimates, not promised earnings.
- Copilot answers only from stored calculations. It does not call an external language model.
- RiskShield: rules, a calibrated random forest, an isolation forest, a hybrid review score, alerts, cases, and a hash-chained audit log. The chain is tamper-evident, not immutable storage.
- Roles: worker, analyst, admin, and a coach path that requires consent.

## Stack

React, TypeScript, Vite, Tailwind, FastAPI, SQLAlchemy, SQLite by default, optional Postgres through `DATABASE_URL`, scikit-learn, XGBoost, and OR-Tools. Redis is not wired. Alembic currently versions the preferences table; startup still creates tables with `create_all`.

## Run locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
PYTHONPATH=".:backend" .venv/bin/uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
cd frontend && npm install && npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` to port 8000.

## Demos

| Route | Who |
| --- | --- |
| `/` | Public landing |
| `/demo-user` | Amina Rahman, worker |
| `/demo-analyst` | Analyst workspace |
| `/demo-admin` | Administrator workspace |

Sign-in emails are `amina.rahman@demo.gigpulse.test`, `nusrat.chowdhury@demo.gigpulse.test`, and `admin@demo.gigpulse.test`. Passwords are `WorkerDemo#2026`, `AnalystDemo#2026`, and `AdminDemo#2026`. These accounts exist only in the synthetic demo.

The seeded worker statement, calculated rather than pasted into the UI, is gross `$4201.00`, true net `$2148.93`, and true net hourly `$12.64`. Operating costs on the earning rows are `$718.00`. Taxable profit is a different figure (`$2094.63` on this seed).

## Models

Artifacts in `ml/artifacts/` are already trained. Do not retrain unless you intend to replace them.

| Model | Role | Selection evidence |
| --- | --- | --- |
| Random forest | Fraud champion | Highest validation PR-AUC, 0.7418 |
| XGBoost | Hourly net forecast | Lowest validation MAE, about $3.09; test MAE $3.10; 90% interval coverage 90.8% |
| Isolation forest | Anomaly score | Used inside the hybrid review, not as the champion |

On the shared test split, supervised F2 is 0.834 and PR-AUC is 0.645. The weighted hybrid review score has test F2 0.465 and PR-AUC 0.699. That lower F2 is expected: the hybrid score is a review priority, not a replacement detector. Stacking was worse (test F2 0.339) and was not adopted. The all-positive `night_mule` slice has recall 0.833 and Brier 0.905; ROC-AUC is undefined there.

Protected attributes such as nationality, ethnicity, religion, and immigration status are rejected as model and rule features.

## RiskShield path

Synthetic transaction, validation, leakage-safe features, rule evaluation, random-forest probability, isolation-forest anomaly score, hybrid review score, alert, case, human decision, audit hash. Fraud probability and the 0–100 review score are different numbers. A repeated idempotency key returns the original event instead of a second alert.

## Tests

```bash
PYTHONPATH=".:backend" .venv/bin/python -m pytest backend/tests -q
cd frontend && npx vitest run && npx tsc --noEmit && npx playwright test
```

## Layout

`frontend/` React UI, `backend/` FastAPI, `shared/` money, tax, rules, features, and the scheduler, `ml/` generation and training, `docs/` design notes and `docs/evidence/` screenshots.

## Security

Passwords are bcrypt hashes. Access tokens expire. Roles are checked on the server. Account numbers are masked. The JWT secret in `.env.example` is a local default and must be replaced before any shared deployment. Do not commit `.env` or `gigpulse.db`.

## Limits

No live banking, no live foreign-exchange feed, no document OCR, and no claim of regulatory approval. The in-memory rate limit is per process. Postgres compatibility is supported in configuration and was not re-run in the final audit. Details are in `docs/FINAL_SYSTEM_AUDIT_REPORT.md`.
