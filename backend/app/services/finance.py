import csv
import hashlib
import io
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.entities import CareerPlan, Earning, Expense, FxRate, RemittanceQuote, RemittanceRecipient, TaxParameter, TaxProfile
from app.services.inference import ModelNotReady, predict_income
from shared.money import EarningLine, build_statement, cents_to_dollars, dollars_to_cents, duplicate_indexes
from shared.remittance import ProviderQuoteInput, quote_transfer
from shared.schedule import ScheduleRequest, optimize_week
from shared.tax import TaxParameters, estimate_tax

PLATFORMS = ["uber", "lyft", "doordash", "instacart", "amazon_flex"]
ZONES = ["downtown", "airport", "suburb", "campus"]
SLOT_HOURS = [8, 10, 12, 14, 16, 18]
PROVIDERS = [
    ProviderQuoteInput("sim_bank", "Licensed bank transfer (simulation)", 150, 80, 0, 48, 0),
    ProviderQuoteInput("sim_mfs", "Licensed MFS partner (simulation)", 100, 120, 50, 6, 0),
    ProviderQuoteInput("sim_mto", "Regulated remittance provider (simulation)", 80, 60, 199, 24, 0),
]
PATHWAYS = {
    "software_qa": {"title": "Software QA and Automation", "salary_low": 55000, "salary_high": 90000, "assumption": True},
    "cloud": {"title": "Cloud Computing", "salary_low": 70000, "salary_high": 120000, "assumption": True},
    "cybersecurity": {"title": "Cybersecurity", "salary_low": 75000, "salary_high": 130000, "assumption": True},
    "data_analytics": {"title": "Data Analytics", "salary_low": 65000, "salary_high": 110000, "assumption": True},
    "logistics": {"title": "Logistics", "salary_low": 42000, "salary_high": 70000, "assumption": True},
    "healthcare_admin": {"title": "Healthcare Administration", "salary_low": 45000, "salary_high": 75000, "assumption": True},
}


def lines_for(rows: list[Earning]) -> list[EarningLine]:
    return [
        EarningLine(
            started_at=row.started_at,
            ended_at=row.ended_at,
            gross_cents=row.gross_cents,
            tips_cents=row.tips_cents,
            bonuses_cents=row.bonuses_cents,
            platform_fee_cents=row.platform_fee_cents,
            fuel_cents=row.fuel_cents,
            maintenance_cents=row.maintenance_cents,
            depreciation_cents=row.depreciation_cents,
            tolls_cents=row.tolls_cents,
            instant_fee_cents=row.instant_fee_cents,
            payout_status=row.payout_status,
            payout_reference=row.payout_reference,
            platform=row.platform,
            business_miles=row.business_miles,
        )
        for row in rows
    ]


def tax_parameters_for(db: Session, profile: TaxProfile) -> TaxParameters:
    params = db.query(TaxParameter).filter(TaxParameter.jurisdiction == profile.jurisdiction, TaxParameter.tax_year == profile.tax_year).all()
    by_name = {row.name: row for row in params}
    us = profile.jurisdiction.startswith("US")
    mileage = by_name.get("business_mileage_cents_per_mile")
    return TaxParameters(
        jurisdiction=profile.jurisdiction,
        method=profile.method,
        business_mileage_cents_per_mile=int(mileage.value) if mileage else None,
        mileage_rate_label=(mileage.source_note if mileage else "No mileage rate on file"),
        se_rate=Decimal(by_name["se_rate"].value) if "se_rate" in by_name else None,
        se_social_security_rate=Decimal(by_name["se_social_security_rate"].value) if "se_social_security_rate" in by_name else None,
        se_medicare_rate=Decimal(by_name["se_medicare_rate"].value) if "se_medicare_rate" in by_name else None,
        social_security_wage_base_cents=int(by_name["social_security_wage_base_cents"].value) if "social_security_wage_base_cents" in by_name else None,
        net_earnings_factor=Decimal(by_name["net_earnings_factor"].value) if "net_earnings_factor" in by_name else None,
        net_earnings_factor_basis=by_name["net_earnings_factor"].source_note if "net_earnings_factor" in by_name else "",
        federal_income_reserve_rate=Decimal(profile.federal_income_reserve_rate),
        state_income_reserve_rate=Decimal(profile.state_income_reserve_rate),
        income_rate_is_assumption=True,
        us_schedule_c_supported=us,
    )


def statement_for(db: Session, user_id: str) -> dict:
    rows = db.query(Earning).filter(Earning.user_id == user_id).order_by(Earning.started_at.asc()).all()
    profile = db.get(TaxProfile, user_id)
    if profile is None:
        raise HTTPException(status_code=404, detail={"code": "tax_profile_missing", "message": "No tax profile"})
    earning_lines = lines_for(rows)
    kept = [index for index in range(len(earning_lines)) if index not in duplicate_indexes(earning_lines) and earning_lines[index].payout_status != "missing"]
    tax = estimate_tax(earning_lines, tax_parameters_for(db, profile), set(kept))
    statement = build_statement(earning_lines, tax.tax_reserve_cents, tax.taxable_profit_cents)
    expenses = db.query(Expense).filter(Expense.user_id == user_id).all()
    expense_cents = sum(row.amount_cents for row in expenses)
    return {
        "currency": "USD",
        "gross": cents_to_dollars(statement.gross_cents),
        "platform_fees": cents_to_dollars(statement.platform_fees_cents),
        "operating_expenses": cents_to_dollars(statement.operating_expenses_cents),
        "operating_profit": cents_to_dollars(statement.operating_profit_cents),
        "taxable_profit": cents_to_dollars(statement.taxable_profit_cents),
        "tax_reserve": cents_to_dollars(statement.tax_reserve_cents),
        "true_net": cents_to_dollars(statement.true_net_cents),
        "true_net_hourly": None if statement.true_net_hourly_cents is None else cents_to_dollars(statement.true_net_hourly_cents),
        "online_minutes": statement.online_minutes,
        "overlap_minutes": statement.overlap_minutes,
        "duplicate_count": statement.duplicate_count,
        "missing_payout_count": statement.missing_payout_count,
        "fee_discrepancy_count": statement.fee_discrepancy_count,
        "recorded_expenses": cents_to_dollars(expense_cents),
        "reserve": cents_to_dollars(max(statement.true_net_cents, 0)),
        "notes": statement.notes + tax.assumptions,
        "tax": {
            "supported": tax.supported,
            "method": tax.method,
            "self_employment_tax": cents_to_dollars(tax.self_employment_tax_cents),
            "income_tax_reserve": cents_to_dollars(tax.income_tax_reserve_cents),
            "mileage_deduction": cents_to_dollars(tax.mileage_deduction_cents),
            "assumptions": tax.assumptions,
        },
        "counts": {"earnings": len(rows), "expenses": len(expenses)},
    }


def parse_earnings_csv(text: str, user_id: str) -> tuple[list[Earning], list[dict]]:
    reader = csv.DictReader(io.StringIO(text))
    required = {"platform", "started_at", "ended_at", "gross"}
    if reader.fieldnames is None or not required <= set(reader.fieldnames):
        raise HTTPException(status_code=422, detail={"code": "bad_csv", "message": "CSV must include platform, started_at, ended_at, gross"})
    created = []
    errors = []
    for index, row in enumerate(reader, start=2):
        try:
            platform = row["platform"].strip().lower()
            if platform not in PLATFORMS:
                raise ValueError("unknown platform")
            started = datetime.fromisoformat(row["started_at"].replace("Z", "+00:00"))
            ended = datetime.fromisoformat(row["ended_at"].replace("Z", "+00:00"))
            if ended <= started:
                raise ValueError("ended_at must be after started_at")
            def money(name: str) -> int:
                raw = (row.get(name) or "").strip()
                if raw.upper() == "NA":
                    raise ValueError(f"{name} is NA")
                return dollars_to_cents(raw or "0")

            earning = Earning(
                user_id=user_id,
                platform=platform,
                started_at=started,
                ended_at=ended,
                gross_cents=money("gross"),
                tips_cents=money("tips"),
                bonuses_cents=money("bonuses"),
                platform_fee_cents=money("platform_fee"),
                fuel_cents=money("fuel"),
                maintenance_cents=money("maintenance"),
                depreciation_cents=money("depreciation"),
                tolls_cents=money("tolls"),
                instant_fee_cents=money("instant_payout_fee"),
                online_minutes=int(float(row.get("online_minutes") or 0)),
                active_minutes=int(float(row.get("active_minutes") or 0)),
                waiting_minutes=int(float(row.get("waiting_minutes") or 0)),
                business_miles=float(row.get("business_miles") or 0),
                payout_status=(row.get("payout_status") or "paid").strip() or "paid",
                payout_reference=(row.get("payout_reference") or "").strip(),
                zone=(row.get("zone") or "").strip(),
                source="csv",
            )
            created.append(earning)
        except Exception as exc:
            errors.append({"row": index, "message": str(exc)})
    return created, errors


def included_earnings(rows: list[Earning]) -> list[Earning]:
    """Same rows the income statement keeps: drop missing payouts and later duplicates."""
    ordered = sorted(rows, key=lambda row: (row.started_at, row.id or ""))
    lines = lines_for(ordered)
    duplicates = duplicate_indexes(lines)
    return [row for index, row in enumerate(ordered) if index not in duplicates and row.payout_status != "missing"]


def platform_breakdown(rows: list[Earning]) -> list[dict]:
    buckets: dict[str, dict] = {}
    for row in included_earnings(rows):
        bucket = buckets.setdefault(row.platform, {"platform": row.platform, "gross_cents": 0, "fee_cents": 0, "expense_cents": 0, "minutes": 0})
        bucket["gross_cents"] += row.gross_cents + row.tips_cents + row.bonuses_cents
        bucket["fee_cents"] += row.platform_fee_cents
        bucket["expense_cents"] += row.fuel_cents + row.maintenance_cents + row.depreciation_cents + row.tolls_cents + row.instant_fee_cents
        bucket["minutes"] += max(0, int((row.ended_at - row.started_at).total_seconds() // 60))
    result = []
    for bucket in buckets.values():
        net = bucket["gross_cents"] - bucket["fee_cents"] - bucket["expense_cents"]
        result.append({**bucket, "net_cents": net, "gross": cents_to_dollars(bucket["gross_cents"]), "net": cents_to_dollars(net)})
    return result


def forecast(payload: dict) -> dict:
    platform = payload["platform"]
    if platform not in PLATFORMS:
        raise HTTPException(status_code=422, detail={"code": "bad_platform", "message": "Unknown platform"})
    features = {
        "hour": int(payload["hour"]),
        "dow": int(payload["dow"]),
        "platform_code": PLATFORMS.index(platform),
        "zone_code": ZONES.index(payload.get("zone") or "downtown"),
        "demand_index": float(payload.get("demand_index", 0.6)),
        "prev_hourly_net": float(payload.get("prev_hourly_net", 18)),
        "active_ratio": float(payload.get("active_ratio", 0.7)),
        "deadhead_miles": float(payload.get("deadhead_miles", 6)),
        "fuel_price": float(payload.get("fuel_price", 3.6)),
        "weather_code": int(payload.get("weather_code", 0)),
        "is_holiday": int(payload.get("is_holiday", 0)),
    }
    try:
        prediction = predict_income(features)
    except ModelNotReady as exc:
        raise HTTPException(status_code=503, detail={"code": "model_not_ready", "message": str(exc)}) from exc
    hours = float(payload.get("hours") or 1)
    if hours < 0 or hours > 60:
        raise HTTPException(status_code=422, detail={"code": "unsafe_hours", "message": "Forecast hours must be between 0 and 60. This is not a driving schedule."})
    return {
        **prediction,
        "expected_total": prediction["hourly_net"] * hours,
        "low_total": prediction["low"] * hours,
        "high_total": prediction["high"] * hours,
        "hours": hours,
        "platform": platform,
        "label": "Synthetic-model forecast. Not a guarantee of future earnings.",
    }


def optimize_schedule(db: Session, user_id: str, blocked: set[tuple[int, int]], daily_hours: int, weekly_hours: int) -> dict:
    hourly = []
    heatmap = []
    for day in range(7):
        day_slots = []
        heat_slots = []
        for slot, hour in enumerate(SLOT_HOURS):
            platform_values = []
            for platform in PLATFORMS:
                prediction = forecast(
                    {
                        "platform": platform,
                        "hour": hour,
                        "dow": day,
                        "zone": "downtown",
                        "demand_index": 0.75 if hour in {8, 12, 18} else 0.45,
                    }
                )
                platform_values.append(int(round(prediction["hourly_net"] * 100)))
            day_slots.append(platform_values)
            heat_slots.append({"hour": hour, "best_cents": max(platform_values), "by_platform_cents": platform_values})
        hourly.append(day_slots)
        heatmap.append(heat_slots)
    rows = db.query(Earning).filter(Earning.user_id == user_id, Earning.payout_status == "paid").all()
    minutes = sum(max(0, int((row.ended_at - row.started_at).total_seconds() // 60)) for row in rows)
    net = sum(
        row.gross_cents + row.tips_cents + row.bonuses_cents - row.platform_fee_cents - row.fuel_cents - row.maintenance_cents - row.depreciation_cents - row.tolls_cents - row.instant_fee_cents
        for row in rows
    )
    baseline = int(net * (8 / max(minutes / 60, 1))) if rows else 0
    result = optimize_week(
        ScheduleRequest(
            hourly_cents=hourly,
            blocked=blocked,
            daily_slot_cap=max(1, daily_hours // 2),
            weekly_slot_cap=max(1, weekly_hours // 2),
        ),
        baseline_cents=baseline,
    )
    chosen = [
        {
            **item,
            "hour": SLOT_HOURS[item["slot"]],
            "platform": PLATFORMS[item["platform"]],
            "expected_slot_dollars": cents_to_dollars(item["expected_hourly_cents"] * 2),
        }
        for item in result.chosen
    ]
    return {
        "status": result.status,
        "objective": cents_to_dollars(result.objective_cents),
        "baseline": cents_to_dollars(result.baseline_cents),
        "improvement": cents_to_dollars(result.improvement_cents),
        "constraints": result.constraints,
        "chosen": chosen,
        "heatmap": heatmap,
        "platforms": PLATFORMS,
        "slot_hours": SLOT_HOURS,
        "safety_note": "Limits are profile settings or demo assumptions. The planner does not suggest overlapping apps or skipping rest.",
    }


def compare_remittance(db: Session, user_id: str, send_cents: int) -> dict:
    rate = db.query(FxRate).filter(FxRate.base == "USD", FxRate.quote == "BDT", FxRate.simulation.is_(True)).one()
    quotes = [
        quote_transfer(send_cents, Decimal(rate.mid_rate), provider, recipient_currency="BDT", rate_label=rate.source)
        for provider in PROVIDERS
    ]
    payload = {
        "simulation": True,
        "rate": rate.mid_rate,
        "rate_source": rate.source,
        "effective_date": rate.effective_date,
        "quotes": [quote.__dict__ for quote in quotes],
    }
    db.add(RemittanceQuote(user_id=user_id, payload=payload))
    return payload


def career_view(db: Session, user_id: str) -> dict:
    plan = db.get(CareerPlan, user_id)
    pathway = plan.pathway if plan else "software_qa"
    info = PATHWAYS[pathway]
    weekly = plan.weekly_study_hours if plan else 4
    statement = statement_for(db, user_id)
    true_net = Decimal(statement["true_net"])
    monthly = true_net if true_net > 0 else Decimal("0")
    target = Decimal(info["salary_low"]) / Decimal(12)
    months = None
    if monthly > 0:
        months = float((target * Decimal(3) / monthly))
    return {
        "pathway": pathway,
        "options": [
            {**value, "code": key, "salary_label": "Illustrative assumption, not a job offer or a sourced wage survey."}
            for key, value in PATHWAYS.items()
        ],
        "selected": {**info, "code": pathway},
        "weekly_study_hours": weekly,
        "runway_note": "Runway uses recent true net income as a monthly stand-in and an illustrative salary. It is not an employment or credential promise.",
        "months_of_current_net_to_cover_three_target_months": months,
        "credential_checklist": [
            "List the credential and the country that issued it.",
            "Check the evaluation service recognized by the employer or licensing body.",
            "Keep translations with the person who issued them.",
            "Do not send passport or immigration documents to this demo.",
        ],
    }


def receipt_digest(content: bytes, filename: str) -> dict:
    return {
        "receipt_name": filename,
        "receipt_sha256": hashlib.sha256(content).hexdigest(),
        "parse_status": "manual_entry_required",
        "message": "OCR is not enabled. Enter the amount and category yourself.",
    }


def income_trends(db: Session, user_id: str, days: int = 30) -> dict:
    rows = included_earnings(db.query(Earning).filter(Earning.user_id == user_id, Earning.payout_status == "paid").all())
    by_day: dict[str, dict[str, int]] = {}
    for row in rows:
        day = row.started_at.date().isoformat()
        bucket = by_day.setdefault(day, {"gross_cents": 0, "net_cents": 0})
        gross = row.gross_cents + row.tips_cents + row.bonuses_cents
        net = gross - row.platform_fee_cents - row.fuel_cents - row.maintenance_cents - row.depreciation_cents - row.tolls_cents - row.instant_fee_cents
        bucket["gross_cents"] += gross
        bucket["net_cents"] += net
    ordered = [{"day": day, **values} for day, values in sorted(by_day.items())]
    return {"days": days, "points": ordered[-days:]}


def utcnow() -> datetime:
    return datetime.now(timezone.utc)
