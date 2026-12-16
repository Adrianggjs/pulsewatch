import { Activity, Menu, X } from "lucide-react";
import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

const NAV_ITEMS = [
  { to: "/", label: "Monitores", end: true },
  { to: "/incidents", label: "Incidentes", end: false },
  { to: "/webhooks", label: "Alertas", end: false },
  { to: "/status", label: "Página pública", end: false },
];

export function HeaderBar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-[#2A3441] bg-[#0D1117]/95 backdrop-blur">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 text-[#EDF2F7]">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8]">
            <Activity className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-semibold tracking-tight">PulseWatch</div>
            <div className="text-[11px] font-mono text-[#8B9BB0]">
              Telemetry &amp; Status
            </div>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[#1C232D] text-[#38BDF8] border border-[#2A3441]"
                    : "text-[#8B9BB0] hover:text-[#EDF2F7] hover:bg-[#161B22]"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          <a
            href="http://127.0.0.1:8000/docs"
            target="_blank"
            rel="noreferrer"
            className="rounded-md border border-[#2A3441] bg-[#161B22] px-3 py-1.5 font-mono text-xs text-[#8B9BB0] hover:text-[#EDF2F7] hover:border-[#38BDF8]/50 transition-colors"
          >
            API Swagger
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#2A3441] bg-[#161B22] text-[#EDF2F7]"
          aria-label="Abrir navegación"
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <nav className="md:hidden border-t border-[#2A3441] bg-[#161B22] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm font-medium ${
                  isActive
                    ? "bg-[#1C232D] text-[#38BDF8]"
                    : "text-[#8B9BB0] hover:text-[#EDF2F7]"
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      )}
    </header>
  );
}
