# Internship interview guide

## 60 seconds

GigPulse is an educational FinTech prototype for immigrant gig workers. It turns platform payouts into true net income, forecasts hourly net with a model that beat a median baseline, and plans a rested week with OR-Tools. The RiskShield path scores synthetic events with rules, a random forest, and an isolation forest, explains the forest with SHAP, and lets an analyst record a decision on a hash-chained audit log. It is not a LEADS product and it does not move money.

## Five-minute demo

1. Open `/demo-user`. Read the six figures. Mention duplicate payouts and overlapped hours.
2. Open `/shift-optimizer` and run the planner. Read the solver status.
3. Open `/presentation` and run the walkthrough so a new synthetic transfer is scored.
4. Open `/demo-analyst`. Show the alert, open a case, and record a false positive. Say that the label is not training data.
5. Open `/audit` and say the hash chain can detect a changed payload. It is not immutable storage.

## Questions

1. **Supervised vs unsupervised.** The forest is trained with labels. The isolation forest is fit only on legitimate training rows and has no label input at fit time.
2. **Why not accuracy?** About 1.66% of synthetic events are positive. A constant "not fraud" classifier would look accurate and catch nothing. Selection used validation PR-AUC.
3. **Confusion matrix.** Test reports store tn, fp, fn, tp at the validation-chosen threshold. See `ml/evaluation/metrics.py`.
4. **Precision.** Of the events flagged at that threshold, the share that were labeled positive.
5. **Recall.** Of the labeled positives, the share that were flagged.
6. **F2.** Recall is weighted higher than precision because a missed fraud costs more than an extra review in this design. The code uses `fbeta_score` with beta 2.
7. **PR-AUC.** Average precision across thresholds. It was the champion criterion. Isotonic test PR-AUC is 0.645; the pre-calibration ranking PR-AUC was higher because isotonic ties scores.
8. **Thresholds.** `best_f2_threshold` searches validation quantiles. The test set does not pick the threshold.
9. **Why the forest won.** Validation PR-AUC 0.7418 versus about 0.63 for the boosted trees and 0.46 for logistic regression.
10. **Isolation forest.** High scores mean the point is far from the legitimate training mass. It is not a probability of a crime.
11. **SHAP.** `TreeExplainer` on the forest. Positive contribution means the feature pushed the forest toward the positive class. The UI says that is not causation.
12. **Leakage.** Features use only the current event and earlier rows. `compute_features` drops any row that is not earlier. Labels and scenario ids are not columns.
13. **Feature examples.** Amount versus the user's earlier median, counts in 1 hour and 24 hours, new device, beneficiary changes, geo bucket.
14. **Cold start.** With no history the amount ratio is 1, counts start at 1 for the current event, and the gap since the previous event is capped at seven days.
15. **Protected attributes.** Nationality, ethnicity, religion, immigration status, and language are in `BANNED_FEATURES` and fail rule validation.
16. **Class imbalance.** Forest uses `balanced_subsample`. Boosted trees use `scale_pos_weight` or `class_weight`.
17. **Calibration.** Isotonic regression won on validation Brier score against raw probabilities and Platt scaling.
18. **Concept drift vs data drift.** PSI between train and test on a few features was small (log amount about 0.03). That is a distribution comparison, not proof the fraud relationship changed. The night-mule slice is an unseen scenario, and its probability scale is poor.
19. **Rules.** JSON comparisons only. `validate_condition` rejects `exec` and banned names. Admins edit thresholds; the engine does not run their Python.
20. **Hybrid score.** `100 * (0.60 * probability + 0.10 * anomaly + 0.30 * rule)` after validation tuning. Test F2 was worse than the forest alone, so the ablation says the forest is the stronger detector here.
21. **Bands.** Under 30 allow, under 60 request verification, under 80 flag, otherwise simulate hold. Simulate hold does not block a real payment.
22. **AML and KYC.** Completeness is a field count. The watchlist is fabricated. A name match is not a decision. No SAR is produced.
23. **REST.** FastAPI routes under `/api/v1`. Idempotency is a unique `(source, key)` plus a body hash. A reused key with a new body is 409.
24. **Indexes.** Events are indexed by user and time so history queries do not scan the whole table as it grows. SQLite still did the demo.
25. **AuthZ.** `require_roles` is on the server. A worker token cannot list rules. Tests cover that.
26. **Latency.** Full HTTP p95 for one warm score was 15.63 ms on this VM, n=30. Model-only p95 including SHAP was about 5 ms. The 50 ms target was met here and is not claimed for other machines.
27. **Audit.** Each row hashes the canonical JSON with the previous hash. `verify_audit` recomputes it. A test flips a payload and expects failure.
28. **Money.** Cents and `Decimal` quantize to 0.01. `0.10 + 0.20` as cents is 30, not a binary float.
29. **Schedule.** CP-SAT maximizes modeled net cents with one platform per slot, daily and weekly caps, a break after consecutive slots, and one rest day.
30. **What you would not claim.** Production readiness, LEADS endorsement, a 99% accuracy, a live FX rate, or that a high score proves fraud.

## V2 five-minute risk demo

1. Open `/demo-analyst`. The command center counts are from the database.
2. Press `burst`. Each event is stored and scored. The line says synthetic.
3. Open Live transactions and read probability, anomaly, and rules on a row.
4. Open Investigations, create a case, and record a decision. Export is `GET /api/v1/cases/{id}/export`.
5. Open Audit. Verification recomputes the hash chain.
6. Quote the forest test F2 of 0.834 and the hybrid F2 of 0.465. Say the stack was worse, so the champion did not change. Quote the 1,000-request p95 of 24 ms and say concurrent p95 was slower.

## Credentials

Listed in `docs/FINAL_VERIFICATION_REPORT.md`.
