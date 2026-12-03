"""Tests for NetworkX + GeoPandas/Shapely pedestrian network breakpoint intelligence."""


def test_network_analysis_treats_unknown_as_not_accessible(client):
    resp = client.get("/api/map/network-analysis")
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_demo_data"] is True
    assert data["unknown_segments_count"] >= 1
    assert data["total_segments"] >= 6

    strict_nodes = {d["node_id"] for d in data["reachable_destinations_strict"]}
    potential_nodes = {d["node_id"] for d in data["reachable_destinations_potential"]}
    # NODE-COURT-PLAZA is connected only via SEG-CC-06 (unknown), so must NOT be in strict_nodes
    assert "NODE-COURT-PLAZA" not in strict_nodes
    assert "NODE-COURT-PLAZA" in potential_nodes

    # Gate B ramp (SEG-CC-02) is blocked, so critical breakpoint must detect it
    breakpoint_codes = {b["segment_code"] for b in data["critical_breakpoints"]}
    assert "SEG-CC-02" in breakpoint_codes

    # Alternative accessible path from Main Gate to South Gate should exist
    alt = data["alternative_accessible_path"]
    assert alt is not None
    assert alt["accessible_path_found"] is True
