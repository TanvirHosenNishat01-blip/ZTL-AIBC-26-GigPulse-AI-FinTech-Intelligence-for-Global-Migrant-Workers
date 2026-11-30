"""Deterministic hybrid risk score. A high score requests review; it is not a finding of fraud."""

from __future__ import annotations

from typing import Any


def clamp_score(value: float) -> float:
    return float(round(max(0.0, min(100.0, value)), 4))


def hybrid_score(ml_probability: float, anomaly_score: float, rule_component: float, weights: dict[str, float]) -> float:
    w_ml = float(weights["ml"])
    w_an = float(weights["anomaly"])
    w_rule = float(weights["rule"])
    if abs((w_ml + w_an + w_rule) - 1.0) > 1e-6:
        raise ValueError("risk weights must sum to 1")
    for name, weight in ("ml", w_ml), ("anomaly", w_an), ("rule", w_rule):
        if weight < 0 or weight > 1:
            raise ValueError(f"weight out of range: {name}")
    for name, value in ("ml", ml_probability), ("anomaly", anomaly_score), ("rule", rule_component):
        if value < -1e-9 or value > 1 + 1e-9:
            raise ValueError(f"component out of range: {name}")
    raw = 100.0 * (w_ml * ml_probability + w_an * anomaly_score + w_rule * rule_component)
    return clamp_score(raw)


def band_for(score: float, cuts: dict[str, float]) -> str:
    if score < cuts["moderate"]:
        return "low"
    if score < cuts["high"]:
        return "moderate"
    if score < cuts["critical"]:
        return "high"
    return "critical"


def action_for(band: str) -> str:
    return {
        "low": "allow",
        "moderate": "request_verification",
        "high": "flag_for_review",
        "critical": "simulate_hold",
    }[band]


def normalize_weights(weights: dict[str, Any]) -> dict[str, float]:
    cleaned = {key: float(weights[key]) for key in ("ml", "anomaly", "rule")}
    total = sum(cleaned.values())
    if total <= 0:
        raise ValueError("weights must be positive")
    return {key: value / total for key, value in cleaned.items()}
