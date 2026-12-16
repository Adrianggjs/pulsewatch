from types import SimpleNamespace

from app.services.analytics import (
    compute_latency_stats,
    compute_overall_status,
    compute_uptime_percent,
)


def test_compute_uptime_percent():
    assert compute_uptime_percent([]) == 100.0
    checks = [
        SimpleNamespace(status="UP"),
        SimpleNamespace(status="DEGRADED"),
        SimpleNamespace(status="DOWN"),
        SimpleNamespace(status="UP"),
    ]
    assert compute_uptime_percent(checks) == 75.0


def test_compute_latency_stats():
    assert compute_latency_stats([]) == (0, 0)
    checks = [
        SimpleNamespace(status="UP", latency_ms=100),
        SimpleNamespace(status="UP", latency_ms=200),
        SimpleNamespace(status="UP", latency_ms=300),
        SimpleNamespace(status="DOWN", latency_ms=5000),
        SimpleNamespace(status="DEGRADED", latency_ms=400),
    ]
    avg_ms, p95_ms = compute_latency_stats(checks)
    assert avg_ms == 250
    assert p95_ms == 400


def test_compute_overall_status():
    assert compute_overall_status(["UP", "UP"], []) == "OPERATIONAL"
    assert compute_overall_status(["UP", "DEGRADED"], []) == "DEGRADED"
    assert compute_overall_status(["UP"], ["MAINTENANCE"]) == "DEGRADED"
    assert compute_overall_status(["UP", "DOWN"], []) == "MAJOR_OUTAGE"
    assert compute_overall_status(["UP"], ["CRITICAL"]) == "MAJOR_OUTAGE"
