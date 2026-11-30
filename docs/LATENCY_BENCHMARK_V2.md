# Latency benchmark V2

The original 30-request sample remains in `docs/LATENCY_BENCHMARK_REPORT.md` (p95 15.63 ms). This run is separate.

Warmup: 30 requests, excluded. Measured single-event `POST /api/v1/risk/score`: 1,000 requests, 0 errors, on this cloud VM.

| Stat | Milliseconds |
| --- | --- |
| p50 | 19.31 |
| p95 | 24.03 |
| p99 | 75.69 |
| max | 91.47 |

Sequential throughput was about 49 requests per second. Warm single-score p95 stayed under 50 ms. p99 did not.

Concurrent clients, 0 errors:

| Clients | Requests | p95 ms | Throughput / s |
| --- | --- | --- | --- |
| 1 | 20 | 24.81 | 37.6 |
| 5 | 100 | 182.92 | 41.1 |
| 10 | 200 | 214.70 | 59.6 |
| 20 | 400 | 429.12 | 54.0 |

Concurrent p95 is above 50 ms. That target is not claimed for parallel load. The benchmark client process max RSS was 51,828 KB. CPU time was not sampled separately from the client.
