"""Starter rules. Thresholds are editable configuration, not proof of fraud."""

from __future__ import annotations

DEFAULT_RULES: list[dict] = [
    {
        "code": "rapid_transfers",
        "name": "Rapid repeated transfers",
        "description": "Five or more events for this account in one hour, including the event being assessed.",
        "condition": {"feature": "tx_count_1h", "op": "gte", "value": 5},
        "severity": "high",
        "weight": 0.35,
    },
    {
        "code": "amount_deviation",
        "name": "Amount far from recent typical size",
        "description": "Amount is at least three times the account median of earlier amounts.",
        "condition": {"feature": "amount_vs_median", "op": "gte", "value": 3},
        "severity": "high",
        "weight": 0.30,
    },
    {
        "code": "new_device_and_beneficiary",
        "name": "New device with a beneficiary change",
        "description": "The device is new for this account and the beneficiary changed in the recent window.",
        "condition": {
            "all": [
                {"feature": "new_device", "op": "eq", "value": 1},
                {"feature": "beneficiary_changes_7d", "op": "gte", "value": 1},
            ]
        },
        "severity": "high",
        "weight": 0.40,
    },
    {
        "code": "instant_payout_burst",
        "name": "Abnormal instant-payout frequency",
        "description": "Instant payouts dominate the last week and several events occurred in a day.",
        "condition": {
            "all": [
                {"feature": "instant_ratio_7d", "op": "gte", "value": 0.6},
                {"feature": "tx_count_24h", "op": "gte", "value": 4},
            ]
        },
        "severity": "medium",
        "weight": 0.25,
    },
    {
        "code": "unusual_remittance",
        "name": "Remittance amount unusual for this account",
        "description": "A remittance is at least 2.5 times the account's recent median amount.",
        "condition": {
            "all": [
                {"feature": "channel_code", "op": "eq", "value": 6},
                {"feature": "amount_vs_median", "op": "gte", "value": 2.5},
            ]
        },
        "severity": "high",
        "weight": 0.30,
    },
    {
        "code": "repeated_failures",
        "name": "Repeated failed transactions",
        "description": "Three or more failed events in 24 hours, including this event when it failed.",
        "condition": {"feature": "failed_count_24h", "op": "gte", "value": 3},
        "severity": "medium",
        "weight": 0.20,
    },
    {
        "code": "geo_and_new_device",
        "name": "New device in a distant location bucket",
        "description": "Location bucket is distant and the device has not been seen on this account.",
        "condition": {
            "all": [
                {"feature": "geo_bucket", "op": "gte", "value": 2},
                {"feature": "new_device", "op": "eq", "value": 1},
            ]
        },
        "severity": "high",
        "weight": 0.35,
    },
    {
        "code": "near_duplicate_timing",
        "name": "Possible duplicate timing",
        "description": "A similar-sized event followed the previous one within about two minutes.",
        "condition": {
            "all": [
                {"feature": "seconds_since_prev", "op": "lte", "value": 120},
                {"feature": "amount_vs_median", "op": "gte", "value": 0.9},
                {"feature": "amount_vs_median", "op": "lte", "value": 1.1},
            ]
        },
        "severity": "medium",
        "weight": 0.45,
    },
]
