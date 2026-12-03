"""Tests for Gemini Vision integration and explicit DEMO MODE behavior."""

from tests.conftest import make_test_image_bytes


def test_analyze_blocked_ramp_image_demo_mode(client):
    img_bytes = make_test_image_bytes(400, 300)
    resp = client.post(
        "/api/reports/analyze-image",
        files={"file": ("blocked_wheelchair_ramp.jpg", img_bytes, "image/jpeg")},
        data={"context_hint": "Two-wheelers parked on Civil Court ramp"},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["ai_mode"] == "demo_mode"
    assert "DEMO MODE" in (body["demo_mode_notice"] or "")
    analysis = body["analysis"]
    assert analysis["defect_category"] == "blocked_wheelchair_ramp"
    assert len(analysis["observed_facts"]) >= 2
    assert len(analysis["possible_root_causes"]) >= 1
    assert len(analysis["evidence_limitations"]) >= 1
    assert "Wheelchair users" in analysis["affected_mobility_groups"]


def test_analyze_unclear_low_res_image_returns_insufficient_evidence(client):
    tiny_bytes = make_test_image_bytes(40, 40)
    resp = client.post(
        "/api/reports/analyze-image",
        files={"file": ("unclear_blur.jpg", tiny_bytes, "image/jpeg")},
        data={"context_hint": "blurry dark frame"},
    )
    assert resp.status_code == 200
    analysis = resp.json()["analysis"]
    assert analysis["defect_category"] == "insufficient_evidence"
    assert analysis["confidence"] <= 0.35


def test_reject_non_image_upload(client):
    resp = client.post(
        "/api/reports/analyze-image",
        files={"file": ("bad.txt", b"not an image", "text/plain")},
    )
    assert resp.status_code == 400
