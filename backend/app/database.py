from collections.abc import Generator
from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


class Base(DeclarativeBase):
    pass


def build_engine(database_url: str) -> Engine:
    connect_args: dict[str, object] = {}

    if database_url.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        if database_url != "sqlite:///:memory:":
            raw_path = database_url.replace("sqlite:///", "", 1)
            db_file = Path(raw_path)
            db_file.parent.mkdir(parents=True, exist_ok=True)

    engine = create_engine(database_url, connect_args=connect_args, future=True)

    if database_url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _set_sqlite_pragma(dbapi_connection, _connection_record):
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.close()

    return engine


def create_session_factory(database_url: str) -> tuple[Engine, sessionmaker[Session]]:
    engine = build_engine(database_url)
    factory = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    return engine, factory


_default_engine: Engine | None = None
_default_session_factory: sessionmaker[Session] | None = None


def init_default_db(database_url: str) -> sessionmaker[Session]:
    global _default_engine, _default_session_factory
    engine, factory = create_session_factory(database_url)
    Base.metadata.create_all(bind=engine)
    _default_engine = engine
    _default_session_factory = factory
    return factory


def get_db() -> Generator[Session, None, None]:
    if _default_session_factory is None:
        raise RuntimeError("Database session factory not initialized.")
    db = _default_session_factory()
    try:
        yield db
    finally:
        db.close()
