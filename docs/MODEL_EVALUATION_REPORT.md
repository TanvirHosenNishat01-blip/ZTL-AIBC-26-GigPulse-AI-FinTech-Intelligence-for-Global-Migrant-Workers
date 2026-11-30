# Model evaluation

All numbers are from `ml/artifacts/fraud_metrics.json` and `ml/artifacts/income_metrics.json`. The data is synthetic.

## Fraud champion

Random forest was selected because its validation PR-AUC was 0.7418. XGBoost was 0.6290, LightGBM 0.6295, and logistic regression 0.4647. Models within 0.01 PR-AUC would have been broken by latency. None were that close. Random-forest model-only p95 during selection was 2.05 ms.

The shipped probabilities use isotonic regression. On the validation split its Brier score was 0.00190, better than raw scores (0.00339) and Platt scaling (0.00421). The test set was not used to choose the calibrator.

Test metrics for the isotonic probabilities, threshold 0.0467 chosen on validation to maximize F2:

| | Precision | Recall | F2 | PR-AUC | Brier |
| --- | --- | --- | --- | --- | --- |
| Supervised ML | 0.676 | 0.886 | 0.834 | 0.645 | 0.076 |
| Rules only | 0.513 | 0.321 | 0.347 | 0.322 | 0.087 |
| Isolation forest | 0.754 | 0.334 | 0.376 | 0.483 | 0.211 |
| Hybrid | 0.688 | 0.430 | 0.465 | 0.699 | 0.067 |

Before calibration, Platt-scored test PR-AUC was 0.739. Isotonic regression creates ties, so its PR-AUC is lower even though validation Brier improved. Hybrid weights chosen on validation were 0.60 ML, 0.10 anomaly, and 0.30 rules. Hybrid F2 on the test set is worse than supervised ML alone. That result is reported rather than hidden.

The held-out `night_mule` family is entirely fraudulent, so ROC-AUC and PR-AUC are undefined. Supervised recall on that slice was 0.833. Its Brier score was 0.905, so the probabilities are poorly scaled on that unseen family even when many events cross the threshold.

Positive rate in the generated file is about 1.66% (102,370 rows). Accuracy is not the selection metric.

## Income champion

XGBoost won validation MAE. Test MAE was 3.098 dollars per hour. The historical-median baseline validation MAE was 3.512. A 90% conformal interval built from validation absolute residuals covered 90.8% of the test rows. The forecast is a synthetic-model result, not a promise of future earnings.
