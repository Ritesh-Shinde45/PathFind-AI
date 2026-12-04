"""Failure Genealogy service: spatial, category, and temporal recurrence analysis using NetworkX."""

import math
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import networkx as nx
from sqlalchemy.orm import Session

from app.models import (
    AccessibilityReport,
    DefectEvent,
    FailureRelationship,
    RepairIntervention,
    RootCauseHypothesis,
    VerificationEvent,
)

SPATIAL_MATCH_RADIUS_METERS = 45.0


def haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate great-circle distance in meters between two WGS84 coordinates."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2.0) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def category_similarity(cat_a: str, cat_b: str) -> float:
    """Score defect category similarity in [0.0, 1.0]."""
    a = cat_a.lower().strip()
    b = cat_b.lower().strip()
    if a == b:
        return 1.0
    tokens_a = set(a.replace("-", "_").split("_"))
    tokens_b = set(b.replace("-", "_").split("_"))
    if not tokens_a or not tokens_b:
        return 0.0
    overlap = len(tokens_a & tokens_b) / len(tokens_a | tokens_b)
    # Ramp / obstruction categories are strongly related
    ramp_terms = {"ramp", "blocked", "obstruction", "encroachment", "wheelchair"}
    if (tokens_a & ramp_terms) and (tokens_b & ramp_terms):
        return max(overlap, 0.78)
    return round(overlap, 2)


def _ensure_tz(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def _generate_hypotheses_for_cluster(
    db: Session,
    cluster_key: str,
    new_report: AccessibilityReport,
    related_count: int,
    repairs_count: int,
) -> int:
    """Create evidence-based root-cause hypotheses (never claimed as certainty)."""
    existing_titles = {
        h.hypothesis_title
        for h in db.query(RootCauseHypothesis)
        .filter(RootCauseHypothesis.cluster_key == cluster_key)
        .all()
    }

    cat = new_report.defect_category.lower()
    candidates: List[Tuple[str, str, float, str]] = []

    if "ramp" in cat or "blocked" in cat or "obstruction" in cat:
        candidates = [
            (
                "Two-wheeler parking encroachment near Metro entry",
                "Hypothesis: Informal commuter two-wheeler parking spills onto the curb ramp landing during peak transit hours.",
                min(0.92, 0.62 + 0.08 * related_count),
                "Observe peak-hour (08:30-11:00 and 17:30-20:30) two-wheeler parking density within 20m of the ramp.",
            ),
            (
                "Insufficient physical separation between parking and pedestrian space",
                "Hypothesis: Absence of protective bollards, kerb buffers, or wheel-stops permits vehicles to mount the ramp flare.",
                min(0.89, 0.58 + 0.08 * related_count),
                "Check curb height, existing bollard spacing (must retain >= 1.2m wheelchair clear path), and edge markings.",
            ),
            (
                "Inadequate recurring enforcement after temporary clearances",
                "Hypothesis: Past interventions only cleared obstructions temporarily without sustained enforcement or signage.",
                min(0.86, 0.55 + 0.09 * repairs_count),
                "Review simulated enforcement/patrol demo logs and signage visibility from rider approach angle.",
            ),
            (
                "Suboptimal ramp placement adjacent to drop-off/parking bay",
                "Hypothesis: Curb ramp is positioned directly in a vehicle stopping conflict zone rather than near a protected crossing.",
                min(0.80, 0.50 + 0.07 * related_count),
                "Evaluate relocating or adding an alternative protected curb cut aligned with the pedestrian desire line.",
            ),
        ]
    elif "tactile" in cat:
        candidates = [
            (
                "Unrestored utility excavation across tactile path",
                "Hypothesis: Telecom/electrical trenching removed tactile paving without mandatory accessibility reinstatement.",
                min(0.85, 0.60 + 0.07 * related_count),
                "Check recent utility excavation permits along this segment and inspect bedding mortar.",
            ),
            (
                "Adhesive failure and pedestrian heavy-load wear",
                "Hypothesis: Surface-mounted tiles detached due to moisture ingress or heavy footfall near station stairs.",
                min(0.76, 0.52 + 0.07 * related_count),
                "Inspect adjacent tactile blocks for edge lifting or loose sub-base.",
            ),
        ]
    else:
        candidates = [
            (
                "Recurring footpath structural loading or drainage erosion",
                "Hypothesis: Repeated surface failure suggests sub-base drainage washout or heavy vehicle mounting.",
                min(0.78, 0.55 + 0.07 * related_count),
                "Inspect sub-base compaction, stormwater runoff path, and vehicle mounting marks.",
            )
        ]

    created = 0
    for title, desc, conf, field_check in candidates:
        if title in existing_titles:
            continue
        hyp = RootCauseHypothesis(
            cluster_key=cluster_key,
            report_id=new_report.id,
            hypothesis_title=title,
            description=desc,
            confidence=round(conf, 2),
            evidence_summary=(
                f"Generated from {related_count + 1} spatially/categorically linked reports and "
                f"{repairs_count} prior intervention(s) in cluster {cluster_key}. Requires human validation."
            ),
            suggested_field_check=field_check,
            validation_status="pending_validation",
            is_demo_data=new_report.is_demo_data,
        )
        db.add(hyp)
        created += 1

    return created


def link_report_genealogy(db: Session, new_report: AccessibilityReport) -> Dict[str, Any]:
    """Detect spatial, category, and temporal recurrence links for a newly created report."""
    other_reports = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id != new_report.id)
        .order_by(AccessibilityReport.observed_at.asc())
        .all()
    )

    matches: List[Tuple[AccessibilityReport, float, float, float]] = []
    for candidate in other_reports:
        dist_m = haversine_meters(
            new_report.latitude, new_report.longitude, candidate.latitude, candidate.longitude
        )
        same_asset = bool(new_report.asset_id and candidate.asset_id == new_report.asset_id)
        cat_sim = category_similarity(new_report.defect_category, candidate.defect_category)
        if (dist_m <= SPATIAL_MATCH_RADIUS_METERS or same_asset) and cat_sim >= 0.6:
            dt_new = _ensure_tz(new_report.observed_at)
            dt_old = _ensure_tz(candidate.observed_at)
            days_apart = abs((dt_new - dt_old).total_seconds()) / 86400.0
            spatial_score = 1.0 if same_asset else max(0.0, 1.0 - dist_m / SPATIAL_MATCH_RADIUS_METERS)
            similarity = round(0.55 * cat_sim + 0.45 * spatial_score, 3)
            matches.append((candidate, round(dist_m, 2), round(days_apart, 2), similarity))

    if not matches:
        return {
            "matches_created": 0,
            "cluster_key": None,
            "recurrence_detected": False,
            "hypotheses_generated": 0,
        }

    # Reuse existing cluster_key if one of the matched reports already participates in a cluster
    matched_ids = [m[0].id for m in matches]
    existing_rel = (
        db.query(FailureRelationship)
        .filter(
            (FailureRelationship.source_report_id.in_(matched_ids))
            | (FailureRelationship.target_report_id.in_(matched_ids))
        )
        .first()
    )
    if existing_rel:
        cluster_key = existing_rel.cluster_key
    else:
        slug = new_report.defect_category.lower().replace(" ", "_")[:28]
        cluster_key = f"CLUSTER-{slug}-{matches[0][0].id}"

    recurrence_detected = False
    repairs_in_cluster = (
        db.query(RepairIntervention)
        .filter(RepairIntervention.report_id.in_(matched_ids))
        .count()
    )

    matches_created = 0
    for prior, dist_m, days_apart, sim in matches:
        had_repair = (
            db.query(RepairIntervention)
            .filter(RepairIntervention.report_id == prior.id)
            .count()
            > 0
        )
        rel_type = "recurrence_after_repair" if had_repair else "spatial_cluster"
        if had_repair:
            recurrence_detected = True

        rel = FailureRelationship(
            cluster_key=cluster_key,
            source_report_id=prior.id,
            target_report_id=new_report.id,
            relationship_type=rel_type,
            spatial_distance_m=dist_m,
            days_apart=days_apart,
            category_match_score=category_similarity(new_report.defect_category, prior.defect_category),
            similarity_score=sim,
            notes=(
                f"Linked {prior.report_code} -> {new_report.report_code} "
                f"({dist_m}m apart, {days_apart:.1f} days later, type={rel_type})."
            ),
            is_demo_data=new_report.is_demo_data,
        )
        db.add(rel)
        matches_created += 1

    if recurrence_detected:
        db.add(
            DefectEvent(
                report_id=new_report.id,
                event_type="recurrence_detected",
                summary=(
                    f"Recurring failure pattern detected in {cluster_key}: "
                    f"{len(matches)} related historical report(s) and {repairs_in_cluster} prior repair(s)."
                ),
                actor_role="genealogy_engine",
                evidence_source="ai_predicted",
                metadata_json={"cluster_key": cluster_key, "prior_repairs": repairs_in_cluster},
                is_demo_data=new_report.is_demo_data,
            )
        )

    hyp_count = _generate_hypotheses_for_cluster(
        db=db,
        cluster_key=cluster_key,
        new_report=new_report,
        related_count=len(matches),
        repairs_count=repairs_in_cluster,
    )

    return {
        "matches_created": matches_created,
        "cluster_key": cluster_key,
        "recurrence_detected": recurrence_detected or len(matches) >= 2,
        "hypotheses_generated": hyp_count,
    }


def get_genealogy_overview(db: Session, cluster_key: Optional[str] = None) -> Dict[str, Any]:
    """Build NetworkX failure genealogy graph, timeline, repair cycles, and hypotheses."""
    rels_query = db.query(FailureRelationship)
    if cluster_key:
        rels_query = rels_query.filter(FailureRelationship.cluster_key == cluster_key)
    relationships = rels_query.order_by(FailureRelationship.created_at.asc()).all()

    all_clusters = sorted(
        {
            r[0]
            for r in db.query(FailureRelationship.cluster_key).distinct().all()
            if r[0]
        }
    )

    if not relationships:
        return {
            "clusters": all_clusters,
            "active_cluster": cluster_key,
            "nodes": [],
            "edges": [],
            "timeline": [],
            "hypotheses": [],
            "summary": {
                "total_reports": 0,
                "total_interventions": 0,
                "recurrence_count": 0,
                "mean_days_between_repair_and_recurrence": None,
                "chronic_pattern_detected": False,
            },
        }

    selected_cluster = cluster_key or relationships[0].cluster_key
    cluster_rels = [r for r in relationships if r.cluster_key == selected_cluster]

    report_ids = set()
    for rel in cluster_rels:
        report_ids.add(rel.source_report_id)
        report_ids.add(rel.target_report_id)

    reports = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.id.in_(report_ids))
        .order_by(AccessibilityReport.observed_at.asc())
        .all()
    )
    repairs = (
        db.query(RepairIntervention)
        .filter(RepairIntervention.report_id.in_(report_ids))
        .order_by(RepairIntervention.performed_at.asc())
        .all()
    )
    verifications = (
        db.query(VerificationEvent)
        .filter(VerificationEvent.report_id.in_(report_ids))
        .order_by(VerificationEvent.verified_at.asc())
        .all()
    )
    hypotheses = (
        db.query(RootCauseHypothesis)
        .filter(RootCauseHypothesis.cluster_key == selected_cluster)
        .order_by(RootCauseHypothesis.confidence.desc())
        .all()
    )

    # Build NetworkX directed graph combining reports & repairs
    g = nx.DiGraph()
    nodes: List[Dict[str, Any]] = []
    edges: List[Dict[str, Any]] = []
    timeline: List[Dict[str, Any]] = []

    for rep in reports:
        node_id = f"report-{rep.id}"
        g.add_node(node_id, kind="report", code=rep.report_code, timestamp=_ensure_tz(rep.observed_at))
        nodes.append(
            {
                "id": node_id,
                "kind": "report",
                "label": rep.report_code,
                "title": rep.title,
                "status": rep.current_status,
                "severity": rep.severity,
                "evidence_source": rep.evidence_source,
                "timestamp": _ensure_tz(rep.observed_at).isoformat(),
                "is_demo_data": rep.is_demo_data,
            }
        )
        timeline.append(
            {
                "timestamp": _ensure_tz(rep.observed_at).isoformat(),
                "kind": "report",
                "code": rep.report_code,
                "title": rep.title,
                "detail": f"{rep.defect_category} ({rep.severity}) — {rep.description}",
                "evidence_source": rep.evidence_source,
                "status": rep.current_status,
            }
        )

    for rpv in repairs:
        node_id = f"repair-{rpv.id}"
        src_node = f"report-{rpv.report_id}"
        g.add_node(node_id, kind="repair", code=rpv.intervention_code, timestamp=_ensure_tz(rpv.performed_at))
        g.add_edge(src_node, node_id, relationship="intervention")
        nodes.append(
            {
                "id": node_id,
                "kind": "repair",
                "label": rpv.intervention_code,
                "title": rpv.action_taken,
                "status": rpv.status,
                "intervention_type": rpv.intervention_type,
                "timestamp": _ensure_tz(rpv.performed_at).isoformat(),
                "is_demo_data": rpv.is_demo_data,
            }
        )
        edges.append(
            {
                "source": src_node,
                "target": node_id,
                "label": "intervention",
                "relationship_type": rpv.intervention_type,
            }
        )
        timeline.append(
            {
                "timestamp": _ensure_tz(rpv.performed_at).isoformat(),
                "kind": "repair",
                "code": rpv.intervention_code,
                "title": rpv.action_taken,
                "detail": f"Type: {rpv.intervention_type} by {rpv.performed_by}. {rpv.notes or ''}",
                "evidence_source": "field_verified",
                "status": rpv.status,
            }
        )

    for rel in cluster_rels:
        src = f"report-{rel.source_report_id}"
        tgt = f"report-{rel.target_report_id}"
        g.add_edge(src, tgt, relationship=rel.relationship_type, weight=rel.similarity_score)
        edges.append(
            {
                "source": src,
                "target": tgt,
                "label": f"{rel.relationship_type} ({rel.days_apart:.1f}d, {rel.spatial_distance_m:.0f}m)",
                "relationship_type": rel.relationship_type,
                "similarity_score": rel.similarity_score,
            }
        )

    for ver in verifications:
        timeline.append(
            {
                "timestamp": _ensure_tz(ver.verified_at).isoformat(),
                "kind": "verification",
                "code": f"VER-{ver.id}",
                "title": f"Verification: {ver.outcome.replace('_', ' ')}",
                "detail": ver.inspector_notes,
                "evidence_source": "field_verified",
                "status": ver.outcome,
            }
        )

    timeline.sort(key=lambda item: item["timestamp"])

    # Calculate time between repair and subsequent recurrence report
    recurrence_gaps: List[float] = []
    report_by_id = {r.id: r for r in reports}
    for rel in cluster_rels:
        if rel.relationship_type == "recurrence_after_repair":
            prior_repairs = [rp for rp in repairs if rp.report_id == rel.source_report_id]
            target_rep = report_by_id.get(rel.target_report_id)
            if prior_repairs and target_rep:
                latest_repair = max(prior_repairs, key=lambda x: _ensure_tz(x.performed_at))
                gap = (
                    _ensure_tz(target_rep.observed_at) - _ensure_tz(latest_repair.performed_at)
                ).total_seconds() / 86400.0
                if gap >= 0:
                    recurrence_gaps.append(round(gap, 2))

    mean_gap = round(sum(recurrence_gaps) / len(recurrence_gaps), 2) if recurrence_gaps else None
    recurrence_count = sum(1 for r in cluster_rels if r.relationship_type == "recurrence_after_repair")

    return {
        "clusters": all_clusters,
        "active_cluster": selected_cluster,
        "nodes": nodes,
        "edges": edges,
        "timeline": timeline,
        "graph_metrics": {
            "node_count": g.number_of_nodes(),
            "edge_count": g.number_of_edges(),
            "is_dag": nx.is_directed_acyclic_graph(g),
            "longest_failure_chain": nx.dag_longest_path_length(g) if nx.is_directed_acyclic_graph(g) else 0,
        },
        "hypotheses": [
            {
                "id": h.id,
                "cluster_key": h.cluster_key,
                "hypothesis_title": h.hypothesis_title,
                "description": h.description,
                "confidence": h.confidence,
                "evidence_summary": h.evidence_summary,
                "suggested_field_check": h.suggested_field_check,
                "validation_status": h.validation_status,
                "validated_by": h.validated_by,
                "inspector_notes": h.inspector_notes,
            }
            for h in hypotheses
        ],
        "summary": {
            "total_reports": len(reports),
            "total_interventions": len(repairs),
            "recurrence_count": recurrence_count,
            "mean_days_between_repair_and_recurrence": mean_gap,
            "chronic_pattern_detected": len(reports) >= 3 or recurrence_count >= 1,
        },
    }
