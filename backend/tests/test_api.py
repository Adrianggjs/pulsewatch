import httpx
import pytest

from app.models import Incident, Monitor
from app.services.monitor_service import execute_monitor_check
from app.services.probe import probe_http


def test_health_and_seeded_endpoints(test_env):
    client, _ = test_env

    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["ok"] is True

    monitors = client.get("/api/monitors")
    assert monitors.status_code == 200
    assert len(monitors.json()) == 5
    assert len(monitors.json()[0]["recent_checks"]) == 24

    status = client.get("/api/status")
    assert status.status_code == 200
    payload = status.json()
    assert payload["overall_status"] == "OPERATIONAL"
    assert len(payload["monitors"]) == 5


def test_monitor_crud_and_pause_resume(test_env):
    client, _ = test_env

    created = client.post(
        "/api/monitors",
        json={
            "name": "API Interna",
            "url": "https://example.com/health",
            "interval_seconds": 60,
            "expected_status": 200,
        },
    )
    assert created.status_code == 201
    mid = created.json()["id"]
    assert created.json()["current_status"] == "UNKNOWN"

    paused = client.patch(f"/api/monitors/{mid}", json={"is_active": False})
    assert paused.status_code == 200
    assert paused.json()["current_status"] == "PAUSED"

    resumed = client.patch(f"/api/monitors/{mid}", json={"is_active": True})
    assert resumed.status_code == 200
    assert resumed.json()["current_status"] == "UNKNOWN"

    deleted = client.delete(f"/api/monitors/{mid}")
    assert deleted.status_code == 204


@pytest.mark.asyncio
async def test_automatic_incident_creation_and_recovery(test_env):
    client, session_factory = test_env

    created = client.post(
        "/api/monitors",
        json={
            "name": "Servicio Mock",
            "url": "https://mock.local/ping",
            "interval_seconds": 30,
            "expected_status": 200,
        },
    )
    mid = created.json()["id"]

    async def failing_probe(**kwargs):
        transport = httpx.MockTransport(
            lambda request: httpx.Response(503, text="Unavailable")
        )
        return await probe_http(**kwargs, transport=transport)

    async def healthy_probe(**kwargs):
        transport = httpx.MockTransport(lambda request: httpx.Response(200, text="ok"))
        return await probe_http(**kwargs, transport=transport)

    db = session_factory()
    try:
        monitor = db.get(Monitor, mid)
        assert monitor is not None

        # 1. Fail -> creates OPEN CRITICAL incident
        c1 = await execute_monitor_check(db, monitor, probe_fn=failing_probe)
        assert c1.status == "DOWN"
        assert c1.status_code == 503

        open_incs = db.query(Incident).filter(
            Incident.monitor_id == mid, Incident.status == "OPEN"
        ).all()
        assert len(open_incs) == 1
        assert open_incs[0].severity == "CRITICAL"

        # 2. Recover -> auto-resolves incident
        c2 = await execute_monitor_check(db, monitor, probe_fn=healthy_probe)
        assert c2.status == "UP"

        db.refresh(open_incs[0])
        assert open_incs[0].status == "RESOLVED"
        assert open_incs[0].resolved_at is not None
    finally:
        db.close()


def test_manual_incidents_and_webhooks(test_env):
    client, _ = test_env

    inc = client.post(
        "/api/incidents",
        json={
            "title": "Mantenimiento programado DB",
            "description": "Migración de índices sin caída prolongada.",
            "severity": "MAINTENANCE",
        },
    )
    assert inc.status_code == 201
    inc_id = inc.json()["id"]

    resolved = client.patch(f"/api/incidents/{inc_id}", json={"status": "RESOLVED"})
    assert resolved.status_code == 200
    assert resolved.json()["status"] == "RESOLVED"
    assert resolved.json()["resolved_at"] is not None

    hook = client.post(
        "/api/webhooks",
        json={"name": "Discord Ops", "url": "https://discord.com/api/webhooks/1/a"},
    )
    assert hook.status_code == 201
    hid = hook.json()["id"]

    toggled = client.patch(f"/api/webhooks/{hid}", json={"active": False})
    assert toggled.status_code == 200
    assert toggled.json()["active"] is False

    deleted = client.delete(f"/api/webhooks/{hid}")
    assert deleted.status_code == 204
