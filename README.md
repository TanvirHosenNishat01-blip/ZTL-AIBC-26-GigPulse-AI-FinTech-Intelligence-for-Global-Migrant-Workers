# GigPulse AI — Probashi & Global Edition

Independent educational prototype for gig-worker income, shift planning, and synthetic financial-event review. It is not a LEADS Corporation product, not a bank, and not a tax filing system.

## Run locally

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
PYTHONPATH=".:backend" .venv/bin/uvicorn app.main:app --app-dir backend --port 8000
cd frontend && npm install && npm run dev
```

The Vite app is at `http://127.0.0.1:5173` and proxies `/api` to port 8000. Model files in `ml/artifacts/` are already trained. Re-train with `PYTHONPATH=. .venv/bin/python -m ml.training.train_all` if you delete them. V2 comparisons live in `docs/BASELINE_VS_V2_REPORT.md`. The original metric files were not replaced.

## Demos

| Page | Persona |
| --- | --- |
| `/demo-user` | Amina Rahman, worker |
| `/demo-analyst` | Nusrat Chowdhury, analyst |
| `/demo-admin` | Platform admin |

Passwords, if you use `/app` instead of the login-free demos: `WorkerDemo#2026`, `AnalystDemo#2026`, `AdminDemo#2026`. Emails are in `docs/FINAL_VERIFICATION_REPORT.md`.

## Tests

```bash
PYTHONPATH=".:backend" .venv/bin/python -m pytest backend/tests -q
cd frontend && npm test && npx tsc --noEmit
```

## Layout

`frontend/` React UI, `backend/` FastAPI, `shared/` calculations used by the API and the trainers, `ml/` data generation and training, `docs/` the evaluation and design notes.
