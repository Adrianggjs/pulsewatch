from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Incident, Monitor
from ..schemas import IncidentCreate, IncidentOut, IncidentUpdate
from ..services.monitor_service import serialize_incident

router = APIRouter(prefix="/api/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentOut])
def list_incidents(status: str | None = None, db: Session = Depends(get_db)):
    stmt = select(Incident).order_by(Incident.started_at.desc())
    if status in ("OPEN", "RESOLVED"):
        stmt = stmt.where(Incident.status == status)
    incidents = db.scalars(stmt).all()
    return [serialize_incident(inc) for inc in incidents]


@router.post("", response_model=IncidentOut, status_code=201)
def create_incident(payload: IncidentCreate, db: Session = Depends(get_db)):
    if payload.monitor_id is not None:
        monitor = db.get(Monitor, payload.monitor_id)
        if not monitor:
            raise HTTPException(status_code=404, detail="Monitor asociado no encontrado.")

    incident = Incident(
        monitor_id=payload.monitor_id,
        title=payload.title.strip(),
        description=payload.description.strip(),
        severity=payload.severity,
        status="OPEN",
        started_at=datetime.now(timezone.utc),
    )
    db.add(incident)
    db.commit()
    db.refresh(incident)
    return serialize_incident(incident)


@router.patch("/{incident_id}", response_model=IncidentOut)
def update_incident(
    incident_id: int, payload: IncidentUpdate, db: Session = Depends(get_db)
):
    incident = db.get(Incident, incident_id)
    if not incident:
        raise HTTPException(status_code=404, detail="Incidente no encontrado.")

    if payload.description is not None:
        incident.description = payload.description.strip()

    if payload.status == "RESOLVED":
        incident.status = "RESOLVED"
        if incident.resolved_at is None:
            incident.resolved_at = datetime.now(timezone.utc)
    elif payload.status == "OPEN":
        incident.status = "OPEN"
        incident.resolved_at = None

    db.commit()
    db.refresh(incident)
    return serialize_incident(incident)
