import type { MonitorStatus } from "../api/client";

const STATUS_STYLE: Record<
  MonitorStatus,
  { label: string; dot: string; box: string }
> = {
  UP: {
    label: "Operativo",
    dot: "bg-[#22C55E]",
    box: "border-[#22C55E]/35 bg-[#0D2818] text-[#4ADE80]",
  },
  DEGRADED: {
    label: "Lento",
    dot: "bg-[#F59E0B]",
    box: "border-[#F59E0B]/35 bg-[#2B210B] text-[#FBBF24]",
  },
  DOWN: {
    label: "Caído",
    dot: "bg-[#F43F5E]",
    box: "border-[#F43F5E]/40 bg-[#2D1219] text-[#FB7185]",
  },
  PAUSED: {
    label: "Pausado",
    dot: "bg-[#94A3B8]",
    box: "border-[#475569]/40 bg-[#1E293B] text-[#CBD5E1]",
  },
  UNKNOWN: {
    label: "Sin datos",
    dot: "bg-[#64748B]",
    box: "border-[#2A3441] bg-[#1C232D] text-[#8B9BB0]",
  },
};

export function StatusBadge({ status }: { status: MonitorStatus }) {
  const cfg = STATUS_STYLE[status] ?? STATUS_STYLE.UNKNOWN;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.box}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      <span>{cfg.label}</span>
    </span>
  );
}
