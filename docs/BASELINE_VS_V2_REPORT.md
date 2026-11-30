# Baseline versus V2

| Item | Baseline | V2 |
| --- | --- | --- |
| Fraud champion | Random forest, validation PR-AUC 0.7418 | Unchanged |
| Supervised test F2 | 0.834 | Reproduced 0.834 |
| Weighted hybrid test F2 | 0.465 | Reproduced 0.465. Not promoted |
| Stacking test F2 | not run | 0.339, rejected |
| Top 5% precision | not split from detection | 0.677 supervised, 0.772 two-stage priority |
| HTTP p95 | 15.63 ms, n=30 | 24.03 ms, n=1000 warm requests |
| Concurrent p95 | not measured | 183–429 ms at 5–20 clients |
| Backend tests | 16 passed | 19 passed, including copilot, replay, and the preference migration |
| Frontend tests | 2 passed | 2 passed. `tsc --noEmit` passed |
| UI | One sidebar for every route. Memory was JSON | Role navigation, chat answers, preference form |

Income MAE and interval coverage were not remeasured.
