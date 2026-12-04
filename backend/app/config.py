"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for PathFind AI backend."""

    app_name: str = "PathFind AI API"
    app_version: str = "1.0.0"
    app_env: str = "development"

    # Database: PostgreSQL+PostGIS in production, SQLite DEMO fallback locally
    database_url: str = "sqlite:///./pathfind_demo.db"

    # Gemini API configuration (never expose to frontend)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    # Demo station configuration (Civil Court Pune Metro Station)
    demo_station_name: str = "Civil Court Metro Station"
    demo_station_lat: float = 18.5308
    demo_station_lon: float = 73.8475
    demo_contact_email: str = "riteshdadashinde472@gmail.com"

    # Storage & CORS
    upload_dir: str = "./uploads"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:8000,http://127.0.0.1:8000,"
        "capacitor://localhost,http://localhost"
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def is_postgres(self) -> bool:
        return self.database_url.startswith("postgresql")

    @property
    def ai_demo_mode(self) -> bool:
        return not bool(self.gemini_api_key and self.gemini_api_key.strip())

    @property
    def upload_path(self) -> Path:
        path = Path(self.upload_dir)
        path.mkdir(parents=True, exist_ok=True)
        return path

    @property
    def cors_origin_list(self) -> List[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
