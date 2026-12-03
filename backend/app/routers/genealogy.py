"""Failure Genealogy & Root-Cause Hypothesis validation routes."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AuditLog, RootCauseHypothesis
from app.schemas import HypothesisValidationUpdate, RootCauseHypothesisOut
from app.services.genealogy_service import get_genealogy_overview

router = APIRouter(prefix="/api/genealogy", tags=["Failure Genealogy"])


@router.get("")
def get_genealogy(
    cluster_key: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return get_genealogy_overview(db=db, cluster_key=cluster_key)


@router.patch("/hypotheses/{hypothesis_id}", response_model=RootCauseHypothesisOut)
def validate_hypothesis(
    hypothesis_id: int,
    payload: HypothesisValidationUpdate,
    db: Session = Depends(get_db),
):
    hyp = db.query(RootCauseHypothesis).filter(RootCauseHypothesis.id == hypothesis_id).first()
    if not hyp:
        raise HTTPException(status_code=404, detail="Hypothesis not found")

    hyp.validation_status = payload.validation_status
    hyp.validated_by = payload.validated_by
    hyp.inspector_notes = payload.inspector_notes

    db.add(
        AuditLog(
            action="hypothesis_validation_updated",
            entity_type="root_cause_hypotheses",
            entity_id=str(hypothesis_id),
            actor=payload.validated_by,
            details={"status": payload.validation_status, "title": hyp.hypothesis_title},
            is_demo_data=hyp.is_demo_data,
        )
    )
    db.commit()
    db.refresh(hyp)
    return hyp
