import asyncio
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from ..models import Monitor
from .monitor_service import execute_monitor_check


async def run_scheduler_loop(
    session_factory: sessionmaker[Session],
    tick_seconds: int = 30,
) -> None:
    while True:
        try:
            await asyncio.sleep(tick_seconds)
            db = session_factory()
            try:
                now = datetime.now(timezone.utc)
                monitors = db.scalars(
                    select(Monitor).where(Monitor.is_active.is_(True))
                ).all()

                for monitor in monitors:
                    last = monitor.last_checked_at
                    if last is not None and last.tzinfo is None:
                        last = last.replace(tzinfo=timezone.utc)
                    due = last is None or (
                        now - last >= timedelta(seconds=monitor.interval_seconds)
                    )
                    if due:
                        await execute_monitor_check(db, monitor)
            finally:
                db.close()
        except asyncio.CancelledError:
            break
        except Exception:
            continue
