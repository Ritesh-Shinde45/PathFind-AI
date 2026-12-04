"""SQLAlchemy models for PathFind AI (13 core tables with PostGIS/SQLite support)."""

from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.config import get_settings
from app.database import Base

settings = get_settings()

if settings.is_postgres:
    from geoalchemy2 import Geometry

    def point_column():
        return mapped_column(
            Geometry(geometry_type="POINT", srid=4326, spatial_index=True),
            nullable=True,
        )

    def linestring_column():
        return mapped_column(
            Geometry(geometry_type="LINESTRING", srid=4326, spatial_index=True),
            nullable=True,
        )
else:

    def point_column():
        return mapped_column(Text, nullable=True)

    def linestring_column():
        return mapped_column(Text, nullable=True)


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    email: Mapped[Optional[str]] = mapped_column(String(160), unique=True, nullable=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="citizen", nullable=False)
    organization: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class OtpVerification(Base):
    __tablename__ = "otp_verifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    email: Mapped[str] = mapped_column(String(160), nullable=False, index=True)
    otp_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    full_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    role: Mapped[str] = mapped_column(String(32), default="citizen", nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    consumed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class InfrastructureAsset(Base):
    __tablename__ = "infrastructure_assets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    asset_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    asset_type: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    station_name: Mapped[str] = mapped_column(String(120), default="Civil Court Metro Station", index=True)
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    geom: Mapped[Optional[Any]] = point_column()
    accessibility_status: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    evidence_source: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    evidence_confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    node_id: Mapped[str] = mapped_column(String(64), nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class PedestrianSegment(Base):
    __tablename__ = "pedestrian_segments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    segment_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    station_name: Mapped[str] = mapped_column(String(120), default="Civil Court Metro Station", index=True)
    segment_type: Mapped[str] = mapped_column(String(48), nullable=False)  # footpath, crossing, connection, ramp
    from_node: Mapped[str] = mapped_column(String(64), nullable=False)
    to_node: Mapped[str] = mapped_column(String(64), nullable=False)
    from_lat: Mapped[float] = mapped_column(Float, nullable=False)
    from_lon: Mapped[float] = mapped_column(Float, nullable=False)
    to_lat: Mapped[float] = mapped_column(Float, nullable=False)
    to_lon: Mapped[float] = mapped_column(Float, nullable=False)
    coordinates_json: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    geom: Mapped[Optional[Any]] = linestring_column()
    length_m: Mapped[float] = mapped_column(Float, default=50.0, nullable=False)

    # Accessibility attributes
    footpath_available: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    width_m: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    slope_percent: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    surface_quality: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    ramp_available: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)
    tactile_paving_continuity: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    obstructions: Mapped[str] = mapped_column(String(64), default="unknown", nullable=False)

    # Provenance & confidence
    evidence_source: Mapped[str] = mapped_column(String(32), default="unknown", nullable=False)
    evidence_confidence: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    is_accessible: Mapped[Optional[bool]] = mapped_column(Boolean, nullable=True)  # None => Unknown (never accessible!)
    is_critical_breakpoint: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class AccessibilityReport(Base):
    __tablename__ = "accessibility_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    report_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    station_name: Mapped[str] = mapped_column(String(120), default="Civil Court Metro Station", index=True)
    asset_id: Mapped[Optional[int]] = mapped_column(ForeignKey("infrastructure_assets.id"), nullable=True)
    segment_id: Mapped[Optional[int]] = mapped_column(ForeignKey("pedestrian_segments.id"), nullable=True)
    reporter_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)

    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    geom: Mapped[Optional[Any]] = point_column()

    defect_category: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    severity: Mapped[str] = mapped_column(String(24), nullable=False)  # low, medium, high, critical
    severity_score: Mapped[float] = mapped_column(Float, default=3.0, nullable=False)
    affected_mobility_groups: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    temporary_or_permanent: Mapped[str] = mapped_column(String(24), default="unknown", nullable=False)

    evidence_source: Mapped[str] = mapped_column(String(32), default="citizen_reported", nullable=False)
    evidence_confidence: Mapped[float] = mapped_column(Float, default=0.75, nullable=False)
    ai_mode: Mapped[str] = mapped_column(String(24), default="demo_mode", nullable=False)
    ai_analysis_json: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)

    current_status: Mapped[str] = mapped_column(String(32), default="open", nullable=False, index=True)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    observed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    events: Mapped[list["DefectEvent"]] = relationship(
        "DefectEvent", back_populates="report", cascade="all, delete-orphan"
    )
    images: Mapped[list["EvidenceImage"]] = relationship(
        "EvidenceImage", back_populates="report", cascade="all, delete-orphan"
    )
    repairs: Mapped[list["RepairIntervention"]] = relationship(
        "RepairIntervention", back_populates="report", cascade="all, delete-orphan"
    )


class DefectEvent(Base):
    """Immutable historical event log for every defect state transition."""

    __tablename__ = "defect_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(
        String(48), nullable=False, index=True
    )  # reported, recurrence_detected, repair_started, repair_completed, verification_logged, reopened
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    actor_role: Mapped[str] = mapped_column(String(32), default="citizen", nullable=False)
    evidence_source: Mapped[str] = mapped_column(String(32), default="citizen_reported", nullable=False)
    metadata_json: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    occurred_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    report: Mapped["AccessibilityReport"] = relationship("AccessibilityReport", back_populates="events")


class EvidenceImage(Base):
    __tablename__ = "evidence_images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    report_id: Mapped[Optional[int]] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=True, index=True)
    verification_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    image_role: Mapped[str] = mapped_column(String(24), default="defect", nullable=False)  # defect, before, after, analysis
    file_path: Mapped[str] = mapped_column(String(255), nullable=False)
    original_filename: Mapped[str] = mapped_column(String(160), nullable=False)
    mime_type: Mapped[str] = mapped_column(String(64), default="image/jpeg", nullable=False)
    ai_mode: Mapped[str] = mapped_column(String(24), default="demo_mode", nullable=False)
    raw_ai_output: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    uploaded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    report: Mapped[Optional["AccessibilityReport"]] = relationship("AccessibilityReport", back_populates="images")


class FailureRelationship(Base):
    """Connects related failure reports & interventions in a Failure Genealogy graph."""

    __tablename__ = "failure_relationships"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cluster_key: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    source_report_id: Mapped[int] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=False, index=True)
    target_report_id: Mapped[int] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=False, index=True)
    relationship_type: Mapped[str] = mapped_column(
        String(48), nullable=False
    )  # recurrence_after_repair, spatial_cluster, shared_root_pattern
    spatial_distance_m: Mapped[float] = mapped_column(Float, nullable=False)
    days_apart: Mapped[float] = mapped_column(Float, nullable=False)
    category_match_score: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)
    similarity_score: Mapped[float] = mapped_column(Float, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class RootCauseHypothesis(Base):
    __tablename__ = "root_cause_hypotheses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    cluster_key: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    report_id: Mapped[Optional[int]] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=True, index=True)
    hypothesis_title: Mapped[str] = mapped_column(String(160), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    evidence_summary: Mapped[str] = mapped_column(Text, nullable=False)
    suggested_field_check: Mapped[str] = mapped_column(Text, nullable=False)
    validation_status: Mapped[str] = mapped_column(
        String(32), default="pending_validation", nullable=False
    )  # pending_validation, validated, rejected, needs_field_study
    validated_by: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    inspector_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)


class RepairIntervention(Base):
    __tablename__ = "repair_interventions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    intervention_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=False, index=True)
    action_taken: Mapped[str] = mapped_column(String(200), nullable=False)
    intervention_type: Mapped[str] = mapped_column(
        String(48), default="temporary_clearance", nullable=False
    )  # temporary_clearance, physical_repair, signage, structural_redesign
    performed_by: Mapped[str] = mapped_column(String(100), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    cost_estimate_inr: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="completed_pending_verification", nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    performed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    report: Mapped["AccessibilityReport"] = relationship("AccessibilityReport", back_populates="repairs")
    verifications: Mapped[list["VerificationEvent"]] = relationship(
        "VerificationEvent", back_populates="repair", cascade="all, delete-orphan"
    )


class VerificationEvent(Base):
    __tablename__ = "verification_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    repair_id: Mapped[int] = mapped_column(ForeignKey("repair_interventions.id"), nullable=False, index=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("accessibility_reports.id"), nullable=False, index=True)
    before_image_id: Mapped[Optional[int]] = mapped_column(ForeignKey("evidence_images.id"), nullable=True)
    after_image_id: Mapped[Optional[int]] = mapped_column(ForeignKey("evidence_images.id"), nullable=True)
    outcome: Mapped[str] = mapped_column(
        String(40), nullable=False
    )  # repair_verified, repair_incomplete, problem_still_exists, problem_returned, human_inspection_required
    verifier_name: Mapped[str] = mapped_column(String(100), nullable=False)
    ai_comparison_mode: Mapped[str] = mapped_column(String(24), default="demo_mode", nullable=False)
    ai_comparison_summary: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    inspector_notes: Mapped[str] = mapped_column(Text, nullable=False)
    recurrence_detected: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    days_since_repair: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    repair: Mapped["RepairIntervention"] = relationship("RepairIntervention", back_populates="verifications")


class AccessibilityDebtHistory(Base):
    __tablename__ = "accessibility_debt_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    station_name: Mapped[str] = mapped_column(String(120), default="Civil Court Metro Station", index=True)
    overall_normalized_score: Mapped[float] = mapped_column(Float, nullable=False)
    wheelchair_score: Mapped[float] = mapped_column(Float, nullable=False)
    visual_score: Mapped[float] = mapped_column(Float, nullable=False)
    elderly_score: Mapped[float] = mapped_column(Float, nullable=False)
    general_score: Mapped[float] = mapped_column(Float, nullable=False)
    raw_debt_total: Mapped[float] = mapped_column(Float, nullable=False)
    weights_used: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    open_defect_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    calculated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class PreventiveRecommendation(Base):
    __tablename__ = "preventive_recommendations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    recommendation_code: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    cluster_key: Mapped[Optional[str]] = mapped_column(String(80), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    recommended_action: Mapped[str] = mapped_column(Text, nullable=False)
    supporting_evidence: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    related_locations: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    contributing_factors: Mapped[list] = mapped_column(JSON, default=list, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    suggested_field_investigation: Mapped[str] = mapped_column(Text, nullable=False)
    priority_level: Mapped[str] = mapped_column(String(24), default="high", nullable=False)
    status: Mapped[str] = mapped_column(String(32), default="proposed", nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    generated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    action: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(64), nullable=False)
    entity_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    actor: Mapped[str] = mapped_column(String(80), default="system", nullable=False)
    details: Mapped[dict] = mapped_column(JSON, default=dict, nullable=False)
    is_demo_data: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
