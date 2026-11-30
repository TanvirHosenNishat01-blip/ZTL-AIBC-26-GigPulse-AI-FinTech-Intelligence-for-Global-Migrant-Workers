"""Simulated remittance quotes. This does not send money."""

from __future__ import annotations

from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP


@dataclass(frozen=True)
class ProviderQuoteInput:
    code: str
    name: str
    fee_bps: int
    fx_spread_bps: int
    fixed_fee_cents: int
    delivery_hours: int
    incentive_bps: int


@dataclass(frozen=True)
class Quote:
    provider_code: str
    provider_name: str
    send_cents: int
    fee_cents: int
    spread_cost_cents: int
    recipient_minor: int
    recipient_currency: str
    delivery_hours: int
    incentive_minor: int
    simulation: bool
    rate_label: str


def _cents(value: Decimal) -> int:
    return int(value.quantize(Decimal("1"), rounding=ROUND_HALF_UP))


def quote_transfer(
    send_cents: int,
    mid_rate: Decimal,
    provider: ProviderQuoteInput,
    *,
    recipient_currency: str,
    rate_label: str,
) -> Quote:
    if send_cents <= 0:
        raise ValueError("transfer amount must be positive")
    if mid_rate <= 0:
        raise ValueError("fx rate must be positive")
    gross = Decimal(send_cents)
    fee = gross * Decimal(provider.fee_bps) / Decimal(10000) + Decimal(provider.fixed_fee_cents)
    if fee >= gross:
        raise ValueError("fees consume the transfer amount")
    net = gross - fee
    effective_rate = mid_rate * (Decimal(1) - Decimal(provider.fx_spread_bps) / Decimal(10000))
    recipient = net / Decimal(100) * effective_rate
    spread_cost = (net / Decimal(100) * (mid_rate - effective_rate)) * Decimal(100)
    incentive = recipient * Decimal(provider.incentive_bps) / Decimal(10000)
    recipient_minor = _cents((recipient + incentive) * Decimal(100))
    return Quote(
        provider_code=provider.code,
        provider_name=provider.name,
        send_cents=send_cents,
        fee_cents=_cents(fee),
        spread_cost_cents=_cents(spread_cost),
        recipient_minor=recipient_minor,
        recipient_currency=recipient_currency,
        delivery_hours=provider.delivery_hours,
        incentive_minor=_cents(incentive * Decimal(100)),
        simulation=True,
        rate_label=rate_label,
    )
