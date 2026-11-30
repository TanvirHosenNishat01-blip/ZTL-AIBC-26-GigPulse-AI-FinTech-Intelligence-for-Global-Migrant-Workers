# System architecture

GigPulse is a modular monolith.

- `frontend/` is a Vite React app. The dev server proxies `/api` to port 8000.
- `backend/app` is FastAPI. Routes call services. Services call shared calculations and the model bundles.
- `shared/` holds money math, tax estimates, rule evaluation, features, hybrid scoring, the OR-Tools planner, and remittance quotes so training and the API use the same definitions.
- `ml/` generates data, trains models, and writes `ml/artifacts/*.joblib`.
- The default database is a SQLite file. Postgres is selected only by `DATABASE_URL`.

A financial event is validated, stored with an idempotency key, featurized from earlier events for that user only, scored by the active rules and the loaded models, and written to an assessment, an optional alert, a prediction log, and the audit chain. The worker UI reads the assessment. It does not decide that someone committed fraud.

Startup creates tables, seeds demo users if the database is empty, scores the scripted synthetic events once the model files exist, and registers the champion rows.
