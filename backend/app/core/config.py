from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(REPO_ROOT / ".env"), extra="ignore")

    app_name: str = "GigPulse AI"
    env: str = "local"
    database_url: str = f"sqlite:///{REPO_ROOT / 'gigpulse.db'}"
    jwt_secret: str = "local-demo-only-change-me"
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 30
    refresh_token_days: int = 7
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    artifact_dir: str = str(REPO_ROOT / "ml" / "artifacts")
    seed_on_start: bool = True
    rate_limit_per_minute: int = 240

    @property
    def cors_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
