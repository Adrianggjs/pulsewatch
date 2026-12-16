import os
from dataclasses import dataclass


@dataclass(frozen=True)
class Settings:
    database_url: str
    cors_origins: list[str]
    scheduler_enabled: bool
    scheduler_tick_seconds: int
    degraded_threshold_ms: int


def get_settings() -> Settings:
    raw_origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5174,http://127.0.0.1:5174",
    )
    origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

    return Settings(
        database_url=os.getenv("DATABASE_URL", "sqlite:///./data/pulsewatch.db"),
        cors_origins=origins,
        scheduler_enabled=os.getenv("SCHEDULER_ENABLED", "true").lower() == "true",
        scheduler_tick_seconds=max(
            5, int(os.getenv("SCHEDULER_TICK_SECONDS", "30"))
        ),
        degraded_threshold_ms=int(os.getenv("DEGRADED_THRESHOLD_MS", "1500")),
    )
