import os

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
