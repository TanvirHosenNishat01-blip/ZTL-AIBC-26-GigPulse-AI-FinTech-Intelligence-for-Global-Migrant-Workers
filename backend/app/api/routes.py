import asyncio
import difflib
import json
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.core.config import REPO_ROOT, get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_roles
from app.core.security import create_token, decode_token, verify_password
from app.models.entities import (
    Alert,
    AuditEvent,
    CareerPlan,
    Case,
    CaseEvidence,
    CaseNote,
    Commitment,
    Earning,
    Expense,
    FinancialEvent,
    FraudRule,
    FxRate,
    KnowledgeDocument,
    KycProfile,
    MileageLog,
    ModelVersion,
    PolicyVersion,
    RemittanceRecipient,
    RiskAssessment,
    RuleVersion,
    TaxProfile,
    User,
    WatchlistEntry,
    WorkerProfile,
)
from app.seed import EMAILS
from app.services.audit import append_audit, verify_audit
from app.services.broker import broker
from app.services.finance import PATHWAYS, career_view, compare_remittance, forecast, optimize_schedule, parse_earnings_csv, platform_breakdown, receipt_digest, statement_for
from app.services.inference import ModelNotReady, clear_model_cache, fraud_bundle, income_bundle
from app.services.risk import ingest_event, save_rule
from shared.features import BANNED_FEATURES, MODEL_FEATURES
from shared.rules import evaluate_condition

router = APIRouter(prefix="/api/v1")
HITS: dict[str, deque] = defaultdict(deque)
CASE_TRANSITIONS = {
    "new": {"under_review", "false_positive", "closed"},
    "under_review": {"additional_information_required", "escalated", "confirmed_issue", "false_positive", "closed"},
    "additional_information_required": {"under_review", "closed"},
    "escalated": {"under_review", "confirmed_issue", "closed"},
    "confirmed_issue": {"closed"},
    "false_positive": {"closed"},
    "closed": set(),
}


class LoginIn(BaseModel):
    email: str
    password: str


class DemoIn(BaseModel):
    persona: str


class EventIn(BaseModel):
    idempotency_key: str
    event_type: str
    channel: str
    amount_cents: int = Field(gt=0, le=50_000_000)
    currency: str = "USD"
    occurred_at: datetime
    status: str = "posted"
    device_id: str = ""
    beneficiary_id: str = ""
    geo_bucket: int = 0
    account_reference: str = ""
    source: str = "api"
    user_id: str | None = None


class RuleIn(BaseModel):
    code: str | None = None
    name: str
    description: str
    condition: dict
    severity: str
    weight: float = Field(ge=0, le=1)
    active: bool = True


class CaseIn(BaseModel):
    alert_id: str
    title: str


class CasePatch(BaseModel):
    status: str
    decision: str = ""
    assignee_id: str | None = None


class NoteIn(BaseModel):
    body: str


def tokens_for(user: User) -> dict:
    return {
        "access_token": create_token(user.id, user.role, "access", user.is_demo),
        "refresh_token": create_token(user.id, user.role, "refresh", user.is_demo),
        "token_type": "bearer",
        "role": user.role,
        "full_name": user.full_name,
        "demo": user.is_demo,
    }


def limit(request: Request) -> None:
    cap = get_settings().rate_limit_per_minute
    now = datetime.now(timezone.utc).timestamp()
    bucket = HITS[request.client.host if request.client else "local"]
    while bucket and now - bucket[0] > 60:
        bucket.popleft()
    if len(bucket) >= cap:
        raise HTTPException(status_code=429, detail={"code": "rate_limited", "message": "Too many requests"})
    bucket.append(now)


def owner_scope(user: User, requested: str | None) -> str:
    if requested and requested != user.id and user.role == "worker":
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "You cannot access another account"})
    if user.role in {"admin", "analyst"}:
        return requested or user.id
    if user.role == "coach":
        if not requested:
            raise HTTPException(status_code=422, detail={"code": "user_required", "message": "Choose a worker id"})
        return requested
    return user.id


@router.get("/health")
def health():
    return {"status": "ok", "service": "gigpulse"}


@router.get("/ready")
def ready(db: Session = Depends(get_db)):
    problems = []
    try:
        fraud_bundle()
        income_bundle()
    except ModelNotReady as exc:
        problems.append(str(exc))
    if db.query(PolicyVersion).filter(PolicyVersion.active.is_(True)).count() == 0:
        problems.append("no active policy")
    if problems:
        raise HTTPException(status_code=503, detail={"code": "not_ready", "message": "; ".join(problems)})
    return {"status": "ready"}


@router.post("/auth/login")
def login(body: LoginIn, request: Request, db: Session = Depends(get_db)):
    limit(request)
    user = db.query(User).filter(User.email == body.email.lower().strip()).one_or_none()
    if user is None or not verify_password(body.password, user.password_hash) or not user.is_active:
        raise HTTPException(status_code=401, detail={"code": "unauthorized", "message": "Email or password is incorrect"})
    append_audit(db, user.id, "auth.login", "user", user.id, {"demo": user.is_demo})
    db.commit()
    return tokens_for(user)


@router.post("/auth/refresh")
def refresh(body: dict, db: Session = Depends(get_db)):
    payload = decode_token(body.get("refresh_token", ""), "refresh")
    user = db.get(User, payload["sub"])
    if user is None or not user.is_active:
        raise HTTPException(status_code=401, detail={"code": "unauthorized", "message": "Account is not active"})
    return tokens_for(user)


@router.get("/auth/me")
def me(user: User = Depends(get_current_user)):
    return {"id": user.id, "email": user.email, "role": user.role, "full_name": user.full_name, "demo": user.is_demo, "locale": user.locale}


@router.post("/demo/session")
def demo_session(body: DemoIn, db: Session = Depends(get_db)):
    email = EMAILS.get(body.persona)
    if email is None:
        raise HTTPException(status_code=422, detail={"code": "unknown_persona", "message": "Unknown demo persona"})
    user = db.query(User).filter(User.email == email, User.is_demo.is_(True)).one()
    append_audit(db, user.id, "auth.demo_session", "user", user.id, {"persona": body.persona})
    db.commit()
    return tokens_for(user)


@router.get("/dashboard/worker")
def worker_dashboard(user: User = Depends(require_roles("worker", "admin", "coach")), db: Session = Depends(get_db), user_id: str | None = None):
    target = owner_scope(user, user_id)
    if user.role == "coach":
        profile = db.get(WorkerProfile, target)
        if profile is None or not profile.coach_consent:
            raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "This worker has not consented to coach access"})
    summary = statement_for(db, target)
    latest = (
        db.query(RiskAssessment, FinancialEvent)
        .join(FinancialEvent, FinancialEvent.id == RiskAssessment.event_id)
        .filter(FinancialEvent.user_id == target)
        .order_by(RiskAssessment.created_at.desc())
        .first()
    )
    safety = {"status": "clear", "score": 0, "guidance": summary and "No open synthetic safety issue."}
    if latest:
        assessment, event = latest
        safety = {
            "status": assessment.band,
            "score": assessment.risk_score,
            "action": assessment.action,
            "guidance": assessment.explanations,
            "synthetic": event.is_synthetic,
        }
    return {
        "total_income": summary["gross"],
        "true_net_income": summary["true_net"],
        "net_hourly": summary["true_net_hourly"],
        "expenses": summary["operating_expenses"],
        "reserve": summary["reserve"],
        "safety": safety,
        "statement": summary,
        "platforms": platform_breakdown(db.query(Earning).filter_by(user_id=target).all()),
    }


@router.get("/earnings")
def list_earnings(user: User = Depends(get_current_user), db: Session = Depends(get_db), user_id: str | None = None, limit: int = 100, offset: int = 0):
    target = owner_scope(user, user_id)
    query = db.query(Earning).filter_by(user_id=target)
    total = query.count()
    rows = query.order_by(Earning.started_at.desc()).offset(offset).limit(min(limit, 200)).all()
    return {"total": total, "items": [_earning(row) for row in rows]}


def _earning(row) -> dict:
    return {
        "id": row.id,
        "platform": row.platform,
        "started_at": row.started_at.isoformat(),
        "ended_at": row.ended_at.isoformat(),
        "gross_cents": row.gross_cents,
        "tips_cents": row.tips_cents,
        "bonuses_cents": row.bonuses_cents,
        "platform_fee_cents": row.platform_fee_cents,
        "fuel_cents": row.fuel_cents,
        "maintenance_cents": row.maintenance_cents,
        "depreciation_cents": row.depreciation_cents,
        "tolls_cents": row.tolls_cents,
        "instant_fee_cents": row.instant_fee_cents,
        "business_miles": row.business_miles,
        "payout_status": row.payout_status,
        "payout_reference": row.payout_reference,
        "zone": row.zone,
        "source": row.source,
    }


@router.post("/earnings/import")
async def import_earnings(file: UploadFile = File(...), user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    text = (await file.read()).decode("utf-8", errors="replace")
    created, errors = parse_earnings_csv(text, user.id)
    for row in created:
        db.add(row)
    append_audit(db, user.id, "earnings.import", "user", user.id, {"accepted": len(created), "rejected": len(errors)})
    db.commit()
    return {"accepted": len(created), "errors": errors, "statement": statement_for(db, user.id)}


@router.get("/earnings/statement")
def earnings_statement(user: User = Depends(get_current_user), db: Session = Depends(get_db), user_id: str | None = None):
    target = owner_scope(user, user_id)
    summary = statement_for(db, target)
    summary["platforms"] = platform_breakdown(db.query(Earning).filter_by(user_id=target).all())
    return summary


@router.post("/income/predict")
def income_predict(body: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    result = forecast(body)
    append_audit(db, user.id, "income.predict", "user", user.id, {"platform": result["platform"], "algorithm": result["algorithm"]})
    db.commit()
    return result


@router.post("/schedule/optimize")
def schedule(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    profile = db.get(WorkerProfile, user.id)
    blocked = {(row.day, row.slot) for row in db.query(Commitment).filter(Commitment.user_id == user.id)}
    for item in body.get("blocked") or []:
        blocked.add((int(item["day"]), int(item["slot"])))
    daily = int(body.get("daily_hours") or (profile.daily_hour_limit if profile else 8))
    weekly = int(body.get("weekly_hours") or (profile.weekly_hour_limit if profile else 36))
    result = optimize_schedule(db, user.id, blocked, daily, weekly)
    append_audit(db, user.id, "schedule.optimize", "user", user.id, {"status": result["status"], "objective": result["objective"]})
    db.commit()
    return result


@router.get("/expenses")
def expenses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Expense).filter(Expense.user_id == user.id).all()
    return {"items": [{"id": row.id, "category": row.category, "amount_cents": row.amount_cents, "occurred_on": row.occurred_on, "business_use": row.business_use, "note": row.note, "verified": row.verified, "parse_status": row.parse_status} for row in rows]}


@router.post("/expenses")
def add_expense(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    row = Expense(user_id=user.id, category=body["category"], amount_cents=int(body["amount_cents"]), occurred_on=body["occurred_on"], business_use=bool(body.get("business_use", True)), note=body.get("note") or "", verified=bool(body.get("verified", False)), parse_status="manual")
    db.add(row)
    db.commit()
    return {"id": row.id}


@router.post("/expenses/receipt")
async def receipt(file: UploadFile = File(...), user: User = Depends(require_roles("worker", "admin"))):
    content = await file.read()
    return receipt_digest(content, file.filename or "receipt")


@router.get("/tax")
def tax(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return statement_for(db, user.id)["tax"] | {"disclaimer": "Educational reserve only. Not a tax return, not legal advice, and not a filing."}


@router.put("/tax/method")
def tax_method(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    method = body.get("method")
    if method not in {"mileage", "actual"}:
        raise HTTPException(status_code=422, detail={"code": "bad_method", "message": "Choose mileage or actual, not both"})
    profile = db.get(TaxProfile, user.id)
    profile.method = method
    append_audit(db, user.id, "tax.method", "user", user.id, {"method": method})
    db.commit()
    return statement_for(db, user.id)["tax"]


@router.post("/remittance/compare")
def remittance(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    result = compare_remittance(db, user.id, int(body["amount_cents"]))
    db.commit()
    return result


@router.get("/remittance/recipients")
def recipients(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(RemittanceRecipient).filter(RemittanceRecipient.user_id == user.id).all()
    return {"items": [{"id": row.id, "display_name": row.display_name, "city": row.city, "synthetic": row.synthetic} for row in rows]}


@router.post("/remittance/recipients")
def add_recipient(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    row = RemittanceRecipient(user_id=user.id, display_name=body["display_name"], city=body.get("city") or "", synthetic=True)
    db.add(row)
    db.commit()
    return {"id": row.id, "synthetic": True}


@router.get("/career")
def career(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return career_view(db, user.id)


@router.put("/career")
def update_career(body: dict, user: User = Depends(require_roles("worker", "admin")), db: Session = Depends(get_db)):
    if body["pathway"] not in PATHWAYS:
        raise HTTPException(status_code=422, detail={"code": "bad_pathway", "message": "Unknown pathway"})
    plan = db.get(CareerPlan, user.id)
    plan.pathway = body["pathway"]
    plan.weekly_study_hours = int(body.get("weekly_study_hours") or plan.weekly_study_hours)
    db.commit()
    return career_view(db, user.id)


async def _publish(result: dict) -> dict:
    await broker.publish({"type": "assessment", "event_id": result["event_id"], "risk_score": result["risk_score"], "band": result["band"], "synthetic": True})
    return result


@router.post("/transactions")
async def create_transaction(body: EventIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    target = user.id if user.role == "worker" else (body.user_id or user.id)
    if user.role == "worker" and body.user_id and body.user_id != user.id:
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "You cannot submit an event for another account"})
    result = ingest_event(db, user.id, target, body.model_dump())
    db.commit()
    return await _publish(result)


@router.post("/risk/score")
async def score(body: EventIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return await create_transaction(body, user, db)


@router.post("/risk/score/batch")
async def score_batch(body: dict, user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    events = body.get("events") or []
    if len(events) > 100:
        raise HTTPException(status_code=422, detail={"code": "batch_too_large", "message": "Batch limit is 100"})
    results = []
    for item in events:
        parsed = EventIn(**item)
        target = parsed.user_id or user.id
        result = ingest_event(db, user.id, target, parsed.model_dump())
        results.append(result)
        await _publish(result)
    db.commit()
    return {"count": len(results), "results": results}


@router.get("/transactions")
def transactions(user: User = Depends(get_current_user), db: Session = Depends(get_db), limit: int = 50, offset: int = 0):
    query = db.query(FinancialEvent)
    if user.role == "worker":
        query = query.filter(FinancialEvent.user_id == user.id)
    elif user.role == "coach":
        consented = [row.user_id for row in db.query(WorkerProfile).filter(WorkerProfile.coach_consent.is_(True))]
        query = query.filter(FinancialEvent.user_id.in_(consented or ["none"]))
    total = query.count()
    rows = query.order_by(FinancialEvent.occurred_at.desc()).offset(offset).limit(min(limit, 200)).all()
    return {"total": total, "items": [_event_row(db, row) for row in rows]}


def _event_row(db: Session, row: FinancialEvent) -> dict:
    assessment = db.query(RiskAssessment).filter(RiskAssessment.event_id == row.id).one_or_none()
    return {
        "id": row.id,
        "user_id": row.user_id,
        "event_type": row.event_type,
        "channel": row.channel,
        "amount_cents": row.amount_cents,
        "currency": row.currency,
        "occurred_at": row.occurred_at.isoformat(),
        "status": row.status,
        "masked_account": row.masked_account,
        "synthetic": row.is_synthetic,
        "risk_score": None if assessment is None else assessment.risk_score,
        "band": None if assessment is None else assessment.band,
        "action": None if assessment is None else assessment.action,
    }


@router.get("/transactions/stream")
async def stream(user: User = Depends(get_current_user)):
    queue = broker.subscribe()

    async def generate():
        try:
            yield "event: ready\ndata: {\"synthetic\": true}\n\n"
            while True:
                try:
                    item = await asyncio.wait_for(queue.get(), timeout=12)
                    yield f"data: {json.dumps(item)}\n\n"
                except asyncio.TimeoutError:
                    yield "event: ping\ndata: {}\n\n"
        finally:
            broker.unsubscribe(queue)

    return StreamingResponse(generate(), media_type="text/event-stream")


@router.get("/alerts")
def alerts(user: User = Depends(require_roles("analyst", "admin", "worker")), db: Session = Depends(get_db), status: str | None = None):
    query = db.query(Alert)
    if user.role == "worker":
        query = query.filter(Alert.user_id == user.id)
    if status:
        query = query.filter(Alert.status == status)
    rows = query.order_by(Alert.created_at.desc()).limit(200).all()
    return {"items": [{"id": row.id, "event_id": row.event_id, "user_id": row.user_id, "severity": row.severity, "risk_score": row.risk_score, "status": row.status, "assigned_to": row.assigned_to, "created_at": row.created_at.isoformat()} for row in rows]}


@router.get("/cases")
def cases(user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    rows = db.query(Case).order_by(Case.created_at.desc()).limit(200).all()
    return {"items": [_case(row) for row in rows]}


def _case(row: Case) -> dict:
    return {"id": row.id, "alert_id": row.alert_id, "title": row.title, "status": row.status, "assignee_id": row.assignee_id, "decision": row.decision, "used_as_ground_truth": row.used_as_ground_truth, "created_at": row.created_at.isoformat(), "closed_at": None if row.closed_at is None else row.closed_at.isoformat()}


@router.post("/cases")
def open_case(body: CaseIn, user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    alert = db.get(Alert, body.alert_id)
    if alert is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Alert not found"})
    row = Case(alert_id=alert.id, title=body.title, status="new", assignee_id=user.id)
    db.add(row)
    alert.status = "under_review"
    alert.assigned_to = user.id
    db.flush()
    assessment = db.query(RiskAssessment).filter(RiskAssessment.event_id == alert.event_id).one_or_none()
    db.add(CaseEvidence(case_id=row.id, kind="assessment", body={"risk_score": alert.risk_score, "shap": [] if assessment is None else assessment.shap}))
    append_audit(db, user.id, "case.open", "case", row.id, {"alert_id": alert.id})
    db.commit()
    return _case(row)


@router.patch("/cases/{case_id}")
def patch_case(case_id: str, body: CasePatch, user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    row = db.get(Case, case_id)
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Case not found"})
    if body.status not in CASE_TRANSITIONS.get(row.status, set()):
        raise HTTPException(status_code=422, detail={"code": "bad_transition", "message": f"Cannot move from {row.status} to {body.status}"})
    if body.status in {"confirmed_issue", "false_positive"} and not body.decision.strip():
        raise HTTPException(status_code=422, detail={"code": "decision_required", "message": "A written decision is required"})
    row.status = body.status
    row.decision = body.decision
    row.used_as_ground_truth = False
    if body.assignee_id:
        row.assignee_id = body.assignee_id
    if body.status == "closed":
        row.closed_at = datetime.now(timezone.utc)
        alert = db.get(Alert, row.alert_id)
        if alert:
            alert.status = "closed"
            alert.resolved_at = row.closed_at
    append_audit(db, user.id, "case.update", "case", row.id, {"status": body.status, "used_as_ground_truth": False})
    db.commit()
    return _case(row)


@router.post("/cases/{case_id}/notes")
def add_note(case_id: str, body: NoteIn, user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    if db.get(Case, case_id) is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Case not found"})
    note = CaseNote(case_id=case_id, author_id=user.id, body=body.body.strip())
    db.add(note)
    db.commit()
    return {"id": note.id}


@router.get("/rules")
def rules(user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db)):
    rows = db.query(FraudRule).order_by(FraudRule.code).all()
    return {"items": [_rule(row) for row in rows]}


def _rule(row: FraudRule) -> dict:
    return {"id": row.id, "code": row.code, "name": row.name, "description": row.description, "condition": row.condition, "severity": row.severity, "weight": row.weight, "active": row.active, "version": row.version, "created_at": row.created_at.isoformat(), "updated_at": row.updated_at.isoformat()}


@router.post("/rules")
def create_rule(body: RuleIn, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    if not body.code:
        raise HTTPException(status_code=422, detail={"code": "code_required", "message": "A rule code is required"})
    row = save_rule(db, user.id, None, body.model_dump())
    db.commit()
    return _rule(row)


@router.patch("/rules/{rule_id}")
def update_rule(rule_id: str, body: RuleIn, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    row = db.get(FraudRule, rule_id)
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Rule not found"})
    data = body.model_dump()
    data["code"] = row.code
    save_rule(db, user.id, row, data)
    db.commit()
    return _rule(row)


@router.post("/rules/preview")
def preview_rule(body: dict, user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db)):
    from app.models.entities import EventFeature

    hits = 0
    checked = 0
    for feature_row in db.query(EventFeature).limit(500):
        checked += 1
        if evaluate_condition(body["condition"], feature_row.features):
            hits += 1
    return {"checked": checked, "would_trigger": hits, "note": "Preview uses stored synthetic features. It does not change past assessments."}


@router.get("/rules/{rule_id}/versions")
def rule_versions(rule_id: str, user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db)):
    rows = db.query(RuleVersion).filter(RuleVersion.rule_id == rule_id).order_by(RuleVersion.version.desc()).all()
    return {"items": [{"version": row.version, "condition": row.condition, "weight": row.weight, "severity": row.severity, "active": row.active, "created_at": row.created_at.isoformat()} for row in rows]}


@router.get("/models")
def models(user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db)):
    rows = db.query(ModelVersion).order_by(ModelVersion.created_at.desc()).all()
    return {"items": [{"id": row.id, "task": row.task, "algorithm": row.algorithm, "status": row.status, "sha256": row.sha256, "metrics": row.metrics, "feature_schema": row.feature_schema} for row in rows]}


@router.post("/models/{model_id}/promote")
def promote(model_id: str, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    row = db.get(ModelVersion, model_id)
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Model not found"})
    if not Path(row.artifact_path).exists():
        raise HTTPException(status_code=409, detail={"code": "artifact_missing", "message": "This candidate has no loadable artifact, so it was not promoted"})
    metrics = row.metrics or {}
    if "test" not in metrics and "test_reports" not in metrics:
        raise HTTPException(status_code=409, detail={"code": "metrics_missing", "message": "Promotion requires saved validation metrics"})
    current = db.query(ModelVersion).filter(ModelVersion.task == row.task, ModelVersion.status == "champion", ModelVersion.id != row.id).all()
    for item in current:
        item.status = "retired"
    row.status = "champion"
    clear_model_cache()
    append_audit(db, user.id, "model.promote", "model_version", row.id, {"task": row.task, "algorithm": row.algorithm})
    db.commit()
    return {"id": row.id, "status": row.status}


@router.get("/audit")
def audit(user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db), limit: int = 100):
    rows = db.query(AuditEvent).order_by(AuditEvent.seq.desc()).limit(min(limit, 300)).all()
    return {"items": [{"seq": row.seq, "actor_id": row.actor_id, "action": row.action, "target_type": row.target_type, "target_id": row.target_id, "prev_hash": row.prev_hash, "event_hash": row.event_hash, "created_at": row.created_at.isoformat(), "payload": row.payload} for row in rows]}


@router.get("/audit/verify")
def audit_verify(user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db)):
    return verify_audit(db)


@router.get("/knowledge/search")
def search_knowledge(q: str = Query(min_length=2), db: Session = Depends(get_db)):
    terms = {part.lower() for part in q.split() if len(part) > 2}
    scored = []
    for doc in db.query(KnowledgeDocument).all():
        hay = f"{doc.title} {doc.excerpt}".lower()
        overlap = sum(1 for term in terms if term in hay)
        if overlap:
            scored.append((overlap, doc))
    scored.sort(key=lambda item: item[0], reverse=True)
    if not scored:
        return {"items": [], "limitation": "No stored excerpt matched. This demo will not invent a legal or policy answer."}
    return {
        "items": [{"title": doc.title, "url": doc.url, "jurisdiction": doc.jurisdiction, "published_on": doc.published_on, "retrieved_on": doc.retrieved_on, "excerpt": doc.excerpt} for _, doc in scored[:3]],
        "limitation": "Answers are limited to short excerpts retrieved on 2026-11-30. They are not legal advice.",
    }


@router.post("/agents/run")
def run_agent(body: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    name = body.get("agent")
    started = datetime.now(timezone.utc)
    steps = []
    if name == "IncomeForecastAgent":
        output = forecast(body.get("input") or {"platform": "uber", "hour": 18, "dow": 4})
        steps.append({"tool": "income.predict", "algorithm": output["algorithm"]})
    elif name == "ShiftOptimizationAgent":
        output = optimize_schedule(db, user.id, set(), 8, 36)
        steps.append({"tool": "schedule.optimize", "status": output["status"]})
    elif name == "ExpenseAuditAgent":
        rows = db.query(Expense).filter(Expense.user_id == user.id).all()
        flags = [row.category for row in rows if not row.business_use]
        output = {"personal_expenses": flags, "note": "Personal expenses are listed so they are not treated as business deductions."}
        steps.append({"tool": "expenses.list", "count": len(rows)})
    elif name == "FraudDetectionAgent":
        latest = db.query(RiskAssessment).join(FinancialEvent, FinancialEvent.id == RiskAssessment.event_id).filter(FinancialEvent.user_id == user.id).order_by(RiskAssessment.created_at.desc()).first()
        output = None if latest is None else {"risk_score": latest.risk_score, "ml_probability": latest.ml_probability, "anomaly_score": latest.anomaly_score, "action": latest.action}
        steps.append({"tool": "risk.latest"})
    elif name == "FinancialRiskAgent":
        output = {"policy": db.query(PolicyVersion).filter(PolicyVersion.active.is_(True)).one().weights, "note": "Weights are an experimental combination, not a legal standard."}
        steps.append({"tool": "policy.active"})
    elif name == "TaxPlanningAgent":
        output = statement_for(db, user.id)["tax"]
        steps.append({"tool": "tax.estimate"})
    elif name == "RemittancePlanningAgent":
        output = compare_remittance(db, user.id, int((body.get("input") or {}).get("amount_cents") or 20000))
        steps.append({"tool": "remittance.compare"})
    elif name == "CareerMobilityAgent":
        output = career_view(db, user.id)
        steps.append({"tool": "career.view"})
    elif name == "GovernanceGuardrailAgent":
        banned = sorted(BANNED_FEATURES.intersection(MODEL_FEATURES))
        output = {"banned_features_in_model": banned, "pass": not banned, "note": "Nationality, ethnicity, religion, immigration status, and language are not model inputs."}
        steps.append({"tool": "schema.check"})
    else:
        raise HTTPException(status_code=422, detail={"code": "unknown_agent", "message": "Unknown agent"})
    db.commit()
    return {"agent": name, "steps": steps, "output": output, "started_at": started.isoformat(), "llm": "not_used", "summary": "Deterministic tool call. No external language model was used."}


@router.post("/watchlist/screen")
def screen(body: dict, user: User = Depends(require_roles("analyst", "admin")), db: Session = Depends(get_db)):
    query = " ".join((body.get("name") or "").lower().split())
    threshold = float(body.get("threshold") or 0.92)
    matches = []
    for entry in db.query(WatchlistEntry).all():
        ratio = difflib.SequenceMatcher(None, query, entry.name.lower()).ratio()
        exact = query == entry.name.lower()
        if exact or ratio >= threshold:
            matches.append({"watchlist_name": entry.name, "list_name": entry.list_name, "score": 1.0 if exact else ratio, "exact": exact, "synthetic": True, "requires_human_review": True})
    return {"matches": matches, "auto_confirmed": False, "note": "A name match is not evidence of wrongdoing. This list is synthetic."}


@router.get("/kyc/{user_id}")
def kyc(user_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role == "worker" and user.id != user_id:
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "You cannot read another KYC profile"})
    row = db.get(KycProfile, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "No KYC profile"})
    fields = [bool(row.legal_name), row.birth_year is not None, bool(row.city), bool(row.country), row.review_status != "not_submitted"]
    return {"legal_name": row.legal_name, "birth_year": row.birth_year, "city": row.city, "country": row.country, "review_status": row.review_status, "completeness": sum(fields) / len(fields), "documents_collected": False, "note": "No passport, SSN, ITIN, or immigration document is collected."}


@router.get("/admin/users")
def admin_users(user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    rows = db.query(User).order_by(User.email).all()
    return {"items": [{"id": row.id, "email": row.email, "role": row.role, "full_name": row.full_name, "is_active": row.is_active, "is_demo": row.is_demo} for row in rows]}


@router.patch("/admin/users/{user_id}")
def admin_update_user(user_id: str, body: dict, user: User = Depends(require_roles("admin")), db: Session = Depends(get_db)):
    row = db.get(User, user_id)
    if row is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "User not found"})
    if "is_active" in body:
        row.is_active = bool(body["is_active"])
    if "role" in body:
        if body["role"] not in {"worker", "coach", "analyst", "admin"}:
            raise HTTPException(status_code=422, detail={"code": "bad_role", "message": "Unknown role"})
        row.role = body["role"]
    append_audit(db, user.id, "admin.user_update", "user", row.id, {"role": row.role, "is_active": row.is_active})
    db.commit()
    return {"id": row.id, "role": row.role, "is_active": row.is_active}


@router.get("/admin/status")
def admin_status(user: User = Depends(require_roles("admin", "analyst")), db: Session = Depends(get_db)):
    chain = verify_audit(db)
    return {
        "users": db.query(User).count(),
        "events": db.query(FinancialEvent).count(),
        "alerts": db.query(Alert).count(),
        "audit_ok": chain["ok"],
        "database": get_settings().database_url.split(":", 1)[0],
        "env": get_settings().env,
    }


@router.get("/privacy/export")
def export_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"user": {"id": user.id, "email": user.email, "full_name": user.full_name}, "statement": statement_for(db, user.id)}


@router.post("/privacy/delete")
def delete_data(body: dict, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if body.get("confirm") != "DELETE MY DEMO DATA":
        raise HTTPException(status_code=422, detail={"code": "confirm_required", "message": "Type DELETE MY DEMO DATA to confirm"})
    if not user.is_demo or get_settings().env == "production":
        raise HTTPException(status_code=403, detail={"code": "forbidden", "message": "Deletion of non-demo or production data is blocked in this prototype"})
    user.is_active = False
    append_audit(db, user.id, "privacy.deactivate", "user", user.id, {"demo": True})
    db.commit()
    return {"deactivated": True, "note": "The demo account is deactivated. Historical audit rows are kept."}


@router.get("/docs/{slug}")
def read_doc(slug: str):
    allowed = {
        "architecture": "SYSTEM_ARCHITECTURE.md",
        "implementation": "IMPLEMENTATION_PLAN.md",
        "api": "API_DOCUMENTATION.md",
        "database": "DATABASE_DESIGN.md",
        "ml": "ML_PIPELINE.md",
        "dataset": "DATASET_CARD.md",
        "model": "MODEL_CARD.md",
        "evaluation": "MODEL_EVALUATION_REPORT.md",
        "ablation": "ABLATION_STUDY.md",
        "risk": "RISK_ENGINE_DESIGN.md",
        "aml": "AML_WORKFLOW.md",
        "latency": "LATENCY_BENCHMARK_REPORT.md",
        "security": "SECURITY_REPORT.md",
        "deployment": "DEPLOYMENT_GUIDE.md",
        "detectra": "LEADS_DETECTRA_CONCEPT_ALIGNMENT.md",
        "interview": "INTERNSHIP_INTERVIEW_GUIDE.md",
        "verification": "FINAL_VERIFICATION_REPORT.md",
        "prompt": "MASTER_PROMPT.md",
    }
    name = allowed.get(slug)
    if name is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Unknown document"})
    path = REPO_ROOT / "docs" / name
    if not path.exists():
        return {"slug": slug, "markdown": f"# {slug}\n\nThis document has not been written yet."}
    return {"slug": slug, "markdown": path.read_text(encoding="utf-8")}


@router.get("/metrics")
def metrics(user: User = Depends(require_roles("admin", "analyst"))):
    folder = Path(get_settings().artifact_dir)
    loaded = {}
    for name in ("fraud_metrics.json", "income_metrics.json"):
        path = folder / name
        if path.exists():
            loaded[name] = json.loads(path.read_text(encoding="utf-8"))
    return loaded


@router.get("/fx")
def fx(db: Session = Depends(get_db)):
    row = db.query(FxRate).filter(FxRate.simulation.is_(True)).one()
    return {"base": row.base, "quote": row.quote, "mid_rate": row.mid_rate, "source": row.source, "effective_date": row.effective_date, "simulation": True}
