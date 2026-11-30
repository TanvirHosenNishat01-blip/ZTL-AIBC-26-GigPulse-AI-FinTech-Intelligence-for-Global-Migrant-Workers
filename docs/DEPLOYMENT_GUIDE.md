# Deployment guide

Local demo, from the repository root:

```bash
python3 -m venv .venv
.venv/bin/pip install -r backend/requirements.txt
# optional if artifacts are absent
PYTHONPATH=. .venv/bin/python -m ml.training.train_all
PYTHONPATH=".:backend" .venv/bin/uvicorn app.main:app --app-dir backend --port 8000
cd frontend && npm install && npm run dev
```

Open `http://127.0.0.1:5173`. Direct routes work in the Vite dev server. A static host must fall back to `index.html`; see `infrastructure/nginx.conf`.

Copy `.env.example` to `.env` for local overrides. SQLite is the default. `docker-compose.yml` can point the API at Postgres. That Postgres path was not executed in this verification.

Demo passwords are in the README. They belong to synthetic users only.

Do not put the demo JWT secret, a live banking key, or a real customer file in the frontend.
