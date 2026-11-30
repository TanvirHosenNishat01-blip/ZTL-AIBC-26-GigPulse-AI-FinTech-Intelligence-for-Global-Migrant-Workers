import math
import time
from functools import lru_cache
from pathlib import Path

import joblib
import numpy as np

from app.core.config import get_settings
from shared.features import MODEL_FEATURES, model_vector


class ModelNotReady(RuntimeError):
    pass


def _path(name: str) -> Path:
    return Path(get_settings().artifact_dir) / name


@lru_cache
def fraud_bundle() -> dict:
    path = _path("fraud_bundle.joblib")
    if not path.exists():
        raise ModelNotReady("Fraud model artifact is missing. Run python -m ml.training.train_all")
    bundle = joblib.load(path)
    if bundle.get("feature_columns") != MODEL_FEATURES:
        raise ModelNotReady("Fraud feature schema does not match this build")
    return bundle


@lru_cache
def income_bundle() -> dict:
    path = _path("income_bundle.joblib")
    if not path.exists():
        raise ModelNotReady("Income model artifact is missing. Run python -m ml.training.train_all")
    return joblib.load(path)


def clear_model_cache() -> None:
    fraud_bundle.cache_clear()
    income_bundle.cache_clear()


def _platt(raw: float, bundle: dict) -> float:
    logit = bundle["platt_coef"] * raw + bundle["platt_intercept"]
    if logit >= 0:
        z = math.exp(-logit)
        return 1.0 / (1.0 + z)
    z = math.exp(logit)
    return z / (1.0 + z)


def _calibrated(raw: float, bundle: dict) -> float:
    if bundle.get("calibrator") == "isotonic":
        value = float(bundle["isotonic"].predict([raw])[0])
    elif bundle.get("calibrator") == "raw":
        value = raw
    else:
        value = _platt(raw, bundle)
    return float(min(1.0, max(0.0, value)))


def score_fraud(features: dict) -> dict:
    bundle = fraud_bundle()
    row = np.asarray([model_vector(features)], dtype=float)
    started = time.perf_counter()
    raw = float(bundle["base_model"].predict_proba(row)[0, 1])
    probability = _calibrated(raw, bundle)
    iso_raw = float(-bundle["iso"].decision_function(row)[0])
    span = bundle["iso_high"] - bundle["iso_low"] or 1.0
    anomaly = float(min(1.0, max(0.0, (iso_raw - bundle["iso_low"]) / span)))
    latency_ms = (time.perf_counter() - started) * 1000
    shap_rows = _shap(bundle, row, features)
    return {
        "ml_probability": probability,
        "anomaly_score": anomaly,
        "latency_ms": latency_ms,
        "algorithm": bundle["algorithm"],
        "shap": shap_rows,
        "threshold": bundle["decision_threshold"],
    }


_explainer = None
_explainer_key = None


def _shap(bundle: dict, row: np.ndarray, features: dict) -> list[dict]:
    global _explainer, _explainer_key
    try:
        import shap

        key = id(bundle["base_model"])
        if _explainer_key != key:
            _explainer = shap.TreeExplainer(bundle["base_model"])
            _explainer_key = key
        values = _explainer.shap_values(row, check_additivity=False)
        array = np.asarray(values)
        if array.ndim == 3:
            flat = array[0, :, 1]
        elif isinstance(values, list):
            flat = np.asarray(values[-1]).reshape(-1)
        else:
            flat = array.reshape(-1)
        order = np.argsort(-np.abs(flat))[:5]
        rows = []
        for index in order:
            name = MODEL_FEATURES[int(index)]
            contribution = float(flat[int(index)])
            rows.append(
                {
                    "feature": name,
                    "value": float(features[name]),
                    "contribution": contribution,
                    "direction": "increases_risk" if contribution > 0 else "decreases_risk",
                }
            )
        return rows
    except Exception:
        return []


def predict_income(features: dict) -> dict:
    bundle = income_bundle()
    columns = bundle["feature_columns"]
    row = np.asarray([[float(features[name]) for name in columns]], dtype=float)
    started = time.perf_counter()
    if bundle["algorithm"] == "historical_median" or bundle["model"] is None:
        key = f"{int(features['platform_code'])}:{int(features['hour'])}"
        point = float(bundle["medians"].get(key, bundle["global_median"]))
    else:
        point = float(bundle["model"].predict(row)[0])
    latency_ms = (time.perf_counter() - started) * 1000
    half = float(bundle["interval_q90"])
    return {
        "hourly_net": point,
        "low": point - half,
        "high": point + half,
        "algorithm": bundle["algorithm"],
        "latency_ms": latency_ms,
        "synthetic_model": True,
    }
