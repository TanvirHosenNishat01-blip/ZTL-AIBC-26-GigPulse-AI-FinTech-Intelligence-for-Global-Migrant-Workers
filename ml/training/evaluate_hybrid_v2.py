"""Compare hybrid policies on the original split. Does not rewrite fraud_metrics.json."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import fbeta_score

from ml.evaluation.metrics import best_f2_threshold, classification_report
from ml.training.train_fraud import _rule_component, _scale_anomaly
from shared.features import MODEL_FEATURES

ROOT = Path(__file__).resolve().parents[2]


def _calibrated(bundle, raw: np.ndarray) -> np.ndarray:
    if bundle.get("calibrator") == "isotonic":
        return np.clip(bundle["isotonic"].predict(raw), 0, 1)
    logits = bundle["platt_coef"] * raw + bundle["platt_intercept"]
    return 1 / (1 + np.exp(-logits))


def _f2(y, scores, threshold) -> float:
    return float(fbeta_score(y, np.asarray(scores) >= threshold, beta=2, zero_division=0))


def main() -> None:
    import joblib

    bundle = joblib.load(ROOT / "ml/artifacts/fraud_bundle.joblib")
    frame = pd.read_csv(ROOT / "datasets/fraud_features.csv").sort_values("occurred_at").reset_index(drop=True)
    cut1, cut2 = int(len(frame) * 0.70), int(len(frame) * 0.85)
    train = frame.iloc[:cut1]
    train = train[train.scenario_family != "night_mule"]
    val = frame.iloc[cut1:cut2]
    val = val[val.scenario_family != "night_mule"]
    test = frame.iloc[cut2:]
    mid = len(val) // 2
    val_fit, val_thr = val.iloc[:mid], val.iloc[mid:]

    def pack(df):
        x = df[MODEL_FEATURES].to_numpy(float)
        y = df.label.to_numpy(int)
        raw = bundle["base_model"].predict_proba(x)[:, 1]
        cal = _calibrated(bundle, raw)
        anomaly = _scale_anomaly(bundle["iso"], x, bundle["iso_low"], bundle["iso_high"])
        rules = _rule_component(df)
        return y, cal, anomaly, rules, x

    y_fit, cal_fit, an_fit, ru_fit, x_fit = pack(val_fit)
    y_thr, cal_thr, an_thr, ru_thr, _ = pack(val_thr)
    y_test, cal_test, an_test, ru_test, x_test = pack(test)
    y_val, cal_val, an_val, ru_val, _ = pack(val)

    weights = bundle["hybrid_weights"]
    existing = np.clip(weights["ml"] * cal_test + weights["anomaly"] * an_test + weights["rule"] * ru_test, 0, 1)
    existing_val = np.clip(weights["ml"] * cal_val + weights["anomaly"] * an_val + weights["rule"] * ru_val, 0, 1)
    existing_thr = float(bundle["hybrid_threshold"])

    stack_x_fit = np.column_stack([cal_fit, an_fit, ru_fit])
    stack_x_thr = np.column_stack([cal_thr, an_thr, ru_thr])
    stack_x_test = np.column_stack([cal_test, an_test, ru_test])
    stack = LogisticRegression(max_iter=200)
    stack.fit(stack_x_fit, y_fit)
    stack_thr_scores = stack.predict_proba(stack_x_thr)[:, 1]
    stack_thr = best_f2_threshold(y_thr, stack_thr_scores)
    stack_test = stack.predict_proba(stack_x_test)[:, 1]

    ml_thr = best_f2_threshold(y_val, cal_val)
    reports = {
        "supervised_ml": classification_report(y_test, cal_test, ml_thr),
        "rules_only": classification_report(y_test, ru_test, best_f2_threshold(y_val, ru_val)),
        "anomaly_only": classification_report(y_test, an_test, best_f2_threshold(y_val, an_val)),
        "baseline_weighted_hybrid": classification_report(y_test, existing, existing_thr),
        "stacking_logistic": classification_report(y_test, stack_test, stack_thr),
        "two_stage_detection_is_supervised": classification_report(y_test, cal_test, ml_thr),
    }
    priority = np.clip(0.5 * an_test + 0.5 * ru_test, 0, 1)
    flagged = cal_test >= ml_thr
    def top_precision(scores, mask_budget=0.05):
        k = max(1, int(len(scores) * mask_budget))
        order = np.argsort(-scores)[:k]
        return float(y_test[order].mean()), k
    ml_top, k = top_precision(cal_test)
    priority_top, _ = top_precision(np.where(flagged, 0.5 + 0.5 * priority, priority * 0.2))
    night = test.scenario_family.eq("night_mule").to_numpy()
    night_y = y_test[night]
    night_p = cal_test[night]
    night_pred = night_p >= ml_thr
    unseen_users = set(test.user_key) - set(train.user_key)
    unseen = test.user_key.isin(unseen_users).to_numpy()
    result = {
        "note": "Original fraud_metrics.json was not modified. Thresholds for the new stack were fit on the first half of validation and chosen on the second half. The supervised threshold uses the full validation split, matching the baseline procedure.",
        "test_reports": reports,
        "stack_coefficients": {"ml": float(stack.coef_[0][0]), "anomaly": float(stack.coef_[0][1]), "rule": float(stack.coef_[0][2])},
        "precision_at_top_5_percent": {"supervised": ml_top, "two_stage_priority": priority_top, "k": k},
        "night_mule": {
            "rows": int(night.sum()),
            "positives": int(night_y.sum()),
            "recall": float(night_pred.mean()) if len(night_pred) else None,
            "false_negatives": int((~night_pred & (night_y == 1)).sum()) if len(night_y) else None,
            "score_min": float(night_p.min()) if len(night_p) else None,
            "score_median": float(np.median(night_p)) if len(night_p) else None,
            "score_max": float(night_p.max()) if len(night_p) else None,
            "roc_auc": None,
            "reason": "Every night_mule row is positive, so ROC-AUC is undefined. Brier is hard to interpret because the slice prevalence is 1.",
        },
        "unseen_accounts_in_test": {
            "rows": int(unseen.sum()),
            "report": classification_report(y_test[unseen], cal_test[unseen], ml_thr) if unseen.any() and len(np.unique(y_test[unseen])) > 1 else None,
        },
        "baseline_hybrid_f2_from_saved_threshold": reports["baseline_weighted_hybrid"]["f2"],
        "stacking_f2": reports["stacking_logistic"]["f2"],
        "supervised_f2": reports["supervised_ml"]["f2"],
        "champion_changed": False,
    }
    out = ROOT / "ml/artifacts/hybrid_v2_metrics.json"
    out.write_text(json.dumps(result, indent=2), encoding="utf-8")
    print(json.dumps({key: result[key] for key in ("supervised_f2", "baseline_hybrid_f2_from_saved_threshold", "stacking_f2", "precision_at_top_5_percent")}, indent=2))


if __name__ == "__main__":
    main()
