"""Email + OTP login and signup API routes."""

from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.services.auth_service import (
    get_required_current_user,
    request_email_otp,
    verify_email_otp,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


class OtpRequestPayload(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    full_name: Optional[str] = Field(default=None, max_length=120)
    role: Literal["citizen", "inspector"] = "citizen"


class OtpVerifyPayload(BaseModel):
    email: str = Field(..., min_length=5, max_length=160)
    otp: str = Field(..., min_length=6, max_length=6)


@router.post("/request-otp")
def api_request_otp(payload: OtpRequestPayload, db: Session = Depends(get_db)):
    try:
        return request_email_otp(
            db=db,
            email=payload.email,
            full_name=payload.full_name,
            role=payload.role,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/verify-otp")
def api_verify_otp(payload: OtpVerifyPayload, db: Session = Depends(get_db)):
    try:
        return verify_email_otp(db=db, email=payload.email, otp=payload.otp)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.get("/me")
def api_get_me(user: User = Depends(get_required_current_user)):
    return {
        "id": user.id,
        "email": user.email,
        "username": user.username,
        "full_name": user.full_name,
        "role": user.role,
    }
