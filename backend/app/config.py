"""Application configuration loaded from environment variables."""

import secrets
from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Runtime settings for PathFind AI backend."""

    app_name: str = "PathFind AI API"
    app_version: str = "1.1.0"
    app_env: str = "development"

    # Database: PostgreSQL+PostGIS in production, SQLite fallback locally
    database_url: str = "sqlite:///./pathfind_app.db"

    # Gemini API configuration (never expose to frontend)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.8-flash"

    # Optional automatic demo seeding (disabled by default so user uploads their own data)
    auto_seed_demo: bool = False

    # Email + OTP Authentication & Optional SMTP delivery
    auth_secret: str = secrets.token_urlsafe(32)
    otp_expiry_minutes: int = 10
    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from_email: str = "riteshdadashinde472@gmail.com"

    # Default map focus (Civil Court, Pune) & sandbox contact
    demo_station_name: str = "Pune Metro Corridor"
    demo_station_lat: float = 18.5308
    demo_station_lon: float = 73.8475
    demo_contact_email: str = "riteshdadashinde472@gmail.com"

    # Storage & CORS
    upload_dir: str = "./uploads"
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:8000,http://127.0.0.1:8000,"
        "capacitor://localhost,http://localhost,https://localhost"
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
    def smtp_configured(self) -> bool:
        return bool(self.smtp_host.strip() and self.smtp_user.strip() and self.smtp_password.strip())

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
