# Latency benchmark

Measured on this Cursor cloud VM (Ubuntu 24.04, Python 3.12) on 2026-11-30. This is not a published appliance result. The 50 ms p95 target was met in this run; it is not a guarantee on other hardware.

Warm single-transaction HTTP `POST /api/v1/risk/score`, n=30, failures 0:

| Percentile | Milliseconds |
| --- | --- |
| p50 | 14.10 |
| p95 | 15.63 |
| p99 | 16.96 |

Model scoring that includes a cached SHAP explanation, n=200, failures 0:

| Percentile | Milliseconds |
| --- | --- |
| p50 | 4.81 |
| p95 | 5.02 |
| p99 | 5.28 |

Batch HTTP wall time, failures 0:

| Events | Wall ms | Per event ms |
| --- | --- | --- |
| 1 | 16.45 | 16.45 |
| 10 | 95.39 | 9.54 |
| 50 | 468.41 | 9.37 |
| 100 | 988.39 | 9.88 |

Training-time model-only p95 without SHAP, from `ml/artifacts/fraud_metrics.json`, was 2.05 ms for the random forest champion. Memory was not sampled with a separate profiler in this run.
