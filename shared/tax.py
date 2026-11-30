"""Educational tax-reserve estimates. Not a filing, and not advice."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP

from shared.money import EarningLine, line_gross


@dataclass(frozen=True)
class TaxParameters:
    jurisdiction: str
    method: str
    business_mileage_cents_per_mile: int | None
    mileage_rate_label: str
    se_rate: Decimal | None
    se_social_security_rate: Decimal | None
    se_medicare_rate: Decimal | None
    social_security_wage_base_cents: int | None
    net_earnings_factor: Decimal | None
    net_earnings_factor_basis: str
    federal_income_reserve_rate: Decimal
    state_income_reserve_rate: Decimal
    income_rate_is_assumption: bool
    us_schedule_c_supported: bool


@dataclass(frozen=True)
class TaxEstimate:
    jurisdiction: str
    method: str
    supported: bool
    taxable_profit_cents: int
    tax_reserve_cents: int
    self_employment_tax_cents: int
    income_tax_reserve_cents: int
    mileage_deduction_cents: int
    actual_vehicle_cents: int
    assumptions: list[str]


def _q(cents: Decimal) -> int:
    return int(cents.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def estimate_tax(lines: list[EarningLine], params: TaxParameters, included_indexes: set[int] | None = None) -> TaxEstimate:
    chosen = [line for index, line in enumerate(lines) if included_indexes is None or index in included_indexes]
    chosen = [line for line in chosen if line.payout_status != "missing"]
    gross = sum(line_gross(line) for line in chosen)
    fees = sum(line.platform_fee_cents for line in chosen)
    instant = sum(line.instant_fee_cents for line in chosen)
    actual_vehicle = sum(line.fuel_cents + line.maintenance_cents + line.depreciation_cents for line in chosen)
    miles = sum(Decimal(str(line.business_miles)) for line in chosen)
    assumptions = [
        "This is an educational reserve, not a tax return and not legal or tax advice.",
        "Tolls are shown on the cash statement and are not automatically deducted here.",
    ]
    if not params.us_schedule_c_supported:
        assumptions.append(
            f"US Schedule C rules are not applied to jurisdiction {params.jurisdiction}. The reserve uses the labeled assumption rate only."
        )
        profit = gross - fees - actual_vehicle - instant
        reserve_rate = params.federal_income_reserve_rate + params.state_income_reserve_rate
        reserve = _q(Decimal(max(profit, 0)) * reserve_rate)
        return TaxEstimate(
            jurisdiction=params.jurisdiction,
            method="unsupported_jurisdiction_assumption",
            supported=False,
            taxable_profit_cents=profit,
            tax_reserve_cents=reserve,
            self_employment_tax_cents=0,
            income_tax_reserve_cents=reserve,
            mileage_deduction_cents=0,
            actual_vehicle_cents=actual_vehicle,
            assumptions=assumptions,
        )
    if params.method not in {"mileage", "actual"}:
        raise ValueError("tax method must be mileage or actual")
    mileage_deduction = 0
    if params.method == "mileage":
        if params.business_mileage_cents_per_mile is None:
            raise ValueError("mileage method needs a versioned mileage rate")
        mileage_deduction = _q(miles * Decimal(params.business_mileage_cents_per_mile))
        vehicle_deduction = mileage_deduction
        assumptions.append(params.mileage_rate_label)
        assumptions.append("Mileage method replaces fuel, maintenance, and depreciation. Both methods are not deducted together.")
    else:
        vehicle_deduction = actual_vehicle
        assumptions.append("Actual-cost method uses entered fuel, maintenance, and depreciation, not the mileage rate.")
    taxable = gross - fees - instant - vehicle_deduction
    se_tax = 0
    if taxable > 0 and params.se_rate is not None and params.net_earnings_factor is not None:
        net_earnings = Decimal(taxable) * params.net_earnings_factor
        assumptions.append(params.net_earnings_factor_basis)
        ss_rate = params.se_social_security_rate or Decimal("0")
        med_rate = params.se_medicare_rate or Decimal("0")
        wage_base = params.social_security_wage_base_cents or 0
        ss_base = min(net_earnings, Decimal(wage_base)) if wage_base else net_earnings
        se_tax = _q(ss_base * ss_rate + net_earnings * med_rate)
        assumptions.append("Assumes no other Social Security wages. Additional 0.9% Medicare tax is not estimated.")
    if params.income_rate_is_assumption:
        assumptions.append("Federal and state income-tax reserves are flat demo assumptions, not IRS tax brackets.")
    income_reserve = _q(Decimal(max(taxable, 0)) * (params.federal_income_reserve_rate + params.state_income_reserve_rate))
    return TaxEstimate(
        jurisdiction=params.jurisdiction,
        method=params.method,
        supported=True,
        taxable_profit_cents=taxable,
        tax_reserve_cents=se_tax + income_reserve,
        self_employment_tax_cents=se_tax,
        income_tax_reserve_cents=income_reserve,
        mileage_deduction_cents=mileage_deduction,
        actual_vehicle_cents=actual_vehicle,
        assumptions=assumptions,
    )
