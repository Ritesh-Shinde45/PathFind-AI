"""Pedestrian network breakpoint intelligence using NetworkX, Shapely, and GeoPandas."""

from typing import Any, Dict, List, Optional

import geopandas as gpd
import networkx as nx
from shapely.geometry import LineString, Point
from sqlalchemy.orm import Session

from app.models import AccessibilityReport, InfrastructureAsset, PedestrianSegment


def analyze_pedestrian_network(
    db: Session,
    origin_node: str = "NODE-METRO-MAIN-GATE",
    destination_node: Optional[str] = None,
) -> Dict[str, Any]:
    """Build and analyze the Civil Court Metro pedestrian network with NetworkX + GeoPandas + Shapely."""
    assets = db.query(InfrastructureAsset).all()
    segments = db.query(PedestrianSegment).all()
    open_reports = (
        db.query(AccessibilityReport)
        .filter(AccessibilityReport.current_status.in_(["open", "reopened", "repair_pending_verification"]))
        .all()
    )

    if not segments:
        return {
            "station_name": "Civil Court Metro Station",
            "is_demo_data": True,
            "total_nodes": 0,
            "total_segments": 0,
            "accessible_connectivity_score": 0.0,
            "reachable_destinations_strict": [],
            "reachable_destinations_potential": [],
            "disconnected_segments": [],
            "critical_breakpoints": [],
            "alternative_accessible_path": None,
            "unknown_segments_count": 0,
            "geospatial_notice": "No pedestrian segments loaded.",
        }

    # Build GeoDataFrame of segments for spatial buffer / intersection analysis
    seg_records = []
    for seg in segments:
        coords = seg.coordinates_json or [[seg.from_lon, seg.from_lat], [seg.to_lon, seg.to_lat]]
        # coordinates_json stored as [lat, lon] pairs or [lon, lat]; normalize to (lon, lat) for Shapely
        line_pts = []
        for pt in coords:
            if len(pt) >= 2:
                # Pune lat ~ 18.5, lon ~ 73.8
                if pt[0] < 30 and pt[1] > 60:
                    line_pts.append((pt[1], pt[0]))
                else:
                    line_pts.append((pt[0], pt[1]))
        if len(line_pts) < 2:
            line_pts = [(seg.from_lon, seg.from_lat), (seg.to_lon, seg.to_lat)]
        seg_records.append(
            {
                "segment_code": seg.segment_code,
                "name": seg.name,
                "geometry": LineString(line_pts),
            }
        )

    gdf_segments = gpd.GeoDataFrame(seg_records, crs="EPSG:4326")
    # Project to UTM zone 43N (Pune) for metric length & 15m report proximity checks
    gdf_metric = gdf_segments.to_crs(epsg=32643)

    report_points = [Point(r.longitude, r.latitude) for r in open_reports]
    gdf_reports = (
        gpd.GeoDataFrame(
            [{"report_code": r.report_code, "segment_id": r.segment_id, "geometry": p} for r, p in zip(open_reports, report_points)],
            crs="EPSG:4326",
        ).to_crs(epsg=32643)
        if open_reports
        else None
    )

    impairing_segments = set()
    for seg in segments:
        if seg.is_accessible is False or seg.obstructions not in ("none", "unknown", ""):
            impairing_segments.add(seg.id)
    for rep in open_reports:
        if rep.segment_id:
            impairing_segments.add(rep.segment_id)

    # Spatial proximity check: any open critical/high report within 18m of a segment flags impact
    spatially_impacted_codes = set()
    if gdf_reports is not None and not gdf_reports.empty:
        for _, seg_row in gdf_metric.iterrows():
            dists = gdf_reports.geometry.distance(seg_row.geometry)
            if (dists <= 18.0).any():
                spatially_impacted_codes.add(seg_row["segment_code"])

    # Full physical topology graph (all mapped links)
    g_full = nx.Graph()
    # Strictly confirmed accessible graph (Unknown is NEVER treated as accessible)
    g_strict = nx.Graph()
    # Potential graph (includes unknown segments for comparison, clearly labelled unverified)
    g_potential = nx.Graph()

    asset_by_node = {a.node_id: a for a in assets}
    for asset in assets:
        g_full.add_node(
            asset.node_id,
            name=asset.name,
            asset_type=asset.asset_type,
            lat=asset.latitude,
            lon=asset.longitude,
        )
        g_strict.add_node(asset.node_id, name=asset.name, asset_type=asset.asset_type)
        g_potential.add_node(asset.node_id, name=asset.name, asset_type=asset.asset_type)

    unknown_count = 0
    verified_accessible_count = 0
    blocked_count = 0

    for seg in segments:
        is_blocked_by_report = (seg.id in impairing_segments) or (seg.segment_code in spatially_impacted_codes)
        g_full.add_edge(
            seg.from_node,
            seg.to_node,
            segment_id=seg.id,
            segment_code=seg.segment_code,
            name=seg.name,
            length_m=seg.length_m,
            is_accessible=seg.is_accessible,
            evidence_source=seg.evidence_source,
        )

        if seg.is_accessible is None or seg.evidence_source == "unknown":
            unknown_count += 1
            # Unknown is NEVER accessible in strict graph, only added to potential graph
            if not is_blocked_by_report:
                g_potential.add_edge(seg.from_node, seg.to_node, weight=seg.length_m * 1.5, segment_code=seg.segment_code)
        elif seg.is_accessible is True and not is_blocked_by_report:
            verified_accessible_count += 1
            g_strict.add_edge(
                seg.from_node,
                seg.to_node,
                weight=seg.length_m,
                segment_code=seg.segment_code,
                name=seg.name,
            )
            g_potential.add_edge(
                seg.from_node,
                seg.to_node,
                weight=seg.length_m,
                segment_code=seg.segment_code,
            )
        else:
            blocked_count += 1

    if origin_node not in g_full:
        origin_node = next(iter(g_full.nodes), "NODE-METRO-MAIN-GATE")

    strict_reachable_nodes = (
        sorted(nx.node_connected_component(g_strict, origin_node))
        if origin_node in g_strict
        else []
    )
    potential_reachable_nodes = (
        sorted(nx.node_connected_component(g_potential, origin_node))
        if origin_node in g_potential
        else []
    )

    all_destinations = [
        a.node_id for a in assets if a.node_id != origin_node
    ]
    reachable_strict_details = [
        {
            "node_id": nid,
            "name": asset_by_node[nid].name if nid in asset_by_node else nid,
            "asset_type": asset_by_node[nid].asset_type if nid in asset_by_node else "node",
        }
        for nid in strict_reachable_nodes
        if nid != origin_node
    ]
    reachable_potential_details = [
        {
            "node_id": nid,
            "name": asset_by_node[nid].name if nid in asset_by_node else nid,
            "asset_type": asset_by_node[nid].asset_type if nid in asset_by_node else "node",
        }
        for nid in potential_reachable_nodes
        if nid != origin_node
    ]

    # Disconnected segments: segments whose endpoints are NOT reachable via strict accessible paths from origin
    disconnected_segments: List[Dict[str, Any]] = []
    strict_set = set(strict_reachable_nodes)
    for seg in segments:
        if seg.from_node not in strict_set or seg.to_node not in strict_set or seg.is_accessible is not True or seg.id in impairing_segments:
            reason = (
                "blocked_or_defective"
                if (seg.is_accessible is False or seg.id in impairing_segments)
                else "unverified_unknown_status"
                if seg.is_accessible is None
                else "isolated_from_station_entrance"
            )
            disconnected_segments.append(
                {
                    "segment_id": seg.id,
                    "segment_code": seg.segment_code,
                    "name": seg.name,
                    "reason": reason,
                    "evidence_source": seg.evidence_source,
                    "evidence_confidence": seg.evidence_confidence,
                }
            )

    # Critical breakpoints: bridges in full graph + segments whose failure disconnects destinations
    bridges = {tuple(sorted(e)) for e in nx.bridges(g_full)}
    critical_breakpoints: List[Dict[str, Any]] = []
    baseline_reach = len(strict_reachable_nodes)

    for seg in segments:
        edge_key = tuple(sorted((seg.from_node, seg.to_node)))
        is_bridge = edge_key in bridges
        is_currently_failing = (seg.is_accessible is False) or (seg.id in impairing_segments)

        # Simulate removing this edge from full graph to measure how many nodes detach from origin
        g_sim = g_full.copy()
        if g_sim.has_edge(seg.from_node, seg.to_node):
            g_sim.remove_edge(seg.from_node, seg.to_node)
        sim_reach = len(nx.node_connected_component(g_sim, origin_node)) if origin_node in g_sim else 0
        detached_count = g_full.number_of_nodes() - sim_reach

        # Also check if fixing this segment unlocks additional nodes in strict graph
        unlocks_count = 0
        if seg.is_accessible is not True or seg.id in impairing_segments:
            g_fixed = g_strict.copy()
            g_fixed.add_edge(seg.from_node, seg.to_node, weight=seg.length_m)
            fixed_reach = len(nx.node_connected_component(g_fixed, origin_node))
            unlocks_count = max(0, fixed_reach - baseline_reach)

        if is_bridge or seg.is_critical_breakpoint or is_currently_failing or unlocks_count > 0:
            critical_breakpoints.append(
                {
                    "segment_id": seg.id,
                    "segment_code": seg.segment_code,
                    "name": seg.name,
                    "is_structural_bridge": is_bridge,
                    "is_currently_impaired": is_currently_failing,
                    "unknown_status": seg.is_accessible is None,
                    "nodes_detached_if_failed": detached_count,
                    "nodes_unlocked_if_repaired": unlocks_count,
                    "evidence_source": seg.evidence_source,
                    "impact_summary": (
                        f"Restoring/verifying {seg.segment_code} unlocks {unlocks_count} destination node(s) from {origin_node}."
                        if unlocks_count > 0
                        else f"Single-point bridge: failure detaches {detached_count} node(s) from {origin_node}."
                    ),
                }
            )

    critical_breakpoints.sort(
        key=lambda x: (x["nodes_unlocked_if_repaired"], x["nodes_detached_if_failed"]),
        reverse=True,
    )

    # Alternative accessible path calculation
    alt_path_result: Optional[Dict[str, Any]] = None
    target_node = destination_node or next(
        (nid for nid in strict_reachable_nodes if nid != origin_node), None
    )
    if target_node and target_node in g_strict and origin_node in g_strict:
        try:
            path_nodes = nx.shortest_path(g_strict, source=origin_node, target=target_node, weight="weight")
            total_len = nx.shortest_path_length(g_strict, source=origin_node, target=target_node, weight="weight")
            path_segments = [
                g_strict[path_nodes[i]][path_nodes[i + 1]]["segment_code"]
                for i in range(len(path_nodes) - 1)
            ]
            alt_path_result = {
                "origin": origin_node,
                "destination": target_node,
                "accessible_path_found": True,
                "node_sequence": path_nodes,
                "segment_codes": path_segments,
                "total_length_m": round(float(total_len), 1),
                "verification_note": "Path uses ONLY segments with verified accessible status (no unknown segments).",
            }
        except nx.NetworkXNoPath:
            alt_path_result = {
                "origin": origin_node,
                "destination": target_node,
                "accessible_path_found": False,
                "node_sequence": [],
                "segment_codes": [],
                "total_length_m": None,
                "verification_note": "No verified accessible path exists; unknown or blocked segments interrupt continuity.",
            }

    total_dests = max(1, len(all_destinations))
    connectivity_score = round((len(reachable_strict_details) / total_dests) * 100.0, 1)

    return {
        "station_name": "Civil Court Metro Station",
        "is_demo_data": True,
        "origin_node": origin_node,
        "total_nodes": g_full.number_of_nodes(),
        "total_segments": len(segments),
        "verified_accessible_segments": verified_accessible_count,
        "blocked_or_defective_segments": blocked_count,
        "unknown_segments_count": unknown_count,
        "accessible_connectivity_score": connectivity_score,
        "reachable_destinations_strict": reachable_strict_details,
        "reachable_destinations_potential": reachable_potential_details,
        "disconnected_segments": disconnected_segments,
        "critical_breakpoints": critical_breakpoints,
        "alternative_accessible_path": alt_path_result,
        "total_network_length_m": round(float(gdf_metric.geometry.length.sum()), 1),
        "geospatial_notice": (
            "DEMO DATA: Network topology reflects illustrative Pune Metro Civil Court station segments. "
            "Segments marked 'unknown' are strictly excluded from verified accessible routing."
        ),
    }
