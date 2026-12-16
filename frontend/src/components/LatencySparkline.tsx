import type { CheckResult } from "../api/client";

export function LatencySparkline({ checks }: { checks: CheckResult[] }) {
  if (checks.length < 2) {
    return (
      <div className="h-8 w-28 flex items-center justify-center font-mono text-[11px] text-[#8B9BB0]">
        —
      </div>
    );
  }

  const values = checks.map((c) => c.latency_ms);
  const min = Math.min(...values);
  const max = Math.max(...values, min + 1);
  const w = 112;
  const h = 32;
  const pad = 3;

  const points = values.map((val, idx) => {
    const x = (idx / (values.length - 1)) * (w - pad * 2) + pad;
    const y = h - pad - ((val - min) / (max - min)) * (h - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const polyline = points.join(" ");
  const areaPath = `M ${pad},${h} L ${points.join(" L ")} L ${w - pad},${h} Z`;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="overflow-visible shrink-0"
      aria-label="Tendencia de latencia"
    >
      <path d={areaPath} fill="#38BDF8" fillOpacity="0.12" />
      <polyline
        fill="none"
        stroke="#38BDF8"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
    </svg>
  );
}
