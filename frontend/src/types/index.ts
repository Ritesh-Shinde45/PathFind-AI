export type EvidenceSource = 'field_verified' | 'citizen_reported' | 'ai_predicted' | 'unknown';

export type VerificationOutcome =
  | 'repair_verified'
  | 'repair_incomplete'
  | 'problem_still_exists'
  | 'problem_returned'
  | 'human_inspection_required';

export interface GeminiDefectAnalysis {
  defect_category: string;
  observed_facts: string[];
  severity: string;
  affected_mobility_groups: string[];
  temporary_or_permanent: 'temporary' | 'permanent' | 'unknown';
  confidence: number;
  possible_root_causes: string[];
  recommended_inspection: string[];
  evidence_limitations: string[];
}

export interface ImageAnalysisResponse {
  image_id: number;
  image_url: string;
  ai_mode: 'gemini' | 'demo_mode';
  model_used: string;
  demo_mode_notice?: string | null;
  is_demo_data: boolean;
  analysis: GeminiDefectAnalysis;
}

export interface InfrastructureAsset {
  id: number;
  asset_code: string;
  name: string;
  asset_type: string;
  station_name: string;
  latitude: number;
  longitude: number;
  accessibility_status: string;
  evidence_source: EvidenceSource;
  evidence_confidence: number;
  node_id: string;
  is_demo_data: boolean;
  notes?: string | null;
}

export interface PedestrianSegment {
  id: number;
  segment_code: string;
  name: string;
  station_name: string;
  segment_type: string;
  from_node: string;
  to_node: string;
  from_lat: number;
  from_lon: number;
  to_lat: number;
  to_lon: number;
  coordinates_json: [number, number][];
  length_m: number;
  footpath_available: boolean | null;
  width_m: number | null;
  slope_percent: number | null;
  surface_quality: string;
  ramp_available: boolean | null;
  tactile_paving_continuity: string;
  obstructions: string;
  evidence_source: EvidenceSource;
  evidence_confidence: number;
  is_accessible: boolean | null;
  is_critical_breakpoint: boolean;
  is_demo_data: boolean;
}

export interface NetworkAnalysis {
  station_name: string;
  is_demo_data: boolean;
  origin_node: string;
  total_nodes: number;
  total_segments: number;
  verified_accessible_segments: number;
  blocked_or_defective_segments: number;
  unknown_segments_count: number;
  accessible_connectivity_score: number;
  reachable_destinations_strict: { node_id: string; name: string; asset_type: string }[];
  reachable_destinations_potential: { node_id: string; name: string; asset_type: string }[];
  disconnected_segments: {
    segment_id: number;
    segment_code: string;
    name: string;
    reason: string;
    evidence_source: EvidenceSource;
    evidence_confidence: number;
  }[];
  critical_breakpoints: {
    segment_id: number;
    segment_code: string;
    name: string;
    is_structural_bridge: boolean;
    is_currently_impaired: boolean;
    unknown_status: boolean;
    nodes_detached_if_failed: number;
    nodes_unlocked_if_repaired: number;
    evidence_source: EvidenceSource;
    impact_summary: string;
  }[];
  alternative_accessible_path: {
    origin: string;
    destination: string;
    accessible_path_found: boolean;
    node_sequence: string[];
    segment_codes: string[];
    total_length_m: number | null;
    verification_note: string;
  } | null;
  total_network_length_m: number;
  geospatial_notice: string;
}

export interface AccessibilityReport {
  id: number;
  report_code: string;
  title: string;
  description: string;
  station_name: string;
  asset_id: number | null;
  segment_id: number | null;
  latitude: number;
  longitude: number;
  defect_category: string;
  severity: string;
  severity_score: number;
  affected_mobility_groups: string[];
  temporary_or_permanent: string;
  evidence_source: EvidenceSource;
  evidence_confidence: number;
  ai_mode: string;
  ai_analysis_json: Record<string, unknown> | null;
  current_status: string;
  is_demo_data: boolean;
  observed_at: string;
  created_at: string;
  events: {
    id: number;
    event_type: string;
    summary: string;
    actor_role: string;
    evidence_source: string;
    occurred_at: string;
  }[];
  images: {
    id: number;
    image_role: string;
    file_path: string;
    original_filename: string;
    ai_mode: string;
  }[];
}

export interface GenealogyResponse {
  clusters: string[];
  active_cluster: string | null;
  nodes: {
    id: string;
    kind: 'report' | 'repair';
    label: string;
    title: string;
    status: string;
    severity?: string;
    intervention_type?: string;
    evidence_source?: string;
    timestamp: string;
  }[];
  edges: {
    source: string;
    target: string;
    label: string;
    relationship_type: string;
  }[];
  timeline: {
    timestamp: string;
    kind: string;
    code: string;
    title: string;
    detail: string;
    evidence_source: string;
    status: string;
  }[];
  graph_metrics?: {
    node_count: number;
    edge_count: number;
    is_dag: boolean;
    longest_failure_chain: number;
  };
  hypotheses: {
    id: number;
    cluster_key: string;
    hypothesis_title: string;
    description: string;
    confidence: number;
    evidence_summary: string;
    suggested_field_check: string;
    validation_status: string;
    validated_by: string | null;
    inspector_notes: string | null;
  }[];
  summary: {
    total_reports: number;
    total_interventions: number;
    recurrence_count: number;
    mean_days_between_repair_and_recurrence: number | null;
    chronic_pattern_detected: boolean;
  };
}

export interface DebtDashboardResponse {
  metric_label: string;
  disclaimer: string;
  formula: string;
  weights: {
    severity_weight: number;
    duration_weight: number;
    mobility_weight: number;
    confidence_weight: number;
    recurrence_multiplier: number;
  };
  open_defect_count: number;
  raw_debt_total: number;
  overall_normalized_score: number;
  group_scores: Record<string, { normalized_score: number; raw_debt: number }>;
  factor_breakdown: {
    report_id: number;
    report_code: string;
    title: string;
    defect_category: string;
    severity: string;
    severity_factor: number;
    days_open: number;
    duration_factor: number;
    affected_mobility_groups: string[];
    mobility_impact_factor: number;
    evidence_confidence: number;
    confidence_factor: number;
    is_recurring: boolean;
    recurrence_multiplier: number;
    defect_debt_contribution: number;
    evidence_source: EvidenceSource;
  }[];
  history: {
    timestamp: string;
    overall_normalized_score: number;
    wheelchair_score: number;
    visual_score: number;
    elderly_score: number;
    general_score: number;
    open_defect_count: number;
  }[];
}

export interface RepairPriorityItem {
  report_id: number;
  report_code: string;
  title: string;
  defect_category: string;
  severity: string;
  current_status: string;
  station_name: string;
  segment_code: string | null;
  is_critical_breakpoint: boolean;
  is_recurring: boolean;
  days_open: number;
  evidence_source: EvidenceSource;
  evidence_confidence: number;
  debt_contribution: number;
  priority_score: number;
  recommended_intervention_type: string;
  priority_rationale: string;
}

export interface DurabilitySummary {
  is_demo_data: boolean;
  total_interventions: number;
  verified_effective: number;
  failed_or_recurred: number;
  pending_verification: number;
  durability_rate_percent: number;
  mean_days_to_recurrence: number | null;
  effectiveness_by_type: Record<string, { total: number; verified: number; failed_recurred: number }>;
  interventions: {
    repair_id: number;
    intervention_code: string;
    report_id: number;
    report_code: string;
    report_title: string;
    action_taken: string;
    intervention_type: string;
    performed_by: string;
    status: string;
    performed_at: string;
    latest_verification_outcome: string | null;
    latest_verification_notes: string | null;
    days_since_repair: number | null;
  }[];
}

export interface PreventiveRecommendation {
  id: number;
  recommendation_code: string;
  cluster_key: string | null;
  title: string;
  recommended_action: string;
  supporting_evidence: string[];
  related_locations: string[];
  contributing_factors: string[];
  confidence: number;
  suggested_field_investigation: string;
  priority_level: string;
  status: string;
  is_demo_data: boolean;
  generated_at: string;
}
