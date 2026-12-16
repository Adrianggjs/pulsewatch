from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Incident, Monitor
from ..schemas import PublicStatusOut
from ..services.analytics import compute_overall_status
from ..services.monitor_service import serialize_incident, serialize_monitor_summary

router = APIRouter(prefix="/api", tags=["status"])


@router.get("/status", response_model=PublicStatusOut)
def get_public_status(db: Session = Depends(get_db)):
    monitors = db.scalars(
        select(Monitor).where(Monitor.is_public.is_(True)).order_by(Monitor.id.asc())
    ).all()
    summaries = [serialize_monitor_summary(m) for m in monitors]

    open_incidents = db.scalars(
        select(Incident)
        .where(Incident.status == "OPEN")
        .order_by(Incident.started_at.desc())
    ).all()

    recent_resolved = db.scalars(
        select(Incident)
        .where(Incident.status == "RESOLVED")
        .order_by(Incident.resolved_at.desc())
        .limit(10)
    ).all()

    overall_status = compute_overall_status(
        [m.current_status for m in monitors if m.is_active],
        [inc.severity for inc in open_incidents],
    )

    overall_uptime = (
        round(sum(s.uptime_percent for s in summaries) / len(summaries), 2)
        if summaries
        else 100.0
    )
    latencies = [s.avg_latency_ms for s in summaries if s.avg_latency_ms > 0]
    avg_latency = round(sum(latencies) / len(latencies)) if latencies else 0

    return PublicStatusOut(
        overall_status=overall_status,  # type: ignore[arg-type]
        overall_uptime_percent=overall_uptime,
        avg_latency_ms=avg_latency,
        monitors=summaries,
        open_incidents=[serialize_incident(i) for i in open_incidents],
        recent_resolved_incidents=[serialize_incident(i) for i in recent_resolved],
        generated_at=datetime.now(timezone.utc),
    )
