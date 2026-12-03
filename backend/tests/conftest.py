"""Shared pytest fixtures for PathFind AI backend tests."""

import io
import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

# Ensure backend root is importable
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Use isolated test SQLite database & test upload folder
TEST_DB = BACKEND_DIR / "test_pathfind.db"
TEST_UPLOADS = BACKEND_DIR / "test_uploads"
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["UPLOAD_DIR"] = TEST_UPLOADS.as_posix()
os.environ["GEMINI_API_KEY"] = ""

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import seed_demo_data  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_db():
    TEST_UPLOADS.mkdir(parents=True, exist_ok=True)
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_demo_data(db, force_reset=True)
    finally:
        db.close()
    yield
    engine.dispose()
    if TEST_DB.exists():
        TEST_DB.unlink(missing_ok=True)


@pytest.fixture()
def client():
    with TestClient(app) as c:
        yield c


def make_test_image_bytes(width: int = 320, height: int = 240, color=(200, 140, 60)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (width, height), color=color)
    img.save(buf, format="JPEG")
    buf.seek(0)
    return buf.read()
