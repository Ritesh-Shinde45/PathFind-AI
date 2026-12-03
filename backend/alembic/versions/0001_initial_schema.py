"""Initial schema for PathFind AI (13 core tables with PostGIS/SQLite compatibility).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-03
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    bind = op.get_bind()
    is_pg = bind.dialect.name == "postgresql"
    if is_pg:
        op.execute("CREATE EXTENSION IF NOT EXISTS postgis;")
        from geoalchemy2 import Geometry

        point_type = Geometry(geometry_type="POINT", srid=4326)
        line_type = Geometry(geometry_type="LINESTRING", srid=4326)
    else:
        point_type = sa.Text()
        line_type = sa.Text()

    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("username", sa.String(80), nullable=False, unique=True),
        sa.Column("full_name", sa.String(120), nullable=False),
        sa.Column("role", sa.String(32), nullable=False, server_default="citizen"),
        sa.Column("organization", sa.String(120), nullable=True),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "infrastructure_assets",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("asset_code", sa.String(64), nullable=False, unique=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("asset_type", sa.String(64), nullable=False),
        sa.Column("station_name", sa.String(120), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("geom", point_type, nullable=True),
        sa.Column("accessibility_status", sa.String(32), nullable=False),
        sa.Column("evidence_source", sa.String(32), nullable=False),
        sa.Column("evidence_confidence", sa.Float(), nullable=False),
        sa.Column("node_id", sa.String(64), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "pedestrian_segments",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("segment_code", sa.String(64), nullable=False, unique=True),
        sa.Column("name", sa.String(160), nullable=False),
        sa.Column("station_name", sa.String(120), nullable=False),
        sa.Column("segment_type", sa.String(48), nullable=False),
        sa.Column("from_node", sa.String(64), nullable=False),
        sa.Column("to_node", sa.String(64), nullable=False),
        sa.Column("from_lat", sa.Float(), nullable=False),
        sa.Column("from_lon", sa.Float(), nullable=False),
        sa.Column("to_lat", sa.Float(), nullable=False),
        sa.Column("to_lon", sa.Float(), nullable=False),
        sa.Column("coordinates_json", sa.JSON(), nullable=False),
        sa.Column("geom", line_type, nullable=True),
        sa.Column("length_m", sa.Float(), nullable=False),
        sa.Column("footpath_available", sa.Boolean(), nullable=True),
        sa.Column("width_m", sa.Float(), nullable=True),
        sa.Column("slope_percent", sa.Float(), nullable=True),
        sa.Column("surface_quality", sa.String(32), nullable=False),
        sa.Column("ramp_available", sa.Boolean(), nullable=True),
        sa.Column("tactile_paving_continuity", sa.String(32), nullable=False),
        sa.Column("obstructions", sa.String(64), nullable=False),
        sa.Column("evidence_source", sa.String(32), nullable=False),
        sa.Column("evidence_confidence", sa.Float(), nullable=False),
        sa.Column("is_accessible", sa.Boolean(), nullable=True),
        sa.Column("is_critical_breakpoint", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "accessibility_reports",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("report_code", sa.String(64), nullable=False, unique=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("station_name", sa.String(120), nullable=False),
        sa.Column("asset_id", sa.Integer(), sa.ForeignKey("infrastructure_assets.id"), nullable=True),
        sa.Column("segment_id", sa.Integer(), sa.ForeignKey("pedestrian_segments.id"), nullable=True),
        sa.Column("reporter_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=True),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("geom", point_type, nullable=True),
        sa.Column("defect_category", sa.String(80), nullable=False),
        sa.Column("severity", sa.String(24), nullable=False),
        sa.Column("severity_score", sa.Float(), nullable=False),
        sa.Column("affected_mobility_groups", sa.JSON(), nullable=False),
        sa.Column("temporary_or_permanent", sa.String(24), nullable=False),
        sa.Column("evidence_source", sa.String(32), nullable=False),
        sa.Column("evidence_confidence", sa.Float(), nullable=False),
        sa.Column("ai_mode", sa.String(24), nullable=False),
        sa.Column("ai_analysis_json", sa.JSON(), nullable=True),
        sa.Column("current_status", sa.String(32), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("observed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "defect_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=False),
        sa.Column("event_type", sa.String(48), nullable=False),
        sa.Column("summary", sa.Text(), nullable=False),
        sa.Column("actor_role", sa.String(32), nullable=False),
        sa.Column("evidence_source", sa.String(32), nullable=False),
        sa.Column("metadata_json", sa.JSON(), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "evidence_images",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=True),
        sa.Column("verification_id", sa.Integer(), nullable=True),
        sa.Column("image_role", sa.String(24), nullable=False),
        sa.Column("file_path", sa.String(255), nullable=False),
        sa.Column("original_filename", sa.String(160), nullable=False),
        sa.Column("mime_type", sa.String(64), nullable=False),
        sa.Column("ai_mode", sa.String(24), nullable=False),
        sa.Column("raw_ai_output", sa.JSON(), nullable=True),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "failure_relationships",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("cluster_key", sa.String(80), nullable=False),
        sa.Column("source_report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=False),
        sa.Column("target_report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=False),
        sa.Column("relationship_type", sa.String(48), nullable=False),
        sa.Column("spatial_distance_m", sa.Float(), nullable=False),
        sa.Column("days_apart", sa.Float(), nullable=False),
        sa.Column("category_match_score", sa.Float(), nullable=False),
        sa.Column("similarity_score", sa.Float(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "root_cause_hypotheses",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("cluster_key", sa.String(80), nullable=False),
        sa.Column("report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=True),
        sa.Column("hypothesis_title", sa.String(160), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("evidence_summary", sa.Text(), nullable=False),
        sa.Column("suggested_field_check", sa.Text(), nullable=False),
        sa.Column("validation_status", sa.String(32), nullable=False),
        sa.Column("validated_by", sa.String(80), nullable=True),
        sa.Column("inspector_notes", sa.Text(), nullable=True),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "repair_interventions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("intervention_code", sa.String(64), nullable=False, unique=True),
        sa.Column("report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=False),
        sa.Column("action_taken", sa.String(200), nullable=False),
        sa.Column("intervention_type", sa.String(48), nullable=False),
        sa.Column("performed_by", sa.String(100), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("cost_estimate_inr", sa.Float(), nullable=True),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("performed_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "verification_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("repair_id", sa.Integer(), sa.ForeignKey("repair_interventions.id"), nullable=False),
        sa.Column("report_id", sa.Integer(), sa.ForeignKey("accessibility_reports.id"), nullable=False),
        sa.Column("before_image_id", sa.Integer(), sa.ForeignKey("evidence_images.id"), nullable=True),
        sa.Column("after_image_id", sa.Integer(), sa.ForeignKey("evidence_images.id"), nullable=True),
        sa.Column("outcome", sa.String(40), nullable=False),
        sa.Column("verifier_name", sa.String(100), nullable=False),
        sa.Column("ai_comparison_mode", sa.String(24), nullable=False),
        sa.Column("ai_comparison_summary", sa.JSON(), nullable=True),
        sa.Column("inspector_notes", sa.Text(), nullable=False),
        sa.Column("recurrence_detected", sa.Boolean(), nullable=False),
        sa.Column("days_since_repair", sa.Float(), nullable=True),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "accessibility_debt_history",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("station_name", sa.String(120), nullable=False),
        sa.Column("overall_normalized_score", sa.Float(), nullable=False),
        sa.Column("wheelchair_score", sa.Float(), nullable=False),
        sa.Column("visual_score", sa.Float(), nullable=False),
        sa.Column("elderly_score", sa.Float(), nullable=False),
        sa.Column("general_score", sa.Float(), nullable=False),
        sa.Column("raw_debt_total", sa.Float(), nullable=False),
        sa.Column("weights_used", sa.JSON(), nullable=False),
        sa.Column("open_defect_count", sa.Integer(), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("calculated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "preventive_recommendations",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("recommendation_code", sa.String(64), nullable=False, unique=True),
        sa.Column("cluster_key", sa.String(80), nullable=True),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("recommended_action", sa.Text(), nullable=False),
        sa.Column("supporting_evidence", sa.JSON(), nullable=False),
        sa.Column("related_locations", sa.JSON(), nullable=False),
        sa.Column("contributing_factors", sa.JSON(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False),
        sa.Column("suggested_field_investigation", sa.Text(), nullable=False),
        sa.Column("priority_level", sa.String(24), nullable=False),
        sa.Column("status", sa.String(32), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("generated_at", sa.DateTime(timezone=True), nullable=False),
    )

    op.create_table(
        "audit_logs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("action", sa.String(80), nullable=False),
        sa.Column("entity_type", sa.String(64), nullable=False),
        sa.Column("entity_id", sa.String(64), nullable=True),
        sa.Column("actor", sa.String(80), nullable=False),
        sa.Column("details", sa.JSON(), nullable=False),
        sa.Column("is_demo_data", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )


def downgrade() -> None:
    for table in [
        "audit_logs",
        "preventive_recommendations",
        "accessibility_debt_history",
        "verification_events",
        "repair_interventions",
        "root_cause_hypotheses",
        "failure_relationships",
        "evidence_images",
        "defect_events",
        "accessibility_reports",
        "pedestrian_segments",
        "infrastructure_assets",
        "users",
    ]:
        op.drop_table(table)
