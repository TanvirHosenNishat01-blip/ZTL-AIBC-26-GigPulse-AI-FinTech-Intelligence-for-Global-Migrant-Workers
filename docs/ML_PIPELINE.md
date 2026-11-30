# ML pipeline

1. `ml/data_generation/fraud_data.py` builds raw events with seed 42, then `shared.features.compute_features` builds the matrix. Future rows are dropped. Labels and scenario names are not features.
2. `ml/training/train_fraud.py` splits 70/15/15 by time, drops `night_mule` from train and validation, and runs bounded Optuna searches (4 trials) for logistic regression, XGBoost, and LightGBM. The forest uses fixed hyperparameters.
3. The champion is the best validation PR-AUC.
4. Isotonic regression is fit on validation raw scores because its validation Brier score beat raw scores and Platt scaling.
5. An isolation forest is fit on legitimate training rows. Its score is scaled with legitimate validation quantiles.
6. Hybrid weights are a grid search on validation F2.
7. Income training in `ml/training/train_income.py` uses the same chronological idea and keeps a historical median in the comparison.

Artifacts: `ml/artifacts/fraud_bundle.joblib`, `income_bundle.joblib`, and the JSON metric files. The API refuses to score if the bundle is missing or the feature list does not match `MODEL_FEATURES`. Promotion of a registry row without a file returns 409. Training does not flip the champion by itself.
