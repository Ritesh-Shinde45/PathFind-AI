"""Email + OTP Authentication service (real SMTP delivery + sandbox preview fallback)."""

import base64
import hashlib
import hmac
import json
import logging
import secrets
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from typing import Any, Dict, Optional

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import AuditLog, OtpVerification, User

logger = logging.getLogger(__name__)


def _ensure_tz(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _hash_otp(email: str, otp: str, secret: str) -> str:
    payload = f"{email.strip().lower()}:{otp.strip()}".encode("utf-8")
    return hmac.new(secret.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def create_session_token(user: User) -> str:
    settings = get_settings()
    exp = int((datetime.now(timezone.utc) + timedelta(days=7)).timestamp())
    body = {
        "uid": user.id,
        "email": user.email or user.username,
        "role": user.role,
        "exp": exp,
    }
    raw = base64.urlsafe_b64encode(json.dumps(body, separators=(",", ":")).encode("utf-8")).decode("utf-8")
    sig = hmac.new(settings.auth_secret.encode("utf-8"), raw.encode("utf-8"), hashlib.sha256).hexdigest()
    return f"{raw}.{sig}"


def decode_session_token(token: str) -> Optional[Dict[str, Any]]:
    settings = get_settings()
    try:
        raw, sig = token.split(".", 1)
        expected = hmac.new(
            settings.auth_secret.encode("utf-8"), raw.encode("utf-8"), hashlib.sha256
        ).hexdigest()
        if not hmac.compare_digest(sig, expected):
            return None
        data = json.loads(base64.urlsafe_b64decode(raw.encode("utf-8")).decode("utf-8"))
        if int(data.get("exp", 0)) < int(datetime.now(timezone.utc).timestamp()):
            return None
        return data
    except Exception:
        return None


def _send_otp_email(to_email: str, otp_code: str) -> bool:
    settings = get_settings()
    if not settings.smtp_configured:
        return False
    msg = EmailMessage()
    msg["Subject"] = f"PathFind AI Verification Code: {otp_code}"
    msg["From"] = settings.smtp_from_email or settings.smtp_user
    msg["To"] = to_email
    msg.set_content(
        f"Your PathFind AI 6-digit verification code is: {otp_code}\n\n"
        f"This code expires in {settings.otp_expiry_minutes} minutes.\n"
        "If you did not request this code, you can ignore this email."
    )
    try:
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.starttls()
            server.login(settings.smtp_user, settings.smtp_password)
            server.send_message(msg)
        return True
    except Exception as exc:
        logger.warning("SMTP OTP send failed (%s); falling back to sandbox preview.", exc)
        return False


def request_email_otp(
    db: Session,
    email: str,
    full_name: Optional[str] = None,
    role: str = "citizen",
) -> Dict[str, Any]:
    settings = get_settings()
    clean_email = email.strip().lower()
    if "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        raise ValueError("Please enter a valid email address.")

    existing_user = db.query(User).filter(User.email == clean_email).first()
    otp_code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.otp_expiry_minutes)

    record = OtpVerification(
        email=clean_email,
        otp_hash=_hash_otp(clean_email, otp_code, settings.auth_secret),
        full_name=(full_name or "").strip() or (existing_user.full_name if existing_user else clean_email.split("@")[0]),
        role=role if role in ("citizen", "inspector") else "citizen",
        expires_at=expires_at,
    )
    db.add(record)
    db.add(
        AuditLog(
            action="otp_requested",
            entity_type="auth",
            entity_id=clean_email,
            actor=clean_email,
            details={"is_existing_user": bool(existing_user)},
            is_demo_data=False,
        )
    )
    db.commit()

    sent_via_smtp = _send_otp_email(clean_email, otp_code)
    result: Dict[str, Any] = {
        "email": clean_email,
        "is_existing_user": bool(existing_user),
        "expires_in_minutes": settings.otp_expiry_minutes,
        "delivery_mode": "smtp_email" if sent_via_smtp else "sandbox_preview",
        "message": (
            f"A 6-digit verification code has been sent to {clean_email}."
            if sent_via_smtp
            else f"SMTP not configured on server; use the sandbox verification code shown below for {clean_email}."
        ),
    }
    if not sent_via_smtp:
        result["sandbox_otp"] = otp_code
    return result


def verify_email_otp(db: Session, email: str, otp: str) -> Dict[str, Any]:
    settings = get_settings()
    clean_email = email.strip().lower()
    clean_otp = otp.strip()

    latest = (
        db.query(OtpVerification)
        .filter(OtpVerification.email == clean_email, OtpVerification.consumed.is_(False))
        .order_by(OtpVerification.created_at.desc())
        .first()
    )
    if not latest:
        raise ValueError("No active OTP found for this email. Please request a new code.")

    now = datetime.now(timezone.utc)
    if _ensure_tz(latest.expires_at) < now:
        latest.consumed = True
        db.commit()
        raise ValueError("This OTP has expired. Please request a new code.")

    if latest.attempts >= 5:
        latest.consumed = True
        db.commit()
        raise ValueError("Too many invalid attempts. Please request a new OTP.")

    expected_hash = _hash_otp(clean_email, clean_otp, settings.auth_secret)
    if not hmac.compare_digest(latest.otp_hash, expected_hash):
        latest.attempts += 1
        db.commit()
        raise ValueError("Invalid 6-digit OTP code. Please try again.")

    latest.consumed = True
    user = db.query(User).filter(User.email == clean_email).first()
    is_new = False
    if not user:
        is_new = True
        base_username = clean_email.split("@")[0][:50]
        username = base_username
        suffix = 1
        while db.query(User).filter(User.username == username).first():
            username = f"{base_username}_{suffix}"
            suffix += 1
        user = User(
            username=username,
            email=clean_email,
            full_name=latest.full_name or base_username,
            role=latest.role or "citizen",
            organization="PathFind Community",
            is_verified=True,
            is_demo_data=False,
        )
        db.add(user)
        db.flush()
    else:
        user.is_verified = True

    db.add(
        AuditLog(
            action="user_signed_in_otp",
            entity_type="users",
            entity_id=clean_email,
            actor=clean_email,
            details={"is_new_signup": is_new, "role": user.role},
            is_demo_data=False,
        )
    )
    db.commit()
    db.refresh(user)

    token = create_session_token(user)
    return {
        "access_token": token,
        "token_type": "bearer",
        "is_new_user": is_new,
        "user": {
            "id": user.id,
            "email": user.email,
            "username": user.username,
            "full_name": user.full_name,
            "role": user.role,
        },
    }


def get_optional_current_user(
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization.split(" ", 1)[1].strip()
    payload = decode_session_token(token)
    if not payload:
        return None
    return db.query(User).filter(User.id == payload.get("uid")).first()


def get_required_current_user(
    user: Optional[User] = Depends(get_optional_current_user),
) -> User:
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required. Sign in with Email & OTP.")
    return user
