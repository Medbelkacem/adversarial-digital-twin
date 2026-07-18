"""Application configuration via pydantic-settings.

All tunables are environment-overridable (12-factor). Sensible defaults keep the
service fully runnable with zero configuration for the jury demo.
"""
from __future__ import annotations

from functools import lru_cache
from typing import List

try:  # pydantic v2 style
    from pydantic_settings import BaseSettings, SettingsConfigDict
    _V2 = True
except Exception:  # pragma: no cover - fallback for pydantic v1
    from pydantic import BaseSettings  # type: ignore
    SettingsConfigDict = None  # type: ignore
    _V2 = False


class Settings(BaseSettings):
    # --- Service ---------------------------------------------------------- #
    app_name: str = "Adversarial Digital Twin API"
    version: str = "1.0.0"
    api_prefix: str = "/api/v1"
    debug: bool = True

    # --- CORS ------------------------------------------------------------- #
    # Comma-separated in the environment (e.g. "http://localhost:3000,https://app.example.com")
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,*"

    # --- Persistence (optional; app runs without a DB) -------------------- #
    database_url: str = "sqlite:///./adt.db"
    redis_url: str = "redis://localhost:6379/0"

    # --- Auth ------------------------------------------------------------- #
    jwt_secret: str = "change-me-in-production-adversarial-digital-twin"
    jwt_algorithm: str = "HS256"
    jwt_expiry_minutes: int = 60 * 24

    # --- ML / demo -------------------------------------------------------- #
    # Samples per class used to warm-train the fast demo classifier at startup.
    demo_samples_per_class: int = 60
    # Cap on the number of raw samples returned to the UI for plotting.
    plot_max_points: int = 2000
    model_dir: str = "./artifacts/models"

    if _V2:
        model_config = SettingsConfigDict(env_prefix="ADT_", env_file=".env", extra="ignore")
    else:  # pragma: no cover
        class Config:
            env_prefix = "ADT_"
            env_file = ".env"

    @property
    def cors_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
