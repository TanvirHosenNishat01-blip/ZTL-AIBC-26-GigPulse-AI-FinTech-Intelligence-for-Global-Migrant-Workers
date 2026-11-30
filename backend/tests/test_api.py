import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient


@pytest.fixture(scope="module")
def client(tmp_path_factory):
    database = tmp_path_factory.mktemp("gigpulse") / "test.db"
    os.environ["DATABASE_URL"] = f"sqlite:///{database}"
    os.environ["JWT_SECRET"] = "test-secret"
    os.environ["SEED_ON_START"] = "true"
    from app.core.config import get_settings
    from app.core.database import reset_engine
    from app.services.inference import clear_model_cache

    get_settings.cache_clear()
    reset_engine()
    clear_model_cache()
    from app.main import create_app

    with TestClient(create_app()) as test_client:
        yield test_client


def _auth(client, persona):
    response = client.post("/api/v1/demo/session", json={"persona": persona})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def test_login_and_worker_cannot_manage_rules(client):
    denied = client.post("/api/v1/auth/login", json={"email": "amina.rahman@demo.gigpulse.test", "password": "wrong"})
    assert denied.status_code == 401
    allowed = client.post("/api/v1/auth/login", json={"email": "amina.rahman@demo.gigpulse.test", "password": "WorkerDemo#2026"})
    assert allowed.status_code == 200
    worker = _auth(client, "worker")
    assert client.get("/api/v1/rules", headers=worker).status_code == 403


def test_cross_account_statement_is_blocked(client):
    worker = _auth(client, "worker")
    private = client.post("/api/v1/demo/session", json={"persona": "worker_private"}).json()
    me = client.get("/api/v1/auth/me", headers=worker).json()
    other = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {private['access_token']}"}).json()
    assert me["id"] != other["id"]
    blocked = client.get("/api/v1/earnings/statement", headers=worker, params={"user_id": other["id"]})
    assert blocked.status_code == 403


def test_idempotent_event_and_score_bounds(client):
    analyst = _auth(client, "analyst")
    worker = client.get("/api/v1/auth/me", headers=_auth(client, "worker")).json()
    payload = {
        "idempotency_key": "api-test-1",
        "source": "pytest",
        "event_type": "gig_payout",
        "channel": "gig_payout",
        "amount_cents": 6400,
        "currency": "USD",
        "occurred_at": datetime(2026, 11, 28, 16, tzinfo=timezone.utc).isoformat(),
        "status": "posted",
        "device_id": "dev-amina",
        "beneficiary_id": "ben-family",
        "geo_bucket": 0,
        "account_reference": "998877665544",
        "user_id": worker["id"],
    }
    first = client.post("/api/v1/transactions", headers=analyst, json=payload)
    second = client.post("/api/v1/transactions", headers=analyst, json=payload)
    assert first.status_code == 200, first.text
    assert second.status_code == 200
    assert first.json()["event_id"] == second.json()["event_id"]
    assert first.json()["masked_account"] == "****5544"
    assert 0 <= first.json()["risk_score"] <= 100
    assert first.json()["synthetic"] is True
    conflict = dict(payload, amount_cents=9999)
    assert client.post("/api/v1/transactions", headers=analyst, json=conflict).status_code == 409


def test_case_decision_and_audit_tamper(client):
    analyst = _auth(client, "analyst")
    alerts = client.get("/api/v1/alerts", headers=analyst).json()["items"]
    assert alerts
    opened = client.post("/api/v1/cases", headers=analyst, json={"alert_id": alerts[0]["id"], "title": "Review synthetic burst"})
    assert opened.status_code == 200, opened.text
    case_id = opened.json()["id"]
    moved = client.patch(f"/api/v1/cases/{case_id}", headers=analyst, json={"status": "under_review", "decision": "Looking at the synthetic burst."})
    assert moved.status_code == 200
    missing = client.patch(f"/api/v1/cases/{case_id}", headers=analyst, json={"status": "false_positive", "decision": " "})
    assert missing.status_code == 422
    reviewed = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=analyst,
        json={"status": "false_positive", "decision": "Legitimate multi-app cashout in the demo timeline."},
    )
    assert reviewed.status_code == 200, reviewed.text
    assert reviewed.json()["used_as_ground_truth"] is False
    done = client.patch(f"/api/v1/cases/{case_id}", headers=analyst, json={"status": "closed", "decision": "Closed after review."})
    assert done.status_code == 200
    verify = client.get("/api/v1/audit/verify", headers=analyst)
    assert verify.json()["ok"] is True
    from app.core.database import get_session_factory
    from app.models.entities import AuditEvent

    db = get_session_factory()()
    row = db.query(AuditEvent).first()
    row.payload = {"tampered": True}
    db.commit()
    db.close()
    again = client.get("/api/v1/audit/verify", headers=analyst)
    assert again.json()["ok"] is False


def test_coach_cannot_see_private_worker(client):
    coach = _auth(client, "coach")
    private = client.get("/api/v1/auth/me", headers=_auth(client, "worker_private")).json()
    response = client.get("/api/v1/dashboard/worker", headers=coach, params={"user_id": private["id"]})
    assert response.status_code == 403
