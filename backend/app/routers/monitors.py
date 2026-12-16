from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Monitor
from ..schemas import (
    CheckResultOut,
    MonitorCreate,
    MonitorDetailOut,
    MonitorSummaryOut,
    MonitorUpdate,
)
from ..services.monitor_service import (
    execute_monitor_check,
    serialize_incident,
    serialize_monitor_summary,
)

router = APIRouter(prefix="/api/monitors", tags=["monitors"])


@router.get("", response_model=list[MonitorSummaryOut])
def list_monitors(db: Session = Depends(get_db)):
    monitors = db.scalars(select(Monitor).order_by(Monitor.created_at.desc())).all()
    return [serialize_monitor_summary(m) for m in monitors]


@router.post("", response_model=MonitorSummaryOut, status_code=201)
def create_monitor(payload: MonitorCreate, db: Session = Depends(get_db)):
    monitor = Monitor(
        name=payload.name.strip(),
        url=payload.url,
        method=payload.method,
        interval_seconds=payload.interval_seconds,
        timeout_seconds=payload.timeout_seconds,
        expected_status=payload.expected_status,
        degraded_ms=payload.degraded_ms,
        is_public=payload.is_public,
        is_active=True,
        current_status="UNKNOWN",
    )
    db.add(monitor)
    db.commit()
    db.refresh(monitor)
    return serialize_monitor_summary(monitor)


@router.post("/check-all", response_model=list[MonitorSummaryOut])
async def check_all_monitors(db: Session = Depends(get_db)):
    monitors = db.scalars(
        select(Monitor).where(Monitor.is_active.is_(True)).order_by(Monitor.id.asc())
    ).all()
    for monitor in monitors:
        await execute_monitor_check(db, monitor)
        db.refresh(monitor)
    return [serialize_monitor_summary(m) for m in monitors]


@router.get("/{monitor_id}", response_model=MonitorDetailOut)
def get_monitor_detail(monitor_id: int, db: Session = Depends(get_db)):
    monitor = db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor no encontrado.")
    summary = serialize_monitor_summary(monitor, recent_limit=50)
    return MonitorDetailOut(
        **summary.model_dump(),
        incidents=[serialize_incident(inc) for inc in monitor.incidents[:20]],
    )


@router.patch("/{monitor_id}", response_model=MonitorSummaryOut)
def update_monitor(
    monitor_id: int, payload: MonitorUpdate, db: Session = Depends(get_db)
):
    monitor = db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor no encontrado.")

    data = payload.model_dump(exclude_unset=True)
    for key, value in data.items():
        setattr(monitor, key, value)

    if payload.is_active is False:
        monitor.current_status = "PAUSED"
    elif payload.is_active is True and monitor.current_status == "PAUSED":
        latest = monitor.checks[0] if monitor.checks else None
        monitor.current_status = latest.status if latest else "UNKNOWN"

    db.commit()
    db.refresh(monitor)
    return serialize_monitor_summary(monitor)


@router.delete("/{monitor_id}", status_code=204)
def delete_monitor(monitor_id: int, db: Session = Depends(get_db)):
    monitor = db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor no encontrado.")
    db.delete(monitor)
    db.commit()
    return Response(status_code=204)


@router.post("/{monitor_id}/check", response_model=CheckResultOut)
async def check_single_monitor(monitor_id: int, db: Session = Depends(get_db)):
    monitor = db.get(Monitor, monitor_id)
    if not monitor:
        raise HTTPException(status_code=404, detail="Monitor no encontrado.")
    check = await execute_monitor_check(db, monitor)
    return CheckResultOut.model_validate(check)
