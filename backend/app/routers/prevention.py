"""Preventive Design Intelligence & Hotspot analytics routes."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import (
    AccessibilityReport,
    AuditLog,
    FailureRelationship,
    PedestrianSegment,
    PreventiveRecommendation,
)
from app.schemas import PreventiveRecommendationOut
from app.services.prevention_service import refresh_preventive_recommendations

router = APIRouter(prefix="/api/prevention", tags=["Preventive Intelligence & Hotspots"])


class RecommendationStatusUpdate(BaseModel):
    status: str
    actor: str = "Inspector (Demo)"


@router.get("/recommendations", response_model=list[PreventiveRecommendationOut])
def list_preventive_recommendations(
    refresh: bool = False,
    db: Session = Depends(get_db),
):
    if refresh:
        return refresh_preventive_recommendations(db)
    recs = (
        db.query(PreventiveRecommendation)
        .order_by(PreventiveRecommendation.confidence.desc(), PreventiveRecommendation.generated_at.desc())
        .all()
    )
    if not recs:
        return refresh_preventive_recommendations(db)
    return recs


@router.patch("/recommendations/{rec_id}", response_model=PreventiveRecommendationOut)
def update_recommendation_status(
    rec_id: int,
    payload: RecommendationStatusUpdate,
    db: Session = Depends(get_db),
):
    rec = db.query(PreventiveRecommendation).filter(PreventiveRecommendation.id == rec_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    rec.status = payload.status
    db.add(
        AuditLog(
            action="preventive_recommendation_status_changed",
            entity_type="preventive_recommendations",
            entity_id=rec.recommendation_code,
            actor=payload.actor,
            details={"new_status": payload.status},
            is_demo_data=rec.is_demo_data,
        )
    )
    db.commit()
    db.refresh(rec)
    return rec


@router.get("/hotspots")
def get_infrastructure_hotspots(db: Session = Depends(get_db)):
    reports = db.query(AccessibilityReport).all()
    segments = {s.id: s for s in db.query(PedestrianSegment).all()}
    rels = db.query(FailureRelationship).all()

    by_category: dict[str, int] = {}
    by_severity: dict[str, int] = {}
    by_evidence: dict[str, int] = {}
    hotspot_clusters: dict[str, dict] = {}

    for r in reports:
        by_category[r.defect_category] = by_category.get(r.defect_category, 0) + 1
        by_severity[r.severity] = by_severity.get(r.severity, 0) + 1
        by_evidence[r.evidence_source] = by_evidence.get(r.evidence_source, 0) + 1

        seg = segments.get(r.segment_id) if r.segment_id else None
        key = seg.segment_code if seg else f"LOC-{round(r.latitude, 4)}-{round(r.longitude, 4)}"
        bucket = hotspot_clusters.setdefault(
            key,
            {
                "hotspot_key": key,
                "location_name": seg.name if seg else r.station_name,
                "latitude": r.latitude,
                "longitude": r.longitude,
                "report_count": 0,
                "open_count": 0,
                "is_critical_breakpoint": bool(seg and seg.is_critical_breakpoint),
                "categories": set(),
            },
        )
        bucket["report_count"] += 1
        if r.current_status in ("open", "reopened", "repair_pending_verification"):
            bucket["open_count"] += 1
        bucket["categories"].add(r.defect_category)

    hotspots_list = []
    for item in hotspot_clusters.values():
        item["categories"] = sorted(item["categories"])
        hotspots_list.append(item)
    hotspots_list.sort(key=lambda x: (x["report_count"], x["open_count"]), reverse=True)

    return {
        "is_demo_data": True,
        "station_name": "Civil Court Metro Station",
        "total_reports": len(reports),
        "total_genealogy_links": len(rels),
        "by_category": by_category,
        "by_severity": by_severity,
        "by_evidence_source": by_evidence,
        "hotspots": hotspots_list,
    }
