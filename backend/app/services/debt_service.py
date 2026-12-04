"""Explainable Accessibility Debt Index & Repair Prioritization scoring engine."""

from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from sqlalchemy.orm import Session

from app.models import (
    AccessibilityDebtHistory,
    AccessibilityReport,
    FailureRelationship,
    PedestrianSegment,
)
from app.schemas import DebtWeightsConfig

SEVERITY_NUMERIC = {
    "low": 1.0,
    "medium": 2.0,
    "high": 3.5,
    "critical": 5.0,
}

MOBILITY_GROUPS = [
    "Wheelchair users",
    "Blind and low-vision pedestrians",
    "Elderly pedestrians",
    "General pedestrians",
]

# Base impact factor when a mobility group is directly listed as affected
GROUP_BASE_IMPACT = {
    "Wheelchair users": 1.35,
    "Blind and low-vision pedestrians": 1.30,
    "Elderly pedestrians": 1.20,
    "General pedestrians": 1.00,
}


def _ensure_tz(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def compute_accessibility_debt(
    db: Session,
    weights: Optional[DebtWeightsConfig] = None,
    record_snapshot: bool = False,
) -> Dict[str, Any]:
    """
    Calculate the explainable Accessibility Debt Index:
      Accessibility Debt = SUM(Defect Severity x Duration x Mobility Impact x Evidence Confidence)
    with optional recurrence multiplier for chronic clusters.
    """
    cfg = weights or DebtWeightsConfig()
    now = datetime.now(timezone.utc)

    active_reports = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.current_status.in_(["open", "reopened", "repair_pending_verification"]))
        .order_by(AccessibilityReport.observed_at.asc())
        .all()
    )
    recurring_target_ids = {
        r[0]
        for r in db.query(FailureRelationship.target_report_id)
        .filter(FailureRelationship.relationship_type == "recurrence_after_repair")
        .all()
    }
    recurring_source_ids = {
        r[0]
        for r in db.query(FailureRelationship.source_report_id)
        .filter(FailureRelationship.relationship_type == "recurrence_after_repair")
        .all()
    }

    group_totals: Dict[str, float] = {g: 0.0 for g in MOBILITY_GROUPS}
    breakdown: List[Dict[str, Any]] = []
    raw_total = 0.0

    for rep in active_reports:
        sev_val = SEVERITY_NUMERIC.get(rep.severity.lower(), 2.5) * cfg.severity_weight
        elapsed_days = max(1.0, (_ensure_tz(now) - _ensure_tz(rep.observed_at)).total_seconds() / 86400.0)
        # Duration factor scales smoothly in days (capped at 90 days to prevent unbounded runaway)
        duration_factor = min(30.0, 1.0 + (elapsed_days / 7.0)) * cfg.duration_weight
        conf_factor = max(0.2, rep.evidence_confidence) * cfg.confidence_weight

        affected = rep.affected_mobility_groups or ["General pedestrians"]
        is_recurring = (rep.id in recurring_target_ids) or (rep.id in recurring_source_ids)
        rec_mult = cfg.recurrence_multiplier if is_recurring else 1.0

        # Mobility impact sums weighted sensitivity across affected groups
        mobility_impact = sum(GROUP_BASE_IMPACT.get(g, 1.0) for g in affected) * cfg.mobility_weight
        defect_debt = round(sev_val * duration_factor * mobility_impact * conf_factor * rec_mult, 2)
        raw_total += defect_debt

        for grp in affected:
            if grp in group_totals:
                grp_impact = GROUP_BASE_IMPACT.get(grp, 1.0) * cfg.mobility_weight
                group_totals[grp] += round(sev_val * duration_factor * grp_impact * conf_factor * rec_mult, 2)

        breakdown.append(
            {
                "report_id": rep.id,
                "report_code": rep.report_code,
                "title": rep.title,
                "defect_category": rep.defect_category,
                "severity": rep.severity,
                "severity_factor": round(sev_val, 2),
                "days_open": round(elapsed_days, 1),
                "duration_factor": round(duration_factor, 2),
                "affected_mobility_groups": affected,
                "mobility_impact_factor": round(mobility_impact, 2),
                "evidence_confidence": round(rep.evidence_confidence, 2),
                "confidence_factor": round(conf_factor, 2),
                "is_recurring": is_recurring,
                "recurrence_multiplier": rec_mult,
                "defect_debt_contribution": defect_debt,
                "evidence_source": rep.evidence_source,
            }
        )

    # Normalize onto 0-100 scale using transparent reference cap (300 raw units per group, 900 overall)
    def normalize(raw_val: float, cap: float) -> float:
        return round(min(100.0, (raw_val / cap) * 100.0), 1)

    wheelchair_norm = normalize(group_totals["Wheelchair users"], 260.0)
    visual_norm = normalize(group_totals["Blind and low-vision pedestrians"], 260.0)
    elderly_norm = normalize(group_totals["Elderly pedestrians"], 260.0)
    general_norm = normalize(group_totals["General pedestrians"], 260.0)
    overall_norm = normalize(raw_total, 850.0)

    if record_snapshot:
        snap = AccessibilityDebtHistory(
            station_name="Civil Court Metro Station",
            overall_normalized_score=overall_norm,
            wheelchair_score=wheelchair_norm,
            visual_score=visual_norm,
            elderly_score=elderly_norm,
            general_score=general_norm,
            raw_debt_total=round(raw_total, 2),
            weights_used=cfg.model_dump(),
            open_defect_count=len(active_reports),
            is_demo_data=True,
        )
        db.add(snap)
        db.commit()

    history = (
        db.query(AccessibilityDebtHistory)
        .order_by(AccessibilityDebtHistory.calculated_at.asc())
        .limit(30)
        .all()
    )

    breakdown.sort(key=lambda x: x["defect_debt_contribution"], reverse=True)

    return {
        "metric_label": "Proposed Project Metric — Accessibility Debt Index (DEMO DATA)",
        "disclaimer": (
            "This Accessibility Debt Index is a proposed experimental hackathon concept metric for decision-support "
            "demonstration only—NOT an official civic or government standard."
        ),
        "formula": "SUM(Defect Severity x Duration Factor x Mobility Impact x Evidence Confidence x Recurrence Multiplier)",
        "weights": cfg.model_dump(),
        "open_defect_count": len(active_reports),
        "raw_debt_total": round(raw_total, 2),
        "overall_normalized_score": overall_norm,
        "group_scores": {
            "Wheelchair users": {
                "normalized_score": wheelchair_norm,
                "raw_debt": round(group_totals["Wheelchair users"], 2),
            },
            "Blind and low-vision pedestrians": {
                "normalized_score": visual_norm,
                "raw_debt": round(group_totals["Blind and low-vision pedestrians"], 2),
            },
            "Elderly pedestrians": {
                "normalized_score": elderly_norm,
                "raw_debt": round(group_totals["Elderly pedestrians"], 2),
            },
            "General pedestrians": {
                "normalized_score": general_norm,
                "raw_debt": round(group_totals["General pedestrians"], 2),
            },
        },
        "factor_breakdown": breakdown,
        "history": [
            {
                "timestamp": _ensure_tz(h.calculated_at).isoformat(),
                "overall_normalized_score": h.overall_normalized_score,
                "wheelchair_score": h.wheelchair_score,
                "visual_score": h.visual_score,
                "elderly_score": h.elderly_score,
                "general_score": h.general_score,
                "open_defect_count": h.open_defect_count,
            }
            for h in history
        ],
    }


def compute_repair_priorities(db: Session) -> List[Dict[str, Any]]:
    """Rank open/reopened defects by Debt contribution, network criticality, and recurrence."""
    debt_data = compute_accessibility_debt(db)
    segments = {s.id: s for s in db.query(PedestrianSegment).all()}
    reports = {r.id: r for r in db.query(AccessibilityReport).all()}

    ranked: List[Dict[str, Any]] = []
    for item in debt_data["factor_breakdown"]:
        rep = reports.get(item["report_id"])
        if not rep:
            continue
        seg = segments.get(rep.segment_id) if rep.segment_id else None
        is_breakpoint = bool(seg and seg.is_critical_breakpoint)
        breakpoint_bonus = 35.0 if is_breakpoint else 0.0
        recurrence_bonus = 25.0 if item["is_recurring"] else 0.0
        priority_score = round(item["defect_debt_contribution"] + breakpoint_bonus + recurrence_bonus, 2)

        recommended_fix_type = (
            "structural_redesign"
            if item["is_recurring"]
            else "physical_repair"
            if rep.temporary_or_permanent == "permanent"
            else "temporary_clearance"
        )
        ranked.append(
            {
                "report_id": rep.id,
                "report_code": rep.report_code,
                "title": rep.title,
                "defect_category": rep.defect_category,
                "severity": rep.severity,
                "current_status": rep.current_status,
                "station_name": rep.station_name,
                "segment_code": seg.segment_code if seg else None,
                "is_critical_breakpoint": is_breakpoint,
                "is_recurring": item["is_recurring"],
                "days_open": item["days_open"],
                "evidence_source": rep.evidence_source,
                "evidence_confidence": rep.evidence_confidence,
                "debt_contribution": item["defect_debt_contribution"],
                "priority_score": priority_score,
                "recommended_intervention_type": recommended_fix_type,
                "priority_rationale": (
                    f"Debt={item['defect_debt_contribution']}"
                    + (" + Critical Network Breakpoint (+35)" if is_breakpoint else "")
                    + (" + Chronic Recurrence (+25)" if item["is_recurring"] else "")
                ),
            }
        )

    ranked.sort(key=lambda x: x["priority_score"], reverse=True)
    return ranked
