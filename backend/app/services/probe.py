import time
from dataclasses import dataclass

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AlertWebhook


@dataclass
class ProbeOutcome:
    status: str  # UP | DEGRADED | DOWN
    status_code: int | None
    latency_ms: int
    error_message: str | None


async def probe_http(
    url: str,
    method: str = "GET",
    timeout_seconds: int = 8,
    expected_status: int = 200,
    degraded_ms: int = 1500,
    transport: httpx.AsyncBaseTransport | None = None,
) -> ProbeOutcome:
    start = time.perf_counter()
    try:
        async with httpx.AsyncClient(
            follow_redirects=True,
            timeout=float(timeout_seconds),
            transport=transport,
            headers={"User-Agent": "PulseWatch/1.0 (+https://github.com/Adrianggjs/pulsewatch)"},
        ) as client:
            response = await client.request(method, url)
        elapsed_ms = max(1, round((time.perf_counter() - start) * 1000))

        if response.status_code != expected_status:
            return ProbeOutcome(
                status="DOWN",
                status_code=response.status_code,
                latency_ms=elapsed_ms,
                error_message=f"Código HTTP {response.status_code} (esperado {expected_status})",
            )

        status = "DEGRADED" if elapsed_ms >= degraded_ms else "UP"
        return ProbeOutcome(
            status=status,
            status_code=response.status_code,
            latency_ms=elapsed_ms,
            error_message=None,
        )
    except httpx.TimeoutException:
        elapsed_ms = max(1, round((time.perf_counter() - start) * 1000))
        return ProbeOutcome(
            status="DOWN",
            status_code=None,
            latency_ms=elapsed_ms,
            error_message=f"Tiempo de espera agotado ({timeout_seconds}s)",
        )
    except httpx.HTTPError as exc:
        elapsed_ms = max(1, round((time.perf_counter() - start) * 1000))
        return ProbeOutcome(
            status="DOWN",
            status_code=None,
            latency_ms=elapsed_ms,
            error_message=str(exc)[:380],
        )


async def dispatch_webhooks(
    db: Session,
    event_type: str,
    payload: dict[str, object],
    transport: httpx.AsyncBaseTransport | None = None,
) -> None:
    webhooks = db.scalars(
        select(AlertWebhook).where(AlertWebhook.active.is_(True))
    ).all()
    if not webhooks:
        return

    body = {"event": event_type, **payload}
    async with httpx.AsyncClient(timeout=3.0, transport=transport) as client:
        for hook in webhooks:
            try:
                await client.post(hook.url, json=body)
            except Exception:
                # Webhook delivery failures must never crash monitoring probes
                continue
