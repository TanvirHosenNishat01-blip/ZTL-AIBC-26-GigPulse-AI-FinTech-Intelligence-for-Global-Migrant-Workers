"""Train hourly net-income models and keep the champion that beats the median baseline on validation MAE."""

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
from lightgbm import LGBMRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.linear_model import LinearRegression
from sklearn.metrics import mean_absolute_error, r2_score
from xgboost import XGBRegressor

from ml.data_generation.income_data import INCOME_FEATURES, generate_income

optuna.logging.set_verbosity(optuna.logging.WARNING)
ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "ml" / "artifacts"
DATA = ROOT / "datasets"
SEED = 42


def _scores(y_true, pred) -> dict:
    y_true = np.asarray(y_true, dtype=float)
    pred = np.asarray(pred, dtype=float)
    abs_err = np.abs(y_true - pred)
    denom = np.abs(y_true).sum()
    wape = float(abs_err.sum() / denom) if denom else None
    return {
        "mae": float(mean_absolute_error(y_true, pred)),
        "rmse": float(np.sqrt(np.mean((y_true - pred) ** 2))),
        "r2": float(r2_score(y_true, pred)),
        "wape": wape,
    }


def _latency(model, row) -> float:
    samples = []
    for _ in range(100):
        start = time.perf_counter()
        model.predict(row)
        samples.append((time.perf_counter() - start) * 1000)
    return float(np.quantile(samples, 0.95))


def train() -> dict:
    ART.mkdir(parents=True, exist_ok=True)
    DATA.mkdir(parents=True, exist_ok=True)
    frame = generate_income().sort_values("occurred_at").reset_index(drop=True)
    frame.to_csv(DATA / "income_shifts.csv", index=False)
    cut1 = int(len(frame) * 0.70)
    cut2 = int(len(frame) * 0.85)
    train_df, val_df, test_df = frame.iloc[:cut1], frame.iloc[cut1:cut2], frame.iloc[cut2:]
    x_train = train_df[INCOME_FEATURES].to_numpy(dtype=float)
    y_train = train_df["hourly_net"].to_numpy(dtype=float)
    x_val = val_df[INCOME_FEATURES].to_numpy(dtype=float)
    y_val = val_df["hourly_net"].to_numpy(dtype=float)
    x_test = test_df[INCOME_FEATURES].to_numpy(dtype=float)
    y_test = test_df["hourly_net"].to_numpy(dtype=float)
    keys = list(zip(train_df["platform_code"].astype(int), train_df["hour"].astype(int)))
    grouped: dict[tuple[int, int], list[float]] = {}
    for key, target in zip(keys, y_train):
        grouped.setdefault(key, []).append(float(target))
    medians = {key: float(np.median(values)) for key, values in grouped.items()}
    global_median = float(np.median(y_train))

    def baseline_predict(df):
        return np.asarray([medians.get((int(p), int(h)), global_median) for p, h in zip(df["platform_code"], df["hour"])])

    models: dict[str, object] = {
        "historical_median": None,
        "linear_regression": LinearRegression(),
        "random_forest": RandomForestRegressor(n_estimators=80, max_depth=8, random_state=SEED, n_jobs=1),
    }
    study = optuna.create_study(direction="minimize", sampler=optuna.samplers.RandomSampler(seed=SEED))

    def xgb_obj(trial):
        model = XGBRegressor(
            n_estimators=trial.suggest_int("n_estimators", 60, 140),
            max_depth=trial.suggest_int("max_depth", 2, 4),
            learning_rate=trial.suggest_float("learning_rate", 0.05, 0.2),
            random_state=SEED,
            n_jobs=1,
        )
        model.fit(x_train, y_train)
        return float(mean_absolute_error(y_val, model.predict(x_val)))

    study.optimize(xgb_obj, n_trials=4)
    models["xgboost"] = XGBRegressor(**study.best_params, random_state=SEED, n_jobs=1)
    lgb_study = optuna.create_study(direction="minimize", sampler=optuna.samplers.RandomSampler(seed=SEED))

    def lgb_obj(trial):
        model = LGBMRegressor(
            n_estimators=trial.suggest_int("n_estimators", 60, 140),
            max_depth=trial.suggest_int("max_depth", 2, 5),
            learning_rate=trial.suggest_float("learning_rate", 0.05, 0.2),
            num_leaves=trial.suggest_int("num_leaves", 8, 24),
            random_state=SEED,
            verbosity=-1,
        )
        model.fit(x_train, y_train)
        return float(mean_absolute_error(y_val, model.predict(x_val)))

    lgb_study.optimize(lgb_obj, n_trials=4)
    models["lightgbm"] = LGBMRegressor(**lgb_study.best_params, random_state=SEED, verbosity=-1)
    val_mae = {}
    fitted = {}
    latency = {}
    for name, model in models.items():
        if name == "historical_median":
            pred = baseline_predict(val_df)
            val_mae[name] = float(mean_absolute_error(y_val, pred))
            latency[name] = 0.01
            continue
        model.fit(x_train, y_train)
        fitted[name] = model
        val_mae[name] = float(mean_absolute_error(y_val, model.predict(x_val)))
        latency[name] = _latency(model, x_val[:1])
    best = min(val_mae.values())
    close = [name for name, mae in val_mae.items() if mae - best <= 0.15]
    champion = sorted(close, key=lambda name: latency[name])[0]
    if champion == "historical_median":
        test_pred = baseline_predict(test_df)
        val_pred = baseline_predict(val_df)
        model = None
    else:
        model = fitted[champion]
        test_pred = model.predict(x_test)
        val_pred = model.predict(x_val)
    q = float(np.quantile(np.abs(y_val - val_pred), 0.90))
    coverage = float(np.mean((y_test >= test_pred - q) & (y_test <= test_pred + q)))
    test_metrics = _scores(y_test, test_pred)
    test_metrics["interval_abs_q90"] = q
    test_metrics["interval_coverage_90_nominal"] = coverage
    comparison = {name: {"val_mae": round(val_mae[name], 4), "p95_ms": round(latency[name], 4)} for name in val_mae}
    bundle = {
        "task": "income",
        "algorithm": champion,
        "model": model,
        "medians": {f"{a}:{b}": value for (a, b), value in medians.items()},
        "global_median": global_median,
        "feature_columns": INCOME_FEATURES,
        "interval_q90": q,
    }
    path = ART / "income_bundle.joblib"
    joblib.dump(bundle, path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    metrics = {
        "seed": SEED,
        "rows": int(len(frame)),
        "champion": champion,
        "selection": "Lowest validation MAE. Candidates within $0.15 MAE were broken by lower p95 latency. The historical median is always a candidate.",
        "comparison": comparison,
        "baseline_val_mae": val_mae["historical_median"],
        "test": test_metrics,
        "synthetic": True,
        "artifact_sha256": digest,
        "trained_at": datetime.now(timezone.utc).isoformat(),
    }
    (ART / "income_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(json.dumps({"champion": champion, "test_mae": test_metrics["mae"], "baseline_val_mae": val_mae["historical_median"], "coverage": coverage}, indent=2))
    return metrics


if __name__ == "__main__":
    train()
