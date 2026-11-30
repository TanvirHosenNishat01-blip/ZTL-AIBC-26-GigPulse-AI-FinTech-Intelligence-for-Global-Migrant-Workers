# GigPulse AI

Independent research prototype for immigrant gig workers: true net income intelligence, shift fatigue optimization, and a Detectra-inspired review of synthetic financial events.

> **Disclaimer**: GigPulse is not a LEADS Corporation product, not a live bank connection, and not certified compliance or tax software. Detectra is a public industry reference at [leads.com.bd](https://leads.com.bd/core-banking-solutions/detectra). The risk workflow here was designed and implemented independently for educational and research evaluation.

---

## The Problem

Gig payouts report gross income without accounting for platform deductions, instant payout fees, fuel, vehicle depreciation, maintenance, tolls, or self-employment tax reserves. Overlapping active shifts across multiple apps can distort hourly metrics. Furthermore, immigrant workers sending remittances require cross-border cost clarity, while risk analysts need transparent, explainable anomaly scoring without treating a high model score as an automatic accusation of fraud.

---

## Application Screenshots

The following screenshots are captured from the supplied GigPulse AI application walkthrough, using the synthetic demo workspaces. They illustrate the interface; they are not independent test or performance evidence.

### Worker Dashboard — True Net Income Intelligence

![GigPulse worker dashboard showing income KPIs, daily income trends and earnings by platform](docs/screenshots/02-worker-dashboard.jpg)

### Gig Work & Financial Management

| Public Landing & Pay Simulator | Multi-Platform Earnings Ledger |
| --- | --- |
| ![Landing page and interactive pay simulator](docs/screenshots/01-landing.jpg) | ![Earnings ledger with financial totals and transaction rows](docs/screenshots/03-earnings-ledger.jpg) |
| **AI Shift Optimizer** | **Cross-Border Remittance Simulator** |
| ![OR-Tools shift optimization results and weekly schedule](docs/screenshots/04-shift-optimizer.jpg) | ![Synthetic remittance provider comparison](docs/screenshots/05-remittance.jpg) |

### RiskShield — Financial Risk Intelligence & Investigation

| Fraud Alert Queue | Investigation Workspace |
| --- | --- |
| ![Fraud alert queue with risk scores and case actions](docs/screenshots/06-fraud-alerts.jpg) | ![Investigation board with case creation and status columns](docs/screenshots/07-investigations.jpg) |
| **Model Registry** | **Configurable Rule Engine** |
| ![Income and fraud champion model registry with feature schemas](docs/screenshots/08-model-registry.jpg) | ![Rule engine with severity, weights and active status](docs/screenshots/09-rule-engine.jpg) |

### Governance & Audit Trail

![Audit chain verification interface showing synthetic audit events](docs/screenshots/10-audit-chain.jpg)

---

## End-to-End System Workflow

### 1. High-Level Architecture & Data Flow

```mermaid
flowchart LR
    subgraph Client["Frontend (React 18 + TypeScript + Vite)"]
        UI["Interactive Shell & Persona Switcher"]
        WView["Worker Views (Dashboard, Ledger, Shifts, Tax, Remit)"]
        AView["Analyst Views (RiskShield, SHAP Inspector, Kanban Cases)"]
        AdmView["Admin Views (Users, Rules, Models, Audit Chain)"]
    end

    subgraph API["Backend (FastAPI + SQLAlchemy)"]
        Auth["Auth & RBAC Middleware (JWT + Bcrypt)"]
        Router["REST API (/api/v1 & /api/v2)"]
        Svc["Domain Services (Accounting, Audit, Replay, Risk)"]
    end

    subgraph Core["Shared Pure Domain & ML Engine"]
        Money["Money & Interval Deduplication (shared/money.py)"]
        Tax["Tax Reserve Engine (shared/tax.py)"]
        Sched["OR-Tools Shift Planner (shared/schedule.py)"]
        Scorer["Hybrid Risk Scorer + SHAP (shared/scoring.py)"]
        Models["Serialized Artifacts (XGBoost, Random Forest, Isolation Forest)"]
    end

    subgraph Storage["Persistence Layer"]
        DB[("SQLite / PostgreSQL")]
    end

    UI --> WView & AView & AdmView
    WView & AView & AdmView -->|Bearer Token / JSON| Auth
    Auth --> Router --> Svc
    Svc --> Money & Tax & Sched & Scorer
    Scorer --> Models
    Svc --> DB
```

### 2. Worker Financial & Shift Optimization Workflow

1. **Ingestion**: The worker records shifts manually or imports a multi-platform CSV (`uber`, `lyft`, `doordash`, `instacart`, `amazon_flex`) via `POST /api/v1/earnings/import`.
2. **Deduplication & Interval Merging**: Duplicate payout references are excluded, and overlapping multi-app online minutes are merged into unique active intervals (`shared/money.py`) so hourly rates are never artificially deflated or inflated.
3. **True Net Accounting**:
   $$\text{True Net} = \text{Gross} + \text{Tips} + \text{Bonuses} - (\text{Platform Fees} + \text{Fuel} + \text{Maintenance} + \text{Depreciation} + \text{Tolls} + \text{Instant Fees}) - \text{Tax Reserve}$$
4. **Income Forecasting & OR-Tools Shift Planning**:
   - The **XGBoost Regressor** predicts expected net hourly pay per `(platform, day_of_week, hour)` slot.
   - **Google OR-Tools** solves for the highest-earning weekly schedule subject to the worker's daily hour cap (`4h–12h`), weekly hour cap (`12h–60h`), and a mandatory full rest day.

### 3. RiskShield & Financial Crime Triage Workflow

```mermaid
sequenceDiagram
    participant Event as Synthetic Event / Replay
    participant API as FastAPI (/api/v1/transactions)
    participant Rules as Heuristic Rule Engine
    participant ML as RF + Isolation Forest
    participant Alert as Alert & Case Manager
    participant Audit as SHA-256 Audit Chain

    Event->>API: Submit transaction with idempotency_key
    API->>Rules: Evaluate velocity, duplicate, & new-device rules
    API->>ML: Compute Fraud Probability (RF) & Anomaly Score (IF)
    ML-->>API: Return scores + SHAP feature contributions
    API->>API: Combine into Hybrid Review Priority (0-100) & Band
    alt Priority >= Alert Threshold
        API->>Alert: Auto-create Fraud Alert (medium / high / critical)
        Alert->>Alert: Analyst opens Investigation Case & adds notes
        Alert->>Audit: Record analyst decision (under_review / false_positive / closed)
    end
    API->>Audit: Append tamper-evident SHA-256 event hash
```

---

## Overall Frontend Architecture (`frontend/`)

The frontend is a fast, accessible Single Page Application (SPA) built with **React 18, TypeScript, Tailwind CSS, and Recharts**. It is specifically designed with **progressive disclosure** so users are never overwhelmed by dense financial or ML data:

- **[src/App.tsx](frontend/src/App.tsx) (Routing & Guards)**: Maps 35+ routes across public landing, demo persona gates (`/demo-user`, `/demo-analyst`, `/demo-admin`), worker financial tools, analyst RiskShield views, and documentation routes. Wraps analyst/admin routes in `<StaffOnly>` guards.
- **[src/ui.tsx](frontend/src/ui.tsx) (Interactive Design System & Shell)**:
  - **`Shell`**: Sticky top navigation bar with a 1-click **Persona Switcher** (`Worker | Analyst | Admin`), real-time open alert counter badge, menu search filter, language selector (`English`, `বাংলা`, `Español`), dark/light theme toggle, and collapsible responsive sidebar.
  - **`CollapsibleSection`**: Accordion component that tucks away secondary forms (CSV import, manual entry), model guidance, solver constraints, and 20+ model feature schemas until clicked.
  - **`TabBar`**: Separates visual charts from tabular platform breakdowns on the dashboard.
  - **`PaginationBar`**: Paginates large tables (`10 / 25 / 50 / All` rows per page) with live record range counters.
  - **`RiskBadge` & `PageBoundary`**: Accessible status pills (using both color and localized words) and React error boundary recovery.
- **[src/pages.tsx](frontend/src/pages.tsx) (Domain Views & Simulators)**:
  - **Landing Simulator**: Live range sliders for Weekly Gross Pay and Online Hours showing instant fee, vehicle cost, tax reserve, and true-net take-home breakdown.
  - **Worker Workspace**: `Dashboard` (with `7D / 14D / 30D` trend window selector and True-Net Efficiency progress bar), `Earnings` (sortable/filterable ledger with row click inspector), `Shifts` (slider-configured OR-Tools planner with `Mon`–`Sun` day filter chips), `Expenses`, `Mileage`, `Tax`, `Savings`, `Cashflow`, `Remittance` (quick dollar presets + Best Payout badge), `Career` (interactive credential checklist), `Copilot`, and `Memory`.
  - **Analyst & Admin Workspace**: `RiskHome` (KPIs, rule trigger charts, and 1-click synthetic scenario replay buttons), `Transactions` (risk band filter pills + visual SHAP contribution bar inspector), `Alerts`, `Cases` (6-column Kanban investigation board), `Rules`, `Models`, `Research`, `Watch`, `Aml`, `Admin`, `Audit`, and `Doc` (live keyword-searchable documentation reader).
- **[src/auth.tsx](frontend/src/auth.tsx) & [src/lib/](frontend/src/lib/)**:
  - `auth.tsx`: Manages JWT session state in `sessionStorage` and provides `login()`, `demo(persona)`, and `logout()` hooks.
  - `lib/api.ts`: Typed `fetch` wrapper that attaches `Authorization: Bearer <token>` headers and normalizes API errors.
  - `lib/format.ts`: Exact cents-to-dollars formatting without floating-point drift.
  - `lib/i18n.tsx`: Context provider for instant English, Bengali, and Spanish translation.

---

## Overall Backend Architecture (`backend/` & `shared/`)

The backend follows a clean **Layered Service + Pure Domain** architecture powered by **FastAPI, SQLAlchemy 2.0, and Pydantic**:

- **[backend/app/main.py](backend/app/main.py) (Application Lifecycle)**:
  - Initializes database tables on startup (`Base.metadata.create_all`), seeds deterministic demo personas and earnings (`seed.py`), generates initial synthetic risk events, and registers pre-trained ML bundles (`fraud_bundle.joblib`, `income_bundle.joblib`) with SHA-256 integrity hashes into `ModelVersion`.
  - Attaches CORS middleware and an HTTP middleware that injects a traceable `X-Request-ID` header into every response.
- **[backend/app/core/](backend/app/core/) (Configuration & Security)**:
  - `config.py`: Environment-driven settings (`DATABASE_URL`, JWT secrets, CORS origins, artifact paths).
  - `database.py`: SQLAlchemy engine and session factory (supports SQLite out-of-the-box and PostgreSQL via `DATABASE_URL`).
  - `security.py` & `deps.py`: Bcrypt password hashing, JWT access/refresh token signing, and FastAPI dependency injectors (`get_current_user`, `require_staff`, `require_admin`).
- **[backend/app/models/entities.py](backend/app/models/entities.py) (Database Schema)**:
  - 18 relational entities including `User`, `WorkerProfile`, `PlatformAccount`, `Earning`, `Expense`, `MileageLog`, `TaxProfile`, `UserPreference`, `TransactionEvent`, `RiskScore`, `FraudAlert`, `InvestigationCase`, `CaseNote`, `RuleDefinition`, `ModelVersion`, `AuditEvent`, `WatchlistEntry`, and `KycProfile`.
  - All monetary columns are stored as **integer cents** (`gross_cents`, `amount_cents`, `fee_cents`) to eliminate binary floating-point rounding bugs.
- **[backend/app/services/](backend/app/services/) (Orchestration Layer)**:
  - Bridges database entities with pure calculation modules: statement aggregation, transaction scoring pipeline, scenario replay generation, and sequential SHA-256 audit hash verification.
- **[backend/app/api/routes.py](backend/app/api/routes.py) & [v2.py](backend/app/api/v2.py) (REST Endpoints)**:
  - Exposes `/api/v1/*` and `/api/v2/*` endpoints for auth, demo session creation, worker dashboard, earnings CRUD & CSV import, shift optimization, expenses, mileage, tax method switching, remittance comparison, career guidance, bounded AI copilot, risk overview, transactions, alerts, cases, rules, models, watchlist screening, KYC/AML profiles, and audit verification.
- **[shared/](shared/) (Pure Domain Logic — Zero DB Dependency)**:
  - `money.py`: Cents arithmetic, duplicate payout filtering, and overlapping shift interval merging.
  - `tax.py`: Self-employment tax (`15.3%`) and mileage vs. actual deduction reserve calculations.
  - `schedule.py`: OR-Tools MILP/CP shift optimizer with rest-day and daily fatigue constraints.
  - `features.py` & `rules.py`: Leakage-safe transaction feature extraction and deterministic rule evaluation (excluding all protected demographic attributes).
  - `scoring.py` & `explanations.py`: Hybrid combination of rule weights, Random Forest probability, and Isolation Forest anomaly scores into a `0–100` review priority, plus local SHAP feature contribution extraction.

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

#### On Windows (Git Bash / UCRT64 / MSYS2):
```bash
python -m venv .venv
source .venv/Scripts/activate
pip install -r backend/requirements.txt
PYTHONPATH=".:backend" uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

#### On Windows (PowerShell):
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt
$env:PYTHONPATH=".;backend"
uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

#### On Linux / macOS:
```bash
python3 -m venv .venv
source .venv/bin/activate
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
├── backend/          # FastAPI routes, database configuration and models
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


## Research Limitations

- Financial events, demo identities and model evaluation data are synthetic; reported results do not establish real-world banking performance.
- A high review-priority score is not a finding of fraud or money laundering. Analyst review is required.
- SHA-256 hash chaining is tamper-evident, not immutable storage.
- Tax and remittance calculations are educational estimates. No live money transfers or regulated financial services are provided.
- This README describes the supplied project documentation and recorded demo. Repository execution, security controls and model results were not independently verified for this documentation update.
