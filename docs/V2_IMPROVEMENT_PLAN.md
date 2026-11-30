# V2 improvement plan

The repository on `cursor/gigpulse-platform-8098` already had a working API, trained artifacts, and a demo UI. This pass did not rebuild it.

## Root causes

- Analyst routes were in the worker sidebar and called staff-only APIs, so those screens looked blank or showed only an error.
- Account memory rendered the privacy export as JSON.
- The copilot was a list of agent names that dumped tool JSON.
- The hybrid F2 gap was a scale problem: one threshold on a weighted mix of probability, anomaly, and rules cut recall. It was not a broken forest.

## What was executed

1. Role-aware navigation and explicit restricted states.
2. Dashboard trends from recorded earnings, a chat copilot, and structured preferences.
3. A synthetic replay endpoint that persists and scores real events.
4. A hybrid study that leaves `fraud_metrics.json` unchanged. Stacking did not beat the forest. A two-stage review priority improved precision in the top 5% of scores.
5. An Alembic migration for `preferences`, a 1,000-request latency sample, and more API tests.

Baseline reports in `docs/MODEL_EVALUATION_REPORT.md` and `docs/LATENCY_BENCHMARK_REPORT.md` were left as the original measurements.
