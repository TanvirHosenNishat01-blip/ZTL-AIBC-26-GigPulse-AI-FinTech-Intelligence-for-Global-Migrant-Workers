"""Synthetic gig-worker financial events. Not a copy of PaySim and not bank data."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import numpy as np
import pandas as pd

from shared.features import BANNED_FEATURES, MODEL_FEATURES, compute_features

GENERATOR_VERSION = "gigpulse-synth-1"
SEED = 42
START = datetime(2025, 1, 1, tzinfo=timezone.utc)


def _event(user: int, when: datetime, opened: datetime, eir: float, **kwargs) -> dict:
    row = {
        "user_key": f"u{user}",
        "occurred_at": when.isoformat(),
        "account_opened_at": opened.isoformat(),
        "expense_income_ratio": eir,
        "channel": kwargs["channel"],
        "amount_cents": int(kwargs["amount_cents"]),
        "status": kwargs.get("status", "posted"),
        "device_id": kwargs["device_id"],
        "beneficiary_id": kwargs["beneficiary_id"],
        "geo_bucket": int(kwargs.get("geo_bucket", 0)),
        "label": int(kwargs["label"]),
        "scenario_family": kwargs["scenario_family"],
    }
    return row


def generate_base_events(n_users: int = 2000, seed: int = SEED) -> list[dict]:
    rng = np.random.default_rng(seed)
    rows: list[dict] = []
    channels = ["gig_payout", "expense_payment", "instant_payout", "bank_deposit", "mobile_wallet", "bank_transfer"]
    probs = [0.46, 0.16, 0.12, 0.12, 0.08, 0.06]
    for user in range(n_users):
        opened = START + timedelta(days=int(rng.integers(0, 12)), hours=int(rng.integers(0, 8)))
        median = int(rng.integers(5000, 11000))
        remit = int(median * float(rng.uniform(2.3, 3.2)))
        eir = float(rng.uniform(0.18, 0.55))
        device = f"dev-{user}"
        beneficiary = f"ben-{user}"
        when = opened + timedelta(hours=6)
        count = int(rng.integers(46, 55))
        for index in range(count):
            when = when + timedelta(hours=float(rng.uniform(8, 26)))
            channel = str(rng.choice(channels, p=probs))
            amount = int(median * float(rng.uniform(0.82, 1.18)))
            dev = device
            ben = beneficiary
            family = "legit"
            label = 0
            geo = 0
            status = "posted"
            if index > 0 and index % 17 == 0:
                channel = "remittance"
                amount = int(remit * float(rng.uniform(0.92, 1.12)))
                family = "legit_remittance"
            elif rng.random() < 0.035:
                dev = f"dev-{user}-replaced"
                family = "legit_new_device"
            elif rng.random() < 0.03:
                geo = 1
                family = "legit_travel"
            rows.append(
                _event(user, when, opened, eir, channel=channel, amount_cents=amount, device_id=dev, beneficiary_id=ben, geo_bucket=geo, label=label, scenario_family=family, status=status)
            )
        if rng.random() < 0.22:
            when = when + timedelta(days=1, hours=4)
            rows.append(
                _event(
                    user, when, opened, eir,
                    channel="gig_payout",
                    amount_cents=int(median * float(rng.uniform(2.0, 2.6))),
                    device_id=device,
                    beneficiary_id=beneficiary,
                    label=0,
                    scenario_family="legit_holiday",
                )
            )
        if rng.random() < 0.08:
            when = when + timedelta(hours=3)
            amount = int(median * float(rng.uniform(0.4, 0.7)))
            rows.append(_event(user, when, opened, eir, channel="expense_payment", amount_cents=amount, device_id=device, beneficiary_id=beneficiary, label=0, scenario_family="legit_repeat_expense"))
            when = when + timedelta(seconds=int(rng.integers(40, 100)))
            rows.append(_event(user, when, opened, eir, channel="expense_payment", amount_cents=amount, device_id=device, beneficiary_id=beneficiary, label=0, scenario_family="legit_repeat_expense"))
        if rng.random() < 0.11:
            kind = str(rng.choice(["takeover", "remit_spike", "instant_burst", "duplicate_payout"]))
            extra, when = _fraud(kind, rng, user, when, opened, eir, median, device, beneficiary)
            rows.extend(extra)
    return rows


def _fraud(kind, rng, user, when, opened, eir, median, device, beneficiary):
    made = []
    if kind == "takeover":
        dev = f"dev-{user}-unknown"
        ben = f"ben-{user}-mule"
        cursor = when + timedelta(hours=float(rng.uniform(3, 8)))
        for step in range(5):
            cursor = cursor + timedelta(minutes=int(rng.integers(3, 11)))
            made.append(
                _event(
                    user, cursor, opened, eir,
                    channel="bank_transfer" if step else "mobile_wallet",
                    amount_cents=int(median * float(rng.uniform(1.25, 2.3))),
                    device_id=dev if rng.random() > 0.15 else device,
                    beneficiary_id=ben if step < 4 else f"ben-{user}-mule-b",
                    geo_bucket=int(rng.choice([0, 2], p=[0.45, 0.55])),
                    label=1,
                    scenario_family="takeover",
                )
            )
        return made, cursor
    if kind == "remit_spike":
        cursor = when + timedelta(days=1)
        made.append(
            _event(
                user, cursor, opened, eir,
                channel="remittance",
                amount_cents=int(median * float(rng.uniform(4.2, 6.5))),
                device_id=device,
                beneficiary_id=f"ben-{user}-newpayee",
                geo_bucket=0,
                label=1,
                scenario_family="remit_spike",
            )
        )
        return made, cursor
    if kind == "instant_burst":
        cursor = when + timedelta(hours=2)
        for _ in range(5):
            cursor = cursor + timedelta(hours=float(rng.uniform(0.4, 1.3)))
            made.append(
                _event(
                    user, cursor, opened, eir,
                    channel="instant_payout",
                    amount_cents=int(median * float(rng.uniform(0.85, 1.15))),
                    device_id=device,
                    beneficiary_id=beneficiary,
                    label=1,
                    scenario_family="instant_burst",
                )
            )
        return made, cursor
    cursor = when + timedelta(hours=5)
    amount = int(median * float(rng.uniform(0.95, 1.05)))
    made.append(_event(user, cursor, opened, eir, channel="gig_payout", amount_cents=amount, device_id=device, beneficiary_id=beneficiary, label=0, scenario_family="legit"))
    cursor = cursor + timedelta(seconds=int(rng.integers(20, 90)))
    made.append(_event(user, cursor, opened, eir, channel="gig_payout", amount_cents=amount, device_id=device, beneficiary_id=beneficiary, label=1, scenario_family="duplicate_payout"))
    return made, cursor


def add_held_out_family(rows: list[dict], seed: int = SEED) -> list[dict]:
    frame = pd.DataFrame(rows)
    frame["occurred_at_dt"] = pd.to_datetime(frame["occurred_at"], utc=True, format="ISO8601")
    cutoff = frame["occurred_at_dt"].quantile(0.86).to_pydatetime()
    rng = np.random.default_rng(seed + 7)
    extra: list[dict] = []
    for user in range(180):
        opened = cutoff - timedelta(days=40)
        median = int(rng.integers(5000, 9000))
        eir = 0.35
        cursor = cutoff + timedelta(hours=int(rng.integers(1, 48)))
        for step in range(6):
            cursor = cursor + timedelta(minutes=int(rng.integers(8, 20)))
            extra.append(
                _event(
                    10000 + user, cursor, opened, eir,
                    channel="mobile_wallet",
                    amount_cents=int(median * (0.35 if step < 5 else float(rng.uniform(1.6, 2.2)))),
                    device_id=f"night-{user}",
                    beneficiary_id=f"night-ben-{user}-{step % 3}",
                    geo_bucket=2 if step == 5 else 0,
                    label=1,
                    scenario_family="night_mule",
                    status="posted",
                )
            )
    return rows + extra


def featurize(rows: list[dict]) -> pd.DataFrame:
    frame = pd.DataFrame(rows).sort_values(["user_key", "occurred_at"])
    built: list[dict] = []
    for user, group in frame.groupby("user_key", sort=False):
        prior: list[dict] = []
        for record in group.to_dict("records"):
            features = compute_features(
                record,
                prior,
                account_opened_at=record["account_opened_at"],
                expense_income_ratio=float(record["expense_income_ratio"]),
            )
            overlap = set(features).intersection(BANNED_FEATURES)
            if overlap:
                raise RuntimeError(f"banned feature leaked: {overlap}")
            built.append(
                {
                    **{name: features[name] for name in MODEL_FEATURES},
                    "seconds_since_prev": features["seconds_since_prev"],
                    "label": int(record["label"]),
                    "scenario_family": record["scenario_family"],
                    "occurred_at": record["occurred_at"],
                    "user_key": user,
                }
            )
            prior.append(record)
    return pd.DataFrame(built)


def build_datasets(path_raw, path_features):
    rows = add_held_out_family(generate_base_events())
    raw = pd.DataFrame(rows)
    features = featurize(rows)
    path_raw.parent.mkdir(parents=True, exist_ok=True)
    raw.to_csv(path_raw, index=False)
    features.to_csv(path_features, index=False)
    return raw, features
