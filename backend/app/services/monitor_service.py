from datetime import datetime, timezone
from typing import Awaitable, Callable

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import CheckResult, Incident, Monitor
from ..schemas import CheckResultOut, IncidentOut, MonitorSummaryOut
from .analytics import compute_latency_stats, compute_uptime_percent
from .probe import ProbeOutcome, dispatch_webhooks, probe_http

ProbeFn = Callable[..., Awaitable[ProbeOutcome]]


def serialize_monitor_summary(monitor: Monitor, recent_limit: int = 24) -> MonitorSummaryOut:
    checks_desc = list(monitor.checks[:recent_limit])
    checks_chronological = list(reversed(checks_desc))
    uptime = compute_uptime_percent(monitor.checks[:100])
    avg_ms, p95_ms = compute_latency_stats(monitor.checks[:100])

    return MonitorSummaryOut(
        id=monitor.id,
        name=monitor.name,
        url=monitor.url,
        method=monitor.method,
        interval_seconds=monitor.interval_seconds,
        timeout_seconds=monitor.timeout_seconds,
        expected_status=monitor.expected_status,
        degraded_ms=monitor.degraded_ms,
        is_active=monitor.is_active,
        is_public=monitor.is_public,
        current_status=monitor.current_status,
        last_checked_at=monitor.last_checked_at,
        created_at=monitor.created_at,
        uptime_percent=uptime,
        avg_latency_ms=avg_ms,
        p95_latency_ms=p95_ms,
        recent_checks=[CheckResultOut.model_validate(c) for c in checks_chronological],
    )


def serialize_incident(incident: Incident) -> IncidentOut:
    return IncidentOut(
        id=incident.id,
        monitor_id=incident.monitor_id,
        monitor_name=incident.monitor.name if incident.monitor else None,
        title=incident.title,
        description=incident.description,
        severity=incident.severity,
        status=incident.status,
        started_at=incident.started_at,
        resolved_at=incident.resolved_at,
    )


async def execute_monitor_check(
    db: Session,
    monitor: Monitor,
    probe_fn: ProbeFn = probe_http,
) -> CheckResult:
    outcome = await probe_fn(
        url=monitor.url,
        method=monitor.method,
        timeout_seconds=monitor.timeout_seconds,
        expected_status=monitor.expected_status,
        degraded_ms=monitor.degraded_ms,
    )

    now = datetime.now(timezone.utc)
    check = CheckResult(
        monitor_id=monitor.id,
        status=outcome.status,
        status_code=outcome.status_code,
        latency_ms=outcome.latency_ms,
        error_message=outcome.error_message,
        checked_at=now,
    )
    db.add(check)

    monitor.current_status = outcome.status
    monitor.last_checked_at = now

    open_incident = db.scalar(
        select(Incident).where(
            Incident.monitor_id == monitor.id,
            Incident.status == "OPEN",
        )
    )

    if outcome.status == "DOWN" and open_incident is None:
        incident = Incident(
            monitor_id=monitor.id,
            title=f"Interrupción detectada en {monitor.name}",
            description=outcome.error_message or "El endpoint no respondió como se esperaba.",
            severity="CRITICAL",
            status="OPEN",
            started_at=now,
        )
        db.add(incident)
        db.commit()
        db.refresh(check)
        await dispatch_webhooks(
            db,
            "monitor.down",
            {
                "monitor": monitor.name,
                "url": monitor.url,
                "error": outcome.error_message,
                "timestamp": now.isoformat(),
            },
        )
        return check

    if outcome.status in ("UP", "DEGRADED") and open_incident is not None:
        open_incident.status = "RESOLVED"
        open_incident.resolved_at = now
        db.commit()
        db.refresh(check)
        await dispatch_webhooks(
            db,
            "monitor.recovered",
            {
                "monitor": monitor.name,
                "url": monitor.url,
                "latency_ms": outcome.latency_ms,
                "timestamp": now.isoformat(),
            },
        )
        return check

    db.commit()
    db.refresh(check)
    return check
