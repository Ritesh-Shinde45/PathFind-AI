"""Tests for Email + OTP authentication and clean empty-state user upload flow."""

from tests.conftest import make_test_image_bytes


def test_email_otp_signup_and_login(client):
    # 1. Request OTP for a new user email
    req = client.post(
        "/api/auth/request-otp",
        json={
            "email": "riteshdadashinde472@gmail.com",
            "full_name": "Ritesh Shinde",
            "role": "inspector",
        },
    )
    assert req.status_code == 200
    body = req.json()
    assert body["email"] == "riteshdadashinde472@gmail.com"
    assert body["delivery_mode"] == "sandbox_preview"
    otp_code = body["sandbox_otp"]
    assert len(otp_code) == 6

    # 2. Invalid OTP should fail
    bad = client.post(
        "/api/auth/verify-otp",
        json={"email": "riteshdadashinde472@gmail.com", "otp": "000000"},
    )
    assert bad.status_code == 400

    # 3. Valid OTP logs in / creates account and returns Bearer token
    ok = client.post(
        "/api/auth/verify-otp",
        json={"email": "riteshdadashinde472@gmail.com", "otp": otp_code},
    )
    assert ok.status_code == 200
    auth_data = ok.json()
    assert auth_data["is_new_user"] is True
    token = auth_data["access_token"]

    # 4. /api/auth/me recognizes Bearer token
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["email"] == "riteshdadashinde472@gmail.com"
    assert me.json()["role"] == "inspector"


def test_clean_empty_state_and_user_upload_populates_all_modules(client):
    # Clear all demo data so DB starts 100% empty
    clr = client.post("/api/admin/clear-data")
    assert clr.status_code == 200

    assert client.get("/api/map/overview").json()["assets"] == []
    assert client.get("/api/reports").json() == []
    assert client.get("/api/genealogy").json()["nodes"] == []
    assert client.get("/api/debt").json()["open_defect_count"] == 0
    assert client.get("/api/repairs/priorities").json()["items"] == []
    assert client.get("/api/prevention/hotspots").json()["total_reports"] == 0

    # User uploads an image and submits their own report
    img = make_test_image_bytes(320, 240)
    ai_res = client.post(
        "/api/reports/analyze-image",
        files={"file": ("my_street_photo.jpg", img, "image/jpeg")},
        data={"context_hint": "Blocked curb ramp near station exit"},
    )
    assert ai_res.status_code == 200
    ai_body = ai_res.json()

    rep_res = client.post(
        "/api/reports",
        json={
            "title": "User-uploaded blocked ramp",
            "description": "Uploaded directly on clean database.",
            "station_name": "Civil Court Area",
            "latitude": 18.531,
            "longitude": 73.848,
            "defect_category": ai_body["analysis"]["defect_category"],
            "severity": "high",
            "affected_mobility_groups": ai_body["analysis"]["affected_mobility_groups"],
            "temporary_or_permanent": "temporary",
            "evidence_source": "citizen_reported",
            "evidence_confidence": ai_body["analysis"]["confidence"],
            "ai_mode": ai_body["ai_mode"],
            "ai_analysis_json": ai_body["analysis"],
            "image_id": ai_body["image_id"],
        },
    )
    assert rep_res.status_code == 200
    assert rep_res.json()["report"]["is_demo_data"] is False

    # Map, hotspots, debt, priorities, and recommendations now reflect user's upload
    assert len(client.get("/api/map/overview").json()["assets"]) == 1
    assert client.get("/api/debt").json()["open_defect_count"] == 1
    assert len(client.get("/api/repairs/priorities").json()["items"]) == 1
    assert len(client.get("/api/prevention/recommendations").json()) >= 1

    # Restore seeded state for remaining tests if needed
    client.post("/api/admin/reset-demo")
