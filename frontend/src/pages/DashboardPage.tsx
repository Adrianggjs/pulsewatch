import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ExternalLink,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import {
  api,
  formatRelativeTime,
  type MonitorSummary,
} from "../api/client";
import { HeartbeatStrip } from "../components/HeartbeatStrip";
import { LatencySparkline } from "../components/LatencySparkline";
import { StatusBadge } from "../components/StatusBadge";

export function DashboardPage() {
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);
  const [openIncidentsCount, setOpenIncidentsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [checkingId, setCheckingId] = useState<number | null>(null);
  const [checkingAll, setCheckingAll] = useState(false);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [method, setMethod] = useState<"GET" | "HEAD">("GET");
  const [intervalSec, setIntervalSec] = useState("60");
  const [expectedStatus, setExpectedStatus] = useState("200");
  const [degradedMs, setDegradedMs] = useState("1500");
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  async function loadDashboard() {
    try {
      const [mList, openInc] = await Promise.all([
        api.getMonitors(),
        api.getIncidents("OPEN"),
      ]);
      setMonitors(mList);
      setOpenIncidentsCount(openInc.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando monitores.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  const stats = useMemo(() => {
    const active = monitors.filter((m) => m.is_active);
    const avgUptime = monitors.length
      ? (
          monitors.reduce((acc, m) => acc + m.uptime_percent, 0) / monitors.length
        ).toFixed(2)
      : "100.00";
    const latencies = monitors
      .map((m) => m.avg_latency_ms)
      .filter((v) => v > 0);
    const avgLat = latencies.length
      ? Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length)
      : 0;
    return {
      total: monitors.length,
      active: active.length,
      avgUptime,
      avgLat,
    };
  }, [monitors]);

  async function handleProbeSingle(id: number) {
    setCheckingId(id);
    setError("");
    try {
      await api.checkMonitor(id);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error ejecutando chequeo.");
    } finally {
      setCheckingId(null);
    }
  }

  async function handleCheckAll() {
    setCheckingAll(true);
    setError("");
    try {
      await api.checkAllMonitors();
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error chequeando monitores.");
    } finally {
      setCheckingAll(false);
    }
  }

  async function handleTogglePause(m: MonitorSummary) {
    setError("");
    try {
      await api.updateMonitor(m.id, { is_active: !m.is_active });
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar.");
    }
  }

  async function handleDelete(m: MonitorSummary) {
    if (!window.confirm(`¿Eliminar el monitor "${m.name}" y su historial?`)) return;
    setError("");
    try {
      await api.deleteMonitor(m.id);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar.");
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const created = await api.createMonitor({
        name,
        url,
        method,
        interval_seconds: Number(intervalSec),
        expected_status: Number(expectedStatus),
        degraded_ms: Number(degradedMs),
        is_public: isPublic,
      });
      setModalOpen(false);
      setName("");
      setUrl("");
      // Run an immediate live probe on the newly added monitor
      await api.checkMonitor(created.id).catch(() => {});
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el monitor.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#EDF2F7]">
            Consola de monitores
          </h1>
          <p className="text-sm text-[#8B9BB0]">
            Sondeo HTTP asíncrono en tiempo real, latencias p95 e incidentes automáticos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/status"
            className="rounded-md border border-[#2A3441] bg-[#161B22] px-3.5 py-2 text-xs font-medium text-[#EDF2F7] hover:border-[#38BDF8]/60 transition-colors"
          >
            Ver página pública
          </Link>
          <button
            type="button"
            disabled={checkingAll || monitors.length === 0}
            onClick={handleCheckAll}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#2A3441] bg-[#161B22] px-3.5 py-2 text-xs font-medium text-[#EDF2F7] hover:border-[#38BDF8]/60 disabled:opacity-50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#38BDF8] ${
                checkingAll ? "animate-spin" : ""
              }`}
            />
            <span>{checkingAll ? "Sondeando..." : "Chequear todos"}</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:bg-[#0EA5E9] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nuevo monitor</span>
          </button>
        </div>
      </div>

      {/* Telemetry summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-lg border border-[#2A3441] bg-[#161B22] p-4">
          <div className="text-xs text-[#8B9BB0]">Uptime global</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#22C55E]">
            {stats.avgUptime}%
          </div>
        </div>
        <div className="rounded-lg border border-[#2A3441] bg-[#161B22] p-4">
          <div className="text-xs text-[#8B9BB0]">Monitores activos</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#EDF2F7]">
            {stats.active}{" "}
            <span className="text-sm font-normal text-[#8B9BB0]">
              / {stats.total}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-[#2A3441] bg-[#161B22] p-4">
          <div className="text-xs text-[#8B9BB0]">Latencia promedio</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-[#38BDF8]">
            {stats.avgLat} <span className="text-sm font-normal">ms</span>
          </div>
        </div>
        <div className="rounded-lg border border-[#2A3441] bg-[#161B22] p-4">
          <div className="text-xs text-[#8B9BB0]">Incidentes abiertos</div>
          <div
            className={`mt-1 font-mono tabular-nums text-2xl font-semibold ${
              openIncidentsCount > 0 ? "text-[#F43F5E]" : "text-[#EDF2F7]"
            }`}
          >
            {openIncidentsCount}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#F43F5E]/40 bg-[#2D1219] px-4 py-2.5 text-xs text-[#FB7185]">
          {error}
        </div>
      )}

      {/* Monitors list */}
      <section className="rounded-lg border border-[#2A3441] bg-[#161B22] divide-y divide-[#2A3441]">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#8B9BB0]">
            Cargando telemetría...
          </div>
        ) : monitors.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <p className="text-sm font-medium text-[#EDF2F7]">
              No hay monitores configurados
            </p>
            <p className="text-xs text-[#8B9BB0]">
              Agrega una URL o endpoint para medir su disponibilidad y latencia.
            </p>
          </div>
        ) : (
          monitors.map((m) => (
            <div
              key={m.id}
              className="p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4 hover:bg-[#1C232D]/60 transition-colors"
            >
              {/* Identity + URL */}
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2.5">
                  <StatusBadge status={m.current_status} />
                  <h2 className="text-sm font-semibold text-[#EDF2F7] truncate">
                    {m.name}
                  </h2>
                  <span className="rounded border border-[#2A3441] bg-[#0D1117] px-1.5 py-0.5 font-mono text-[10px] text-[#8B9BB0]">
                    {m.method} · cada {m.interval_seconds}s
                  </span>
                  {!m.is_public && (
                    <span className="rounded border border-[#2A3441] px-1.5 py-0.5 text-[10px] text-[#8B9BB0]">
                      Privado
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#8B9BB0]">
                  <a
                    href={m.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-mono hover:text-[#38BDF8] truncate max-w-md"
                  >
                    <span className="truncate">{m.url}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" />
                  </a>
                  <span>· Último chequeo: {formatRelativeTime(m.last_checked_at)}</span>
                </div>
              </div>

              {/* Telemetry visual: Heartbeat + Sparkline + Metrics */}
              <div className="flex flex-wrap items-center gap-5">
                <HeartbeatStrip checks={m.recent_checks} slots={24} />
                <LatencySparkline checks={m.recent_checks} />

                <div className="grid grid-cols-3 gap-4 text-right font-mono tabular-nums min-w-[205px]">
                  <div>
                    <div className="text-[10px] text-[#8B9BB0]">Uptime</div>
                    <div className="text-xs font-semibold text-[#EDF2F7]">
                      {m.uptime_percent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#8B9BB0]">Prom</div>
                    <div className="text-xs font-semibold text-[#38BDF8]">
                      {m.avg_latency_ms} ms
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-[#8B9BB0]">p95</div>
                    <div className="text-xs font-semibold text-[#EDF2F7]">
                      {m.p95_latency_ms} ms
                    </div>
                  </div>
                </div>

                {/* Controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={checkingId === m.id}
                    onClick={() => handleProbeSingle(m.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-1.5 text-xs font-medium text-[#EDF2F7] hover:border-[#38BDF8] disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#38BDF8] ${
                        checkingId === m.id ? "animate-spin" : ""
                      }`}
                    />
                    <span>Probar ahora</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTogglePause(m)}
                    title={m.is_active ? "Pausar monitor" : "Reanudar monitor"}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2A3441] bg-[#0D1117] text-[#8B9BB0] hover:text-[#EDF2F7]"
                  >
                    {m.is_active ? (
                      <Pause className="h-3.5 w-3.5" />
                    ) : (
                      <Play className="h-3.5 w-3.5 text-[#22C55E]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(m)}
                    title="Eliminar monitor"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#2A3441] bg-[#0D1117] text-[#8B9BB0] hover:text-[#F43F5E]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </section>

      {/* New Monitor Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-lg border border-[#2A3441] bg-[#161B22] p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#2A3441]">
              <h2 className="text-base font-semibold text-[#EDF2F7]">
                Nuevo monitor HTTP
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#8B9BB0] hover:text-[#EDF2F7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                  Nombre visible *
                </label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. API Pagos Producción"
                  className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-3 py-2 text-sm text-[#EDF2F7] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                  URL a monitorear *
                </label>
                <input
                  required
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://api.tudominio.com/health"
                  className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-3 py-2 text-sm font-mono text-[#EDF2F7] focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                    Método
                  </label>
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value as "GET" | "HEAD")}
                    className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-2 text-xs font-mono text-[#EDF2F7]"
                  >
                    <option value="GET">GET</option>
                    <option value="HEAD">HEAD</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                    Intervalo (s)
                  </label>
                  <input
                    type="number"
                    min={15}
                    max={3600}
                    value={intervalSec}
                    onChange={(e) => setIntervalSec(e.target.value)}
                    className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-2 text-xs font-mono text-[#EDF2F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                    HTTP esp.
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={599}
                    value={expectedStatus}
                    onChange={(e) => setExpectedStatus(e.target.value)}
                    className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-2 text-xs font-mono text-[#EDF2F7]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                    Lento (ms)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={30000}
                    value={degradedMs}
                    onChange={(e) => setDegradedMs(e.target.value)}
                    className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-2 text-xs font-mono text-[#EDF2F7]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#8B9BB0] pt-1">
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                  className="accent-[#38BDF8]"
                />
                <span>Mostrar en la página pública de estado (`/status`)</span>
              </label>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-md border border-[#2A3441] px-3.5 py-2 text-xs font-medium text-[#8B9BB0]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:bg-[#0EA5E9] disabled:opacity-50"
                >
                  {saving ? "Creando..." : "Crear y probar ahora"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
