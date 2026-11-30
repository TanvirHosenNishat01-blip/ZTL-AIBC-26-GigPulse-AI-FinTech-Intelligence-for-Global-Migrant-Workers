"""Gig-income statement math in integer cents."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP


def dollars_to_cents(value: str | Decimal | int | float) -> int:
    if isinstance(value, float):
        text = format(value, "f")
    else:
        text = str(value).strip()
    if text == "":
        raise ValueError("amount is empty")
    amount = Decimal(text).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return int(amount * 100)


def cents_to_dollars(cents: int) -> str:
    dec = (Decimal(int(cents)) / Decimal(100)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return f"{dec:.2f}"


@dataclass(frozen=True)
class EarningLine:
    started_at: datetime
    ended_at: datetime
    gross_cents: int
    tips_cents: int = 0
    bonuses_cents: int = 0
    platform_fee_cents: int = 0
    fuel_cents: int = 0
    maintenance_cents: int = 0
    depreciation_cents: int = 0
    tolls_cents: int = 0
    instant_fee_cents: int = 0
    payout_status: str = "paid"
    payout_reference: str = ""
    platform: str = ""
    business_miles: float = 0.0


def line_gross(line: EarningLine) -> int:
    return line.gross_cents + line.tips_cents + line.bonuses_cents


def cash_operating_cents(line: EarningLine) -> int:
    return (
        line.fuel_cents
        + line.maintenance_cents
        + line.depreciation_cents
        + line.tolls_cents
        + line.instant_fee_cents
    )


def merged_minutes(intervals: list[tuple[datetime, datetime]]) -> int:
    valid = [(start, end) for start, end in intervals if end > start]
    if not valid:
        return 0
    ordered = sorted(valid)
    total = 0
    cur_start, cur_end = ordered[0]
    for start, end in ordered[1:]:
        if start > cur_end:
            total += int((cur_end - cur_start).total_seconds() // 60)
            cur_start, cur_end = start, end
        elif end > cur_end:
            cur_end = end
    total += int((cur_end - cur_start).total_seconds() // 60)
    return max(0, total)


def overlap_minutes(intervals: list[tuple[datetime, datetime]]) -> int:
    raw = sum(int((end - start).total_seconds() // 60) for start, end in intervals if end > start)
    return max(0, raw - merged_minutes(intervals))


def duplicate_indexes(lines: list[EarningLine]) -> set[int]:
    """Later copies of the same payout reference, status, or near-identical shift."""
    duplicates: set[int] = set()
    seen_refs: set[tuple[str, str]] = set()
    for index, line in enumerate(lines):
        if line.payout_status == "duplicate":
            duplicates.add(index)
            continue
        ref = line.payout_reference.strip().lower()
        if ref:
            key = (line.platform, ref)
            if key in seen_refs:
                duplicates.add(index)
                continue
            seen_refs.add(key)
    for index, line in enumerate(lines):
        if index in duplicates or line.payout_status == "missing":
            continue
        for earlier in range(index):
            if earlier in duplicates:
                continue
            other = lines[earlier]
            if other.payout_status == "missing" or other.platform != line.platform:
                continue
            same_money = (
                other.gross_cents == line.gross_cents
                and other.tips_cents == line.tips_cents
                and other.bonuses_cents == line.bonuses_cents
            )
            close = abs((other.started_at - line.started_at).total_seconds()) <= 300
            if same_money and close:
                duplicates.add(index)
                break
    return duplicates


@dataclass
class IncomeStatement:
    gross_cents: int
    platform_fees_cents: int
    operating_expenses_cents: int
    tax_reserve_cents: int
    true_net_cents: int
    online_minutes: int
    true_net_hourly_cents: int | None
    operating_profit_cents: int
    taxable_profit_cents: int
    duplicate_count: int
    missing_payout_count: int
    fee_discrepancy_count: int
    overlap_minutes: int
    notes: list[str] = field(default_factory=list)


def build_statement(
    lines: list[EarningLine],
    tax_reserve_cents: int,
    taxable_profit_cents: int,
    *,
    fee_ratio_limit: Decimal = Decimal("0.40"),
) -> IncomeStatement:
    duplicates = duplicate_indexes(lines)
    used: list[EarningLine] = []
    missing = 0
    fee_flags = 0
    for index, line in enumerate(lines):
        if line.payout_status == "missing":
            missing += 1
            continue
        if index in duplicates:
            continue
        gross = line_gross(line)
        if gross > 0 and Decimal(line.platform_fee_cents) / Decimal(gross) > fee_ratio_limit:
            fee_flags += 1
        used.append(line)
    gross = sum(line_gross(line) for line in used)
    fees = sum(line.platform_fee_cents for line in used)
    operating = sum(cash_operating_cents(line) for line in used)
    operating_profit = gross - fees - operating
    true_net = gross - fees - operating - int(tax_reserve_cents)
    intervals = [(line.started_at, line.ended_at) for line in used]
    minutes = merged_minutes(intervals)
    hourly = None
    if minutes > 0:
        hourly = int((Decimal(true_net) * Decimal(60) / Decimal(minutes)).quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    notes = []
    if duplicates:
        notes.append("Duplicate payout rows were excluded from totals.")
    if missing:
        notes.append("Rows marked missing were excluded from income totals.")
    if overlap_minutes(intervals):
        notes.append("Overlapping sessions count once toward online hours. Distinct payouts are both kept.")
    return IncomeStatement(
        gross_cents=gross,
        platform_fees_cents=fees,
        operating_expenses_cents=operating,
        tax_reserve_cents=int(tax_reserve_cents),
        true_net_cents=true_net,
        online_minutes=minutes,
        true_net_hourly_cents=hourly,
        operating_profit_cents=operating_profit,
        taxable_profit_cents=int(taxable_profit_cents),
        duplicate_count=len(duplicates),
        missing_payout_count=missing,
        fee_discrepancy_count=fee_flags,
        overlap_minutes=overlap_minutes(intervals),
        notes=notes,
    )
