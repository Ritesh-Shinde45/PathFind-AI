"""Repair Durability Intelligence & Before-and-After Verification service."""

from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session

from app.models import (
    AccessibilityReport,
    AuditLog,
    DefectEvent,
    PedestrianSegment,
    RepairIntervention,
    VerificationEvent,
)
from app.schemas import RepairCreate, VerificationCreate


def _ensure_tz(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def create_repair_intervention(db: Session, payload: RepairCreate) -> RepairIntervention:
    """Record a repair intervention while preserving all historical defect evidence."""
    report = db.query(AccessibilityReport).filter(AccessibilityReport.id == payload.report_id).first()
    if not report:
        raise ValueError(f"Report {payload.report_id} not found.")

    count = db.query(RepairIntervention).count()
    intervention_code = f"REP-INT-{count + 1:04d}"

    repair = RepairIntervention(
        intervention_code=intervention_code,
        report_id=report.id,
        action_taken=payload.action_taken,
        intervention_type=payload.intervention_type,
        performed_by=payload.performed_by,
        notes=payload.notes,
        cost_estimate_inr=payload.cost_estimate_inr,
        status="completed_pending_verification",
        is_demo_data=report.is_demo_data,
    )
    db.add(repair)
    db.flush()

    # Never mark automatically repaired; set to repair_pending_verification until verified
    report.current_status = "repair_pending_verification"

    db.add(
        DefectEvent(
            report_id=report.id,
            event_type="repair_completed",
            summary=f"Intervention {intervention_code} ({payload.intervention_type}): {payload.action_taken}",
            actor_role="inspector",
            evidence_source="field_verified",
            metadata_json={
                "intervention_id": repair.id,
                "intervention_code": intervention_code,
                "intervention_type": payload.intervention_type,
            },
            is_demo_data=report.is_demo_data,
        )
    )
    db.add(
        AuditLog(
            action="repair_intervention_recorded",
            entity_type="repair_interventions",
            entity_id=intervention_code,
            actor=payload.performed_by,
            details={"report_code": report.report_code, "action_taken": payload.action_taken},
            is_demo_data=report.is_demo_data,
        )
    )
    db.commit()
    db.refresh(repair)
    return repair


def record_verification_event(db: Session, payload: VerificationCreate) -> VerificationEvent:
    """Record human-confirmed verification outcome with before/after evidence preservation."""
    repair = db.query(RepairIntervention).filter(RepairIntervention.id == payload.repair_id).first()
    if not repair:
        raise ValueError(f"Repair intervention {payload.repair_id} not found.")

    report = db.query(AccessibilityReport).filter(AccessibilityReport.id == repair.report_id).first()
    if not report:
        raise ValueError(f"Associated report {repair.report_id} not found.")

    now = datetime.now(timezone.utc)
    days_since = max(0.0, (_ensure_tz(now) - _ensure_tz(repair.performed_at)).total_seconds() / 86400.0)
    recurrence_flag = payload.outcome in ("problem_returned", "problem_still_exists")

    ver = VerificationEvent(
        repair_id=repair.id,
        report_id=report.id,
        before_image_id=payload.before_image_id,
        after_image_id=payload.after_image_id,
        outcome=payload.outcome,
        verifier_name=payload.verifier_name,
        ai_comparison_mode=payload.ai_comparison_mode,
        ai_comparison_summary=payload.ai_comparison_summary,
        inspector_notes=payload.inspector_notes,
        recurrence_detected=recurrence_flag,
        days_since_repair=round(days_since, 2),
        is_demo_data=report.is_demo_data,
    )
    db.add(ver)

    if payload.outcome == "repair_verified":
        repair.status = "verified"
        report.current_status = "verified_repaired"
        # Update linked segment only if human inspector verified it
        if report.segment_id:
            seg = db.query(PedestrianSegment).filter(PedestrianSegment.id == report.segment_id).first()
            if seg:
                # Only mark accessible if no other open defects on that segment
                other_open = (
                    db.query(AccessibilityReport)
                    .filter(
                        AccessibilityReport.segment_id == seg.id,
                        AccessibilityReport.id != report.id,
                        AccessibilityReport.current_status.in_(["open", "reopened", "repair_pending_verification"]),
                    )
                    .count()
                )
                if other_open == 0:
                    seg.is_accessible = True
                    seg.obstructions = "none"
                    seg.evidence_source = "field_verified"
                    seg.evidence_confidence = 0.92
    elif payload.outcome in ("problem_returned", "problem_still_exists"):
        repair.status = "failed_recurred"
        report.current_status = "reopened"
    elif payload.outcome == "repair_incomplete":
        repair.status = "incomplete"
        report.current_status = "open"
    else:
        repair.status = "human_inspection_required"
        report.current_status = "repair_pending_verification"

    db.add(
        DefectEvent(
            report_id=report.id,
            event_type="verification_logged",
            summary=f"Verification outcome: {payload.outcome} by {payload.verifier_name}. {payload.inspector_notes}",
            actor_role="inspector",
            evidence_source="field_verified",
            metadata_json={
                "repair_id": repair.id,
                "outcome": payload.outcome,
                "days_since_repair": round(days_since, 2),
                "ai_comparison_mode": payload.ai_comparison_mode,
            },
            is_demo_data=report.is_demo_data,
        )
    )
    db.add(
        AuditLog(
            action="repair_verification_logged",
            entity_type="verification_events",
            entity_id=repair.intervention_code,
            actor=payload.verifier_name,
            details={"outcome": payload.outcome, "report_code": report.report_code},
            is_demo_data=report.is_demo_data,
        )
    )
    db.commit()
    db.refresh(ver)
    return ver


def get_durability_summary(db: Session) -> Dict[str, Any]:
    """Compute Repair Durability Intelligence metrics across all interventions & verifications."""
    repairs = db.query(RepairIntervention).order_by(RepairIntervention.performed_at.desc()).all()
    verifications = db.query(VerificationEvent).order_by(VerificationEvent.verified_at.desc()).all()
    reports = {r.id: r for r in db.query(AccessibilityReport).all()}

    total = len(repairs)
    verified_count = sum(1 for r in repairs if r.status == "verified")
    failed_count = sum(1 for r in repairs if r.status == "failed_recurred")
    pending_count = sum(1 for r in repairs if r.status in ("completed_pending_verification", "human_inspection_required"))

    by_type: Dict[str, Dict[str, int]] = {}
    for r in repairs:
        bucket = by_type.setdefault(r.intervention_type, {"total": 0, "verified": 0, "failed_recurred": 0})
        bucket["total"] += 1
        if r.status == "verified":
            bucket["verified"] += 1
        elif r.status == "failed_recurred":
            bucket["failed_recurred"] += 1

    recurrence_days = [v.days_since_repair for v in verifications if v.recurrence_detected and v.days_since_repair is not None]
    mean_days_to_fail = round(sum(recurrence_days) / len(recurrence_days), 1) if recurrence_days else None

    history_rows: List[Dict[str, Any]] = []
    ver_by_repair: Dict[int, List[VerificationEvent]] = {}
    for v in verifications:
        ver_by_repair.setdefault(v.repair_id, []).append(v)

    for r in repairs:
        rep = reports.get(r.report_id)
        latest_ver = ver_by_repair.get(r.id, [None])[0]
        history_rows.append(
            {
                "repair_id": r.id,
                "intervention_code": r.intervention_code,
                "report_id": r.report_id,
                "report_code": rep.report_code if rep else f"REP-{r.report_id}",
                "report_title": rep.title if rep else "Unknown",
                "action_taken": r.action_taken,
                "intervention_type": r.intervention_type,
                "performed_by": r.performed_by,
                "status": r.status,
                "performed_at": _ensure_tz(r.performed_at).isoformat(),
                "latest_verification_outcome": latest_ver.outcome if latest_ver else None,
                "latest_verification_notes": latest_ver.inspector_notes if latest_ver else None,
                "days_since_repair": latest_ver.days_since_repair if latest_ver else None,
                "is_demo_data": r.is_demo_data,
            }
        )

    return {
        "is_demo_data": True,
        "total_interventions": total,
        "verified_effective": verified_count,
        "failed_or_recurred": failed_count,
        "pending_verification": pending_count,
        "durability_rate_percent": round((verified_count / total) * 100.0, 1) if total else 0.0,
        "mean_days_to_recurrence": mean_days_to_fail,
        "effectiveness_by_type": by_type,
        "interventions": history_rows,
    }
