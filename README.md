# PulseWatch

Monitor **open-source full-stack** de disponibilidad HTTP, latencia (`avg` y `p95`), incidentes automáticos, alertas por webhook y página pública de estado. Construido con **Python FastAPI + SQLAlchemy 2.0** en el backend y **React + TypeScript + Vite** en el frontend.

---

## Arquitectura (Backend Python desacoplado + Frontend SPA)

```text
pulsewatch/
├── backend/                        # API REST y motor de sondeo (Python 3.11+ · FastAPI)
│   ├── app/
│   │   ├── routers/                # Endpoints REST (/health, /monitors, /incidents, /webhooks, /status)
│   │   ├── services/               # Sondeo httpx asíncrono, analítica (uptime/p95), ciclo de incidentes y scheduler
│   │   ├── config.py               # Configuración por variables de entorno
│   │   ├── database.py             # SQLAlchemy 2.0 Engine + sesiones
│   │   ├── models.py               # Monitor, CheckResult, Incident, AlertWebhook
│   │   ├── schemas.py              # Validación y serialización Pydantic v2
│   │   ├── seed.py                 # Datos iniciales idempotentes (5 monitores + 24 chequeos c/u)
│   │   └── main.py                 # Fábrica FastAPI con lifespan + CORS + OpenAPI (/docs)
│   ├── tests/                      # Pruebas unitarias y de integración con pytest
│   └── pyproject.toml
├── frontend/                       # SPA de telemetría (React 19 + TypeScript + Vite + Tailwind v4)
│   └── src/
│       ├── api/                    # Cliente REST tipado
│       ├── components/             # HeartbeatStrip, LatencySparkline, StatusBadge, HeaderBar
│       └── pages/                  # Monitores (/), Incidentes (/incidents), Alertas (/webhooks), Pública (/status)
├── LICENSE
└── CONTRIBUTING.md
```

---

## Stack tecnológico

- **Backend (`backend/`):** Python 3.13, FastAPI, Uvicorn, SQLAlchemy 2.0, Pydantic v2, `httpx`, `pytest`
- **Base de datos:** SQLite local (`backend/data/pulsewatch.db`) lista para cambiar a PostgreSQL cambiando `DATABASE_URL`
- **Frontend (`frontend/`):** React 19, TypeScript, Vite, React Router, Tailwind CSS v4, Lucide Icons

---

## Funcionalidades clave

1. **Sondeo HTTP asíncrono real:** Evalúa código esperado, latencia en milisegundos, timeouts y marca automáticamente `UP`, `DEGRADED` o `DOWN`.
2. **Ciclo de incidentes automático:** Si un endpoint cae (`DOWN`), PulseWatch abre un incidente `CRITICAL` y dispara los webhooks activos; al recuperarse (`UP`/`DEGRADED`), resuelve el incidente automáticamente y envía el aviso de recuperación.
3. **Telemetría visual ligera:** Tira de 24 pulsos por servicio (`HeartbeatStrip`) y sparkline SVG de latencia sin librerías pesadas de gráficos.
4. **Página pública de estado (`/status`):** Vista limpia para clientes con estado global, historial de barras y cronología de incidentes.
5. **Documentación interactiva automática:** Swagger UI disponible en `http://127.0.0.1:8000/docs`.

---

## Puesta en marcha rápida

### 1. Backend (Python + `uv`)

```bash
cd backend
uv venv .venv
uv pip install --python .venv/Scripts/python.exe -e ".[dev]"   # Linux/macOS: .venv/bin/python
.venv/Scripts/python.exe -m app.seed
.venv/Scripts/python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite)

```bash
cd frontend
pnpm install
pnpm dev
```

Abre [http://localhost:5174](http://localhost:5174) en tu navegador (Swagger API en [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)).

---

## Pruebas y verificación

```bash
# Backend (pytest)
cd backend
.venv/Scripts/python.exe -m pytest -v

# Frontend (TypeScript + build de producción)
cd frontend
pnpm typecheck
pnpm build
```

---

## Endpoints principales (`/api`)

- `GET /api/health` — Estado de la API y conexión a base de datos
- `GET / POST /api/monitors` y `GET / PATCH / DELETE /api/monitors/{id}`
- `POST /api/monitors/{id}/check` y `POST /api/monitors/check-all` — Ejecución manual inmediata
- `GET / POST /api/incidents` y `PATCH /api/incidents/{id}`
- `GET / POST /api/webhooks`, `PATCH / DELETE /api/webhooks/{id}`
- `GET /api/status` — Estado agregado para la página pública

---

## Licencia

Distribuido bajo licencia **MIT**. Consulta [LICENSE](./LICENSE) y [CONTRIBUTING.md](./CONTRIBUTING.md).
