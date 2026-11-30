# GigPulse AI

Independent research prototype for immigrant gig workers: true net income intelligence, shift fatigue optimization, and a Detectra-inspired review of synthetic financial events.

> **Disclaimer**: GigPulse is not a LEADS Corporation product, not a live bank connection, and not certified compliance or tax software. Detectra is a public industry reference at [leads.com.bd](https://leads.com.bd/core-banking-solutions/detectra). The risk workflow here was designed and implemented independently for educational and research evaluation.

---

## The Problem

Gig payouts report gross income without accounting for platform deductions, instant payout fees, fuel, vehicle depreciation, maintenance, tolls, or self-employment tax reserves. Overlapping active shifts across multiple apps can distort hourly metrics. Furthermore, immigrant workers sending remittances require cross-border cost clarity, while risk analysts need transparent, explainable anomaly scoring without treating a high model score as an automatic accusation of fraud.

---

## Key Features & Capabilities

### 1. Worker Financial Intelligence
- **True Net Income Calculation**: Deducts platform commissions, operating expenses, and self-employment tax reserves from recorded gross income.
- **Interactive True-Net Pay Simulator**: Real-time slider on the landing page demonstrating why gross pay differs significantly from true take-home pay based on weekly hours and driving expenses.
- **Earnings Ledger**: Multi-platform ledger (Uber, Lyft, DoorDash, Instacart, Amazon Flex) with CSV import, manual shift creation, date/amount sorting, and pagination.
- **Deduction Methods (Tax Reserve)**: Compare IRS standard mileage rate deduction against actual operating expenses.
- **Remittance Simulator**: Multi-provider comparison (fee, delivery speed, exchange rate, net payout) with quick preset amounts ($100, $200, $500, $1,000) and best-value highlighting.
- **Career Studio**: Runway estimator, transition salary benchmark ranges, and an interactive credential preparation checklist.
- **AI Copilot**: Fast question-answering strictly bounded to verified system metrics and stored financial calculations (no external hallucinating LLM).

### 2. Smart Shift Scheduling (OR-Tools)
- **Fatigue Management**: Enforces mandatory daily rest hours and a weekly rest day constraint using Google OR-Tools constraint satisfaction.
- **Interactive Rested Week Calendar**: Day-by-day slot breakdown chips (`Mon`–`Sun`) with expected slot earnings and platform recommendations.

### 3. Financial Crime & Anomaly Intelligence (RiskShield)
- **Hybrid Scoring Engine**: Combines deterministic rules, a calibrated Random Forest classifier, and an Isolation Forest anomaly detector.
- **Transaction Inspector & SHAP Explainability**: Visual bidirectional contribution bars for each feature influencing the risk score.
- **Interactive Scenario Replay**: Trigger synthetic scenarios (`normal_payout`, `duplicate_payout`, `burst`, `legitimate_repeat`) to test pipeline reactions live.
- **Kanban Investigation Board**: Triage alerts into cases (`new`, `under_review`, `escalated`, `false_positive`, `closed`) with persistent analyst decision notes.
- **Tamper-Evident Audit Hash Chain**: SHA-256 sequential event chaining to detect any out-of-band record tampering.

### 4. Interactive UX & Information Hierarchy
- **Progressive Disclosure**: Large tables feature pagination (`10 / 25 / 50 / All`), drawers, and collapsible accordion sections to prevent information overload.
- **Multi-Persona Header Switcher**: One-click switching between **Worker**, **Analyst**, and **Admin** personas.
- **Multilingual Support**: Fully localized interface in English, Bengali (বাংলা), and Spanish (Español).
- **Dark / Light Theme**: Persistent accessible color contrast across all dashboards and charts.

---

## Tech Stack

| Tier | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, Recharts, Lucide Icons |
| **Backend** | Python 3.11+, FastAPI, SQLAlchemy, SQLite (default) / PostgreSQL (`DATABASE_URL`), Pydantic |
| **Machine Learning & Optimization** | scikit-learn, XGBoost, Google OR-Tools |
| **Testing** | Vitest, Playwright (E2E), pytest |

---

## Quickstart: Running Locally

### 1. Backend Setup
```bash
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
PYTHONPATH=".:backend" uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Vite automatically proxies `/api` requests to backend port 8000.

---

## Demo Personas & Credentials

| Persona | Sign-in Email | Password | Primary Workspace Route |
| --- | --- | --- | --- |
| **Worker (Amina Rahman)** | `amina.rahman@demo.gigpulse.test` | `WorkerDemo#2026` | `/demo-user` or `/app` |
| **Risk Analyst** | `nusrat.chowdhury@demo.gigpulse.test` | `AnalystDemo#2026` | `/demo-analyst` or `/risk-center` |
| **Administrator** | `admin@demo.gigpulse.test` | `AdminDemo#2026` | `/demo-admin` or `/admin` |

*Note: All demo accounts operate exclusively on seeded synthetic test data.*

### Seeded Worker Statement Benchmark
On the standard demonstration seed:
- **Gross Income**: `$4,201.00`
- **Operating Expenses**: `$718.00`
- **True Net Income**: `$2,148.93`
- **Net Hourly Rate**: `$12.64`
- **Taxable Profit**: `$2,094.63`

---

## Machine Learning Models

Artifacts are pre-trained and versioned in `ml/artifacts/`:

| Model | Purpose | Performance Benchmark |
| --- | --- | --- |
| **Random Forest** | Fraud Champion Classifier | Validation PR-AUC: `0.7418`, Test F2: `0.834` |
| **XGBoost Regressor** | Hourly Net Income Forecast | Validation MAE: `$3.09`, Test MAE: `$3.10` (90% interval coverage: `90.8%`) |
| **Isolation Forest** | Unsupervised Anomaly Score | Calibrated into hybrid review priority |

*Protected attributes (nationality, ethnicity, religion, immigration status) are strictly excluded from model features and heuristic rules.*

---

## Testing

Run unit, integration, and end-to-end test suites:

```bash
# Backend pytest suite
PYTHONPATH=".:backend" pytest backend/tests -q

# Frontend Vitest & TypeScript check
cd frontend
npm test
npm run build

# Playwright E2E testing
npx playwright test
```

---

## Project Structure

```text
├── backend/          # FastAPI routes, Alembic migrations, database models
├── frontend/         # React SPA, Tailwind styles, Recharts views, E2E tests
│   ├── src/          # App.tsx, pages.tsx, ui.tsx, auth.tsx, lib/
│   └── e2e/          # Playwright test specs
├── ml/               # Data generation, training scripts, serialized model artifacts
├── shared/           # Pure Python domain logic (rules, features, tax, scheduling)
├── datasets/         # Seed CSVs and synthetic transaction logs
└── docs/             # Architecture diagrams, audit reports, and test evidence
```

---

## Security & Privacy Highlights

- **Authentication**: Bcrypt-hashed credentials with separate short-lived access tokens and refresh tokens.
- **Authorization**: Server-side role validation on all protected endpoints.
- **Data Protection**: Account and routing numbers are masked at rest.
- **No Live Financial Integration**: Prototype does not connect to live banking networks or exchange live money.
