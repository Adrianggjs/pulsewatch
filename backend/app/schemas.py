from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _validate_http_url(value: str) -> str:
    clean = value.strip()
    if not (clean.startswith("http://") or clean.startswith("https://")):
        raise ValueError("La URL debe iniciar con http:// o https://")
    return clean


class MonitorCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    url: str = Field(min_length=8, max_length=500)
    method: Literal["GET", "HEAD"] = "GET"
    interval_seconds: int = Field(default=60, ge=15, le=3600)
    timeout_seconds: int = Field(default=8, ge=1, le=30)
    expected_status: int = Field(default=200, ge=100, le=599)
    degraded_ms: int = Field(default=1500, ge=100, le=30000)
    is_public: bool = True

    @field_validator("url")
    @classmethod
    def check_url(cls, v: str) -> str:
        return _validate_http_url(v)


class MonitorUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=120)
    url: str | None = Field(default=None, min_length=8, max_length=500)
    method: Literal["GET", "HEAD"] | None = None
    interval_seconds: int | None = Field(default=None, ge=15, le=3600)
    timeout_seconds: int | None = Field(default=None, ge=1, le=30)
    expected_status: int | None = Field(default=None, ge=100, le=599)
    degraded_ms: int | None = Field(default=None, ge=100, le=30000)
    is_active: bool | None = None
    is_public: bool | None = None

    @field_validator("url")
    @classmethod
    def check_url(cls, v: str | None) -> str | None:
        return _validate_http_url(v) if v is not None else None


class CheckResultOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monitor_id: int
    status: str
    status_code: int | None
    latency_ms: int
    error_message: str | None
    checked_at: datetime


class MonitorSummaryOut(BaseModel):
    id: int
    name: str
    url: str
    method: str
    interval_seconds: int
    timeout_seconds: int
    expected_status: int
    degraded_ms: int
    is_active: bool
    is_public: bool
    current_status: str
    last_checked_at: datetime | None
    created_at: datetime
    uptime_percent: float
    avg_latency_ms: int
    p95_latency_ms: int
    recent_checks: list[CheckResultOut]


class IncidentCreate(BaseModel):
    monitor_id: int | None = None
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(default="", max_length=2000)
    severity: Literal["CRITICAL", "DEGRADED", "MAINTENANCE"] = "MAINTENANCE"


class IncidentUpdate(BaseModel):
    status: Literal["OPEN", "RESOLVED"] | None = None
    description: str | None = Field(default=None, max_length=2000)


class IncidentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    monitor_id: int | None
    monitor_name: str | None = None
    title: str
    description: str
    severity: str
    status: str
    started_at: datetime
    resolved_at: datetime | None


class MonitorDetailOut(MonitorSummaryOut):
    incidents: list[IncidentOut]


class WebhookCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    url: str = Field(min_length=8, max_length=500)
    active: bool = True

    @field_validator("url")
    @classmethod
    def check_url(cls, v: str) -> str:
        return _validate_http_url(v)


class WebhookUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    url: str | None = Field(default=None, min_length=8, max_length=500)
    active: bool | None = None


class WebhookOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    url: str
    active: bool
    created_at: datetime


class PublicStatusOut(BaseModel):
    overall_status: Literal["OPERATIONAL", "DEGRADED", "MAJOR_OUTAGE"]
    overall_uptime_percent: float
    avg_latency_ms: int
    monitors: list[MonitorSummaryOut]
    open_incidents: list[IncidentOut]
    recent_resolved_incidents: list[IncidentOut]
    generated_at: datetime
