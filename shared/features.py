"""Leakage-safe transaction features.

The current event's own fields are known at decision time. History includes only
earlier events for the same account. Protected characteristics are not accepted.
"""

from __future__ import annotations

import math
from datetime import datetime, timedelta
from statistics import median
from typing import Any

CHANNEL_CODES: dict[str, int] = {
    "gig_payout": 0,
    "bank_deposit": 1,
    "mobile_wallet": 2,
    "expense_payment": 3,
    "instant_payout": 4,
    "bank_transfer": 5,
    "remittance": 6,
    "refund": 7,
    "chargeback": 8,
    "beneficiary_update": 9,
}

MODEL_FEATURES: list[str] = [
    "log_amount",
    "hour",
    "dow",
    "channel_code",
    "amount_vs_median",
    "tx_count_1h",
    "tx_count_24h",
    "log_rolling_value_24h",
    "log_seconds_since_prev",
    "beneficiary_changes_7d",
    "new_device",
    "instant_ratio_7d",
    "expense_income_ratio",
    "remittance_count_30d",
    "account_age_days",
    "failed_count_24h",
    "geo_bucket",
]

RULE_FEATURES: list[str] = MODEL_FEATURES + ["seconds_since_prev"]

BANNED_FEATURES = {
    "nationality",
    "ethnicity",
    "religion",
    "immigration_status",
    "language",
    "race",
    "gender",
    "label",
    "scenario_family",
    "is_fraud",
}


def _as_dt(value: datetime | str) -> datetime:
    if isinstance(value, datetime):
        return value
    text = value.replace("Z", "+00:00")
    return datetime.fromisoformat(text)


def compute_features(
    event: dict[str, Any],
    prior: list[dict[str, Any]],
    *,
    account_opened_at: datetime | str,
    expense_income_ratio: float,
) -> dict[str, float]:
    """Build a feature dict. `prior` must already be limited to this user."""
    occurred = _as_dt(event["occurred_at"])
    opened = _as_dt(account_opened_at)
    prior = [row for row in prior if _as_dt(row["occurred_at"]) < occurred]
    amount = int(event["amount_cents"])
    prior_amounts = [int(p["amount_cents"]) for p in prior if int(p["amount_cents"]) > 0]
    baseline = median(prior_amounts) if prior_amounts else float(amount if amount else 1)
    amount_vs_median = (amount / baseline) if baseline else 1.0

    def since(seconds: int) -> list[dict[str, Any]]:
        cutoff = occurred - timedelta(seconds=seconds)
        return [p for p in prior if _as_dt(p["occurred_at"]) >= cutoff]

    last_hour = since(3600)
    last_day = since(86400)
    last_week = since(7 * 86400)
    last_month = since(30 * 86400)

    if prior:
        gap = (occurred - max(_as_dt(p["occurred_at"]) for p in prior)).total_seconds()
        gap = max(0.0, gap)
    else:
        gap = 7 * 86400.0

    ordered_bens: list[str] = []
    for row in sorted(last_week, key=lambda p: _as_dt(p["occurred_at"])):
        ben = row.get("beneficiary_id") or ""
        if ben:
            ordered_bens.append(str(ben))
    changes = 0
    last_ben = ordered_bens[-1] if ordered_bens else ""
    previous = None
    for ben in ordered_bens:
        if previous is not None and ben != previous:
            changes += 1
        previous = ben
    current_ben = str(event.get("beneficiary_id") or "")
    if current_ben and last_ben and current_ben != last_ben:
        changes += 1

    known_devices = {str(p.get("device_id")) for p in prior if p.get("device_id")}
    device = str(event.get("device_id") or "")
    new_device = 1.0 if device and device not in known_devices else 0.0

    week_count = len(last_week) + 1
    instant_count = sum(1 for p in last_week if p.get("channel") == "instant_payout")
    if event.get("channel") == "instant_payout":
        instant_count += 1
    instant_ratio = instant_count / week_count

    rolling_cents = amount + sum(int(p["amount_cents"]) for p in last_day)
    failed = sum(1 for p in last_day if p.get("status") == "failed")
    if event.get("status") == "failed":
        failed += 1
    remits = sum(1 for p in last_month if p.get("channel") == "remittance")
    if event.get("channel") == "remittance":
        remits += 1

    age_days = max(0.0, (occurred - opened).total_seconds() / 86400.0)
    channel = str(event["channel"])
    if channel not in CHANNEL_CODES:
        raise ValueError(f"unsupported channel: {channel}")

    features = {
        "log_amount": math.log1p(max(amount, 0) / 100.0),
        "hour": float(occurred.hour),
        "dow": float(occurred.weekday()),
        "channel_code": float(CHANNEL_CODES[channel]),
        "amount_vs_median": float(amount_vs_median),
        "tx_count_1h": float(len(last_hour) + 1),
        "tx_count_24h": float(len(last_day) + 1),
        "log_rolling_value_24h": math.log1p(max(rolling_cents, 0) / 100.0),
        "log_seconds_since_prev": math.log1p(gap),
        "seconds_since_prev": float(gap),
        "beneficiary_changes_7d": float(changes),
        "new_device": float(new_device),
        "instant_ratio_7d": float(instant_ratio),
        "expense_income_ratio": float(expense_income_ratio),
        "remittance_count_30d": float(remits),
        "account_age_days": float(age_days),
        "failed_count_24h": float(failed),
        "geo_bucket": float(int(event.get("geo_bucket") or 0)),
    }
    banned = BANNED_FEATURES.intersection(features)
    if banned:
        raise ValueError(f"banned features present: {sorted(banned)}")
    return features


def model_vector(features: dict[str, float]) -> list[float]:
    missing = [name for name in MODEL_FEATURES if name not in features]
    if missing:
        raise ValueError(f"feature schema mismatch, missing {missing}")
    return [float(features[name]) for name in MODEL_FEATURES]
