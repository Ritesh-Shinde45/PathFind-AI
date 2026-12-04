"""Health check and system mode endpoint."""

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    settings = get_settings()
    db_ok = True
    try:
        db.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    return {
        "status": "ok" if db_ok else "degraded",
        "app_name": settings.app_name,
        "version": settings.app_version,
        "database_connected": db_ok,
        "database_backend": "postgresql+postgis" if settings.is_postgres else "sqlite_demo_fallback",
        "ai_mode": "demo_mode" if settings.ai_demo_mode else "gemini",
        "gemini_model": settings.gemini_model,
        "demo_contact_email": settings.demo_contact_email,
        "demo_station": {
            "name": settings.demo_station_name,
            "lat": settings.demo_station_lat,
            "lon": settings.demo_station_lon,
            "is_demo_data": True,
        },
    }
