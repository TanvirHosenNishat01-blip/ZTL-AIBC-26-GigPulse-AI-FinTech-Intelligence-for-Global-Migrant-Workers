# Hybrid risk evaluation

`ml/artifacts/fraud_metrics.json` was not rewritten. This file is the V2 comparison from `python -m ml.training.evaluate_hybrid_v2` on the same chronological split.

| System | Test F2 | Notes |
| --- | --- | --- |
| Supervised random forest | 0.834 | Same figure as the baseline isotonic report |
| Saved weighted hybrid | 0.465 | Same threshold stored in the bundle |
| Stacking logistic on ML, anomaly, and rules | 0.339 | Fit on the first half of validation, threshold on the second half |
| Two-stage detection | 0.834 | Detection is the supervised threshold. It does not beat the forest because it is the forest |

Precision among the top 5% of test scores (k=767):

- Supervised score: 0.677
- Two-stage priority (rules and anomaly used to rank, with model flags lifted): 0.772

The stack is worse, so the champion stays the random forest. The product now shows fraud probability and a separate review-priority score (`0.5 * anomaly + 0.5 * rule score`, scaled to 0–100). That priority score is not a calibrated fraud probability.

The unseen `night_mule` slice is still entirely positive, so ROC-AUC stays undefined. Recall at the supervised threshold remains the meaningful detection number from the baseline report (0.833). Brier on an all-positive slice mostly says the probabilities are not near 1.
