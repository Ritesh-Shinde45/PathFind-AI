"""Inspector/Admin dashboard, audit log, and demo reset routes."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import (
    AccessibilityDebtHistory,
    AccessibilityReport,
    AuditLog,
    DefectEvent,
    EvidenceImage,
    FailureRelationship,
    InfrastructureAsset,
    PedestrianSegment,
    PreventiveRecommendation,
    RepairIntervention,
    RootCauseHypothesis,
    VerificationEvent,
)
from app.seed import seed_demo_data

router = APIRouter(prefix="/api/admin", tags=["Inspector & Admin"])


@router.get("/overview")
def get_admin_overview(db: Session = Depends(get_db)):
    settings = get_settings()
    logs = db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(40).all()
    images = db.query(EvidenceImage).order_by(EvidenceImage.uploaded_at.desc()).limit(20).all()
    hypotheses = db.query(RootCauseHypothesis).order_by(RootCauseHypothesis.confidence.desc()).all()

    return {
        "is_demo_data": True,
        "system": {
            "ai_mode": "demo_mode" if settings.ai_demo_mode else "gemini",
            "gemini_model": settings.gemini_model,
            "database_backend": "postgresql+postgis" if settings.is_postgres else "sqlite_demo_fallback",
            "demo_station_name": settings.demo_station_name,
        },
        "counts": {
            "assets": db.query(InfrastructureAsset).count(),
            "segments": db.query(PedestrianSegment).count(),
            "reports": db.query(AccessibilityReport).count(),
            "repairs": db.query(RepairIntervention).count(),
            "hypotheses": len(hypotheses),
            "recommendations": db.query(PreventiveRecommendation).count(),
            "evidence_images": db.query(EvidenceImage).count(),
        },
        "audit_logs": [
            {
                "id": log.id,
                "action": log.action,
                "entity_type": log.entity_type,
                "entity_id": log.entity_id,
                "actor": log.actor,
                "details": log.details,
                "created_at": log.created_at.isoformat(),
            }
            for log in logs
        ],
        "recent_images": [
            {
                "id": img.id,
                "image_role": img.image_role,
                "file_path": img.file_path,
                "original_filename": img.original_filename,
                "ai_mode": img.ai_mode,
                "uploaded_at": img.uploaded_at.isoformat(),
            }
            for img in images
        ],
    }


@router.post("/reset-demo")
def reset_demo_dataset(db: Session = Depends(get_db)):
    seed_demo_data(db, force_reset=True)
    return {
        "status": "ok",
        "message": "Optional sample dataset loaded.",
    }


@router.post("/clear-data")
def clear_all_data(db: Session = Depends(get_db)):
    """Clear all reports, assets, segments, repairs, and recommendations for a clean slate."""
    for model in [
        AuditLog,
        AccessibilityDebtHistory,
        PreventiveRecommendation,
        VerificationEvent,
        RepairIntervention,
        RootCauseHypothesis,
        FailureRelationship,
        EvidenceImage,
        DefectEvent,
        AccessibilityReport,
        PedestrianSegment,
        InfrastructureAsset,
    ]:
        db.query(model).delete()
    db.commit()
    return {"status": "ok", "message": "All reports and map data cleared."}
