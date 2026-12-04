"""Pydantic schemas for PathFind AI API."""

from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field

MobilityGroup = Literal[
    "Wheelchair users",
    "Blind and low-vision pedestrians",
    "Elderly pedestrians",
    "General pedestrians",
]

EvidenceSource = Literal[
    "field_verified",
    "citizen_reported",
    "ai_predicted",
    "unknown",
]

VerificationOutcome = Literal[
    "repair_verified",
    "repair_incomplete",
    "problem_still_exists",
    "problem_returned",
    "human_inspection_required",
]


class GeminiDefectAnalysis(BaseModel):
    """Structured JSON returned by Gemini Vision (or explicitly labelled DEMO MODE)."""

    defect_category: str
    observed_facts: List[str] = Field(default_factory=list)
    severity: str
    affected_mobility_groups: List[str] = Field(default_factory=list)
    temporary_or_permanent: Literal["temporary", "permanent", "unknown"] = "unknown"
    confidence: float = Field(ge=0.0, le=1.0)
    possible_root_causes: List[str] = Field(default_factory=list)
    recommended_inspection: List[str] = Field(default_factory=list)
    evidence_limitations: List[str] = Field(default_factory=list)


class ImageAnalysisResponse(BaseModel):
    image_id: int
    image_url: str
    ai_mode: Literal["gemini", "demo_mode"]
    model_used: str
    demo_mode_notice: Optional[str] = None
    is_demo_data: bool = True
    analysis: GeminiDefectAnalysis


class BeforeAfterComparisonResult(BaseModel):
    ai_mode: Literal["gemini", "demo_mode"]
    model_used: str
    demo_mode_notice: Optional[str] = None
    before_observed_facts: List[str]
    after_observed_facts: List[str]
    visual_change_summary: str
    suggested_outcome: VerificationOutcome
    confidence: float
    evidence_limitations: List[str]
    requires_human_confirmation: bool = True


class InfrastructureAssetOut(BaseModel):
    id: int
    asset_code: str
    name: str
    asset_type: str
    station_name: str
    latitude: float
    longitude: float
    accessibility_status: str
    evidence_source: str
    evidence_confidence: float
    node_id: str
    is_demo_data: bool
    notes: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class PedestrianSegmentOut(BaseModel):
    id: int
    segment_code: str
    name: str
    station_name: str
    segment_type: str
    from_node: str
    to_node: str
    from_lat: float
    from_lon: float
    to_lat: float
    to_lon: float
    coordinates_json: list
    length_m: float
    footpath_available: Optional[bool]
    width_m: Optional[float]
    slope_percent: Optional[float]
    surface_quality: str
    ramp_available: Optional[bool]
    tactile_paving_continuity: str
    obstructions: str
    evidence_source: str
    evidence_confidence: float
    is_accessible: Optional[bool]
    is_critical_breakpoint: bool
    is_demo_data: bool

    model_config = ConfigDict(from_attributes=True)


class DefectEventOut(BaseModel):
    id: int
    report_id: int
    event_type: str
    summary: str
    actor_role: str
    evidence_source: str
    metadata_json: Dict[str, Any]
    is_demo_data: bool
    occurred_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EvidenceImageOut(BaseModel):
    id: int
    report_id: Optional[int]
    image_role: str
    file_path: str
    original_filename: str
    ai_mode: str
    raw_ai_output: Optional[Dict[str, Any]]
    is_demo_data: bool
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class ReportCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=200)
    description: str = Field(..., min_length=5)
    station_name: str = "Civil Court Metro Station"
    asset_id: Optional[int] = None
    segment_id: Optional[int] = None
    latitude: float
    longitude: float
    defect_category: str
    severity: Literal["low", "medium", "high", "critical"] = "high"
    affected_mobility_groups: List[str] = Field(default_factory=list)
    temporary_or_permanent: Literal["temporary", "permanent", "unknown"] = "unknown"
    evidence_source: EvidenceSource = "citizen_reported"
    evidence_confidence: float = Field(default=0.78, ge=0.0, le=1.0)
    ai_mode: Literal["gemini", "demo_mode"] = "demo_mode"
    ai_analysis_json: Optional[Dict[str, Any]] = None
    image_id: Optional[int] = None


class ReportOut(BaseModel):
    id: int
    report_code: str
    title: str
    description: str
    station_name: str
    asset_id: Optional[int]
    segment_id: Optional[int]
    latitude: float
    longitude: float
    defect_category: str
    severity: str
    severity_score: float
    affected_mobility_groups: List[str]
    temporary_or_permanent: str
    evidence_source: str
    evidence_confidence: float
    ai_mode: str
    ai_analysis_json: Optional[Dict[str, Any]]
    current_status: str
    is_demo_data: bool
    observed_at: datetime
    created_at: datetime
    events: List[DefectEventOut] = Field(default_factory=list)
    images: List[EvidenceImageOut] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)


class ReportCreatedResponse(BaseModel):
    report: ReportOut
    genealogy_matches_created: int
    detected_cluster_key: Optional[str] = None
    recurrence_detected: bool = False
    hypotheses_generated: int = 0
    priority_score: float


class RootCauseHypothesisOut(BaseModel):
    id: int
    cluster_key: str
    report_id: Optional[int]
    hypothesis_title: str
    description: str
    confidence: float
    evidence_summary: str
    suggested_field_check: str
    validation_status: str
    validated_by: Optional[str]
    inspector_notes: Optional[str]
    is_demo_data: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HypothesisValidationUpdate(BaseModel):
    validation_status: Literal["pending_validation", "validated", "rejected", "needs_field_study"]
    validated_by: str = "Inspector (Demo)"
    inspector_notes: Optional[str] = None


class RepairCreate(BaseModel):
    report_id: int
    action_taken: str = Field(..., min_length=3, max_length=200)
    intervention_type: Literal[
        "temporary_clearance", "physical_repair", "signage", "structural_redesign"
    ] = "temporary_clearance"
    performed_by: str = "Hackathon Demo Reviewer (riteshdadashinde472@gmail.com)"
    notes: Optional[str] = None
    cost_estimate_inr: Optional[float] = None


class RepairOut(BaseModel):
    id: int
    intervention_code: str
    report_id: int
    action_taken: str
    intervention_type: str
    performed_by: str
    notes: Optional[str]
    cost_estimate_inr: Optional[float]
    status: str
    is_demo_data: bool
    performed_at: datetime

    model_config = ConfigDict(from_attributes=True)


class VerificationCreate(BaseModel):
    repair_id: int
    outcome: VerificationOutcome
    verifier_name: str = "Accessibility Inspector (Demo)"
    inspector_notes: str = Field(..., min_length=3)
    before_image_id: Optional[int] = None
    after_image_id: Optional[int] = None
    ai_comparison_mode: Literal["gemini", "demo_mode"] = "demo_mode"
    ai_comparison_summary: Optional[Dict[str, Any]] = None


class VerificationOut(BaseModel):
    id: int
    repair_id: int
    report_id: int
    before_image_id: Optional[int]
    after_image_id: Optional[int]
    outcome: str
    verifier_name: str
    ai_comparison_mode: str
    ai_comparison_summary: Optional[Dict[str, Any]]
    inspector_notes: str
    recurrence_detected: bool
    days_since_repair: Optional[float]
    is_demo_data: bool
    verified_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DebtWeightsConfig(BaseModel):
    severity_weight: float = Field(default=1.0, ge=0.1, le=5.0)
    duration_weight: float = Field(default=1.0, ge=0.1, le=5.0)
    mobility_weight: float = Field(default=1.0, ge=0.1, le=5.0)
    confidence_weight: float = Field(default=1.0, ge=0.1, le=5.0)
    recurrence_multiplier: float = Field(default=1.35, ge=1.0, le=3.0)


class PreventiveRecommendationOut(BaseModel):
    id: int
    recommendation_code: str
    cluster_key: Optional[str]
    title: str
    recommended_action: str
    supporting_evidence: List[str]
    related_locations: List[str]
    contributing_factors: List[str]
    confidence: float
    suggested_field_investigation: str
    priority_level: str
    status: str
    is_demo_data: bool
    generated_at: datetime

    model_config = ConfigDict(from_attributes=True)
