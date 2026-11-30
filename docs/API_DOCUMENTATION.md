# API

Base path `/api/v1`. Send `Authorization: Bearer <access_token>` except for health, ready, login, and demo session.

| Method | Path | Who |
| --- | --- | --- |
| GET | `/health`, `/ready` | public |
| POST | `/auth/login`, `/auth/refresh`, `/demo/session` | public, demo users only for the last |
| GET | `/auth/me` | signed in |
| GET | `/dashboard/worker`, `/earnings`, `/earnings/statement` | owner, analyst, admin; coach only with consent |
| POST | `/earnings/import` | worker, admin |
| POST | `/income/predict` | signed in |
| POST | `/schedule/optimize` | worker, admin |
| GET/POST | `/expenses`, POST `/expenses/receipt` | owner; receipt upload does not OCR |
| GET `/tax`, PUT `/tax/method` | worker |
| POST | `/remittance/compare` | worker, admin |
| POST | `/transactions`, `/risk/score` | owner or analyst |
| POST | `/risk/score/batch` | analyst, admin, max 100 |
| GET | `/transactions`, `/transactions/stream` | role scoped |
| GET | `/alerts` | analyst, admin, or the worker's own |
| GET/POST | `/cases`, PATCH `/cases/{id}`, POST `/cases/{id}/notes` | analyst, admin |
| GET/POST | `/rules`, PATCH `/rules/{id}` | read: analyst or admin; write: admin |
| POST | `/rules/preview` | analyst, admin |
| GET | `/models`, POST `/models/{id}/promote` | promote is admin and refuses a missing artifact |
| GET | `/audit`, `/audit/verify` | analyst, admin |
| GET | `/knowledge/search?q=` | public |
| POST | `/agents/run` | signed in |
| POST | `/watchlist/screen` | analyst, admin |
| GET | `/kyc/{user_id}` | owner or staff |
| GET/PATCH | `/admin/users`, `/admin/users/{id}` | admin |
| GET | `/metrics`, `/fx`, `/docs/{slug}` | metrics need staff |

Money in earnings CSV is decimal dollars. Event amounts are integer cents. Identical idempotency key and body returns the original assessment. The same key with a different body returns 409.

Demo personas: `worker`, `worker_private`, `coach`, `analyst`, `admin`.
