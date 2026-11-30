import random
from datetime import datetime, timedelta, timezone
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.entities import (
    FinancialEvent,
    PolicyVersion,
    CareerPlan,
    Commitment,
    Earning,
    Expense,
    FxRate,
    KnowledgeDocument,
    KycProfile,
    PlatformAccount,
    TaxParameter,
    TaxProfile,
    User,
    WatchlistEntry,
    WorkerProfile,
)
from app.services.inference import ModelNotReady, fraud_bundle
from app.services.risk import ingest_event, save_rule
from shared.default_rules import DEFAULT_RULES

PASSWORDS = {
    "worker": "WorkerDemo#2026",
    "worker_private": "RahulDemo#2026",
    "coach": "CoachDemo#2026",
    "analyst": "AnalystDemo#2026",
    "admin": "AdminDemo#2026",
}
EMAILS = {
    "worker": "amina.rahman@demo.gigpulse.test",
    "worker_private": "rahul.sen@demo.gigpulse.test",
    "coach": "karim.hassan@demo.gigpulse.test",
    "analyst": "nusrat.analyst@demo.gigpulse.test",
    "admin": "platform.admin@demo.gigpulse.test",
}


def seed(db: Session) -> None:
    if db.query(User).count():
        return
    users = {}
    specs = [
        ("worker", "worker", "Amina Rahman", True),
        ("worker_private", "worker", "Rahul Sen", False),
        ("coach", "coach", "Karim Hassan", False),
        ("analyst", "analyst", "Nusrat Chowdhury", False),
        ("admin", "admin", "Platform Admin", False),
    ]
    opened = datetime(2026, 8, 1, tzinfo=timezone.utc)
    for key, role, name, consent in specs:
        user = User(email=EMAILS[key], password_hash=hash_password(PASSWORDS[key]), role=role, full_name=name, is_demo=True)
        db.add(user)
        db.flush()
        users[key] = user
        if role == "worker":
            db.add(WorkerProfile(user_id=user.id, jurisdiction="US-CA" if key == "worker" else "BD", coach_consent=consent, account_opened_at=opened))
            db.add(TaxProfile(user_id=user.id, jurisdiction="US-CA" if key == "worker" else "BD", tax_year=2026, method="mileage", federal_income_reserve_rate="0.12", state_income_reserve_rate="0.05" if key == "worker" else "0"))
            db.add(KycProfile(user_id=user.id, legal_name=name, birth_year=1994 if key == "worker" else None, city="Oakland" if key == "worker" else "Dhaka", country="US" if key == "worker" else "BD", review_status="synthetic_verified" if key == "worker" else "not_submitted"))
            db.add(CareerPlan(user_id=user.id, pathway="software_qa", weekly_study_hours=4, notes={"assumption": True}))
    for platform in ("uber", "lyft", "doordash"):
        db.add(PlatformAccount(user_id=users["worker"].id, platform=platform, masked_reference=f"****{platform[:4]}"))
    _tax_params(db)
    _knowledge(db)
    db.add(FxRate(base="USD", quote="BDT", mid_rate="120.50", source="Simulation only. Not a live market rate and not a Bangladesh Bank published rate.", effective_date="2026-11-30", simulation=True))
    for name in ("Samira Q. Demo", "Northwind Shadow LLC"):
        db.add(WatchlistEntry(name=name))
    db.add(PolicyVersion(name="experiment-1", weights={"ml": 0.5, "anomaly": 0.2, "rule": 0.3}, cuts={"moderate": 30, "high": 60, "critical": 80}, active=True))
    for rule in DEFAULT_RULES:
        save_rule(db, users["admin"].id, None, {**rule, "active": True})
    _earnings(db, users["worker"].id)
    db.add(Expense(user_id=users["worker"].id, category="phone", amount_cents=4500, occurred_on="2026-10-02", business_use=True, note="Demo phone plan portion", verified=True, parse_status="manual"))
    db.add(Expense(user_id=users["worker"].id, category="personal_meal", amount_cents=1800, occurred_on="2026-10-03", business_use=False, note="Personal meal, not a business expense", verified=True, parse_status="manual"))
    db.add(Commitment(user_id=users["worker"].id, day=4, slot=5, label="family"))
    db.add(Commitment(user_id=users["worker"].id, day=1, slot=0, label="study"))
    db.flush()
    ensure_demo_events(db)


def ensure_demo_events(db: Session) -> None:
    worker = db.query(User).filter(User.email == EMAILS["worker"]).one_or_none()
    admin = db.query(User).filter(User.email == EMAILS["admin"]).one_or_none()
    if worker is None or admin is None:
        return
    if db.query(FinancialEvent).filter(FinancialEvent.user_id == worker.id).count():
        return
    try:
        fraud_bundle()
    except ModelNotReady:
        return
    policy = db.query(PolicyVersion).filter(PolicyVersion.active.is_(True), PolicyVersion.name == "experiment-1").one_or_none()
    if policy is not None:
        tuned = fraud_bundle().get("hybrid_weights")
        if tuned:
            policy.weights = {key: float(tuned[key]) for key in ("ml", "anomaly", "rule")}
            policy.name = "trained-hybrid"
    _scripted_events(db, worker.id, admin.id)


def _tax_params(db: Session) -> None:
    rows = [
        ("business_mileage_cents_per_mile", "76", "2026-07-01", "IRS standard mileage rate for business use, 2026-07-01 through 2026-12-31, 76 cents/mile, notice IR-2026-29 as published on the IRS standard mileage rates page.", "https://www.irs.gov/tax-professionals/standard-mileage-rates", False),
        ("se_rate", "0.153", "2026-01-01", "IRS self-employment tax rate 15.3% (12.4% Social Security and 2.9% Medicare).", "https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes", False),
        ("se_social_security_rate", "0.124", "2026-01-01", "Social Security portion of SE tax, 12.4%, from the same IRS page.", "https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes", False),
        ("se_medicare_rate", "0.029", "2026-01-01", "Medicare portion of SE tax, 2.9%, from the same IRS page.", "https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes", False),
        ("social_security_wage_base_cents", "18450000", "2026-01-01", "2026 Social Security wage base $184,500 as stated on the IRS SE tax page. This demo assumes no other wages.", "https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes", False),
        ("net_earnings_factor", "0.9235", "2026-01-01", "Derived as 1 - (0.153 / 2) from the published 15.3% rate. Confirm the current Schedule SE instructions before any real filing. This is an educational factor, not a filed form.", "https://www.irs.gov/forms-pubs/about-schedule-se-form-1040", True),
        ("federal_income_reserve_rate", "0.12", "2026-01-01", "Flat 12% federal income-tax reserve. Demo assumption, not an IRS bracket.", "", True),
        ("state_income_reserve_rate_us_ca", "0.05", "2026-01-01", "Flat 5% California-style reserve. Demo assumption, not Franchise Tax Board guidance.", "", True),
    ]
    for name, value, effective, note, url, assumption in rows:
        db.add(TaxParameter(jurisdiction="US-CA", tax_year=2026, name=name, value=value, source_url=url, source_note=note, effective_date=effective, retrieved_on="2026-11-30", is_assumption=assumption))


def _knowledge(db: Session) -> None:
    docs = [
        ("Gig economy tax center", "https://www.irs.gov/businesses/gig-economy-tax-center", "US", "2026-07-09", "The IRS gig economy tax center says gig income is taxable even when it is part-time, not reported on an information return, or paid in cash, property, goods, or virtual currency. Page reviewed 09-Jul-2026."),
        ("Self-employment tax", "https://www.irs.gov/businesses/small-businesses-self-employed/self-employment-tax-social-security-and-medicare-taxes", "US", "2026", "The IRS states the self-employment tax rate is 15.3%: 12.4% for Social Security and 2.9% for Medicare. For 2026, the Social Security portion applies to the first $184,500 of combined wages, tips, and net earnings."),
        ("Standard mileage rates", "https://www.irs.gov/tax-professionals/standard-mileage-rates", "US", "2026-07-01", "The IRS lists the 2026 business standard mileage rate as 72.5 cents per mile from January 1 through June 30 and 76 cents per mile from July 1 through December 31."),
        ("Schedule C", "https://www.irs.gov/forms-pubs/about-schedule-c-form-1040", "US", "", "Schedule C (Form 1040) is the IRS form used to report profit or loss from a business. This demo does not prepare the form."),
        ("Consumer finance tools", "https://www.consumerfinance.gov/", "US", "", "The Consumer Financial Protection Bureau publishes consumer finance education. This demo does not submit complaints or move money."),
        ("Bangladesh Bank", "https://www.bb.org.bd/", "BD", "", "Bangladesh Bank is the official monetary authority site. This demo does not use a live exchange rate or incentive from that site."),
    ]
    for title, url, jurisdiction, published, excerpt in docs:
        db.add(KnowledgeDocument(title=title, url=url, jurisdiction=jurisdiction, published_on=published, retrieved_on="2026-11-30", excerpt=excerpt))


def _earnings(db: Session, user_id: str) -> None:
    rng = random.Random(7)
    start = datetime(2026, 9, 1, tzinfo=timezone.utc)
    platforms = ["uber", "lyft", "doordash", "instacart", "amazon_flex"]
    first = None
    for day in range(56):
        if rng.random() < 0.22:
            continue
        platform = rng.choice(platforms)
        begin = start + timedelta(days=day, hours=rng.choice([8, 11, 17]))
        hours = rng.choice([3, 4, 5])
        end = begin + timedelta(hours=hours)
        gross = rng.randint(48, 130) * 100
        row = Earning(
            user_id=user_id,
            platform=platform,
            started_at=begin,
            ended_at=end,
            gross_cents=gross,
            tips_cents=rng.randint(0, 18) * 100,
            bonuses_cents=500 if rng.random() < 0.08 else 0,
            platform_fee_cents=int(gross * 0.18),
            fuel_cents=rng.randint(6, 16) * 100,
            maintenance_cents=200,
            depreciation_cents=350,
            tolls_cents=150 if rng.random() < 0.3 else 0,
            instant_fee_cents=150 if rng.random() < 0.15 else 0,
            online_minutes=hours * 60,
            active_minutes=int(hours * 60 * 0.75),
            waiting_minutes=int(hours * 60 * 0.15),
            business_miles=round(rng.uniform(18, 70), 1),
            payout_status="paid",
            payout_reference=f"pay-{day}-{platform}",
            zone=rng.choice(["downtown", "airport", "suburb"]),
            source="seed",
        )
        db.add(row)
        if first is None:
            first = row
    overlap_day = start + timedelta(days=10)
    db.add(Earning(user_id=user_id, platform="uber", started_at=overlap_day.replace(hour=10), ended_at=overlap_day.replace(hour=14), gross_cents=6400, tips_cents=800, platform_fee_cents=1100, fuel_cents=900, maintenance_cents=200, depreciation_cents=350, business_miles=32, payout_status="paid", payout_reference="overlap-uber", zone="downtown", source="seed", online_minutes=240, active_minutes=180, waiting_minutes=30))
    db.add(Earning(user_id=user_id, platform="lyft", started_at=overlap_day.replace(hour=12), ended_at=overlap_day.replace(hour=15), gross_cents=4100, tips_cents=400, platform_fee_cents=700, fuel_cents=600, maintenance_cents=150, depreciation_cents=250, business_miles=21, payout_status="paid", payout_reference="overlap-lyft", zone="downtown", source="seed", online_minutes=180, active_minutes=120, waiting_minutes=20))
    if first:
        db.add(Earning(user_id=user_id, platform=first.platform, started_at=first.started_at, ended_at=first.ended_at, gross_cents=first.gross_cents, tips_cents=first.tips_cents, bonuses_cents=first.bonuses_cents, platform_fee_cents=first.platform_fee_cents, fuel_cents=first.fuel_cents, maintenance_cents=first.maintenance_cents, depreciation_cents=first.depreciation_cents, payout_status="paid", payout_reference=first.payout_reference, zone=first.zone, source="seed", business_miles=first.business_miles, online_minutes=first.online_minutes, active_minutes=first.active_minutes, waiting_minutes=first.waiting_minutes))
    db.add(Earning(user_id=user_id, platform="doordash", started_at=start + timedelta(days=20, hours=18), ended_at=start + timedelta(days=20, hours=21), gross_cents=0, payout_status="missing", payout_reference="missing-dd-20", zone="suburb", source="seed", online_minutes=180, active_minutes=100, waiting_minutes=40, business_miles=14))


def _scripted_events(db: Session, user_id: str, actor_id: str) -> None:
    base = datetime(2026, 11, 20, 15, 0, tzinfo=timezone.utc)
    device = "dev-amina"
    beneficiary = "ben-family"
    events = [
        ("normal-payout", "gig_payout", "gig_payout", 7200, base, device, beneficiary, 0, "posted"),
        ("fast-expense-1", "expense_payment", "expense_payment", 900, base + timedelta(days=1, hours=2), device, "store", 0, "posted"),
        ("fast-expense-2", "expense_payment", "expense_payment", 900, base + timedelta(days=1, hours=2, seconds=70), device, "store", 0, "posted"),
        ("family-remit", "remittance", "remittance", 20000, base + timedelta(days=3), device, beneficiary, 0, "posted"),
    ]
    burst = base + timedelta(days=5, hours=1)
    for index in range(5):
        events.append((f"burst-{index}", "bank_transfer", "bank_transfer", 15000 + index * 400, burst + timedelta(minutes=6 * index), "dev-unknown", "ben-new", 2, "posted"))
    for key, event_type, channel, amount, when, dev, ben, geo, status in events:
        ingest_event(
            db,
            actor_id,
            user_id,
            {
                "idempotency_key": key,
                "source": "seed",
                "event_type": event_type,
                "channel": channel,
                "amount_cents": amount,
                "currency": "USD",
                "occurred_at": when,
                "status": status,
                "device_id": dev,
                "beneficiary_id": ben,
                "geo_bucket": geo,
                "account_reference": "acct-demo-4421",
            },
        )
