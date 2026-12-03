"""Accessibility Debt Index routes."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import DebtWeightsConfig
from app.services.debt_service import compute_accessibility_debt

router = APIRouter(prefix="/api/debt", tags=["Accessibility Debt Index"])


@router.get("")
def get_accessibility_debt(
    severity_weight: float = Query(default=1.0, ge=0.1, le=5.0),
    duration_weight: float = Query(default=1.0, ge=0.1, le=5.0),
    mobility_weight: float = Query(default=1.0, ge=0.1, le=5.0),
    confidence_weight: float = Query(default=1.0, ge=0.1, le=5.0),
    recurrence_multiplier: float = Query(default=1.35, ge=1.0, le=3.0),
    db: Session = Depends(get_db),
):
    cfg = DebtWeightsConfig(
        severity_weight=severity_weight,
        duration_weight=duration_weight,
        mobility_weight=mobility_weight,
        confidence_weight=confidence_weight,
        recurrence_multiplier=recurrence_multiplier,
    )
    return compute_accessibility_debt(db=db, weights=cfg, record_snapshot=False)


@router.post("/recalculate")
def recalculate_and_snapshot_debt(
    weights: DebtWeightsConfig,
    db: Session = Depends(get_db),
):
    return compute_accessibility_debt(db=db, weights=weights, record_snapshot=True)
