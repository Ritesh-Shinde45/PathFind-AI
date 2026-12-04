"""End-to-end test covering the 14-step PathFind AI demonstration workflow."""

from tests.conftest import make_test_image_bytes


def test_full_14_step_demonstration_workflow(client):
    # Step 1: Open accessibility map overview
    map_resp = client.get("/api/map/overview")
    assert map_resp.status_code == 200
    assert len(map_resp.json()["assets"]) >= 6

    # Step 2 & 3: Upload photo of blocked wheelchair ramp -> AI analyzes it
    before_bytes = make_test_image_bytes(420, 320)
    ai_resp = client.post(
        "/api/reports/analyze-image",
        files={"file": ("gate_b_blocked_ramp.jpg", before_bytes, "image/jpeg")},
        data={"context_hint": "Blocked wheelchair ramp at Civil Court Gate B"},
    )
    assert ai_resp.status_code == 200
    ai_data = ai_resp.json()
    image_id = ai_data["image_id"]

    # Step 4, 5, 6, 7, 8, 9: Create structured report -> map + genealogy + recurrence + hypotheses + priority
    create_resp = client.post(
        "/api/reports",
        json={
            "title": "Demo Step: Gate B ramp blocked by commuter scooters",
            "description": "Uploaded during end-to-end verification test near Civil Court Gate B.",
            "station_name": "Civil Court Metro Station",
            "latitude": 18.53115,
            "longitude": 73.84812,
            "defect_category": ai_data["analysis"]["defect_category"],
            "severity": "critical",
            "affected_mobility_groups": ai_data["analysis"]["affected_mobility_groups"],
            "temporary_or_permanent": ai_data["analysis"]["temporary_or_permanent"],
            "evidence_source": "citizen_reported",
            "evidence_confidence": ai_data["analysis"]["confidence"],
            "ai_mode": ai_data["ai_mode"],
            "ai_analysis_json": ai_data["analysis"],
            "image_id": image_id,
        },
    )
    assert create_resp.status_code == 200
    created = create_resp.json()
    assert created["genealogy_matches_created"] >= 1
    assert created["recurrence_detected"] is True
    assert created["priority_score"] > 0
    new_report_id = created["report"]["id"]

    # Step 10: Inspector records a repair intervention
    repair_resp = client.post(
        "/api/repairs/interventions",
        json={
            "report_id": new_report_id,
            "action_taken": "Installed 2 protective bollards and cleared ramp landing",
            "intervention_type": "structural_redesign",
            "performed_by": "Demo Inspector Team",
            "cost_estimate_inr": 8500.0,
        },
    )
    assert repair_resp.status_code == 200
    repair_id = repair_resp.json()["id"]
    # Report must remain pending verification, never auto-repaired
    rep_check = client.get(f"/api/reports/{new_report_id}").json()
    assert rep_check["current_status"] == "repair_pending_verification"

    # Step 11 & 12: Upload after photo and run before-and-after comparison
    after_bytes = make_test_image_bytes(420, 320, color=(120, 180, 140))
    cmp_resp = client.post(
        "/api/repairs/compare-evidence",
        files={"after_file": ("after_ramp_clear.jpg", after_bytes, "image/jpeg")},
        data={
            "repair_id": str(repair_id),
            "before_image_id": str(image_id),
            "context_notes": "After installing protective bollards",
        },
    )
    assert cmp_resp.status_code == 200
    cmp_data = cmp_resp.json()
    assert cmp_data["requires_human_confirmation"] is True

    # Step 13: Inspector records verification result
    ver_resp = client.post(
        "/api/repairs/verify",
        json={
            "repair_id": repair_id,
            "outcome": "repair_verified",
            "verifier_name": "Meera Deshmukh (Demo Inspector)",
            "inspector_notes": "Ramp clear and bollards maintain 1.3m wheelchair passage.",
            "before_image_id": image_id,
            "after_image_id": cmp_data.get("after_image_id"),
            "ai_comparison_mode": cmp_data["ai_mode"],
            "ai_comparison_summary": cmp_data,
        },
    )
    assert ver_resp.status_code == 200
    assert ver_resp.json()["outcome"] == "repair_verified"

    # Step 14: Prevention engine & durability reflect complete history
    dur_resp = client.get("/api/repairs/durability")
    assert dur_resp.status_code == 200
    assert dur_resp.json()["verified_effective"] >= 1

    prev_resp = client.get("/api/prevention/recommendations?refresh=true")
    assert prev_resp.status_code == 200
    assert len(prev_resp.json()) >= 2

    # Admin overview & hotspots also succeed
    assert client.get("/api/prevention/hotspots").status_code == 200
    assert client.get("/api/admin/overview").status_code == 200
    health = client.get("/health")
    assert health.status_code == 200
    assert health.json()["demo_contact_email"] == "riteshdadashinde472@gmail.com"

    # Reset demo data should cleanly wipe runtime images & reports without FK errors
    reset_resp = client.post("/api/admin/reset-demo")
    assert reset_resp.status_code == 200
    assert reset_resp.json()["status"] == "ok"
