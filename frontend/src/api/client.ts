export type MonitorStatus = "UP" | "DEGRADED" | "DOWN" | "PAUSED" | "UNKNOWN";

export interface CheckResult {
  id: number;
  monitor_id: number;
  status: "UP" | "DEGRADED" | "DOWN";
  status_code: number | null;
  latency_ms: number;
  error_message: string | null;
  checked_at: string;
}

export interface MonitorSummary {
  id: number;
  name: string;
  url: string;
  method: "GET" | "HEAD";
  interval_seconds: number;
  timeout_seconds: number;
  expected_status: number;
  degraded_ms: number;
  is_active: boolean;
  is_public: boolean;
  current_status: MonitorStatus;
  last_checked_at: string | null;
  created_at: string;
  uptime_percent: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  recent_checks: CheckResult[];
}

export interface IncidentItem {
  id: number;
  monitor_id: number | null;
  monitor_name: string | null;
  title: string;
  description: string;
  severity: "CRITICAL" | "DEGRADED" | "MAINTENANCE";
  status: "OPEN" | "RESOLVED";
  started_at: string;
  resolved_at: string | null;
}

export interface WebhookItem {
  id: number;
  name: string;
  url: string;
  active: boolean;
  created_at: string;
}

export interface PublicStatusResponse {
  overall_status: "OPERATIONAL" | "DEGRADED" | "MAJOR_OUTAGE";
  overall_uptime_percent: number;
  avg_latency_ms: number;
  monitors: MonitorSummary[];
  open_incidents: IncidentItem[];
  recent_resolved_incidents: IncidentItem[];
  generated_at: string;
}

const BASE_URL = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : Array.isArray(data.detail) && data.detail[0]?.msg
          ? String(data.detail[0].msg)
          : "No se pudo completar la petición.";
    throw new Error(detail);
  }
  return data as T;
}

export const api = {
  getMonitors: () => request<MonitorSummary[]>("/api/monitors"),
  createMonitor: (payload: {
    name: string;
    url: string;
    method: "GET" | "HEAD";
    interval_seconds: number;
    expected_status: number;
    degraded_ms: number;
    is_public: boolean;
  }) =>
    request<MonitorSummary>("/api/monitors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateMonitor: (
    id: number,
    payload: Partial<{
      name: string;
      url: string;
      is_active: boolean;
      is_public: boolean;
    }>
  ) =>
    request<MonitorSummary>(`/api/monitors/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteMonitor: (id: number) =>
    request<void>(`/api/monitors/${id}`, { method: "DELETE" }),
  checkMonitor: (id: number) =>
    request<CheckResult>(`/api/monitors/${id}/check`, { method: "POST" }),
  checkAllMonitors: () =>
    request<MonitorSummary[]>("/api/monitors/check-all", { method: "POST" }),

  getIncidents: (status?: "OPEN" | "RESOLVED") =>
    request<IncidentItem[]>(`/api/incidents${status ? `?status=${status}` : ""}`),
  createIncident: (payload: {
    monitor_id: number | null;
    title: string;
    description: string;
    severity: "CRITICAL" | "DEGRADED" | "MAINTENANCE";
  }) =>
    request<IncidentItem>("/api/incidents", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateIncident: (id: number, payload: { status?: "OPEN" | "RESOLVED"; description?: string }) =>
    request<IncidentItem>(`/api/incidents/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getWebhooks: () => request<WebhookItem[]>("/api/webhooks"),
  createWebhook: (payload: { name: string; url: string; active: boolean }) =>
    request<WebhookItem>("/api/webhooks", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateWebhook: (id: number, payload: { active?: boolean; name?: string }) =>
    request<WebhookItem>(`/api/webhooks/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteWebhook: (id: number) =>
    request<void>(`/api/webhooks/${id}`, { method: "DELETE" }),

  getPublicStatus: () => request<PublicStatusResponse>("/api/status"),
};

export function formatRelativeTime(iso: string | null): string {
  if (!iso) return "Sin pruebas";
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return "—";
  const diffSec = Math.max(0, Math.round((Date.now() - dt.getTime()) / 1000));
  if (diffSec < 60) return `hace ${diffSec}s`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `hace ${diffHr}h`;
  return dt.toLocaleDateString("es-GT");
}
