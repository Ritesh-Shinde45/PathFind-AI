"""FastAPI application entrypoint for PathFind AI."""

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import SessionLocal, init_db
from app.routers import admin, auth, debt, genealogy, health, map_data, prevention, repairs, reports
from app.seed import seed_demo_data

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if settings.auto_seed_demo:
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "PathFind AI — Accessibility Infrastructure Intelligence & Prevention System "
        "for Pune Metro stations (Civil Court synthetic DEMO DATA)."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list + ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Uploaded evidence photos
uploads_dir = settings.upload_path
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")

# Register API routers
app.include_router(auth.router)
app.include_router(health.router)
app.include_router(map_data.router)
app.include_router(reports.router)
app.include_router(genealogy.router)
app.include_router(repairs.router)
app.include_router(debt.router)
app.include_router(prevention.router)
app.include_router(admin.router)

# Serve built React SPA when packaged in Docker/Cloud Run (./static)
STATIC_DIR = Path(__file__).resolve().parent.parent / "static"
if STATIC_DIR.exists():
    assets_dir = STATIC_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")
    samples_dir = STATIC_DIR / "demo-samples"
    if samples_dir.exists():
        app.mount("/demo-samples", StaticFiles(directory=str(samples_dir)), name="demo-samples")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        candidate = STATIC_DIR / full_path
        if full_path and candidate.exists() and candidate.is_file():
            return FileResponse(candidate)
        return FileResponse(STATIC_DIR / "index.html")
