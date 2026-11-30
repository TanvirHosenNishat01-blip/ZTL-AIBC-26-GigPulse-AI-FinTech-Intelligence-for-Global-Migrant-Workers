"""V2 routes: trends, preferences, copilot answers, and synthetic replay."""

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.models.entities import (
    Alert,
    Case,
    CaseNote,
    Expense,
    FinancialEvent,
    FraudRule,
    MileageLog,
    ModelVersion,
    Preference,
    PredictionLog,
    RiskAssessment,
    RuleTrigger,
    User,
)
from app.services.audit import append_audit, verify_audit
from app.services.finance import compare_remittance, forecast, income_trends, optimize_schedule, statement_for
from app.services.risk import ingest_event

router = APIRouter(prefix="/api/v1")


def _pref(db: Session, user: User) -> Preference:
    row = db.get(Preference, user.id)
    if row is None:
        row = Preference(user_id=user.id, language=user.locale or "en")
        db.add(row)
        db.flush()
    return row


@router.get("/earnings/trends")
def trends(days: int = 30, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != "worker":
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Trends are available on a worker account"})
    return income_trends(db, user.id, max(7, min(days, 90)))


@router.get("/risk/overview")
def risk_overview(user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    events = db.query(FinancialEvent).count()
    value = db.query(FinancialEvent).all()
    high = db.query(RiskAssessment).filter(RiskAssessment.risk_score >= 60).count()
    open_alerts = db.query(Alert).filter(Alert.status != "closed").count()
    open_cases = db.query(Case).filter(Case.status != "closed").count()
    resolved = db.query(Case).filter(Case.status == "closed").count()
    logs = db.query(PredictionLog.latency_ms).order_by(PredictionLog.created_at.desc()).limit(200).all()
    samples = sorted(float(row[0]) for row in logs)
    p95 = samples[int(0.95 * (len(samples) - 1))] if samples else None
    champion = db.query(ModelVersion).filter(ModelVersion.task == "fraud", ModelVersion.status == "champion").one_or_none()
    rules = db.query(FraudRule).filter(FraudRule.active.is_(True)).count()
    triggers = (
        db.query(RuleTrigger.name)
        .all()
    )
    counts: dict[str, int] = {}
    for (name,) in triggers:
        counts[name] = counts.get(name, 0) + 1
    top = sorted(counts.items(), key=lambda item: item[1], reverse=True)[:5]
    return {
        "transactions": events,
        "value_cents": sum(row.amount_cents for row in value),
        "high_risk": high,
        "open_alerts": open_alerts,
        "open_cases": open_cases,
        "resolved_cases": resolved,
        "recent_model_latency_p95_ms": p95,
        "latency_sample": len(samples),
        "model_version": None if champion is None else champion.algorithm,
        "model_sha256": None if champion is None else champion.sha256,
        "active_rules": rules,
        "top_rules": [{"name": name, "count": count} for name, count in top],
        "synthetic": True,
    }


@router.get("/transactions/{event_id}")
def transaction_detail(event_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    event = db.get(FinancialEvent, event_id)
    if event is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Transaction not found"})
    if user.role == "worker" and event.user_id != user.id:
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "You cannot open another account's transaction"})
    assessment = db.query(RiskAssessment).filter(RiskAssessment.event_id == event.id).one_or_none()
    triggers = []
    if assessment:
        triggers = [{"name": row.name, "version": row.version} for row in db.query(RuleTrigger).filter(RuleTrigger.assessment_id == assessment.id)]
    return {
        "id": event.id,
        "synthetic": event.is_synthetic,
        "channel": event.channel,
        "event_type": event.event_type,
        "amount_cents": event.amount_cents,
        "currency": event.currency,
        "occurred_at": event.occurred_at.isoformat(),
        "masked_account": event.masked_account,
        "status": event.status,
        "fraud_probability": None if assessment is None else assessment.ml_probability,
        "anomaly_score": None if assessment is None else assessment.anomaly_score,
        "rule_score": None if assessment is None else assessment.rule_score,
        "risk_score": None if assessment is None else assessment.risk_score,
        "review_priority": None if assessment is None else round(100 * (0.5 * assessment.anomaly_score + 0.5 * assessment.rule_score), 4),
        "action": None if assessment is None else assessment.action,
        "band": None if assessment is None else assessment.band,
        "model_version": None if assessment is None else assessment.model_version,
        "policy_version": None if assessment is None else assessment.policy_version,
        "shap": [] if assessment is None else assessment.shap,
        "explanations": {} if assessment is None else assessment.explanations,
        "triggered_rules": triggers,
        "disclaimer": "These figures describe a synthetic event. They are not proof of fraud.",
    }


@router.get("/preferences")
def get_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = _pref(db, user)
    db.commit()
    return _pref_out(row)


@router.put("/preferences")
def put_preferences(body: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = _pref(db, user)
    if "language" in body:
        if body["language"] not in {"en", "bn", "es"}:
            raise HTTPException(status_code=422, detail={"code": "bad_language", "message": "Language must be en, bn, or es"})
        row.language = body["language"]
        user.locale = body["language"]
    for field, column in (
        ("savings_goal_cents", "savings_goal_cents"),
        ("work_note", "work_note"),
        ("vehicle_note", "vehicle_note"),
        ("remittance_note", "remittance_note"),
        ("career_note", "career_note"),
    ):
        if field in body:
            setattr(row, column, body[field] if field != "savings_goal_cents" else int(body[field]))
    db.commit()
    return _pref_out(row)


@router.post("/preferences/reset")
def reset_preferences(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    row = _pref(db, user)
    row.language = "en"
    row.savings_goal_cents = 50000
    row.work_note = ""
    row.vehicle_note = ""
    row.remittance_note = ""
    row.career_note = ""
    user.locale = "en"
    db.commit()
    return _pref_out(row)


def _pref_out(row: Preference) -> dict:
    return {
        "language": row.language,
        "currency": row.currency,
        "savings_goal_cents": row.savings_goal_cents,
        "work_note": row.work_note,
        "vehicle_note": row.vehicle_note,
        "remittance_note": row.remittance_note,
        "career_note": row.career_note,
    }


@router.post("/copilot/chat")
def copilot_chat(body: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    message = str(body.get("message") or "").strip()
    if not message:
        raise HTTPException(status_code=422, detail={"code": "empty", "message": "Type a question"})
    if user.role != "worker":
        text = message.lower()
        if "audit" in text:
            result = verify_audit(db)
            return {"answer": f"Audit chain {'matches' if result['ok'] else 'does not match'} across {result['checked']} events. Hash chaining is not immutable storage.", "evidence": [result], "llm": "not_used"}
        return {"answer": "I can explain alerts, cases, and the audit chain for this demo. Ask about an alert or the audit log.", "evidence": [], "llm": "not_used"}
    text = message.lower()
    if any(word in text for word in ("earn", "income", "week", "net", "আয়", "ingreso")):
        summary = statement_for(db, user.id)
        return {
            "answer": f"True net income on the loaded records is ${summary['true_net']}. Gross is ${summary['gross']}. Net hourly is ${summary['true_net_hourly'] or 'not available'} because unique online time is {summary['online_minutes']} minutes.",
            "evidence": [{"tool": "earnings.statement", "true_net": summary["true_net"], "gross": summary["gross"]}],
            "llm": "not_used",
        }
    if any(word in text for word in ("shift", "tomorrow", "work", "schedule")):
        plan = optimize_schedule(db, user.id, set(), 8, 36)
        first = plan["chosen"][0] if plan["chosen"] else None
        suggestion = "No shift beat staying off under the current caps." if first is None else f"One recommended slot is day {first['day']} at {first['hour']}:00 on {first['platform']}."
        return {"answer": f"Solver status {plan['status']}. Expected optimized net {plan['objective']}. {suggestion} This is a model estimate, not a promise.", "evidence": [{"tool": "schedule.optimize", "status": plan["status"], "objective": plan["objective"]}], "llm": "not_used"}
    if any(word in text for word in ("flag", "risk", "transaction", "alert")):
        latest = (
            db.query(RiskAssessment, FinancialEvent)
            .join(FinancialEvent, FinancialEvent.id == RiskAssessment.event_id)
            .filter(FinancialEvent.user_id == user.id)
            .order_by(RiskAssessment.created_at.desc())
            .first()
        )
        if latest is None:
            return {"answer": "No synthetic assessment is stored on this account yet.", "evidence": [], "llm": "not_used"}
        assessment, event = latest
        plain = (assessment.explanations or {}).get("en", {})
        return {
            "answer": f"The latest synthetic {event.channel} event scored {assessment.risk_score:.1f} ({assessment.action}). Fraud probability is {assessment.ml_probability:.3f}. {plain.get('model', '')} {plain.get('rules', '')} {plain.get('disclaimer', '')}",
            "evidence": [{"tool": "risk.latest", "event_id": event.id, "risk_score": assessment.risk_score}],
            "llm": "not_used",
        }
    if any(word in text for word in ("sav", "reserve", "budget")):
        summary = statement_for(db, user.id)
        goal = _pref(db, user).savings_goal_cents / 100
        return {"answer": f"Available reserve from true net, floored at zero, is ${summary['reserve']}. The saved goal is ${goal:.2f}. This is not a recommendation to move money.", "evidence": [{"tool": "earnings.statement", "reserve": summary["reserve"]}], "llm": "not_used"}
    if "remit" in text or "family" in text:
        quote = compare_remittance(db, user.id, 20000)
        db.commit()
        best = max(quote["quotes"], key=lambda item: item["recipient_minor"])
        return {"answer": f"A simulated $200.00 transfer using the labeled demo rate shows the highest recipient minor units on {best['provider_name']}. No payment is sent.", "evidence": [{"tool": "remittance.compare", "provider": best["provider_code"], "simulation": True}], "llm": "not_used"}
    if "forecast" in text or "month" in text:
        result = forecast({"platform": "uber", "hour": 18, "dow": 4, "hours": 20})
        return {"answer": f"A 20-hour Uber-style scenario at hour 18 is estimated at ${result['expected_total']:.2f}, with a range of ${result['low_total']:.2f} to ${result['high_total']:.2f}. The interval is from the validation residual, not a guarantee.", "evidence": [{"tool": "income.predict", "algorithm": result["algorithm"]}], "llm": "not_used"}
    return {"answer": "I can answer earnings, shifts, the latest flagged event, savings reserve, a remittance simulation, or a monthly-style forecast. I will not invent a number outside those tools.", "evidence": [], "llm": "not_used"}


@router.post("/demo/replay")
def replay(body: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    scenario = body.get("scenario") or "normal_payout"
    target = user.id if user.role == "worker" else body.get("user_id") or user.id
    if user.role == "worker" and target != user.id:
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Replay stays on your demo account"})
    stamp = datetime.now(timezone.utc).strftime("%H%M%S%f")
    catalog = {
        "normal_payout": [("gig_payout", "gig_payout", 6800, "dev-amina", "ben-family", 0, 0)],
        "duplicate_payout": [
            ("gig_payout", "gig_payout", 6800, "dev-amina", "ben-family", 0, 0),
            ("gig_payout", "gig_payout", 6800, "dev-amina", "ben-family", 0, 40),
        ],
        "burst": [("bank_transfer", "bank_transfer", 14000 + i * 300, "dev-unknown", "ben-new", 2, i * 5) for i in range(5)],
        "legitimate_repeat": [
            ("expense_payment", "expense_payment", 800, "dev-amina", "store", 0, 0),
            ("expense_payment", "expense_payment", 800, "dev-amina", "store", 0, 50),
        ],
    }
    if scenario not in catalog:
        raise HTTPException(status_code=422, detail={"code": "bad_scenario", "message": "Unknown scenario"})
    results = []
    base = datetime.now(timezone.utc)
    for index, (event_type, channel, amount, device, beneficiary, geo, seconds) in enumerate(catalog[scenario]):
        results.append(
            ingest_event(
                db,
                user.id,
                target,
                {
                    "idempotency_key": f"replay-{scenario}-{stamp}-{index}",
                    "source": "replay",
                    "event_type": event_type,
                    "channel": channel,
                    "amount_cents": amount,
                    "currency": "USD",
                    "occurred_at": base + timedelta(seconds=seconds),
                    "status": "posted",
                    "device_id": device,
                    "beneficiary_id": beneficiary,
                    "geo_bucket": geo,
                    "account_reference": "replay-demo-1001",
                },
            )
        )
    append_audit(db, user.id, "demo.replay", "user", target, {"scenario": scenario, "count": len(results), "synthetic": True})
    db.commit()
    return {"scenario": scenario, "synthetic": True, "events": results}


@router.get("/mileage")
def mileage(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(MileageLog).filter(MileageLog.user_id == user.id).all()
    return {"items": [{"id": row.id, "occurred_on": row.occurred_on, "miles": row.miles, "purpose": row.purpose} for row in rows]}


@router.post("/mileage")
def add_mileage(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    row = MileageLog(user_id=user.id, occurred_on=body["occurred_on"], miles=float(body["miles"]), purpose=body.get("purpose") or "")
    db.add(row)
    db.commit()
    return {"id": row.id}


@router.get("/cases/{case_id}/export")
def export_case(case_id: str, user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    row = db.get(Case, case_id)
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Case not found"})
    notes = db.query(CaseNote).filter(CaseNote.case_id == row.id).all()
    lines = [
        f"Case {row.id}",
        f"Title: {row.title}",
        f"Status: {row.status}",
        f"Decision: {row.decision}",
        "Ground truth: false",
        "Notes:",
        *[f"- {note.body}" for note in notes],
        "Synthetic investigation export. Not a regulatory filing.",
    ]
    return PlainTextResponse("\n".join(lines), media_type="text/plain")


@router.get("/kyc")
def list_kyc(user: User = Depends(require_roles("analyst", "admin", "coach")), db: Session = Depends(get_db)):
    from app.models.entities import KycProfile

    rows = db.query(KycProfile).all()
    return {
        "items": [
            {
                "user_id": row.user_id,
                "legal_name": row.legal_name,
                "city": row.city,
                "review_status": row.review_status,
                "synthetic": True,
            }
            for row in rows
        ],
        "note": "Synthetic profiles only. Immigration documents are not collected.",
    }


@router.get("/watchlist")
def watchlist(user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    from app.models.entities import WatchlistEntry

    rows = db.query(WatchlistEntry).order_by(WatchlistEntry.name).all()
    return {
        "items": [{"id": row.id, "name": row.name, "list_name": row.list_name, "synthetic": True, "human_review": "required"} for row in rows],
        "note": "These names are fabricated. A similarity score is not evidence of wrongdoing.",
    }


@router.post("/earnings")
def create_earning(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    from datetime import datetime
    from app.models.entities import Earning

    started = datetime.fromisoformat(str(body["started_at"]).replace("Z", "+00:00"))
    ended = datetime.fromisoformat(str(body["ended_at"]).replace("Z", "+00:00"))
    if ended <= started:
        raise HTTPException(status_code=422, detail={"code": "bad_time", "message": "End time must be after the start time"})
    row = Earning(
        user_id=user.id,
        platform=str(body["platform"]).lower(),
        started_at=started,
        ended_at=ended,
        gross_cents=int(body["gross_cents"]),
        tips_cents=int(body.get("tips_cents") or 0),
        platform_fee_cents=int(body.get("platform_fee_cents") or 0),
        fuel_cents=int(body.get("fuel_cents") or 0),
        payout_status=str(body.get("payout_status") or "paid"),
        payout_reference=str(body.get("payout_reference") or ""),
        zone=str(body.get("zone") or ""),
        source="manual",
        business_miles=float(body.get("business_miles") or 0),
    )
    db.add(row)
    db.commit()
    return {"id": row.id}


@router.get("/cashflow")
def cashflow(user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    summary = statement_for(db, user.id)
    expenses = db.query(Expense).filter(Expense.user_id == user.id).all()
    return {
        "true_net": summary["true_net"],
        "tax_reserve": summary["tax_reserve"],
        "recorded_expenses": summary["recorded_expenses"],
        "expense_categories": _categories(expenses),
        "note": "Cash flow uses recorded demo rows. It is not a bank balance.",
    }


def _categories(rows: list[Expense]) -> list[dict]:
    buckets: dict[str, int] = {}
    for row in rows:
        buckets[row.category] = buckets.get(row.category, 0) + row.amount_cents
    return [{"category": key, "amount_cents": value} for key, value in buckets.items()]
