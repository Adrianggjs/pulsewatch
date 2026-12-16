from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .config import get_settings
from .database import init_default_db
from .models import AlertWebhook, CheckResult, Incident, Monitor


def seed_database(db: Session, force_reset: bool = False) -> None:
    if not force_reset:
        existing = db.scalar(select(Monitor.id).limit(1))
        if existing is not None:
            return

    if force_reset:
        db.query(CheckResult).delete()
        db.query(Incident).delete()
        db.query(AlertWebhook).delete()
        db.query(Monitor).delete()
        db.commit()

    now = datetime.now(timezone.utc)

    monitors_spec = [
        {
            "name": "API Principal Gateway",
            "url": "https://api.github.com/zen",
            "interval_seconds": 60,
            "degraded_ms": 1200,
            "latencies": [110, 118, 124, 108, 130, 115, 119, 122, 114, 109, 125, 116],
            "outage_at": None,
        },
        {
            "name": "Sitio Web Corporativo",
            "url": "https://momentumcorps.com",
            "interval_seconds": 60,
            "degraded_ms": 1500,
            "latencies": [180, 195, 175, 210, 188, 172, 190, 205, 184, 179, 192, 185],
            "outage_at": None,
        },
        {
            "name": "Pasarela de Pagos Webhook",
            "url": "https://httpbin.org/status/200",
            "interval_seconds": 90,
            "degraded_ms": 1400,
            "latencies": [240, 260, 250, 290, 245, 238, 270, 255, 262, 248, 252, 244],
            "outage_at": 6,  # historical resolved spike
        },
        {
            "name": "Panel CRM Chatwoot",
            "url": "https://chat.momentumcorps.com",
            "interval_seconds": 120,
            "degraded_ms": 1600,
            "latencies": [310, 340, 295, 325, 1580, 330, 318, 305, 298, 312, 320, 308],
            "outage_at": None,
        },
        {
            "name": "CDN de Recursos Estáticos",
            "url": "https://www.cloudflare.com/cdn-cgi/trace",
            "interval_seconds": 60,
            "degraded_ms": 1000,
            "latencies": [45, 52, 48, 50, 47, 44, 51, 49, 46, 53, 48, 46],
            "outage_at": None,
        },
    ]

    created_monitors: list[Monitor] = []

    for spec in monitors_spec:
        lat_seq: list[int] = spec["latencies"]  # type: ignore[assignment]
        full_lat = lat_seq + lat_seq  # 24 checks
        outage_idx = spec["outage_at"]

        monitor = Monitor(
            name=str(spec["name"]),
            url=str(spec["url"]),
            method="GET",
            interval_seconds=int(spec["interval_seconds"]),
            timeout_seconds=8,
            expected_status=200,
            degraded_ms=int(spec["degraded_ms"]),
            is_active=True,
            is_public=True,
            current_status="UP",
            last_checked_at=now - timedelta(minutes=2),
        )
        db.add(monitor)
        db.flush()
        created_monitors.append(monitor)

        for idx, lat in enumerate(full_lat):
            checked_at = now - timedelta(minutes=(24 - idx) * 20)
            if outage_idx is not None and idx == outage_idx:
                db.add(
                    CheckResult(
                        monitor_id=monitor.id,
                        status="DOWN",
                        status_code=503,
                        latency_ms=420,
                        error_message="Código HTTP 503 (esperado 200)",
                        checked_at=checked_at,
                    )
                )
            else:
                st = "DEGRADED" if lat >= monitor.degraded_ms else "UP"
                db.add(
                    CheckResult(
                        monitor_id=monitor.id,
                        status=st,
                        status_code=200,
                        latency_ms=lat,
                        error_message=None,
                        checked_at=checked_at,
                    )
                )

    # Historical resolved incident
    db.add(
        Incident(
            monitor_id=created_monitors[2].id,
            title="Interrupción temporal en Pasarela de Pagos Webhook",
            description="El endpoint devolvió 503 durante un reinicio programado de worker. Recuperado automáticamente.",
            severity="CRITICAL",
            status="RESOLVED",
            started_at=now - timedelta(hours=6, minutes=15),
            resolved_at=now - timedelta(hours=5, minutes=55),
        )
    )

    # Sample inactive webhook
    db.add(
        AlertWebhook(
            name="Canal de Alertas Equipo (Ejemplo)",
            url="https://hooks.slack.com/services/T00000/B00000/EXAMPLE",
            active=False,
        )
    )

    db.commit()


if __name__ == "__main__":
    settings = get_settings()
    factory = init_default_db(settings.database_url)
    session = factory()
    try:
        seed_database(session, force_reset=True)
        print(f"Seed de PulseWatch completado en {settings.database_url}")
    finally:
        session.close()
