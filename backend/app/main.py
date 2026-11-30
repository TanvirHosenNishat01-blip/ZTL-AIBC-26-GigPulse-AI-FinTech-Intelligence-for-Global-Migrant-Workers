import hashlib
import json
import sys
from contextlib import asynccontextmanager
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.api.v2 import router as v2_router
from app.core.config import get_settings
from app.core.database import get_engine, get_session_factory
from app.models.entities import Base, ModelVersion
from app.seed import ensure_demo_events, seed


def register_models(db) -> None:
    folder = Path(get_settings().artifact_dir)
    specs = {
        "fraud": ("fraud_bundle.joblib", "fraud_metrics.json"),
        "income": ("income_bundle.joblib", "income_metrics.json"),
    }
    for task, (artifact, metrics_name) in specs.items():
        path = folder / artifact
        if not path.exists():
            continue
        if db.query(ModelVersion).filter(ModelVersion.task == task, ModelVersion.status == "champion").first():
            continue
        metrics = json.loads((folder / metrics_name).read_text(encoding="utf-8")) if (folder / metrics_name).exists() else {}
        import joblib

        schema = list(joblib.load(path).get("feature_columns") or [])
        db.add(
            ModelVersion(
                task=task,
                algorithm=str(metrics.get("champion") or "unknown"),
                status="champion",
                artifact_path=str(path),
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(),
                metrics=metrics,
                feature_schema=schema,
            )
        )


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(get_engine())
    db = get_session_factory()()
    try:
        seed(db)
        ensure_demo_events(db)
        register_models(db)
        db.commit()
    finally:
        db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="GigPulse AI", version="0.1.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def request_id(request: Request, call_next):
        request.state.request_id = request.headers.get("x-request-id", str(uuid4()))
        response = await call_next(request)
        response.headers["X-Request-ID"] = request.state.request_id
        return response

    app.include_router(router)
    app.include_router(v2_router)
    return app


app = create_app()
