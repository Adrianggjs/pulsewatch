import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { api, formatRelativeTime, type PublicStatusResponse } from "../api/client";
import { HeartbeatStrip } from "../components/HeartbeatStrip";
import { StatusBadge } from "../components/StatusBadge";

export function PublicStatusPage() {
  const [data, setData] = useState<PublicStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadStatus() {
    setLoading(true);
    try {
      const res = await api.getPublicStatus();
      setData(res);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadStatus();
  }, []);

  if (loading && !data) {
    return (
      <div className="p-10 text-center text-sm text-[#8B9BB0]">
        Cargando página pública de estado...
      </div>
    );
  }

  if (!data) {
    return (
      <div className="p-10 text-center text-sm text-[#FB7185]">
        No se pudo obtener el estado de los servicios.
      </div>
    );
  }

  const bannerStyle =
    data.overall_status === "OPERATIONAL"
      ? {
          wrap: "border-[#22C55E]/40 bg-[#0D2818]",
          title: "Todos los sistemas operativos",
          text: "text-[#4ADE80]",
          icon: <CheckCircle2 className="h-6 w-6 text-[#22C55E]" />,
        }
      : data.overall_status === "DEGRADED"
        ? {
            wrap: "border-[#F59E0B]/40 bg-[#2B210B]",
            title: "Rendimiento degradado en algunos servicios",
            text: "text-[#FBBF24]",
            icon: <AlertTriangle className="h-6 w-6 text-[#F59E0B]" />,
          }
        : {
            wrap: "border-[#F43F5E]/40 bg-[#2D1219]",
            title: "Interrupción parcial o caída detectada",
            text: "text-[#FB7185]",
            icon: <AlertTriangle className="h-6 w-6 text-[#F43F5E]" />,
          };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Global status banner */}
      <section
        className={`rounded-lg border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${bannerStyle.wrap}`}
      >
        <div className="flex items-center gap-3.5">
          {bannerStyle.icon}
          <div>
            <h1 className={`text-xl font-semibold ${bannerStyle.text}`}>
              {bannerStyle.title}
            </h1>
            <p className="text-xs text-[#EDF2F7]/80 font-mono mt-0.5 tabular-nums">
              Uptime promedio {data.overall_uptime_percent}% · Latencia media{" "}
              {data.avg_latency_ms} ms
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={loadStatus}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-md border border-[#2A3441] bg-[#0D1117]/70 px-3 py-1.5 text-xs font-medium text-[#EDF2F7] hover:border-[#38BDF8]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Actualizar</span>
        </button>
      </section>

      {/* Open incidents */}
      {data.open_incidents.length > 0 && (
        <section className="rounded-lg border border-[#F43F5E]/40 bg-[#161B22] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#FB7185]">
            Incidentes activos ({data.open_incidents.length})
          </h2>
          <div className="space-y-3">
            {data.open_incidents.map((inc) => (
              <div
                key={inc.id}
                className="rounded-md border border-[#2A3441] bg-[#0D1117] p-3.5"
              >
                <div className="text-sm font-semibold text-[#EDF2F7]">
                  {inc.title}
                </div>
                {inc.description && (
                  <p className="mt-1 text-xs text-[#8B9BB0]">{inc.description}</p>
                )}
                <p className="mt-1.5 font-mono text-[11px] text-[#8B9BB0]">
                  Reportado {formatRelativeTime(inc.started_at)}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Services list */}
      <section className="rounded-lg border border-[#2A3441] bg-[#161B22] divide-y divide-[#2A3441]">
        {data.monitors.map((m) => (
          <div
            key={m.id}
            className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-sm font-semibold text-[#EDF2F7]">{m.name}</h2>
                <StatusBadge status={m.current_status} />
              </div>
              <p className="mt-1 font-mono text-xs text-[#8B9BB0] tabular-nums">
                {m.uptime_percent}% uptime · {m.avg_latency_ms} ms promedio
              </p>
            </div>
            <HeartbeatStrip checks={m.recent_checks} slots={24} />
          </div>
        ))}
      </section>

      {/* Recent resolved incidents */}
      <section className="rounded-lg border border-[#2A3441] bg-[#161B22] p-5 space-y-3">
        <h2 className="text-sm font-semibold text-[#EDF2F7]">
          Historial reciente de incidentes
        </h2>
        {data.recent_resolved_incidents.length === 0 ? (
          <p className="text-xs text-[#8B9BB0]">
            Sin incidentes recientes registrados.
          </p>
        ) : (
          <div className="divide-y divide-[#2A3441]">
            {data.recent_resolved_incidents.map((inc) => (
              <div key={inc.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-[#EDF2F7]">
                    {inc.title}
                  </span>
                  <span className="text-[11px] font-mono text-[#4ADE80]">
                    Resuelto {formatRelativeTime(inc.resolved_at)}
                  </span>
                </div>
                {inc.description && (
                  <p className="mt-1 text-xs text-[#8B9BB0]">{inc.description}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
