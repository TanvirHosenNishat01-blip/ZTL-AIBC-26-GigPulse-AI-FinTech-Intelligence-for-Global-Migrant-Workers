# ML improvement report

The random forest champion was not replaced. Validation PR-AUC values from the original training run still stand: forest 0.7418, LightGBM 0.6295, XGBoost 0.6290, logistic regression 0.4647.

V2 work separated detection from analyst priority and tested a leakage-safer stack. The stack lost on test F2 (0.339 versus 0.834). No new champion was promoted.

Income forecasting was not retrained. The XGBoost test MAE of $3.10 per hour and 90.8% interval coverage remain the recorded results.
