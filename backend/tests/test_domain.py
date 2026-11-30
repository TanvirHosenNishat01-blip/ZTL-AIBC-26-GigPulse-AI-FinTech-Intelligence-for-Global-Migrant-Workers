from datetime import datetime, timedelta, timezone
from decimal import Decimal

import pytest

from shared.default_rules import DEFAULT_RULES
from shared.features import MODEL_FEATURES, compute_features
from shared.money import EarningLine, build_statement, dollars_to_cents, duplicate_indexes
from shared.rules import RuleSchemaError, evaluate_condition, validate_condition
from shared.schedule import ScheduleRequest, optimize_week
from shared.scoring import hybrid_score
from shared.tax import TaxParameters, estimate_tax


def _line(**kwargs):
    base = dict(
        started_at=datetime(2026, 9, 1, 9, tzinfo=timezone.utc),
        ended_at=datetime(2026, 9, 1, 12, tzinfo=timezone.utc),
        gross_cents=10000,
        tips_cents=0,
        bonuses_cents=0,
        platform_fee_cents=1000,
        fuel_cents=500,
        maintenance_cents=0,
        depreciation_cents=0,
        tolls_cents=0,
        instant_fee_cents=0,
        payout_status="paid",
        payout_reference="a",
        platform="uber",
        business_miles=10,
    )
    base.update(kwargs)
    return EarningLine(**base)


def test_cents_avoid_binary_float():
    assert dollars_to_cents("0.10") + dollars_to_cents("0.20") == 30


def test_true_net_and_overlap_hours():
    first = _line()
    second = _line(
        platform="lyft",
        payout_reference="b",
        started_at=datetime(2026, 9, 1, 11, tzinfo=timezone.utc),
        ended_at=datetime(2026, 9, 1, 14, tzinfo=timezone.utc),
        gross_cents=8000,
        platform_fee_cents=800,
        fuel_cents=400,
    )
    statement = build_statement([first, second], tax_reserve_cents=1000, taxable_profit_cents=5000)
    assert statement.gross_cents == 18000
    assert statement.true_net_cents == 18000 - 1800 - 900 - 1000
    assert statement.online_minutes == 300
    assert statement.overlap_minutes == 60
    assert statement.true_net_hourly_cents is not None


def test_zero_hours_has_no_hourly_rate():
    line = _line(started_at=datetime(2026, 9, 1, 9, tzinfo=timezone.utc), ended_at=datetime(2026, 9, 1, 9, tzinfo=timezone.utc))
    statement = build_statement([line], 0, 0)
    assert statement.online_minutes == 0
    assert statement.true_net_hourly_cents is None


def test_duplicate_payout_is_excluded():
    first = _line(payout_reference="same")
    copy = _line(payout_reference="same")
    assert duplicate_indexes([first, copy]) == {1}
    statement = build_statement([first, copy], 0, 0)
    assert statement.duplicate_count == 1
    assert statement.gross_cents == 10000


def test_negative_net_is_preserved():
    line = _line(gross_cents=1000, platform_fee_cents=2000, fuel_cents=500)
    statement = build_statement([line], 0, 0)
    assert statement.true_net_cents < 0


def test_rules_reject_code_and_banned_features():
    with pytest.raises(RuleSchemaError):
        validate_condition({"feature": "nationality", "op": "eq", "value": 1})
    with pytest.raises(RuleSchemaError):
        validate_condition({"feature": "tx_count_1h", "op": "exec", "value": 1})
    assert evaluate_condition(DEFAULT_RULES[0]["condition"], {"tx_count_1h": 5})


def test_features_ignore_future_events():
    opened = datetime(2026, 1, 1, tzinfo=timezone.utc)
    current = {
        "occurred_at": datetime(2026, 2, 1, 12, tzinfo=timezone.utc),
        "amount_cents": 5000,
        "channel": "gig_payout",
        "status": "posted",
        "device_id": "d1",
        "beneficiary_id": "b1",
        "geo_bucket": 0,
    }
    prior = [{**current, "occurred_at": datetime(2026, 1, 20, tzinfo=timezone.utc), "amount_cents": 4000}]
    future = [{**current, "occurred_at": datetime(2026, 3, 1, tzinfo=timezone.utc), "amount_cents": 900000, "device_id": "new"}]
    without = compute_features(current, prior, account_opened_at=opened, expense_income_ratio=0.2)
    leaked = compute_features(current, prior + future, account_opened_at=opened, expense_income_ratio=0.2)
    assert without["amount_vs_median"] == leaked["amount_vs_median"]
    assert "label" not in MODEL_FEATURES


def test_hybrid_score_bounds_and_determinism():
    weights = {"ml": 0.5, "anomaly": 0.2, "rule": 0.3}
    first = hybrid_score(0.8, 0.4, 0.7, weights)
    second = hybrid_score(0.8, 0.4, 0.7, weights)
    assert first == second
    assert 0 <= first <= 100
    with pytest.raises(ValueError):
        hybrid_score(1.2, 0, 0, weights)


def test_schedule_respects_daily_cap_and_rest_day():
    hourly = [[[3000, 1000] for _ in range(4)] for _ in range(7)]
    result = optimize_week(ScheduleRequest(hourly_cents=hourly, blocked=set(), daily_slot_cap=2, weekly_slot_cap=8, max_consecutive=2))
    assert result.status in {"OPTIMAL", "FEASIBLE"}
    by_day = {}
    for item in result.chosen:
        by_day.setdefault(item["day"], 0)
        by_day[item["day"]] += 1
    assert all(count <= 2 for count in by_day.values())
    assert len(by_day) <= 6


def test_mileage_and_actual_are_not_combined():
    lines = [_line(fuel_cents=5000, business_miles=100)]
    params = TaxParameters(
        jurisdiction="US-CA",
        method="mileage",
        business_mileage_cents_per_mile=76,
        mileage_rate_label="IRS 2026 H2 business rate, 76 cents, as published on the IRS mileage page.",
        se_rate=Decimal("0.153"),
        se_social_security_rate=Decimal("0.124"),
        se_medicare_rate=Decimal("0.029"),
        social_security_wage_base_cents=18450000,
        net_earnings_factor=Decimal("0.9235"),
        net_earnings_factor_basis="derived from 15.3%",
        federal_income_reserve_rate=Decimal("0.12"),
        state_income_reserve_rate=Decimal("0.05"),
        income_rate_is_assumption=True,
        us_schedule_c_supported=True,
    )
    estimate = estimate_tax(lines, params)
    assert estimate.mileage_deduction_cents == 7600
    assert estimate.taxable_profit_cents == 10000 - 1000 - 0 - 7600
    params_actual = TaxParameters(**{**params.__dict__, "method": "actual"})
    actual = estimate_tax(lines, params_actual)
    assert actual.mileage_deduction_cents == 0
    assert actual.actual_vehicle_cents == 5000


def test_unsupported_jurisdiction_does_not_use_schedule_c():
    params = TaxParameters(
        jurisdiction="BD",
        method="mileage",
        business_mileage_cents_per_mile=76,
        mileage_rate_label="",
        se_rate=None,
        se_social_security_rate=None,
        se_medicare_rate=None,
        social_security_wage_base_cents=None,
        net_earnings_factor=None,
        net_earnings_factor_basis="",
        federal_income_reserve_rate=Decimal("0.10"),
        state_income_reserve_rate=Decimal("0"),
        income_rate_is_assumption=True,
        us_schedule_c_supported=False,
    )
    estimate = estimate_tax([_line()], params)
    assert estimate.supported is False
    assert estimate.self_employment_tax_cents == 0
