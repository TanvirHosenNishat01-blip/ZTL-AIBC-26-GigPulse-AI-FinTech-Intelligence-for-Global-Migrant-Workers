# V3 API integration

Checked against the running API on 30 Nov 2026.

| UI | Endpoint | Result |
| --- | --- | --- |
| Worker dashboard | `GET /api/v1/dashboard/worker` and `/earnings/trends` | 200 for the worker demo. Gross `4201.00`. |
| Earnings table | `GET /api/v1/earnings?limit=100` | 200. Rows include Uber and other seeded platforms. |
| Manual earning | `POST /api/v1/earnings` | New route. Writes one `Earning` row. |
| Memory | `GET/PUT /api/v1/preferences` | 200. Form fields, not a JSON dump. |
| Copilot | `POST /api/v1/copilot/chat` | Returns a sentence and `llm: not_used`. |
| Watchlist | `GET /api/v1/watchlist` | 200 for analyst. Two fabricated names. |
| Inspector | `GET /api/v1/transactions/{id}` | Existing score, SHAP list, and disclaimer. |
| Research | `GET /api/v1/metrics` | Reads `fraud_metrics.json` and `income_metrics.json`. |

A worker token still receives 403 from `/api/v1/risk/overview` and `/api/v1/rules`. The worker menu does not link to those pages. Direct URLs show the restricted explanation instead of a blank card.
