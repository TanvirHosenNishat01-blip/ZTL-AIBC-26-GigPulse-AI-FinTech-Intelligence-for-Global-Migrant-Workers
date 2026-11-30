def test_preference_migration_creates_table(tmp_path):
    from alembic import command
    from alembic.config import Config
    from sqlalchemy import create_engine, inspect

    url = f"sqlite:///{tmp_path / 'migrate.db'}"
    engine = create_engine(url)
    from app.models.entities import User

    User.__table__.create(engine)
    config = Config("backend/alembic.ini")
    config.set_main_option("sqlalchemy.url", url)
    command.upgrade(config, "head")
    assert "preferences" in inspect(engine).get_table_names()


def test_worker_copilot_uses_statement(client):
    worker = client.post("/api/v1/demo/session", json={"persona": "worker"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {worker}"}
    denied = client.get("/api/v1/risk/overview", headers=headers)
    assert denied.status_code == 403
    answer = client.post("/api/v1/copilot/chat", headers=headers, json={"message": "How much did I actually earn?"})
    assert answer.status_code == 200, answer.text
    assert "True net income" in answer.json()["answer"]
    assert answer.json()["llm"] == "not_used"
    replay = client.post("/api/v1/demo/replay", headers=headers, json={"scenario": "normal_payout"})
    assert replay.status_code == 200, replay.text
    assert replay.json()["synthetic"] is True
    assert replay.json()["events"][0]["synthetic"] is True


def test_preferences_round_trip(client):
    worker = client.post("/api/v1/demo/session", json={"persona": "worker"}).json()["access_token"]
    headers = {"Authorization": f"Bearer {worker}"}
    saved = client.put("/api/v1/preferences", headers=headers, json={"savings_goal_cents": 80000, "work_note": "Evenings"})
    assert saved.status_code == 200
    assert saved.json()["savings_goal_cents"] == 80000
    assert client.post("/api/v1/preferences/reset", headers=headers).json()["savings_goal_cents"] == 50000
