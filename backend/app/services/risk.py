import hashlib
import json
from datetime import datetime, timezone

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.models.entities import (
    Alert,
    EventFeature,
    FinancialEvent,
    FraudRule,
    PolicyVersion,
    PredictionLog,
    RiskAssessment,
    RuleTrigger,
    RuleVersion,
    WorkerProfile,
)
from app.services.audit import append_audit
from app.services.inference import ModelNotReady, score_fraud
from shared.explanations import explain
from shared.features import compute_features
from shared.rules import RuleSchemaError, evaluate_condition, rule_score, validate_condition
from shared.scoring import action_for, band_for, hybrid_score

CHANNELS = {
    "gig_payout",
    "bank_deposit",
    "mobile_wallet",
    "expense_payment",
    "instant_payout",
    "bank_transfer",
    "remittance",
    "refund",
    "chargeback",
    "beneficiary_update",
}


def mask_account(value: str) -> str:
    cleaned = "".join(ch for ch in value if ch.isalnum())
    tail = cleaned[-4:] if cleaned else "0000"
    return f"****{tail}"


def body_hash(payload: dict) -> str:
    return hashlib.sha256(json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()


def active_policy(db: Session) -> PolicyVersion:
    policy = db.query(PolicyVersion).filter(PolicyVersion.active.is_(True)).one_or_none()
    if policy is None:
        raise HTTPException(status_code=503, detail={"code": "policy_missing", "message": "No active risk policy"})
    return policy


def _history(db: Session, user_id: str, occurred_at: datetime, event_id: str) -> list[dict]:
    rows = (
        db.query(FinancialEvent)
        .filter(FinancialEvent.user_id == user_id, FinancialEvent.occurred_at < occurred_at, FinancialEvent.id != event_id)
        .all()
    )
    def aware(value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value

    return [
        {
            "occurred_at": aware(row.occurred_at),
            "amount_cents": row.amount_cents,
            "channel": row.channel,
            "status": row.status,
            "device_id": row.device_id,
            "beneficiary_id": row.beneficiary_id,
            "geo_bucket": row.geo_bucket,
        }
        for row in rows
    ]


def _expense_ratio(db: Session, user_id: str) -> float:
    from app.models.entities import Earning, Expense

    earnings = db.query(Earning).filter(Earning.user_id == user_id, Earning.payout_status != "missing").all()
    gross = sum(row.gross_cents + row.tips_cents + row.bonuses_cents for row in earnings)
    expenses = db.query(Expense).filter(Expense.user_id == user_id, Expense.business_use.is_(True)).all()
    spent = sum(row.amount_cents for row in expenses)
    if gross <= 0:
        return 0.35
    return float(min(2.0, spent / gross))


def assess_event(db: Session, event: FinancialEvent, actor_id: str | None) -> dict:
    profile = db.get(WorkerProfile, event.user_id)
    occurred = event.occurred_at if event.occurred_at.tzinfo else event.occurred_at.replace(tzinfo=timezone.utc)
    opened = profile.account_opened_at if profile else occurred
    if opened.tzinfo is None:
        opened = opened.replace(tzinfo=timezone.utc)
    features = compute_features(
        {
            "occurred_at": occurred,
            "amount_cents": event.amount_cents,
            "channel": event.channel,
            "status": event.status,
            "device_id": event.device_id,
            "beneficiary_id": event.beneficiary_id,
            "geo_bucket": event.geo_bucket,
        },
        _history(db, event.user_id, occurred, event.id),
        account_opened_at=opened,
        expense_income_ratio=_expense_ratio(db, event.user_id),
    )
    db.merge(EventFeature(event_id=event.id, features=features))
    rules = db.query(FraudRule).filter(FraudRule.active.is_(True)).order_by(FraudRule.code.asc()).all()
    fired = []
    for rule in rules:
        if evaluate_condition(rule.condition, features):
            fired.append(rule)
    component = rule_score([rule.weight for rule in fired])
    try:
        scored = score_fraud(features)
    except ModelNotReady as exc:
        raise HTTPException(status_code=503, detail={"code": "model_not_ready", "message": str(exc)}) from exc
    policy = active_policy(db)
    risk = hybrid_score(scored["ml_probability"], scored["anomaly_score"], component, policy.weights)
    band = band_for(risk, policy.cuts)
    action = action_for(band)
    rule_version = hashlib.sha256(
        "|".join(f"{rule.code}:{rule.version}:{rule.weight}:{rule.active}" for rule in rules).encode()
    ).hexdigest()[:12]
    explanations = explain(
        top_features=scored["shap"],
        rule_names=[rule.name for rule in fired],
        risk_score=risk,
        action=action,
    )
    assessment = RiskAssessment(
        event_id=event.id,
        ml_probability=scored["ml_probability"],
        anomaly_score=scored["anomaly_score"],
        rule_score=component,
        risk_score=risk,
        band=band,
        action=action,
        model_version=scored["algorithm"],
        rule_version=rule_version,
        policy_version=policy.id,
        shap=scored["shap"],
        explanations=explanations,
    )
    db.add(assessment)
    db.flush()
    for rule in fired:
        db.add(RuleTrigger(assessment_id=assessment.id, rule_id=rule.id, version=rule.version, name=rule.name))
    db.add(
        PredictionLog(
            model_task="fraud",
            subject_id=event.id,
            output={"risk_score": risk, "ml_probability": scored["ml_probability"], "anomaly_score": scored["anomaly_score"]},
            latency_ms=scored["latency_ms"],
        )
    )
    alert = None
    if action != "allow" or any(rule.severity == "high" for rule in fired):
        severity = "critical" if band == "critical" else ("high" if band == "high" or any(rule.severity == "high" for rule in fired) else "medium")
        alert = Alert(event_id=event.id, user_id=event.user_id, severity=severity, risk_score=risk, status="new")
        db.add(alert)
        db.flush()
    append_audit(
        db,
        actor_id,
        "risk.assess",
        "financial_event",
        event.id,
        {
            "risk_score": risk,
            "action": action,
            "model_version": scored["algorithm"],
            "rule_version": rule_version,
            "policy_version": policy.id,
            "synthetic": event.is_synthetic,
            "alert_id": alert.id if alert else None,
        },
    )
    return assessment_payload(db, event, assessment, fired, alert)


def _model_threshold() -> float | None:
    try:
        from app.services.inference import fraud_bundle

        return float(fraud_bundle()["decision_threshold"])
    except Exception:
        return None


def assessment_payload(db, event, assessment, fired, alert) -> dict:
    return {
        "event_id": event.id,
        "synthetic": event.is_synthetic,
        "event_type": event.event_type,
        "channel": event.channel,
        "amount_cents": event.amount_cents,
        "currency": event.currency,
        "occurred_at": event.occurred_at.isoformat(),
        "masked_account": event.masked_account,
        "status": event.status,
        "risk_score": assessment.risk_score,
        "band": assessment.band,
        "action": assessment.action,
        "ml_probability": assessment.ml_probability,
        "anomaly_score": assessment.anomaly_score,
        "rule_score": assessment.rule_score,
        "triggered_rules": [{"id": rule.id, "name": rule.name, "version": rule.version, "severity": rule.severity} for rule in fired],
        "shap": assessment.shap,
        "explanations": assessment.explanations,
        "model_version": assessment.model_version,
        "rule_version": assessment.rule_version,
        "policy_version": assessment.policy_version,
        "assessed_at": assessment.created_at.isoformat(),
        "alert_id": alert.id if alert else None,
        "review_priority": round(100 * (0.5 * float(assessment.anomaly_score) + 0.5 * float(assessment.rule_score)), 4),
        "model_threshold": _model_threshold(),
        "model_flag": _model_threshold() is not None and float(assessment.ml_probability) >= _model_threshold(),
        "disclaimer": "A high score requests further assessment. It is not proof of fraud or money laundering. Fraud probability, anomaly, rule severity, and review priority are separate.",
    }


def ingest_event(db: Session, actor_id: str | None, user_id: str, payload: dict) -> dict:
    channel = payload["channel"]
    if channel not in CHANNELS:
        raise HTTPException(status_code=422, detail={"code": "invalid_channel", "message": "Unsupported channel"})
    occurred = payload["occurred_at"]
    if occurred.tzinfo is None:
        occurred = occurred.replace(tzinfo=timezone.utc)
    canonical = {
        "user_id": user_id,
        "channel": channel,
        "event_type": payload["event_type"],
        "amount_cents": int(payload["amount_cents"]),
        "currency": payload["currency"],
        "occurred_at": occurred.isoformat(),
        "status": payload["status"],
        "device_id": payload.get("device_id") or "",
        "beneficiary_id": payload.get("beneficiary_id") or "",
        "geo_bucket": int(payload.get("geo_bucket") or 0),
        "account_reference": mask_account(payload.get("account_reference") or ""),
    }
    digest = body_hash(canonical)
    source = payload.get("source") or "api"
    key = payload["idempotency_key"]
    existing = db.query(FinancialEvent).filter(FinancialEvent.source == source, FinancialEvent.idempotency_key == key).one_or_none()
    if existing:
        if existing.body_hash != digest:
            raise HTTPException(status_code=409, detail={"code": "idempotency_conflict", "message": "This idempotency key was used for a different event"})
        assessment = db.query(RiskAssessment).filter(RiskAssessment.event_id == existing.id).one()
        triggers = db.query(RuleTrigger).filter(RuleTrigger.assessment_id == assessment.id).all()
        rules = []
        for trigger in triggers:
            rule = db.get(FraudRule, trigger.rule_id)
            if rule:
                rules.append(rule)
        alert = db.query(Alert).filter(Alert.event_id == existing.id).one_or_none()
        return assessment_payload(db, existing, assessment, rules, alert)
    event = FinancialEvent(
        user_id=user_id,
        idempotency_key=key,
        source=source,
        event_type=payload["event_type"],
        occurred_at=occurred,
        currency=payload["currency"].upper(),
        amount_cents=int(payload["amount_cents"]),
        status=payload["status"],
        masked_account=canonical["account_reference"],
        channel=channel,
        device_id=canonical["device_id"],
        beneficiary_id=canonical["beneficiary_id"],
        geo_bucket=canonical["geo_bucket"],
        body_hash=digest,
        is_synthetic=True,
    )
    db.add(event)
    db.flush()
    return assess_event(db, event, actor_id)


def save_rule(db: Session, actor_id: str, rule: FraudRule | None, data: dict) -> FraudRule:
    try:
        validate_condition(data["condition"])
    except RuleSchemaError as exc:
        raise HTTPException(status_code=422, detail={"code": "invalid_rule", "message": str(exc)}) from exc
    if rule is None:
        rule = FraudRule(code=data["code"], name=data["name"], description=data["description"], condition=data["condition"], severity=data["severity"], weight=float(data["weight"]), active=bool(data.get("active", True)), version=1)
        db.add(rule)
        db.flush()
    else:
        rule.name = data["name"]
        rule.description = data["description"]
        rule.condition = data["condition"]
        rule.severity = data["severity"]
        rule.weight = float(data["weight"])
        rule.active = bool(data.get("active", rule.active))
        rule.version += 1
        rule.updated_at = datetime.now(timezone.utc)
    db.add(RuleVersion(rule_id=rule.id, version=rule.version, condition=rule.condition, severity=rule.severity, weight=rule.weight, active=rule.active))
    append_audit(db, actor_id, "rule.write", "fraud_rule", rule.id, {"code": rule.code, "version": rule.version, "active": rule.active})
    return rule
