"""Synthetic DEMO DATA seeding around Civil Court Metro Station, Pune.

CRITICAL DATA RULE:
This is an independent hackathon concept prototype. Every seeded asset, segment,
report, repair, verification, and recommendation is explicitly flagged with
`is_demo_data = True` and clearly labelled as synthetic DEMO DATA.
Nothing is connected to or submitted to any civic or transit authority;
simulated complaint/review routing uses `riteshdadashinde472@gmail.com`.
"""

from datetime import datetime, timedelta, timezone

from sqlalchemy.orm import Session

from app.models import (
    AccessibilityDebtHistory,
    AccessibilityReport,
    AuditLog,
    DefectEvent,
    EvidenceImage,
    FailureRelationship,
    InfrastructureAsset,
    PedestrianSegment,
    RepairIntervention,
    RootCauseHypothesis,
    User,
    VerificationEvent,
)
from app.services.debt_service import compute_accessibility_debt
from app.services.prevention_service import refresh_preventive_recommendations


def seed_demo_data(db: Session, force_reset: bool = False) -> bool:
    """Seed synthetic Civil Court Pune Metro demo dataset if empty (or when reset requested)."""
    if force_reset:
        for model in [
            AuditLog,
            AccessibilityDebtHistory,
            PreventiveRecommendation_ref(),
            VerificationEvent,
            RepairIntervention,
            RootCauseHypothesis,
            FailureRelationship,
            EvidenceImage,
            DefectEvent,
            AccessibilityReport,
            PedestrianSegment,
            InfrastructureAsset,
            User,
        ]:
            db.query(model).delete()
        db.commit()

    if db.query(InfrastructureAsset).count() > 0:
        return False

    now = datetime.now(timezone.utc)

    # 1. Users (Demo personas)
    users = [
        User(
            username="citizen_demo",
            full_name="Aarav Kulkarni (Demo Citizen)",
            role="citizen",
            organization="Pune Commuter Volunteer (DEMO)",
            is_demo_data=True,
        ),
        User(
            username="inspector_demo",
            full_name="Meera Deshmukh (Demo Accessibility Inspector)",
            role="inspector",
            organization="PathFind Demo Audit Team",
            is_demo_data=True,
        ),
    ]
    db.add_all(users)
    db.flush()

    # 2. Infrastructure Assets around Civil Court Metro Station (Pune: ~18.5308, 73.8475)
    assets = [
        InfrastructureAsset(
            asset_code="CC-GATE-MAIN",
            name="Civil Court Metro - Main Concourse Lift & Gate A (DEMO)",
            asset_type="metro_entrance",
            latitude=18.53080,
            longitude=73.84750,
            accessibility_status="accessible",
            evidence_source="field_verified",
            evidence_confidence=0.95,
            node_id="NODE-METRO-MAIN-GATE",
            notes="DEMO DATA: Station lift and concourse gate verified accessible inside Metro boundary.",
            is_demo_data=True,
        ),
        InfrastructureAsset(
            asset_code="CC-GATE-B-RAMP",
            name="Gate B Curb Wheelchair Ramp (Two-Wheeler Conflict Zone) (DEMO)",
            asset_type="ramp",
            latitude=18.53115,
            longitude=73.84812,
            accessibility_status="blocked",
            evidence_source="citizen_reported",
            evidence_confidence=0.89,
            node_id="NODE-GATE-B-RAMP",
            notes="DEMO DATA: Recurring parked two-wheeler obstruction reported at this curb ramp.",
            is_demo_data=True,
        ),
        InfrastructureAsset(
            asset_code="CC-CROSS-JM",
            name="Shivajinagar Court Road Pedestrian Crossing (DEMO)",
            asset_type="crossing",
            latitude=18.53152,
            longitude=73.84785,
            accessibility_status="accessible",
            evidence_source="field_verified",
            evidence_confidence=0.88,
            node_id="NODE-COURT-CROSSING",
            notes="DEMO DATA: Signalized pedestrian crossing with curb drop.",
            is_demo_data=True,
        ),
        InfrastructureAsset(
            asset_code="CC-INT-NORTH",
            name="Kamgar Putala North Intersection (DEMO)",
            asset_type="intersection",
            latitude=18.53185,
            longitude=73.84845,
            accessibility_status="partially_accessible",
            evidence_source="citizen_reported",
            evidence_confidence=0.72,
            node_id="NODE-NORTH-INT",
            notes="DEMO DATA: Tactile paving continuity breaks before northeast corner.",
            is_demo_data=True,
        ),
        InfrastructureAsset(
            asset_code="CC-BUS-BAY",
            name="PMPML Feeder Bus Stop East Bay (DEMO)",
            asset_type="transit_stop",
            latitude=18.53092,
            longitude=73.84890,
            accessibility_status="disconnected",
            evidence_source="ai_predicted",
            evidence_confidence=0.70,
            node_id="NODE-BUS-EAST",
            notes="DEMO DATA: Only reachable via Gate B Ramp or unverified East Connector.",
            is_demo_data=True,
        ),
        InfrastructureAsset(
            asset_code="CC-GATE-SOUTH",
            name="Civil Court South Entry & Footpath Plaza (DEMO)",
            asset_type="metro_entrance",
            latitude=18.53025,
            longitude=73.84720,
            accessibility_status="accessible",
            evidence_source="field_verified",
            evidence_confidence=0.91,
            node_id="NODE-METRO-SOUTH-GATE",
            notes="DEMO DATA: Wide footpath plaza connected to west crossing.",
            is_demo_data=True,
        ),
        InfrastructureAsset(
            asset_code="CC-COURT-PLAZA",
            name="District Court Gate Pedestrian Plaza (DEMO)",
            asset_type="destination",
            latitude=18.53005,
            longitude=73.84645,
            accessibility_status="unknown",
            evidence_source="unknown",
            evidence_confidence=0.0,
            node_id="NODE-COURT-PLAZA",
            notes="DEMO DATA: West approach footpath has not been field audited (UNKNOWN != accessible).",
            is_demo_data=True,
        ),
    ]
    db.add_all(assets)
    db.flush()

    asset_map = {a.asset_code: a for a in assets}

    # 3. Pedestrian Network Segments around Civil Court Metro
    segments = [
        PedestrianSegment(
            segment_code="SEG-CC-01",
            name="Main Gate A to Shivajinagar Court Crossing (DEMO)",
            segment_type="footpath",
            from_node="NODE-METRO-MAIN-GATE",
            to_node="NODE-COURT-CROSSING",
            from_lat=18.53080,
            from_lon=73.84750,
            to_lat=18.53152,
            to_lon=73.84785,
            coordinates_json=[[18.53080, 73.84750], [18.53118, 73.84768], [18.53152, 73.84785]],
            length_m=88.0,
            footpath_available=True,
            width_m=2.4,
            slope_percent=2.1,
            surface_quality="good",
            ramp_available=True,
            tactile_paving_continuity="continuous",
            obstructions="none",
            evidence_source="field_verified",
            evidence_confidence=0.94,
            is_accessible=True,
            is_critical_breakpoint=False,
            is_demo_data=True,
        ),
        PedestrianSegment(
            segment_code="SEG-CC-02",
            name="Main Gate A to Gate B Wheelchair Ramp Approach (DEMO)",
            segment_type="ramp",
            from_node="NODE-METRO-MAIN-GATE",
            to_node="NODE-GATE-B-RAMP",
            from_lat=18.53080,
            from_lon=73.84750,
            to_lat=18.53115,
            to_lon=73.84812,
            coordinates_json=[[18.53080, 73.84750], [18.53100, 73.84784], [18.53115, 73.84812]],
            length_m=76.0,
            footpath_available=True,
            width_m=1.5,
            slope_percent=6.8,
            surface_quality="fair",
            ramp_available=True,
            tactile_paving_continuity="partial",
            obstructions="parked_two_wheelers",
            evidence_source="citizen_reported",
            evidence_confidence=0.89,
            is_accessible=False,
            is_critical_breakpoint=True,
            is_demo_data=True,
        ),
        PedestrianSegment(
            segment_code="SEG-CC-03",
            name="Gate B Ramp to PMPML Feeder Bus Bay (DEMO)",
            segment_type="connection",
            from_node="NODE-GATE-B-RAMP",
            to_node="NODE-BUS-EAST",
            from_lat=18.53115,
            from_lon=73.84812,
            to_lat=18.53092,
            to_lon=73.84890,
            coordinates_json=[[18.53115, 73.84812], [18.53104, 73.84852], [18.53092, 73.84890]],
            length_m=86.0,
            footpath_available=True,
            width_m=2.0,
            slope_percent=2.5,
            surface_quality="good",
            ramp_available=True,
            tactile_paving_continuity="continuous",
            obstructions="none",
            evidence_source="field_verified",
            evidence_confidence=0.86,
            is_accessible=True,
            is_critical_breakpoint=True,
            is_demo_data=True,
        ),
        PedestrianSegment(
            segment_code="SEG-CC-04",
            name="Court Crossing to North Intersection (Tactile Gap) (DEMO)",
            segment_type="crossing",
            from_node="NODE-COURT-CROSSING",
            to_node="NODE-NORTH-INT",
            from_lat=18.53152,
            from_lon=73.84785,
            to_lat=18.53185,
            to_lon=73.84845,
            coordinates_json=[[18.53152, 73.84785], [18.53170, 73.84816], [18.53185, 73.84845]],
            length_m=73.0,
            footpath_available=True,
            width_m=1.6,
            slope_percent=3.8,
            surface_quality="poor",
            ramp_available=True,
            tactile_paving_continuity="broken",
            obstructions="broken_tactile_tiles",
            evidence_source="citizen_reported",
            evidence_confidence=0.81,
            is_accessible=False,
            is_critical_breakpoint=False,
            is_demo_data=True,
        ),
        PedestrianSegment(
            segment_code="SEG-CC-05",
            name="Main Gate A to South Entry Plaza (Accessible Spine) (DEMO)",
            segment_type="footpath",
            from_node="NODE-METRO-MAIN-GATE",
            to_node="NODE-METRO-SOUTH-GATE",
            from_lat=18.53080,
            from_lon=73.84750,
            to_lat=18.53025,
            to_lon=73.84720,
            coordinates_json=[[18.53080, 73.84750], [18.53052, 73.84736], [18.53025, 73.84720]],
            length_m=69.0,
            footpath_available=True,
            width_m=2.8,
            slope_percent=1.8,
            surface_quality="good",
            ramp_available=True,
            tactile_paving_continuity="continuous",
            obstructions="none",
            evidence_source="field_verified",
            evidence_confidence=0.95,
            is_accessible=True,
            is_critical_breakpoint=False,
            is_demo_data=True,
        ),
        PedestrianSegment(
            segment_code="SEG-CC-06",
            name="South Entry Plaza to District Court Gate (UNVERIFIED) (DEMO)",
            segment_type="footpath",
            from_node="NODE-METRO-SOUTH-GATE",
            to_node="NODE-COURT-PLAZA",
            from_lat=18.53025,
            from_lon=73.84720,
            to_lat=18.53005,
            to_lon=73.84645,
            coordinates_json=[[18.53025, 73.84720], [18.53015, 73.84682], [18.53005, 73.84645]],
            length_m=82.0,
            footpath_available=None,
            width_m=None,
            slope_percent=None,
            surface_quality="unknown",
            ramp_available=None,
            tactile_paving_continuity="unknown",
            obstructions="unknown",
            evidence_source="unknown",
            evidence_confidence=0.0,
            is_accessible=None,  # UNKNOWN must never mean accessible
            is_critical_breakpoint=True,
            is_demo_data=True,
        ),
    ]
    db.add_all(segments)
    db.flush()
    seg_map = {s.segment_code: s for s in segments}

    # 4. Flagship Failure Genealogy Story at Civil Court Metro Gate B Ramp
    # Report 1 (38 days ago) -> Intervention 1 (35 days ago, cleared) ->
    # Report 2 (21 days ago, returned) -> Intervention 2 (19 days ago, cleared again) ->
    # Report 3 (5 days ago, returned again)
    cluster_key = "CLUSTER-blocked_wheelchair_ramp-CC-GATE-B"

    rep1 = AccessibilityReport(
        report_code="RPT-CC-0001",
        title="Wheelchair ramp blocked by parked two-wheelers at Gate B (DEMO)",
        description="DEMO DATA: Three motorcycles parked directly across the Gate B curb ramp apron.",
        station_name="Civil Court Metro Station",
        asset_id=asset_map["CC-GATE-B-RAMP"].id,
        segment_id=seg_map["SEG-CC-02"].id,
        reporter_id=users[0].id,
        latitude=18.53115,
        longitude=73.84812,
        defect_category="blocked_wheelchair_ramp",
        severity="critical",
        severity_score=5.0,
        affected_mobility_groups=[
            "Wheelchair users",
            "Elderly pedestrians",
            "Blind and low-vision pedestrians",
        ],
        temporary_or_permanent="temporary",
        evidence_source="citizen_reported",
        evidence_confidence=0.86,
        ai_mode="demo_mode",
        ai_analysis_json={
            "defect_category": "blocked_wheelchair_ramp",
            "observed_facts": [
                "Two-wheelers parked across curb ramp flare at Gate B."
            ],
            "severity": "critical",
            "confidence": 0.86,
            "evidence_limitations": ["DEMO DATA synthetic historical record."],
        },
        current_status="closed_recurred",
        observed_at=now - timedelta(days=38),
        created_at=now - timedelta(days=38),
        is_demo_data=True,
    )
    rep2 = AccessibilityReport(
        report_code="RPT-CC-0002",
        title="Two-wheeler obstruction returned at Gate B ramp (DEMO)",
        description="DEMO DATA: Similar two-wheeler parking encroachment observed again at the same ramp 14 days after clearance.",
        station_name="Civil Court Metro Station",
        asset_id=asset_map["CC-GATE-B-RAMP"].id,
        segment_id=seg_map["SEG-CC-02"].id,
        reporter_id=users[0].id,
        latitude=18.53116,
        longitude=73.84813,
        defect_category="blocked_wheelchair_ramp",
        severity="critical",
        severity_score=5.0,
        affected_mobility_groups=[
            "Wheelchair users",
            "Elderly pedestrians",
            "General pedestrians",
        ],
        temporary_or_permanent="temporary",
        evidence_source="citizen_reported",
        evidence_confidence=0.88,
        ai_mode="demo_mode",
        current_status="closed_recurred",
        observed_at=now - timedelta(days=21),
        created_at=now - timedelta(days=21),
        is_demo_data=True,
    )
    rep3 = AccessibilityReport(
        report_code="RPT-CC-0003",
        title="Third recurrence: Gate B wheelchair ramp blocked again (DEMO)",
        description="DEMO DATA: Obstruction returned despite two prior temporary clearances; disconnects PMPML bus bay access.",
        station_name="Civil Court Metro Station",
        asset_id=asset_map["CC-GATE-B-RAMP"].id,
        segment_id=seg_map["SEG-CC-02"].id,
        reporter_id=users[1].id,
        latitude=18.53115,
        longitude=73.84811,
        defect_category="blocked_wheelchair_ramp",
        severity="critical",
        severity_score=5.0,
        affected_mobility_groups=[
            "Wheelchair users",
            "Elderly pedestrians",
            "Blind and low-vision pedestrians",
            "General pedestrians",
        ],
        temporary_or_permanent="temporary",
        evidence_source="field_verified",
        evidence_confidence=0.92,
        ai_mode="demo_mode",
        current_status="open",
        observed_at=now - timedelta(days=5),
        created_at=now - timedelta(days=5),
        is_demo_data=True,
    )
    rep4 = AccessibilityReport(
        report_code="RPT-CC-0004",
        title="Broken tactile paving tiles near Court Crossing (DEMO)",
        description="DEMO DATA: 4-meter gap in yellow tactile guidance strip after utility cable trenching.",
        station_name="Civil Court Metro Station",
        asset_id=asset_map["CC-INT-NORTH"].id,
        segment_id=seg_map["SEG-CC-04"].id,
        reporter_id=users[0].id,
        latitude=18.53169,
        longitude=73.84817,
        defect_category="broken_or_discontinuous_tactile_paving",
        severity="high",
        severity_score=3.5,
        affected_mobility_groups=[
            "Blind and low-vision pedestrians",
            "Elderly pedestrians",
        ],
        temporary_or_permanent="permanent",
        evidence_source="citizen_reported",
        evidence_confidence=0.81,
        ai_mode="demo_mode",
        current_status="open",
        observed_at=now - timedelta(days=12),
        created_at=now - timedelta(days=12),
        is_demo_data=True,
    )

    db.add_all([rep1, rep2, rep3, rep4])
    db.flush()

    # 5. Interventions & Verifications for Rep1 & Rep2
    int1 = RepairIntervention(
        intervention_code="REP-INT-0001",
        report_id=rep1.id,
        action_taken="Cleared parked two-wheelers & logged demo warning (DEMO)",
        intervention_type="temporary_clearance",
        performed_by="Hackathon Demo Reviewer (riteshdadashinde472@gmail.com)",
        notes="Vehicles removed without installing bollards or physical curb barrier.",
        cost_estimate_inr=0.0,
        status="failed_recurred",
        performed_at=now - timedelta(days=35),
        created_at=now - timedelta(days=35),
        is_demo_data=True,
    )
    int2 = RepairIntervention(
        intervention_code="REP-INT-0002",
        report_id=rep2.id,
        action_taken="Cleared ramp again & painted temporary yellow stripe (DEMO)",
        intervention_type="temporary_clearance",
        performed_by="Hackathon Demo Volunteer (riteshdadashinde472@gmail.com)",
        notes="Paint faded quickly; no physical separation added.",
        cost_estimate_inr=1200.0,
        status="failed_recurred",
        performed_at=now - timedelta(days=19),
        created_at=now - timedelta(days=19),
        is_demo_data=True,
    )
    db.add_all([int1, int2])
    db.flush()

    ver1 = VerificationEvent(
        repair_id=int1.id,
        report_id=rep1.id,
        outcome="problem_returned",
        verifier_name="Meera Deshmukh (Demo Inspector)",
        ai_comparison_mode="demo_mode",
        inspector_notes="Ramp appeared clear right after tow sweep, but encroachment returned within 14 days.",
        recurrence_detected=True,
        days_since_repair=14.0,
        verified_at=now - timedelta(days=21),
        is_demo_data=True,
    )
    ver2 = VerificationEvent(
        repair_id=int2.id,
        report_id=rep2.id,
        outcome="problem_returned",
        verifier_name="Meera Deshmukh (Demo Inspector)",
        ai_comparison_mode="demo_mode",
        inspector_notes="Obstruction returned 14 days after second clearance. Structural barrier evaluation needed.",
        recurrence_detected=True,
        days_since_repair=14.0,
        verified_at=now - timedelta(days=5),
        is_demo_data=True,
    )
    db.add_all([ver1, ver2])

    # 6. Historical Defect Events (never overwritten)
    db.add_all(
        [
            DefectEvent(
                report_id=rep1.id,
                event_type="reported",
                summary="Initial report: Gate B ramp obstructed by parked two-wheelers.",
                actor_role="citizen",
                evidence_source="citizen_reported",
                occurred_at=now - timedelta(days=38),
                is_demo_data=True,
            ),
            DefectEvent(
                report_id=rep1.id,
                event_type="repair_completed",
                summary="Intervention 1: Temporary vehicle clearance logged.",
                actor_role="inspector",
                evidence_source="field_verified",
                occurred_at=now - timedelta(days=35),
                is_demo_data=True,
            ),
            DefectEvent(
                report_id=rep2.id,
                event_type="recurrence_detected",
                summary="Report 2 linked to Report 1: obstruction returned 14 days after Intervention 1.",
                actor_role="genealogy_engine",
                evidence_source="ai_predicted",
                occurred_at=now - timedelta(days=21),
                is_demo_data=True,
            ),
            DefectEvent(
                report_id=rep2.id,
                event_type="repair_completed",
                summary="Intervention 2: Ramp cleared again with temporary yellow paint.",
                actor_role="inspector",
                evidence_source="field_verified",
                occurred_at=now - timedelta(days=19),
                is_demo_data=True,
            ),
            DefectEvent(
                report_id=rep3.id,
                event_type="recurrence_detected",
                summary="Report 3 linked to chronic Gate B cluster: 3rd cycle after two temporary clearances.",
                actor_role="genealogy_engine",
                evidence_source="ai_predicted",
                occurred_at=now - timedelta(days=5),
                is_demo_data=True,
            ),
            DefectEvent(
                report_id=rep4.id,
                event_type="reported",
                summary="Tactile paving discontinuity logged near Court Crossing.",
                actor_role="citizen",
                evidence_source="citizen_reported",
                occurred_at=now - timedelta(days=12),
                is_demo_data=True,
            ),
        ]
    )

    # 7. Failure Genealogy Relationships
    db.add_all(
        [
            FailureRelationship(
                cluster_key=cluster_key,
                source_report_id=rep1.id,
                target_report_id=rep2.id,
                relationship_type="recurrence_after_repair",
                spatial_distance_m=1.6,
                days_apart=17.0,
                category_match_score=1.0,
                similarity_score=0.98,
                notes="DEMO DATA: Obstruction recurred 14 days after Intervention 1.",
                is_demo_data=True,
            ),
            FailureRelationship(
                cluster_key=cluster_key,
                source_report_id=rep2.id,
                target_report_id=rep3.id,
                relationship_type="recurrence_after_repair",
                spatial_distance_m=2.3,
                days_apart=16.0,
                category_match_score=1.0,
                similarity_score=0.97,
                notes="DEMO DATA: Obstruction recurred 14 days after Intervention 2.",
                is_demo_data=True,
            ),
        ]
    )

    # 8. Root Cause Hypotheses (explicitly marked as hypotheses needing human inspection)
    db.add_all(
        [
            RootCauseHypothesis(
                cluster_key=cluster_key,
                report_id=rep3.id,
                hypothesis_title="Two-wheeler parking encroachment",
                description="Hypothesis: Commuter two-wheeler overflow near Gate B systematically occupies the ramp apron.",
                confidence=0.88,
                evidence_summary="3 matching reports within 3m across 33 days after 2 temporary clearances.",
                suggested_field_check="Count peak-hour two-wheeler occupancy within 20m of Gate B.",
                validation_status="pending_validation",
                is_demo_data=True,
            ),
            RootCauseHypothesis(
                cluster_key=cluster_key,
                report_id=rep3.id,
                hypothesis_title="Poor separation between parking and pedestrian space",
                description="Hypothesis: No physical bollards or raised kerb isolate the wheelchair ramp from informal parking.",
                confidence=0.85,
                evidence_summary="Paint-only intervention (REP-INT-0002) failed within 14 days.",
                suggested_field_check="Measure clearance for staggered bollards preserving >= 1.2m wheelchair passage.",
                validation_status="pending_validation",
                is_demo_data=True,
            ),
            RootCauseHypothesis(
                cluster_key=cluster_key,
                report_id=rep3.id,
                hypothesis_title="Inadequate enforcement",
                description="Hypothesis: Periodic manual sweeps do not deter repeat parking outside enforcement hours.",
                confidence=0.79,
                evidence_summary="Two clearance actions did not produce sustained compliance.",
                suggested_field_check="Review enforcement patrol schedule vs Metro peak arrival times.",
                validation_status="needs_field_study",
                is_demo_data=True,
            ),
            RootCauseHypothesis(
                cluster_key=cluster_key,
                report_id=rep3.id,
                hypothesis_title="Poor ramp placement",
                description="Hypothesis: Ramp flare opens directly into an active commuter drop-off pocket.",
                confidence=0.74,
                evidence_summary="Spatial overlap with PMPML feeder transfer curb.",
                suggested_field_check="Assess relocating or adding a protected secondary ramp aligned to Gate A spine.",
                validation_status="pending_validation",
                is_demo_data=True,
            ),
        ]
    )

    # 9. Audit Log & Initial Debt Snapshot + Preventive Recommendations
    db.add(
        AuditLog(
            action="demo_dataset_seeded",
            entity_type="system",
            entity_id="Civil Court Metro Station",
            actor="system",
            details={"note": "Seeded synthetic DEMO DATA for Pune Metro hackathon showcase."},
            is_demo_data=True,
        )
    )
    db.commit()

    # Seed historical Accessibility Debt trend points for visual dashboard context
    for days_ago, overall, wc, vis, eld, gen in [
        (30, 34.0, 48.0, 22.0, 31.0, 18.0),
        (20, 42.5, 61.0, 29.0, 39.0, 24.0),
        (10, 51.0, 72.0, 38.0, 46.0, 29.0),
    ]:
        db.add(
            AccessibilityDebtHistory(
                station_name="Civil Court Metro Station",
                overall_normalized_score=overall,
                wheelchair_score=wc,
                visual_score=vis,
                elderly_score=eld,
                general_score=gen,
                raw_debt_total=overall * 8.5,
                weights_used={"seeded_demo_baseline": True},
                open_defect_count=2,
                is_demo_data=True,
                calculated_at=now - timedelta(days=days_ago),
            )
        )
    db.commit()

    compute_accessibility_debt(db, record_snapshot=True)
    refresh_preventive_recommendations(db)
    return True


def PreventiveRecommendation_ref():
    from app.models import PreventiveRecommendation

    return PreventiveRecommendation
