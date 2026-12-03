"""Repair prioritization, intervention logging, before/after comparison, and verification routes."""

from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import EvidenceImage, RepairIntervention
from app.schemas import (
    BeforeAfterComparisonResult,
    RepairCreate,
    RepairOut,
    VerificationCreate,
    VerificationOut,
)
from app.services.debt_service import compute_accessibility_debt, compute_repair_priorities
from app.services.gemini_service import compare_before_after_images
from app.services.repair_service import (
    create_repair_intervention,
    get_durability_summary,
    record_verification_event,
)

router = APIRouter(prefix="/api/repairs", tags=["Repairs & Verification"])


@router.get("/priorities")
def get_repair_priorities(db: Session = Depends(get_db)):
    return {
        "is_demo_data": True,
        "station_name": "Civil Court Metro Station",
        "items": compute_repair_priorities(db),
    }


@router.get("/durability")
def get_repair_durability(db: Session = Depends(get_db)):
    return get_durability_summary(db)


@router.post("/interventions", response_model=RepairOut)
def log_repair_intervention(payload: RepairCreate, db: Session = Depends(get_db)):
    try:
        return create_repair_intervention(db=db, payload=payload)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.post("/compare-evidence", response_model=BeforeAfterComparisonResult)
async def compare_repair_evidence(
    repair_id: int = Form(...),
    after_file: UploadFile = File(...),
    before_image_id: Optional[int] = Form(default=None),
    context_notes: str = Form(default=""),
    db: Session = Depends(get_db),
):
    """Upload an after-repair photo and compare with prior defect evidence without auto-marking repaired."""
    import uuid

    repair = db.query(RepairIntervention).filter(RepairIntervention.id == repair_id).first()
    if not repair:
        raise HTTPException(status_code=404, detail="Repair intervention not found")

    settings = get_settings()
    orig_name = after_file.filename or "after.jpg"
    ext = Path(orig_name).suffix.lower() or ".jpg"
    if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
        raise HTTPException(status_code=400, detail="Unsupported image format")

    stored_name = f"after_{uuid.uuid4().hex}{ext}"
    after_path = settings.upload_path / stored_name
    after_path.write_bytes(await after_file.read())

    # Resolve before image if linked to report or explicitly specified
    before_img = None
    if before_image_id:
        before_img = db.query(EvidenceImage).filter(EvidenceImage.id == before_image_id).first()
    if not before_img:
        before_img = (
            db.query(EvidenceImage)
            .filter(EvidenceImage.report_id == repair.report_id)
            .order_by(EvidenceImage.uploaded_at.asc())
            .first()
        )

    before_path = None
    if before_img:
        candidate = settings.upload_path / Path(before_img.file_path).name
        if candidate.exists():
            before_path = candidate

    comparison = compare_before_after_images(
        before_path=before_path,
        after_path=after_path,
        context_notes=context_notes,
    )

    after_img_record = EvidenceImage(
        report_id=repair.report_id,
        image_role="after",
        file_path=f"/uploads/{stored_name}",
        original_filename=orig_name,
        mime_type=after_file.content_type or "image/jpeg",
        ai_mode=comparison.ai_mode,
        raw_ai_output=comparison.model_dump(),
        is_demo_data=True,
    )
    db.add(after_img_record)
    db.commit()
    db.refresh(after_img_record)

    # Attach uploaded image id in summary metadata for convenience
    result_dict = comparison.model_dump()
    result_dict["after_image_id"] = after_img_record.id
    result_dict["after_image_url"] = after_img_record.file_path
    return result_dict


@router.post("/verify", response_model=VerificationOut)
def verify_repair(payload: VerificationCreate, db: Session = Depends(get_db)):
    try:
        ver = record_verification_event(db=db, payload=payload)
        compute_accessibility_debt(db, record_snapshot=True)
        return ver
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
