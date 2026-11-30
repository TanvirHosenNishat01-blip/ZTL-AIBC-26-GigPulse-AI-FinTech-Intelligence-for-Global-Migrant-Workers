# V3 route verification

Playwright, 30 Nov 2026, against `http://127.0.0.1:5173` with the API on port 8000:

- `worker demo shows money, earnings, and a form instead of JSON` — passed. `$4201.00` visible, an Uber cell visible, memory shows "Savings goal in cents", and no `pre` element.
- `analyst demo shows RiskShield and can open rules` — passed. Heading "RiskShield" and the rule "Rapid repeated transfers" were visible.

Two tests passed in 1.2 seconds.

A separate browser pass is recorded under `docs/evidence/v3/` when those screenshots are copied from the verification session. Widths other than desktop and 390 px were not each captured.
