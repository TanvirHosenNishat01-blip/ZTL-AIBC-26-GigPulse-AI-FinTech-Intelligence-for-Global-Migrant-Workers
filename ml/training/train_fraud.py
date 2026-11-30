"""Train fraud models on synthetic events and write an honest metric bundle."""

from __future__ import annotations

import hashlib
import json
import time
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import optuna
import pandas as pd
from lightgbm import LGBMClassifier
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score
from xgboost import XGBClassifier

from ml.data_generation.fraud_data import GENERATOR_VERSION, SEED, build_datasets
from ml.evaluation.metrics import best_f2_threshold, classification_report, population_stability
from shared.default_rules import DEFAULT_RULES
from shared.features import MODEL_FEATURES
from shared.rules import evaluate_condition, rule_score

optuna.logging.set_verbosity(optuna.logging.WARNING)
ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "ml" / "artifacts"
DATA = ROOT / "datasets"


def _xy(frame: pd.DataFrame):
    return frame[MODEL_FEATURES].to_numpy(dtype=float), frame["label"].to_numpy(dtype=int)


def _latency_ms(model, row: np.ndarray) -> dict:
    samples = []
    for _ in range(200):
        start = time.perf_counter()
        model.predict_proba(row)[:, 1]
        samples.append((time.perf_counter() - start) * 1000)
    arr = np.asarray(samples)
    return {"p50_ms": float(np.quantile(arr, 0.50)), "p95_ms": float(np.quantile(arr, 0.95)), "p99_ms": float(np.quantile(arr, 0.99))}


def _rule_component(frame: pd.DataFrame) -> np.ndarray:
    scores = []
    for record in frame.to_dict("records"):
        fired = []
        for rule in DEFAULT_RULES:
            if evaluate_condition(rule["condition"], record):
                fired.append(rule["weight"])
        scores.append(rule_score(fired))
    return np.asarray(scores, dtype=float)


def _fit_candidates(x_train, y_train, x_val, y_val):
    pos = max(int(y_train.sum()), 1)
    neg = max(int((y_train == 0).sum()), 1)
    scale = neg / pos
    candidates = {}

    def remember(name, model):
        model.fit(x_train, y_train)
        probs = model.predict_proba(x_val)[:, 1]
        candidates[name] = {
            "model": model,
            "val_pr_auc": float(average_precision_score(y_val, probs)),
            "latency": _latency_ms(model, x_val[:1]),
        }

    log_reg = LogisticRegression(max_iter=400, class_weight="balanced")
    study = optuna.create_study(direction="maximize", sampler=optuna.samplers.RandomSampler(seed=SEED))

    def log_objective(trial):
        model = LogisticRegression(C=trial.suggest_float("C", 0.05, 4.0, log=True), max_iter=400, class_weight="balanced")
        model.fit(x_train, y_train)
        return float(average_precision_score(y_val, model.predict_proba(x_val)[:, 1]))

    study.optimize(log_objective, n_trials=4)
    log_reg.set_params(C=study.best_params["C"])
    remember("logistic_regression", log_reg)

    forest = RandomForestClassifier(
        n_estimators=80,
        max_depth=8,
        min_samples_leaf=8,
        class_weight="balanced_subsample",
        random_state=SEED,
        n_jobs=1,
    )
    remember("random_forest", forest)

    def xgb_objective(trial):
        model = XGBClassifier(
            n_estimators=trial.suggest_int("n_estimators", 80, 160),
            max_depth=trial.suggest_int("max_depth", 2, 4),
            learning_rate=trial.suggest_float("learning_rate", 0.05, 0.2),
            subsample=0.9,
            colsample_bytree=0.9,
            reg_lambda=1.0,
            objective="binary:logistic",
            eval_metric="logloss",
            scale_pos_weight=scale,
            random_state=SEED,
            n_jobs=1,
        )
        model.fit(x_train, y_train)
        return float(average_precision_score(y_val, model.predict_proba(x_val)[:, 1]))

    xgb_study = optuna.create_study(direction="maximize", sampler=optuna.samplers.RandomSampler(seed=SEED))
    xgb_study.optimize(xgb_objective, n_trials=4)
    remember("xgboost", XGBClassifier(**xgb_study.best_params, subsample=0.9, colsample_bytree=0.9, reg_lambda=1.0, objective="binary:logistic", eval_metric="logloss", scale_pos_weight=scale, random_state=SEED, n_jobs=1))

    def lgb_objective(trial):
        model = LGBMClassifier(
            n_estimators=trial.suggest_int("n_estimators", 80, 160),
            max_depth=trial.suggest_int("max_depth", 2, 5),
            learning_rate=trial.suggest_float("learning_rate", 0.05, 0.2),
            num_leaves=trial.suggest_int("num_leaves", 8, 24),
            subsample=0.9,
            colsample_bytree=0.9,
            class_weight="balanced",
            random_state=SEED,
            verbosity=-1,
        )
        model.fit(x_train, y_train)
        return float(average_precision_score(y_val, model.predict_proba(x_val)[:, 1]))

    lgb_study = optuna.create_study(direction="maximize", sampler=optuna.samplers.RandomSampler(seed=SEED))
    lgb_study.optimize(lgb_objective, n_trials=4)
    remember("lightgbm", LGBMClassifier(**lgb_study.best_params, subsample=0.9, colsample_bytree=0.9, class_weight="balanced", random_state=SEED, verbosity=-1))
    return candidates


def _select_champion(candidates: dict) -> str:
    ranked = sorted(candidates, key=lambda name: candidates[name]["val_pr_auc"], reverse=True)
    best = candidates[ranked[0]]["val_pr_auc"]
    close = [name for name in ranked if best - candidates[name]["val_pr_auc"] <= 0.01]
    close.sort(key=lambda name: candidates[name]["latency"]["p95_ms"])
    return close[0]


def _platt(raw_val, y_val):
    calibrator = LogisticRegression(max_iter=200)
    calibrator.fit(raw_val.reshape(-1, 1), y_val)
    return float(calibrator.coef_[0][0]), float(calibrator.intercept_[0])


def _apply_platt(raw, coef, intercept):
    logits = coef * np.asarray(raw, dtype=float) + intercept
    return 1.0 / (1.0 + np.exp(-logits))


def _anomaly_map(iso, x_val, y_val):
    raw = -iso.decision_function(x_val)
    legit = raw[y_val == 0]
    low, high = np.quantile(legit, [0.05, 0.995])
    if high <= low:
        high = low + 1.0
    return float(low), float(high)


def _scale_anomaly(iso, rows, low, high):
    raw = -iso.decision_function(rows)
    return np.clip((raw - low) / (high - low), 0, 1)


def train() -> dict:
    ART.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    raw, features = build_datasets(DATA / "fraud_events.csv", DATA / "fraud_features.csv")
    features = features.sort_values("occurred_at").reset_index(drop=True)
    cut1 = int(len(features) * 0.70)
    cut2 = int(len(features) * 0.85)
    train_df = features.iloc[:cut1]
    val_df = features.iloc[cut1:cut2]
    test_df = features.iloc[cut2:]
    train_df = train_df[train_df["scenario_family"] != "night_mule"]
    val_df = val_df[val_df["scenario_family"] != "night_mule"]
    x_train, y_train = _xy(train_df)
    x_val, y_val = _xy(val_df)
    x_test, y_test = _xy(test_df)
    candidates = _fit_candidates(x_train, y_train, x_val, y_val)
    champion_name = _select_champion(candidates)
    champion = candidates[champion_name]["model"]
    raw_val = champion.predict_proba(x_val)[:, 1]
    coef, intercept = _platt(raw_val, y_val)
    cal_val = _apply_platt(raw_val, coef, intercept)
    threshold = best_f2_threshold(y_val, cal_val)
    cal_test = _apply_platt(champion.predict_proba(x_test)[:, 1], coef, intercept)
    iso = IsolationForest(n_estimators=100, random_state=SEED, n_jobs=1)
    iso.fit(x_train[y_train == 0])
    low, high = _anomaly_map(iso, x_val, y_val)
    anomaly_val = _scale_anomaly(iso, x_val, low, high)
    anomaly_test = _scale_anomaly(iso, x_test, low, high)
    rules_val = _rule_component(val_df)
    rules_test = _rule_component(test_df)

    def hybrid(ml, anomaly, rules, weights):
        return np.clip(weights[0] * ml + weights[1] * anomaly + weights[2] * rules, 0, 1)

    best_weights = (0.5, 0.2, 0.3)
    best_f = -1.0
    for w_ml in (0.40, 0.50, 0.60, 0.70):
        for w_an in (0.10, 0.15, 0.20, 0.30):
            w_rule = 1.0 - w_ml - w_an
            if w_rule < 0.05:
                continue
            scores = hybrid(cal_val, anomaly_val, rules_val, (w_ml, w_an, w_rule))
            thr = best_f2_threshold(y_val, scores)
            from sklearn.metrics import fbeta_score

            score = float(fbeta_score(y_val, scores >= thr, beta=2, zero_division=0))
            if score > best_f:
                best_f = score
                best_weights = (w_ml, w_an, w_rule)
    hybrid_test = hybrid(cal_test, anomaly_test, rules_test, best_weights)
    hybrid_thr = best_f2_threshold(y_val, hybrid(cal_val, anomaly_val, rules_val, best_weights))
    rule_thr = best_f2_threshold(y_val, rules_val)
    anomaly_thr = best_f2_threshold(y_val, anomaly_val)
    ml_only = classification_report(y_test, cal_test, threshold)
    reports = {
        "supervised_ml": ml_only,
        "rules_only": classification_report(y_test, rules_test, rule_thr),
        "anomaly_only": classification_report(y_test, anomaly_test, anomaly_thr),
        "hybrid": classification_report(y_test, hybrid_test, hybrid_thr),
    }
    held = test_df["scenario_family"] == "night_mule"
    held_report = None
    if held.any() and (~held).any():
        held_report = classification_report(y_test[held.to_numpy()], cal_test[held.to_numpy()], threshold)
    psi = {
        name: population_stability(train_df[name], test_df[name])
        for name in ("log_amount", "tx_count_1h", "amount_vs_median", "new_device")
    }
    from scipy.stats import ks_2samp

    score_ks = float(ks_2samp(cal_val, cal_test).statistic)
    prevalence = float(y_test.mean())
    review_load = {
        "alerts_per_1000": float((hybrid_test >= hybrid_thr).mean() * 1000),
        "fraud_prevalence_per_1000": prevalence * 1000,
        "note": "Workload is the share of synthetic test events at or above the validation-chosen hybrid threshold. Loss is not a dollar figure because the generator does not assign recovered-funds outcomes.",
    }
    comparison = {
        name: {"val_pr_auc": round(item["val_pr_auc"], 4), "model_only_p95_ms": round(item["latency"]["p95_ms"], 4)}
        for name, item in candidates.items()
    }
    bundle = {
        "task": "fraud",
        "algorithm": champion_name,
        "base_model": champion,
        "platt_coef": coef,
        "platt_intercept": intercept,
        "decision_threshold": threshold,
        "iso": iso,
        "iso_low": low,
        "iso_high": high,
        "feature_columns": MODEL_FEATURES,
        "hybrid_weights": {"ml": best_weights[0], "anomaly": best_weights[1], "rule": best_weights[2]},
        "hybrid_threshold": hybrid_thr,
        "challengers": {name: item["model"] for name, item in candidates.items() if name != champion_name},
    }
    model_path = ART / "fraud_bundle.joblib"
    joblib.dump(bundle, model_path)
    digest = hashlib.sha256(model_path.read_bytes()).hexdigest()
    snapshot_row = test_df.iloc[0][MODEL_FEATURES].to_numpy(dtype=float).reshape(1, -1)
    snapshot_prob = float(_apply_platt(champion.predict_proba(snapshot_row)[:, 1], coef, intercept)[0])
    shap_status = "not_run"
    try:
        import matplotlib

        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
        import shap

        sample = x_test[:400]
        explainer = shap.TreeExplainer(champion)
        values = explainer.shap_values(sample)
        if isinstance(values, list):
            values = values[-1]
        shap.summary_plot(values, sample, feature_names=MODEL_FEATURES, show=False, max_display=12)
        plt.tight_layout()
        plt.savefig(ART / "fraud_shap_summary.png", dpi=120)
        plt.close()
        shap_status = "written"
    except Exception as exc:  # pragma: no cover - reported in metrics, not hidden
        shap_status = f"unavailable: {exc.__class__.__name__}: {exc}"
    metrics = {
        "generator_version": GENERATOR_VERSION,
        "seed": SEED,
        "rows": int(len(features)),
        "positive_rate": float(features["label"].mean()),
        "split": {"train": int(len(train_df)), "validation": int(len(val_df)), "test": int(len(test_df))},
        "champion": champion_name,
        "champion_selection": "Highest validation PR-AUC. Models within 0.01 PR-AUC were broken by lower model-only p95 latency.",
        "comparison": comparison,
        "optuna_trials": {"logistic_regression": 4, "xgboost": 4, "lightgbm": 4, "random_forest": 0},
        "test_reports": reports,
        "held_out_night_mule_supervised": held_report,
        "psi_train_vs_test": psi,
        "ks_calibrated_score_val_vs_test": score_ks,
        "review_workload": review_load,
        "synthetic": True,
        "shap_summary": shap_status,
        "artifact_sha256": digest,
        "snapshot": {"features": snapshot_row.ravel().tolist(), "calibrated_probability": snapshot_prob},
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "domain_note": "Synthetic gig payouts, wallets, and remittances. PaySim was not downloaded or merged. PaySim models mobile-money step transactions and uses a different schema.",
    }
    (ART / "fraud_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    demo = features.sample(n=min(2000, len(features)), random_state=SEED)
    demo.to_csv(DATA / "fraud_demo_sample.csv", index=False)
    provenance = {
        "generator_version": GENERATOR_VERSION,
        "seed": SEED,
        "rows": int(len(raw)),
        "users": int(raw["user_key"].nunique()),
        "positive_rate": float(raw["label"].mean()),
        "families": raw["scenario_family"].value_counts().to_dict(),
        "held_out_family": "night_mule",
        "feature_columns": MODEL_FEATURES,
        "label_not_used_as_feature": True,
    }
    (DATA / "fraud_provenance.json").write_text(json.dumps(provenance, indent=2), encoding="utf-8")
    print(json.dumps({"champion": champion_name, "test_pr_auc": reports["supervised_ml"]["pr_auc"], "hybrid_f2": reports["hybrid"]["f2"], "rows": len(features)}, indent=2))
    return metrics


if __name__ == "__main__":
    train()
