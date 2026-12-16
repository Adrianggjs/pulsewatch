import { useEffect, useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { api, formatRelativeTime, type IncidentItem, type MonitorSummary } from "../api/client";

export function IncidentsPage() {
  const [incidents, setIncidents] = useState<IncidentItem[]>([]);
  const [monitors, setMonitors] = useState<MonitorSummary[]>([]);
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "RESOLVED">("ALL");

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [severity, setSeverity] = useState<"MAINTENANCE" | "DEGRADED" | "CRITICAL">("MAINTENANCE");
  const [monitorId, setMonitorId] = useState<string>("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadData(activeFilter = filter) {
    try {
      const [incList, monList] = await Promise.all([
        api.getIncidents(activeFilter === "ALL" ? undefined : activeFilter),
        api.getMonitors(),
      ]);
      setIncidents(incList);
      setMonitors(monList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error cargando incidentes.");
    }
  }

  useEffect(() => {
    loadData(filter);
  }, [filter]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await api.createIncident({
        monitor_id: monitorId ? Number(monitorId) : null,
        title,
        description,
        severity,
      });
      setTitle("");
      setDescription("");
      setMonitorId("");
      await loadData(filter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creando incidente.");
    } finally {
      setSaving(false);
    }
  }

  async function resolveIncident(id: number) {
    setError("");
    try {
      await api.updateIncident(id, { status: "RESOLVED" });
      await loadData(filter);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo resolver.");
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[#EDF2F7]">
            Incidentes y mantenimientos
          </h1>
          <p className="text-sm text-[#8B9BB0]">
            Registro automático de caídas y avisos manuales visibles en la página pública.
          </p>
        </div>

        <div className="flex gap-1.5">
          {(
            [
              { key: "ALL", label: "Todos" },
              { key: "OPEN", label: "Abiertos" },
              { key: "RESOLVED", label: "Resueltos" },
            ] as const
          ).map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                filter === f.key
                  ? "bg-[#38BDF8] text-[#0D1117]"
                  : "border border-[#2A3441] bg-[#161B22] text-[#8B9BB0] hover:text-[#EDF2F7]"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-[#F43F5E]/40 bg-[#2D1219] px-4 py-2.5 text-xs text-[#FB7185]">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 rounded-lg border border-[#2A3441] bg-[#161B22] divide-y divide-[#2A3441]">
          {incidents.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#8B9BB0]">
              No hay incidentes registrados bajo este filtro.
            </div>
          ) : (
            incidents.map((inc) => (
              <div key={inc.id} className="p-5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium border ${
                        inc.status === "OPEN"
                          ? "border-[#F43F5E]/40 bg-[#2D1219] text-[#FB7185]"
                          : "border-[#22C55E]/35 bg-[#0D2818] text-[#4ADE80]"
                      }`}
                    >
                      {inc.status === "OPEN" ? "Abierto" : "Resuelto"}
                    </span>
                    <span className="font-mono text-[11px] text-[#8B9BB0]">
                      {inc.severity}
                    </span>
                    {inc.monitor_name && (
                      <span className="rounded border border-[#2A3441] bg-[#0D1117] px-2 py-0.5 text-[11px] text-[#38BDF8]">
                        {inc.monitor_name}
                      </span>
                    )}
                  </div>

                  {inc.status === "OPEN" && (
                    <button
                      type="button"
                      onClick={() => resolveIncident(inc.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#22C55E]/40 bg-[#0D2818] px-3 py-1 text-xs font-medium text-[#4ADE80] hover:bg-[#133A23]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Marcar resuelto</span>
                    </button>
                  )}
                </div>

                <h2 className="text-sm font-semibold text-[#EDF2F7]">
                  {inc.title}
                </h2>
                {inc.description && (
                  <p className="text-xs text-[#8B9BB0] leading-relaxed">
                    {inc.description}
                  </p>
                )}

                <div className="pt-1 flex flex-wrap gap-4 font-mono text-[11px] text-[#8B9BB0]">
                  <span>Inicio: {formatRelativeTime(inc.started_at)}</span>
                  {inc.resolved_at && (
                    <span>Resuelto: {formatRelativeTime(inc.resolved_at)}</span>
                  )}
                </div>
              </div>
            ))
          )}
        </section>

        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 rounded-lg border border-[#2A3441] bg-[#161B22] p-5 space-y-3.5"
        >
          <h2 className="text-sm font-semibold text-[#EDF2F7]">
            Publicar aviso o incidente manual
          </h2>

          <div>
            <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
              Título *
            </label>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Ventana de mantenimiento CDN"
              className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-3 py-2 text-sm text-[#EDF2F7] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                Severidad
              </label>
              <select
                value={severity}
                onChange={(e) =>
                  setSeverity(
                    e.target.value as "MAINTENANCE" | "DEGRADED" | "CRITICAL"
                  )
                }
                className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-2 text-xs text-[#EDF2F7]"
              >
                <option value="MAINTENANCE">Mantenimiento</option>
                <option value="DEGRADED">Degradado</option>
                <option value="CRITICAL">Crítico</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
                Monitor
              </label>
              <select
                value={monitorId}
                onChange={(e) => setMonitorId(e.target.value)}
                className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-2.5 py-2 text-xs text-[#EDF2F7]"
              >
                <option value="">General</option>
                {monitors.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#EDF2F7] mb-1">
              Detalles
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Explica qué servicios están afectados o el horario estimado..."
              className="w-full rounded-md border border-[#2A3441] bg-[#0D1117] px-3 py-2 text-xs text-[#EDF2F7] focus:border-[#38BDF8] focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-[#38BDF8] px-4 py-2 text-xs font-semibold text-[#0D1117] hover:bg-[#0EA5E9] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{saving ? "Publicando..." : "Publicar incidente"}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
