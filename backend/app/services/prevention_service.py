"""Preventive Design Intelligence engine: derives structural prevention actions from recurring failures."""

from typing import List

from sqlalchemy.orm import Session

from app.models import (
    AccessibilityReport,
    FailureRelationship,
    PedestrianSegment,
    PreventiveRecommendation,
    RepairIntervention,
)


def refresh_preventive_recommendations(db: Session) -> List[PreventiveRecommendation]:
    """Synthesize evidence-backed preventive design recommendations from historical failure clusters."""
    clusters = (
        db.query(FailureRelationship.cluster_key).distinct().all()
    )
    cluster_keys = [c[0] for c in clusters if c[0]]

    existing_codes = {
        rec.recommendation_code for rec in db.query(PreventiveRecommendation).all()
    }

    created: List[PreventiveRecommendation] = []

    for idx, ckey in enumerate(cluster_keys, start=1):
        rels = db.query(FailureRelationship).filter(FailureRelationship.cluster_key == ckey).all()
        rep_ids = {r.source_report_id for r in rels} | {r.target_report_id for r in rels}
        reports = db.query(AccessibilityReport).filter(AccessibilityReport.id.in_(rep_ids)).all()
        repairs = db.query(RepairIntervention).filter(RepairIntervention.report_id.in_(rep_ids)).all()
        if not reports:
            continue

        categories = " ".join(r.defect_category.lower() for r in reports)
        locations = sorted({f"{r.station_name} ({r.latitude:.5f}, {r.longitude:.5f})" for r in reports})
        evidence = [
            f"{r.report_code}: {r.title} ({r.severity}, observed {r.observed_at.strftime('%Y-%m-%d')})"
            for r in reports
        ] + [
            f"{rp.intervention_code}: {rp.action_taken} [status: {rp.status}]"
            for rp in repairs
        ]

        if "ramp" in categories or "blocked" in categories:
            code = f"PREV-{ckey[:32]}-BOLLARDS"
            if code not in existing_codes:
                rec = PreventiveRecommendation(
                    recommendation_code=code,
                    cluster_key=ckey,
                    title="Install physical separation bollards & review ramp placement near Metro parking zone",
                    recommended_action=(
                        "Evaluate installing high-visibility removable/fixed bollards (retaining >= 1.2m clear "
                        "wheelchair passage) and relocating the curb ramp apron away from informal two-wheeler drop-off bays."
                    ),
                    supporting_evidence=evidence,
                    related_locations=locations,
                    contributing_factors=[
                        "Repeated temporary clearance interventions failed to stop two-wheeler encroachment",
                        "No physical kerb buffer between parking lane and pedestrian ramp flare",
                        "High commuter two-wheeler parking pressure at Civil Court Metro approach",
                    ],
                    confidence=round(min(0.91, 0.65 + 0.06 * len(reports)), 2),
                    suggested_field_investigation=(
                        "Conduct a 2-hour peak-window site observation study around Gate B curb ramp with the "
                        "hackathon demo review team (riteshdadashinde472@gmail.com) to measure turning radius, "
                        "bollard spacing, and alternative two-wheeler bay layout."
                    ),
                    priority_level="critical",
                    status="proposed",
                    is_demo_data=True,
                )
                db.add(rec)
                existing_codes.add(code)
                created.append(rec)
        elif "tactile" in categories:
            code = f"PREV-{ckey[:32]}-TACTILE"
            if code not in existing_codes:
                rec = PreventiveRecommendation(
                    recommendation_code=code,
                    cluster_key=ckey,
                    title="Enforce tactile paving continuity standard after utility & footpath works",
                    recommended_action=(
                        "Require post-excavation tactile ground surface indicator (TGSI) restoration sign-off "
                        "and continuous contrast-strip inspection before closing civic utility permits."
                    ),
                    supporting_evidence=evidence,
                    related_locations=locations,
                    contributing_factors=[
                        "Discontinuous tactile strips force blind pedestrians onto active carriageway",
                        "Missing post-work accessibility compliance sign-off",
                    ],
                    confidence=0.82,
                    suggested_field_investigation=(
                        "Audit full 120m tactile corridor around station crossings for alignment and loose tiles."
                    ),
                    priority_level="high",
                    status="proposed",
                    is_demo_data=True,
                )
                db.add(rec)
                existing_codes.add(code)
                created.append(rec)

    # Also check unverified or breakpoint footpath segments
    unknown_segments = db.query(PedestrianSegment).filter(PedestrianSegment.is_accessible.is_(None)).all()
    if unknown_segments and "PREV-NETWORK-AUDIT-UNKNOWN" not in existing_codes:
        rec = PreventiveRecommendation(
            recommendation_code="PREV-NETWORK-AUDIT-UNKNOWN",
            cluster_key=None,
            title="Prioritize field audit of 'Unknown' pedestrian segments connecting Metro gates",
            recommended_action=(
                "Dispatch accessibility field audit team to measure footpath width, slope, and curb ramps on "
                "unverified station connector links rather than assuming map geometry implies accessibility."
            ),
            supporting_evidence=[
                f"{s.segment_code} ({s.name}): accessibility status is currently UNKNOWN ({s.evidence_source})"
                for s in unknown_segments
            ],
            related_locations=[f"{s.station_name} - {s.name}" for s in unknown_segments],
            contributing_factors=[
                "Unverified segments reduce confirmed reachable destinations in the pedestrian network",
                "OpenStreetMap geometry lacks verified slope, width, and tactile continuity attributes",
            ],
            confidence=0.88,
            suggested_field_investigation=(
                "Perform physical tape-measure and inclinometer audit across all 'unknown' segments around Civil Court Metro."
            ),
            priority_level="high",
            status="proposed",
            is_demo_data=True,
        )
        db.add(rec)
        created.append(rec)

    if created:
        db.commit()

    return (
        db.query(PreventiveRecommendation)
        .order_by(PreventiveRecommendation.confidence.desc(), PreventiveRecommendation.generated_at.desc())
        .all()
    )
