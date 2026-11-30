from datetime import datetime, timezone
from uuid import uuid4

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def _uuid() -> str:
    return str(uuid4())


def _now() -> datetime:
    return datetime.now(timezone.utc)


class Base(DeclarativeBase):
    pass


class User(Base):
    __tablename__ = "users"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[str] = mapped_column(String(32), index=True)
    full_name: Mapped[str] = mapped_column(String(255))
    locale: Mapped[str] = mapped_column(String(8), default="en")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class WorkerProfile(Base):
    __tablename__ = "worker_profiles"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    jurisdiction: Mapped[str] = mapped_column(String(32), default="US-CA")
    currency: Mapped[str] = mapped_column(String(8), default="USD")
    daily_hour_limit: Mapped[int] = mapped_column(Integer, default=8)
    weekly_hour_limit: Mapped[int] = mapped_column(Integer, default=36)
    coach_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    account_opened_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PlatformAccount(Base):
    __tablename__ = "platform_accounts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    platform: Mapped[str] = mapped_column(String(32))
    masked_reference: Mapped[str] = mapped_column(String(32))


class Earning(Base):
    __tablename__ = "earnings"
    __table_args__ = (Index("ix_earnings_user_start", "user_id", "started_at"),)
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    platform: Mapped[str] = mapped_column(String(32))
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ended_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    gross_cents: Mapped[int] = mapped_column(Integer)
    tips_cents: Mapped[int] = mapped_column(Integer, default=0)
    bonuses_cents: Mapped[int] = mapped_column(Integer, default=0)
    platform_fee_cents: Mapped[int] = mapped_column(Integer, default=0)
    fuel_cents: Mapped[int] = mapped_column(Integer, default=0)
    maintenance_cents: Mapped[int] = mapped_column(Integer, default=0)
    depreciation_cents: Mapped[int] = mapped_column(Integer, default=0)
    tolls_cents: Mapped[int] = mapped_column(Integer, default=0)
    instant_fee_cents: Mapped[int] = mapped_column(Integer, default=0)
    online_minutes: Mapped[int] = mapped_column(Integer, default=0)
    active_minutes: Mapped[int] = mapped_column(Integer, default=0)
    waiting_minutes: Mapped[int] = mapped_column(Integer, default=0)
    business_miles: Mapped[float] = mapped_column(Float, default=0)
    payout_status: Mapped[str] = mapped_column(String(32), default="paid")
    payout_reference: Mapped[str] = mapped_column(String(64), default="")
    zone: Mapped[str] = mapped_column(String(64), default="")
    source: Mapped[str] = mapped_column(String(16), default="manual")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class Expense(Base):
    __tablename__ = "expenses"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[str] = mapped_column(String(64))
    amount_cents: Mapped[int] = mapped_column(Integer)
    occurred_on: Mapped[str] = mapped_column(String(10))
    business_use: Mapped[bool] = mapped_column(Boolean, default=True)
    note: Mapped[str] = mapped_column(Text, default="")
    receipt_name: Mapped[str] = mapped_column(String(255), default="")
    receipt_sha256: Mapped[str] = mapped_column(String(64), default="")
    verified: Mapped[bool] = mapped_column(Boolean, default=False)
    parse_status: Mapped[str] = mapped_column(String(32), default="manual")


class MileageLog(Base):
    __tablename__ = "mileage_logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    occurred_on: Mapped[str] = mapped_column(String(10))
    miles: Mapped[float] = mapped_column(Float)
    purpose: Mapped[str] = mapped_column(String(255), default="")


class TaxProfile(Base):
    __tablename__ = "tax_profiles"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    jurisdiction: Mapped[str] = mapped_column(String(32))
    tax_year: Mapped[int] = mapped_column(Integer)
    method: Mapped[str] = mapped_column(String(16), default="mileage")
    federal_income_reserve_rate: Mapped[str] = mapped_column(String(16), default="0.12")
    state_income_reserve_rate: Mapped[str] = mapped_column(String(16), default="0.00")


class TaxParameter(Base):
    __tablename__ = "tax_parameters"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    jurisdiction: Mapped[str] = mapped_column(String(32), index=True)
    tax_year: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(64))
    value: Mapped[str] = mapped_column(String(64))
    source_url: Mapped[str] = mapped_column(Text, default="")
    source_note: Mapped[str] = mapped_column(Text, default="")
    effective_date: Mapped[str] = mapped_column(String(10))
    retrieved_on: Mapped[str] = mapped_column(String(10))
    is_assumption: Mapped[bool] = mapped_column(Boolean, default=False)


class FinancialEvent(Base):
    __tablename__ = "financial_events"
    __table_args__ = (
        UniqueConstraint("source", "idempotency_key", name="uq_event_idempotency"),
        Index("ix_events_user_time", "user_id", "occurred_at"),
    )
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    idempotency_key: Mapped[str] = mapped_column(String(80))
    source: Mapped[str] = mapped_column(String(64))
    event_type: Mapped[str] = mapped_column(String(32))
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    currency: Mapped[str] = mapped_column(String(8))
    amount_cents: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(32))
    masked_account: Mapped[str] = mapped_column(String(32))
    channel: Mapped[str] = mapped_column(String(32))
    device_id: Mapped[str] = mapped_column(String(64), default="")
    beneficiary_id: Mapped[str] = mapped_column(String(64), default="")
    geo_bucket: Mapped[int] = mapped_column(Integer, default=0)
    body_hash: Mapped[str] = mapped_column(String(64))
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class EventFeature(Base):
    __tablename__ = "event_features"
    event_id: Mapped[str] = mapped_column(ForeignKey("financial_events.id"), primary_key=True)
    features: Mapped[dict] = mapped_column(JSON)


class RiskAssessment(Base):
    __tablename__ = "risk_assessments"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    event_id: Mapped[str] = mapped_column(ForeignKey("financial_events.id"), unique=True)
    ml_probability: Mapped[float] = mapped_column(Float)
    anomaly_score: Mapped[float] = mapped_column(Float)
    rule_score: Mapped[float] = mapped_column(Float)
    risk_score: Mapped[float] = mapped_column(Float)
    band: Mapped[str] = mapped_column(String(16))
    action: Mapped[str] = mapped_column(String(32))
    model_version: Mapped[str] = mapped_column(String(64))
    rule_version: Mapped[str] = mapped_column(String(64))
    policy_version: Mapped[str] = mapped_column(String(64))
    shap: Mapped[list] = mapped_column(JSON)
    explanations: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class FraudRule(Base):
    __tablename__ = "fraud_rules"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    code: Mapped[str] = mapped_column(String(64), unique=True)
    name: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    condition: Mapped[dict] = mapped_column(JSON)
    severity: Mapped[str] = mapped_column(String(16))
    weight: Mapped[float] = mapped_column(Float)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class RuleVersion(Base):
    __tablename__ = "rule_versions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    rule_id: Mapped[str] = mapped_column(ForeignKey("fraud_rules.id"), index=True)
    version: Mapped[int] = mapped_column(Integer)
    condition: Mapped[dict] = mapped_column(JSON)
    severity: Mapped[str] = mapped_column(String(16))
    weight: Mapped[float] = mapped_column(Float)
    active: Mapped[bool] = mapped_column(Boolean)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class RuleTrigger(Base):
    __tablename__ = "rule_triggers"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    assessment_id: Mapped[str] = mapped_column(ForeignKey("risk_assessments.id"), index=True)
    rule_id: Mapped[str] = mapped_column(ForeignKey("fraud_rules.id"))
    version: Mapped[int] = mapped_column(Integer)
    name: Mapped[str] = mapped_column(String(255))


class Alert(Base):
    __tablename__ = "alerts"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    event_id: Mapped[str] = mapped_column(ForeignKey("financial_events.id"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    severity: Mapped[str] = mapped_column(String(16))
    risk_score: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(32), default="new", index=True)
    assigned_to: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Case(Base):
    __tablename__ = "cases"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    alert_id: Mapped[str] = mapped_column(ForeignKey("alerts.id"), index=True)
    title: Mapped[str] = mapped_column(String(255))
    status: Mapped[str] = mapped_column(String(40), default="new", index=True)
    assignee_id: Mapped[str | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    decision: Mapped[str] = mapped_column(Text, default="")
    used_as_ground_truth: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)
    closed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class CaseNote(Base):
    __tablename__ = "case_notes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    case_id: Mapped[str] = mapped_column(ForeignKey("cases.id"), index=True)
    author_id: Mapped[str] = mapped_column(ForeignKey("users.id"))
    body: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CaseEvidence(Base):
    __tablename__ = "case_evidence"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    case_id: Mapped[str] = mapped_column(ForeignKey("cases.id"), index=True)
    kind: Mapped[str] = mapped_column(String(32))
    body: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class AuditEvent(Base):
    __tablename__ = "audit_events"
    seq: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    actor_id: Mapped[str | None] = mapped_column(String(36), nullable=True)
    action: Mapped[str] = mapped_column(String(80))
    target_type: Mapped[str] = mapped_column(String(64))
    target_id: Mapped[str] = mapped_column(String(64))
    payload: Mapped[dict] = mapped_column(JSON)
    prev_hash: Mapped[str] = mapped_column(String(64))
    event_hash: Mapped[str] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PolicyVersion(Base):
    __tablename__ = "policy_versions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(64))
    weights: Mapped[dict] = mapped_column(JSON)
    cuts: Mapped[dict] = mapped_column(JSON)
    active: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class ModelVersion(Base):
    __tablename__ = "model_versions"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    task: Mapped[str] = mapped_column(String(32), index=True)
    algorithm: Mapped[str] = mapped_column(String(64))
    status: Mapped[str] = mapped_column(String(32))
    artifact_path: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64))
    metrics: Mapped[dict] = mapped_column(JSON)
    feature_schema: Mapped[list] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class PredictionLog(Base):
    __tablename__ = "prediction_logs"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    model_task: Mapped[str] = mapped_column(String(32), index=True)
    subject_id: Mapped[str] = mapped_column(String(64))
    output: Mapped[dict] = mapped_column(JSON)
    latency_ms: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class RemittanceRecipient(Base):
    __tablename__ = "remittance_recipients"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    display_name: Mapped[str] = mapped_column(String(255))
    city: Mapped[str] = mapped_column(String(128))
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)


class RemittanceQuote(Base):
    __tablename__ = "remittance_quotes"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_now)


class CareerPlan(Base):
    __tablename__ = "career_plans"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    pathway: Mapped[str] = mapped_column(String(64))
    weekly_study_hours: Mapped[int] = mapped_column(Integer, default=4)
    notes: Mapped[dict] = mapped_column(JSON)


class KnowledgeDocument(Base):
    __tablename__ = "knowledge_documents"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    title: Mapped[str] = mapped_column(String(255))
    url: Mapped[str] = mapped_column(Text)
    jurisdiction: Mapped[str] = mapped_column(String(32))
    published_on: Mapped[str] = mapped_column(String(32), default="")
    retrieved_on: Mapped[str] = mapped_column(String(10))
    excerpt: Mapped[str] = mapped_column(Text)


class WatchlistEntry(Base):
    __tablename__ = "watchlist_entries"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(255))
    list_name: Mapped[str] = mapped_column(String(64), default="synthetic_demo_watchlist")
    synthetic: Mapped[bool] = mapped_column(Boolean, default=True)


class KycProfile(Base):
    __tablename__ = "kyc_profiles"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    legal_name: Mapped[str] = mapped_column(String(255), default="")
    birth_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    city: Mapped[str] = mapped_column(String(128), default="")
    country: Mapped[str] = mapped_column(String(64), default="")
    review_status: Mapped[str] = mapped_column(String(32), default="not_submitted")


class Commitment(Base):
    __tablename__ = "commitments"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    slot: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(64))


class Preference(Base):
    __tablename__ = "preferences"
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id"), primary_key=True)
    language: Mapped[str] = mapped_column(String(8), default="en")
    currency: Mapped[str] = mapped_column(String(8), default="USD")
    savings_goal_cents: Mapped[int] = mapped_column(Integer, default=50000)
    work_note: Mapped[str] = mapped_column(Text, default="")
    vehicle_note: Mapped[str] = mapped_column(Text, default="")
    remittance_note: Mapped[str] = mapped_column(Text, default="")
    career_note: Mapped[str] = mapped_column(Text, default="")


class FxRate(Base):
    __tablename__ = "fx_rates"
    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    base: Mapped[str] = mapped_column(String(8))
    quote: Mapped[str] = mapped_column(String(8))
    mid_rate: Mapped[str] = mapped_column(String(32))
    source: Mapped[str] = mapped_column(Text)
    effective_date: Mapped[str] = mapped_column(String(10))
    simulation: Mapped[bool] = mapped_column(Boolean, default=True)
