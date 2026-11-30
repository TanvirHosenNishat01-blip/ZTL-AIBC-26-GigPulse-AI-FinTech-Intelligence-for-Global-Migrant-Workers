# Model card

## Fraud

- Champion: random forest (`class_weight=balanced_subsample`, 80 trees, depth 8, seed 42).
- Task: rank synthetic events for review. A score is not a finding.
- Features: `shared/features.py` `MODEL_FEATURES` (17). Current event plus earlier events for the same user.
- Calibration: isotonic regression fit on validation scores.
- Anomaly model: isolation forest on legitimate training rows.
- Limitations: probabilities on the held-out night-mule slice are poorly scaled (Brier 0.905). Hybrid F2 is worse than the forest alone. The generator is not a bank.

## Income

- Champion: XGBoost regressor.
- Target: synthetic hourly net dollars.
- Interval: validation absolute-residual 90% quantile. Test coverage was 90.8%.
- Test MAE: 3.098, against a validation median baseline MAE of 3.512.
- Limitation: the series is simulated. Do not quote it as expected take-home pay.
