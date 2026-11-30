"""Measure in-process model latency and live HTTP scoring latency."""

from __future__ import annotations

import json
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

import httpx
import numpy as np

from shared.features import MODEL_FEATURES


def model_only() -> dict:
    from app.services.inference import score_fraud

    features = {name: 0.2 for name in MODEL_FEATURES}
    features["tx_count_1h"] = 2
    score_fraud(features)
    samples = []
    for _ in range(200):
        started = time.perf_counter()
        score_fraud(features)
        samples.append((time.perf_counter() - started) * 1000)
    arr = np.asarray(samples)
    return {"p50_ms": float(np.quantile(arr, 0.5)), "p95_ms": float(np.quantile(arr, 0.95)), "p99_ms": float(np.quantile(arr, 0.99))}


def http_batch(base: str) -> dict:
    with httpx.Client(base_url=base, timeout=120) as client:
        worker = client.post("/api/v1/demo/session", json={"persona": "worker"}).json()["access_token"]
        analyst = client.post("/api/v1/demo/session", json={"persona": "analyst"}).json()["access_token"]
        user_id = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {worker}"}).json()["id"]
        headers = {"Authorization": f"Bearer {analyst}"}
        results = {}
        stamp = int(time.time())
        for size in (1, 10, 50, 100):
            events = []
            start_at = datetime(2026, 11, 1, tzinfo=timezone.utc)
            for index in range(size):
                events.append(
                    {
                        "idempotency_key": f"bench-{stamp}-{size}-{index}",
                        "source": "benchmark",
                        "user_id": user_id,
                        "event_type": "gig_payout",
                        "channel": "gig_payout",
                        "amount_cents": 5000 + index,
                        "currency": "USD",
                        "occurred_at": (start_at + timedelta(hours=index)).isoformat(),
                        "status": "posted",
                        "device_id": "dev-amina",
                        "beneficiary_id": "ben-family",
                        "geo_bucket": 0,
                        "account_reference": "bench-account-1001",
                    }
                )
            started = time.perf_counter()
            response = client.post("/api/v1/risk/score/batch", headers=headers, json={"events": events})
            elapsed = time.perf_counter() - started
            response.raise_for_status()
            body = response.json()
            results[str(size)] = {
                "wall_ms": elapsed * 1000,
                "per_event_ms": elapsed * 1000 / size,
                "failures": sum(1 for item in body["results"] if "risk_score" not in item),
            }
        single = []
        for index in range(30):
            payload = events_one(user_id, stamp, index)
            started = time.perf_counter()
            response = client.post("/api/v1/risk/score", headers=headers, json=payload)
            single.append((time.perf_counter() - started) * 1000)
            response.raise_for_status()
        arr = np.asarray(single)
        results["single_http"] = {"p50_ms": float(np.quantile(arr, 0.5)), "p95_ms": float(np.quantile(arr, 0.95)), "p99_ms": float(np.quantile(arr, 0.99)), "failures": 0}
        return results


def events_one(user_id: str, stamp: int, index: int) -> dict:
    return {
        "idempotency_key": f"bench-one-{stamp}-{index}",
        "source": "benchmark",
        "user_id": user_id,
        "event_type": "expense_payment",
        "channel": "expense_payment",
        "amount_cents": 2200,
        "currency": "USD",
        "occurred_at": (datetime(2026, 10, 1, tzinfo=timezone.utc) + timedelta(minutes=index)).isoformat(),
        "status": "posted",
        "device_id": "dev-amina",
        "beneficiary_id": "store",
        "geo_bucket": 0,
        "account_reference": "bench-account-1001",
    }


if __name__ == "__main__":
    import os
    os.environ.setdefault("DATABASE_URL", "sqlite:////tmp/unused-bench.db")
    report = {"model_only_with_shap": model_only(), "http": http_batch("http://127.0.0.1:8000")}
    Path("docs").mkdir(exist_ok=True)
    print(json.dumps(report, indent=2))
    Path("/tmp/latency.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
