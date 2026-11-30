# Detectra concept alignment

GigPulse is an independent educational project. It is not developed, certified, endorsed, or integrated with LEADS Corporation Limited. No proprietary LEADS source, brand asset, or private architecture was copied.

Public source used: [Detectra](https://leads.com.bd/core-banking-solutions/detectra), retrieved 2026-11-30. The page describes real-time cross-channel monitoring, a dynamic rule and velocity engine, behavioral anomaly detection, multi-factor scores, case workflows, and audit logs. A second URL supplied in the brief, `https://leads.com.bd/real-time-fraud-detecting-transaction-monitoring-engine`, returned HTTP 404. A related public page, [Anti-Money Laundering & Finance Crime](https://leads.com.bd/Anti-Money%20Laundering%20&%20Finance%20Crime), describes the same product themes, including KYC risk, watchlists, and case disposition.

| Public capability | GigPulse behavior | Code | API | Technique | Test | Limit |
| --- | --- | --- | --- | --- | --- | --- |
| Cross-channel monitoring | Ten synthetic channels, not card rails | `shared/features.py` | `POST /api/v1/transactions` | Normalized event | API idempotency test | Not a switch or core-banking feed |
| Dynamic rules and velocity | Versioned JSON conditions and counts | `shared/rules.py` | `POST /api/v1/rules` | Schema, not code execution | Rule schema test | Not a millisecond card auth path |
| Behavioral anomaly | Isolation forest on legitimate history | `ml/training/train_fraud.py` | inside `/risk/score` | Unsupervised score | Ablation metrics | Synthetic only |
| Multi-factor score | Calibrated probability, anomaly, rules | `shared/scoring.py` | `/risk/score` | Weighted sum, 0–100 | Bound and determinism test | Hybrid F2 lost to the forest |
| Case workflow | Alert to disposition | `backend/app/api/routes.py` | `/cases` | Status machine | Case test | Not a compliance filing |
| Audit log | Hash-chained rows | `backend/app/services/audit.py` | `GET /audit/verify` | SHA-256 | Tamper test | Not immutable storage |
| Watchlist | Synthetic names, human review | `routes.py` screen | `POST /watchlist/screen` | Exact and ratio match | Manual demo | Not a sanctions vendor |

Machine learning here is scikit-learn, XGBoost, and LightGBM trained on the synthetic generator. It is not LEADS' model.

## V2 evidence

Replay uses `POST /api/v1/demo/replay` and the same `ingest_event` path as live scoring. The transaction inspector is `GET /api/v1/transactions/{id}` and shows fraud probability separately from review priority. Hybrid detection was not changed to a weaker stack: test F2 stayed 0.834 for the forest and 0.465 for the weighted hybrid. See `docs/HYBRID_RISK_EVALUATION.md`. The 1,000-request p95 was 24.03 ms on this VM. Concurrent p95 was higher and is not claimed as a 50 ms result.
