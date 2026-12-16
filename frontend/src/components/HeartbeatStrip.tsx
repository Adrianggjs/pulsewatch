import type { CheckResult } from "../api/client";

export function HeartbeatStrip({
  checks,
  slots = 24,
}: {
  checks: CheckResult[];
  slots?: number;
}) {
  const padded: Array<CheckResult | null> = [];
  const missing = Math.max(0, slots - checks.length);
  for (let i = 0; i < missing; i++) padded.push(null);
  for (const c of checks.slice(-slots)) padded.push(c);

  return (
    <div className="flex items-center gap-1" aria-label="Historial de chequeos">
      {padded.map((check, idx) => {
        if (!check) {
          return (
            <span
              key={`empty-${idx}`}
              className="h-6 w-1.5 rounded-xs bg-[#2A3441]/55"
              title="Sin registro"
            />
          );
        }

        const color =
          check.status === "UP"
            ? "bg-[#22C55E] hover:bg-[#4ADE80]"
            : check.status === "DEGRADED"
              ? "bg-[#F59E0B] hover:bg-[#FBBF24]"
              : "bg-[#F43F5E] hover:bg-[#FB7185]";

        const time = new Date(check.checked_at).toLocaleTimeString("es-GT", {
          hour: "2-digit",
          minute: "2-digit",
        });
        const detail = check.error_message
          ? `${check.error_message} (${time})`
          : `HTTP ${check.status_code ?? "—"} · ${check.latency_ms} ms (${time})`;

        return (
          <span
            key={check.id}
            title={detail}
            className={`h-6 w-1.5 rounded-xs transition-transform hover:scale-y-115 ${color}`}
          />
        );
      })}
    </div>
  );
}
