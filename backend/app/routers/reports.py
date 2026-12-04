"""Defect reporting, image upload, and Gemini Vision structured analysis routes."""

import uuid
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.models import (
    AccessibilityReport,
    AuditLog,
    DefectEvent,
    EvidenceImage,
    InfrastructureAsset,
    PedestrianSegment,
    User,
)
from app.schemas import ImageAnalysisResponse, ReportCreate, ReportCreatedResponse, ReportOut
from app.services.auth_service import get_optional_current_user
from app.services.debt_service import SEVERITY_NUMERIC, compute_accessibility_debt, compute_repair_priorities
from app.services.gemini_service import analyze_infrastructure_image
from app.services.genealogy_service import haversine_meters, link_report_genealogy
from app.services.prevention_service import refresh_preventive_recommendations

router = APIRouter(prefix="/api/reports", tags=["Reports & AI Analysis"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


@router.post("/analyze-image", response_model=ImageAnalysisResponse)
async def upload_and_analyze_image(
    file: UploadFile = File(...),
    context_hint: str = Form(default=""),
    image_role: str = Form(default="defect"),
    db: Session = Depends(get_db),
):
    """Upload a photo and analyze it with Gemini Vision (or explicitly labelled DEMO MODE)."""
    settings = get_settings()
    orig_name = file.filename or "upload.jpg"
    ext = Path(orig_name).suffix.lower() or ".jpg"
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image extension '{ext}'. Allowed: {sorted(ALLOWED_EXTENSIONS)}",
        )

    stored_name = f"{uuid.uuid4().hex}{ext}"
    dest_path = settings.upload_path / stored_name
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image is empty.")
    dest_path.write_bytes(content)

    try:
        result = analyze_infrastructure_image(
            file_path=dest_path,
            original_filename=orig_name,
            context_hint=context_hint,
        )
    except ValueError as exc:
        dest_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    analysis_dict = result["analysis"].model_dump()
    img_record = EvidenceImage(
        image_role=image_role,
        file_path=f"/uploads/{stored_name}",
        original_filename=orig_name,
        mime_type=file.content_type or "image/jpeg",
        ai_mode=result["ai_mode"],
        raw_ai_output=analysis_dict,
        is_demo_data=True,
    )
    db.add(img_record)
    db.add(
        AuditLog(
            action="image_analyzed",
            entity_type="evidence_images",
            entity_id=stored_name,
            actor="citizen_or_inspector",
            details={"ai_mode": result["ai_mode"], "defect_category": analysis_dict.get("defect_category")},
            is_demo_data=True,
        )
    )
    db.commit()
    db.refresh(img_record)

    return ImageAnalysisResponse(
        image_id=img_record.id,
        image_url=img_record.file_path,
        ai_mode=result["ai_mode"],
        model_used=result["model_used"],
        demo_mode_notice=result["demo_mode_notice"],
        is_demo_data=True,
        analysis=result["analysis"],
    )


@router.get("", response_model=list[ReportOut])
def list_reports(
    status: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(AccessibilityReport)
    if status:
        q = q.filter(AccessibilityReport.current_status == status)
    if category:
        q = q.filter(AccessibilityReport.defect_category == category)
    return q.order_by(AccessibilityReport.observed_at.desc()).all()


@router.get("/{report_id}", response_model=ReportOut)
def get_report(report_id: int, db: Session = Depends(get_db)):
    rep = db.query(AccessibilityReport).filter(AccessibilityReport.id == report_id).first()
    if not rep:
        raise HTTPException(status_code=404, detail="Report not found")
    return rep


@router.post("", response_model=ReportCreatedResponse)
def create_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_current_user),
):
    """Create a structured defect report, link failure genealogy, update debt & recommendations."""
    count = db.query(AccessibilityReport).count()
    report_code = f"RPT-{count + 1:04d}"

    # Snap to existing asset within 35m, or create a new InfrastructureAsset dynamically from user upload
    asset_id = payload.asset_id
    if asset_id is None:
        nearest_asset = None
        min_d = 35.0
        for asset in db.query(InfrastructureAsset).all():
            d = haversine_meters(payload.latitude, payload.longitude, asset.latitude, asset.longitude)
            if d < min_d:
                min_d = d
                nearest_asset = asset
        if nearest_asset:
            asset_id = nearest_asset.id
        else:
            asset_count = db.query(InfrastructureAsset).count()
            node_id = f"NODE-USER-{asset_count + 1:04d}"
            new_asset = InfrastructureAsset(
                asset_code=f"LOC-{asset_count + 1:04d}",
                name=payload.title[:120],
                asset_type="reported_spot",
                station_name=payload.station_name,
                latitude=payload.latitude,
                longitude=payload.longitude,
                accessibility_status="blocked" if payload.severity in ("critical", "high") else "partially_accessible",
                evidence_source=payload.evidence_source,
                evidence_confidence=payload.evidence_confidence,
                node_id=node_id,
                is_demo_data=False,
                notes=payload.description[:250],
            )
            db.add(new_asset)
            db.flush()
            asset_id = new_asset.id

    segment_id = payload.segment_id
    if segment_id is None and asset_id is not None:
        linked_asset = db.query(InfrastructureAsset).filter(InfrastructureAsset.id == asset_id).first()
        if linked_asset:
            seg = (
                db.query(PedestrianSegment)
                .filter(
                    (PedestrianSegment.from_node == linked_asset.node_id)
                    | (PedestrianSegment.to_node == linked_asset.node_id)
                )
                .first()
            )
            if seg:
                segment_id = seg.id

    sev_score = SEVERITY_NUMERIC.get(payload.severity, 3.0)
    report = AccessibilityReport(
        report_code=report_code,
        title=payload.title,
        description=payload.description,
        station_name=payload.station_name,
        asset_id=asset_id,
        segment_id=segment_id,
        reporter_id=current_user.id if current_user else None,
        latitude=payload.latitude,
        longitude=payload.longitude,
        defect_category=payload.defect_category,
        severity=payload.severity,
        severity_score=sev_score,
        affected_mobility_groups=payload.affected_mobility_groups or ["Wheelchair users", "General pedestrians"],
        temporary_or_permanent=payload.temporary_or_permanent,
        evidence_source=payload.evidence_source,
        evidence_confidence=payload.evidence_confidence,
        ai_mode=payload.ai_mode,
        ai_analysis_json=payload.ai_analysis_json,
        current_status="open",
        is_demo_data=False,
    )
    db.add(report)
    db.flush()

    # Attach uploaded evidence image if provided
    if payload.image_id:
        img = db.query(EvidenceImage).filter(EvidenceImage.id == payload.image_id).first()
        if img:
            img.report_id = report.id

    # Mark linked segment impaired when critical/high defect reported
    if segment_id and payload.severity in ("critical", "high"):
        seg = db.query(PedestrianSegment).filter(PedestrianSegment.id == segment_id).first()
        if seg:
            seg.is_accessible = False
            seg.obstructions = payload.defect_category
            seg.evidence_source = payload.evidence_source

    db.add(
        DefectEvent(
            report_id=report.id,
            event_type="reported",
            summary=f"Report {report_code} created: {payload.title} ({payload.defect_category}, {payload.severity}).",
            actor_role=current_user.role if current_user else "citizen",
            evidence_source=payload.evidence_source,
            metadata_json={"ai_mode": payload.ai_mode, "confidence": payload.evidence_confidence},
            is_demo_data=False,
        )
    )
    db.add(
        AuditLog(
            action="defect_report_created",
            entity_type="accessibility_reports",
            entity_id=report_code,
            actor=current_user.email if current_user and current_user.email else "citizen_or_inspector",
            details={
                "category": payload.defect_category,
                "severity": payload.severity,
                "sandbox_contact": "riteshdadashinde472@gmail.com",
            },
            is_demo_data=False,
        )
    )

    genealogy_info = link_report_genealogy(db, report)
    db.commit()

    # Update Accessibility Debt snapshot & Preventive Recommendations
    compute_accessibility_debt(db, record_snapshot=True)
    refresh_preventive_recommendations(db)
    priorities = compute_repair_priorities(db)
    this_priority = next((p["priority_score"] for p in priorities if p["report_id"] == report.id), sev_score * 5.0)

    db.refresh(report)
    return ReportCreatedResponse(
        report=ReportOut.model_validate(report),
        genealogy_matches_created=genealogy_info["matches_created"],
        detected_cluster_key=genealogy_info["cluster_key"],
        recurrence_detected=genealogy_info["recurrence_detected"],
        hypotheses_generated=genealogy_info["hypotheses_generated"],
        priority_score=this_priority,
    )
