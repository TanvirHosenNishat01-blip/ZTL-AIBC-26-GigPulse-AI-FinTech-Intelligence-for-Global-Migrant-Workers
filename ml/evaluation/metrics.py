"""Metric helpers. Thresholds passed in here were chosen on validation data."""

from __future__ import annotations

import numpy as np
from sklearn.metrics import (
    average_precision_score,
    brier_score_loss,
    confusion_matrix,
    f1_score,
    fbeta_score,
    precision_score,
    recall_score,
    roc_auc_score,
)


def safe_auc(y_true, scores) -> float | None:
    if len(np.unique(y_true)) < 2:
        return None
    return float(roc_auc_score(y_true, scores))


def classification_report(y_true, probabilities, threshold: float) -> dict:
    y_true = np.asarray(y_true).astype(int)
    probabilities = np.asarray(probabilities, dtype=float)
    predicted = (probabilities >= threshold).astype(int)
    tn, fp, fn, tp = confusion_matrix(y_true, predicted, labels=[0, 1]).ravel()
    precision = float(precision_score(y_true, predicted, zero_division=0))
    recall = float(recall_score(y_true, predicted, zero_division=0))
    return {
        "threshold": float(threshold),
        "accuracy": float((predicted == y_true).mean()),
        "precision": precision,
        "recall": recall,
        "f1": float(f1_score(y_true, predicted, zero_division=0)),
        "f2": float(fbeta_score(y_true, predicted, beta=2, zero_division=0)),
        "pr_auc": float(average_precision_score(y_true, probabilities)) if len(np.unique(y_true)) > 1 else None,
        "roc_auc": safe_auc(y_true, probabilities),
        "false_positive_rate": float(fp / (fp + tn)) if (fp + tn) else 0.0,
        "false_negative_rate": float(fn / (fn + tp)) if (fn + tp) else 0.0,
        "brier": float(brier_score_loss(y_true, np.clip(probabilities, 0, 1))),
        "confusion": {"tn": int(tn), "fp": int(fp), "fn": int(fn), "tp": int(tp)},
        "support_positive": int(y_true.sum()),
        "support": int(len(y_true)),
    }


def best_f2_threshold(y_true, probabilities) -> float:
    y_true = np.asarray(y_true).astype(int)
    probabilities = np.asarray(probabilities, dtype=float)
    candidates = np.unique(np.quantile(probabilities, np.linspace(0.05, 0.99, 40)))
    best_thr = 0.5
    best_score = -1.0
    for threshold in candidates:
        score = fbeta_score(y_true, probabilities >= threshold, beta=2, zero_division=0)
        if score > best_score:
            best_score = float(score)
            best_thr = float(threshold)
    return best_thr


def population_stability(expected, actual, bins: int = 10) -> float:
    expected = np.asarray(expected, dtype=float)
    actual = np.asarray(actual, dtype=float)
    quantiles = np.quantile(expected, np.linspace(0, 1, bins + 1))
    quantiles = np.unique(quantiles)
    if len(quantiles) < 3:
        return 0.0
    quantiles[0] -= 1e-9
    quantiles[-1] += 1e-9
    expected_counts = np.histogram(expected, quantiles)[0] / max(len(expected), 1)
    actual_counts = np.histogram(actual, quantiles)[0] / max(len(actual), 1)
    expected_counts = np.clip(expected_counts, 1e-6, None)
    actual_counts = np.clip(actual_counts, 1e-6, None)
    return float(np.sum((actual_counts - expected_counts) * np.log(actual_counts / expected_counts)))
