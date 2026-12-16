import math
from typing import Sequence


def compute_uptime_percent(checks: Sequence[object]) -> float:
    """Compute uptime percentage from check objects having `.status`."""
    if not checks:
        return 100.0
    healthy = sum(1 for c in checks if getattr(c, "status", None) in ("UP", "DEGRADED"))
    return round((healthy / len(checks)) * 100.0, 2)


def compute_latency_stats(checks: Sequence[object]) -> tuple[int, int]:
    """Return (avg_ms, p95_ms) across checks with positive/non-down latencies."""
    latencies = sorted(
        int(getattr(c, "latency_ms", 0))
        for c in checks
        if getattr(c, "status", None) in ("UP", "DEGRADED")
    )
    if not latencies:
        return 0, 0
    avg_ms = round(sum(latencies) / len(latencies))
    idx = max(0, math.ceil(0.95 * len(latencies)) - 1)
    p95_ms = latencies[idx]
    return avg_ms, p95_ms


def compute_overall_status(
    monitor_statuses: Sequence[str], open_incident_severities: Sequence[str]
) -> str:
    if any(s == "DOWN" for s in monitor_statuses) or any(
        sev == "CRITICAL" for sev in open_incident_severities
    ):
        return "MAJOR_OUTAGE"
    if any(s == "DEGRADED" for s in monitor_statuses) or any(
        sev in ("DEGRADED", "MAINTENANCE") for sev in open_incident_severities
    ):
        return "DEGRADED"
    return "OPERATIONAL"
