import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session, sessionmaker

from . import database
from .config import get_settings
from .routers import health, incidents, monitors, status, webhooks
from .seed import seed_database
from .services.scheduler import run_scheduler_loop


def create_app(
    session_factory: sessionmaker[Session] | None = None,
    enable_scheduler: bool | None = None,
    seed_if_empty: bool = True,
) -> FastAPI:
    settings = get_settings()

    if session_factory is None:
        factory = database.init_default_db(settings.database_url)
    else:
        factory = session_factory
        database._default_session_factory = factory

    if seed_if_empty:
        db = factory()
        try:
            seed_database(db, force_reset=False)
        finally:
            db.close()

    run_bg = (
        settings.scheduler_enabled
        if enable_scheduler is None
        else enable_scheduler
    )

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        task: asyncio.Task[None] | None = None
        if run_bg:
            task = asyncio.create_task(
                run_scheduler_loop(factory, settings.scheduler_tick_seconds)
            )
        try:
            yield
        finally:
            if task is not None:
                task.cancel()
                try:
                    await task
                except asyncio.CancelledError:
                    pass

    application = FastAPI(
        title="PulseWatch API",
        description="API REST open-source para monitoreo de disponibilidad, latencia, incidentes y página pública de estado.",
        version="1.0.0",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health.router)
    application.include_router(monitors.router)
    application.include_router(incidents.router)
    application.include_router(webhooks.router)
    application.include_router(status.router)

    return application


app = create_app()
