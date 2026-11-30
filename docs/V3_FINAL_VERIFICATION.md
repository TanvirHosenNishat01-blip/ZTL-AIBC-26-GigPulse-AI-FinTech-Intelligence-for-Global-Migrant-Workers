# V3 final verification

This pass did not retrain the random forest, XGBoost income model, or isolation forest. `ml/artifacts/fraud_bundle.joblib` and `fraud_metrics.json` were left as they were.

## Tests

- Playwright route checks: 2 passed.
- TypeScript `tsc --noEmit`: passed after the UI edits.
- Earlier backend suite on this branch: 19 passed. The new earnings and watchlist routes were checked with live HTTP 200 responses.

## What a reviewer can do

1. Open `/demo-user` and read gross `$4201.00` and true net `$2148.93`.
2. Open Earnings and see seeded platform rows.
3. Ask the copilot "How much did I actually earn?" and read the sentence answer.
4. Open `/demo-analyst`, run `burst`, then open a transaction inspector.
5. Open rules and the audit chain.

## Limits

Research charts are the stored PR-AUC and F2 bars plus the saved confusion counts. They are not a newly computed precision-recall curve. Concurrent latency was not remeasured. Not every viewport from 320 px to 1920 px has a screenshot. The shift calendar appears after "Build a rested week" because the slots come from the OR-Tools response.
