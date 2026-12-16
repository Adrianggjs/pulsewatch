from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.database import Base, create_session_factory, get_db
from app.main import create_app


@pytest.fixture()
def test_env(tmp_path: Path):
    db_file = tmp_path / "test_pulsewatch.db"
    engine, session_factory = create_session_factory(f"sqlite:///{db_file}")
    Base.metadata.create_all(bind=engine)

    app = create_app(
        session_factory=session_factory,
        enable_scheduler=False,
        seed_if_empty=True,
    )

    def _override_get_db():
        db = session_factory()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = _override_get_db

    with TestClient(app) as client:
        yield client, session_factory

    engine.dispose()
