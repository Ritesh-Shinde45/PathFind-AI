"""Map assets, pedestrian network segments, and NetworkX breakpoint analysis routes."""

from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import AuditLog, InfrastructureAsset, PedestrianSegment
from app.schemas import InfrastructureAssetOut, PedestrianSegmentOut
from app.services.network_service import analyze_pedestrian_network

router = APIRouter(prefix="/api/map", tags=["Map & Pedestrian Network"])


class SegmentStatusUpdate(BaseModel):
    is_accessible: Optional[bool] = None
    evidence_source: str = "field_verified"
    evidence_confidence: float = 0.9
    obstructions: str = "none"
    actor: str = "Inspector (Demo)"


@router.get("/overview")
def get_map_overview(
    origin_node: str = Query(default="NODE-METRO-MAIN-GATE"),
    destination_node: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    assets = db.query(InfrastructureAsset).all()
    segments = db.query(PedestrianSegment).all()
    network_analysis = analyze_pedestrian_network(
        db=db, origin_node=origin_node, destination_node=destination_node
    )
    return {
        "station_name": "Civil Court Metro Station",
        "is_demo_data": True,
        "assets": [InfrastructureAssetOut.model_validate(a) for a in assets],
        "segments": [PedestrianSegmentOut.model_validate(s) for s in segments],
        "network_analysis": network_analysis,
    }


@router.get("/network-analysis")
def get_network_analysis(
    origin_node: str = Query(default="NODE-METRO-MAIN-GATE"),
    destination_node: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    return analyze_pedestrian_network(
        db=db, origin_node=origin_node, destination_node=destination_node
    )


@router.patch("/segments/{segment_id}")
def update_segment_status(
    segment_id: int,
    payload: SegmentStatusUpdate,
    db: Session = Depends(get_db),
):
    seg = db.query(PedestrianSegment).filter(PedestrianSegment.id == segment_id).first()
    if not seg:
        raise HTTPException(status_code=404, detail="Segment not found")

    seg.is_accessible = payload.is_accessible
    seg.evidence_source = payload.evidence_source
    seg.evidence_confidence = payload.evidence_confidence
    seg.obstructions = payload.obstructions

    db.add(
        AuditLog(
            action="segment_accessibility_updated",
            entity_type="pedestrian_segments",
            entity_id=seg.segment_code,
            actor=payload.actor,
            details={
                "is_accessible": payload.is_accessible,
                "evidence_source": payload.evidence_source,
            },
            is_demo_data=seg.is_demo_data,
        )
    )
    db.commit()
    db.refresh(seg)
    return PedestrianSegmentOut.model_validate(seg)
