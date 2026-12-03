"""Tests for Failure Genealogy, Accessibility Debt Index, and Preventive Recommendations."""


def test_seeded_genealogy_cluster_has_recurrence_and_hypotheses(client):
    resp = client.get("/api/genealogy")
    assert resp.status_code == 200
    data = resp.json()
    assert data["active_cluster"] is not None
    assert data["summary"]["total_reports"] >= 3
    assert data["summary"]["total_interventions"] >= 2
    assert data["summary"]["recurrence_count"] >= 2
    assert data["summary"]["chronic_pattern_detected"] is True
    assert data["graph_metrics"]["node_count"] >= 5
    assert len(data["hypotheses"]) >= 3

    # Test inspector validation on a hypothesis
    hyp_id = data["hypotheses"][0]["id"]
    val_resp = client.patch(
        f"/api/genealogy/hypotheses/{hyp_id}",
        json={
            "validation_status": "validated",
            "validated_by": "Test Inspector",
            "inspector_notes": "Confirmed peak-hour motorcycle spillover.",
        },
    )
    assert val_resp.status_code == 200
    assert val_resp.json()["validation_status"] == "validated"


def test_accessibility_debt_index_is_explainable_and_configurable(client):
    base_resp = client.get("/api/debt")
    assert base_resp.status_code == 200
    base = base_resp.json()
    assert "Proposed Project Metric" in base["metric_label"]
    assert "Wheelchair users" in base["group_scores"]
    assert "Blind and low-vision pedestrians" in base["group_scores"]
    assert "Elderly pedestrians" in base["group_scores"]
    assert "General pedestrians" in base["group_scores"]
    assert len(base["factor_breakdown"]) >= 2

    # Increasing severity_weight should strictly increase raw_debt_total
    weighted_resp = client.get("/api/debt?severity_weight=2.0")
    assert weighted_resp.status_code == 200
    weighted = weighted_resp.json()
    assert weighted["raw_debt_total"] > base["raw_debt_total"]


def test_preventive_recommendations_include_evidence_and_factors(client):
    resp = client.get("/api/prevention/recommendations?refresh=true")
    assert resp.status_code == 200
    recs = resp.json()
    assert len(recs) >= 2
    first = recs[0]
    assert len(first["supporting_evidence"]) >= 1
    assert len(first["contributing_factors"]) >= 1
    assert first["suggested_field_investigation"]
