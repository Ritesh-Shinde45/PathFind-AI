import type {
  AccessibilityReport,
  DebtDashboardResponse,
  DurabilitySummary,
  GenealogyResponse,
  ImageAnalysisResponse,
  InfrastructureAsset,
  NetworkAnalysis,
  PedestrianSegment,
  PreventiveRecommendation,
  RepairPriorityItem,
  VerificationOutcome,
} from '../types';

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/$/, '');
export const TOKEN_STORAGE_KEY = 'pathfind_auth_token';

export interface AuthUser {
  id: number;
  email: string;
  username: string;
  full_name: string;
  role: 'citizen' | 'inspector';
}

export function resolveAssetUrl(path: string): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const headers = new Headers(init?.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) message = typeof data.detail === 'string' ? data.detail : JSON.stringify(data.detail);
    } catch {
      const txt = await res.text();
      if (txt) message = txt;
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export const api = {
  // Authentication (Email + OTP)
  requestOtp: (payload: { email: string; full_name?: string; role?: 'citizen' | 'inspector' }) =>
    request<{
      email: string;
      is_existing_user: boolean;
      expires_in_minutes: number;
      delivery_mode: 'smtp_email' | 'sandbox_preview';
      message: string;
      sandbox_otp?: string;
    }>('/api/auth/request-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  verifyOtp: (payload: { email: string; otp: string }) =>
    request<{
      access_token: string;
      token_type: string;
      is_new_user: boolean;
      user: AuthUser;
    }>('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getMe: () => request<AuthUser>('/api/auth/me'),

  getHealth: () =>
    request<{
      status: string;
      ai_mode: 'gemini' | 'demo_mode';
      gemini_model: string;
      database_backend: string;
      demo_contact_email?: string;
      demo_station: { name: string; lat: number; lon: number; is_demo_data: boolean };
    }>('/health'),

  getMapOverview: (originNode = 'NODE-METRO-MAIN-GATE', destinationNode?: string) => {
    const q = new URLSearchParams({ origin_node: originNode });
    if (destinationNode) q.set('destination_node', destinationNode);
    return request<{
      station_name: string;
      is_demo_data: boolean;
      assets: InfrastructureAsset[];
      segments: PedestrianSegment[];
      network_analysis: NetworkAnalysis;
    }>(`/api/map/overview?${q.toString()}`);
  },

  updateSegmentStatus: (
    segmentId: number,
    payload: {
      is_accessible: boolean | null;
      evidence_source: string;
      evidence_confidence: number;
      obstructions: string;
    }
  ) =>
    request<PedestrianSegment>(`/api/map/segments/${segmentId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  analyzeImage: async (file: File, contextHint = '', imageRole = 'defect') => {
    const form = new FormData();
    form.append('file', file);
    form.append('context_hint', contextHint);
    form.append('image_role', imageRole);
    return request<ImageAnalysisResponse>('/api/reports/analyze-image', {
      method: 'POST',
      body: form,
    });
  },

  listReports: () => request<AccessibilityReport[]>('/api/reports'),

  createReport: (payload: {
    title: string;
    description: string;
    station_name: string;
    latitude: number;
    longitude: number;
    defect_category: string;
    severity: string;
    affected_mobility_groups: string[];
    temporary_or_permanent: string;
    evidence_source: string;
    evidence_confidence: number;
    ai_mode: string;
    ai_analysis_json: Record<string, unknown> | null;
    image_id?: number | null;
    asset_id?: number | null;
    segment_id?: number | null;
  }) =>
    request<{
      report: AccessibilityReport;
      genealogy_matches_created: number;
      detected_cluster_key: string | null;
      recurrence_detected: boolean;
      hypotheses_generated: number;
      priority_score: number;
    }>('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getGenealogy: (clusterKey?: string) => {
    const q = clusterKey ? `?cluster_key=${encodeURIComponent(clusterKey)}` : '';
    return request<GenealogyResponse>(`/api/genealogy${q}`);
  },

  validateHypothesis: (
    hypothesisId: number,
    payload: { validation_status: string; validated_by: string; inspector_notes?: string }
  ) =>
    request(`/api/genealogy/hypotheses/${hypothesisId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getHotspots: () =>
    request<{
      is_demo_data: boolean;
      station_name: string;
      total_reports: number;
      total_genealogy_links: number;
      by_category: Record<string, number>;
      by_severity: Record<string, number>;
      by_evidence_source: Record<string, number>;
      hotspots: {
        hotspot_key: string;
        location_name: string;
        latitude: number;
        longitude: number;
        report_count: number;
        open_count: number;
        is_critical_breakpoint: boolean;
        categories: string[];
      }[];
    }>('/api/prevention/hotspots'),

  getRepairPriorities: () =>
    request<{ is_demo_data: boolean; station_name: string; items: RepairPriorityItem[] }>(
      '/api/repairs/priorities'
    ),

  getRepairDurability: () => request<DurabilitySummary>('/api/repairs/durability'),

  createRepairIntervention: (payload: {
    report_id: number;
    action_taken: string;
    intervention_type: string;
    performed_by: string;
    notes?: string;
    cost_estimate_inr?: number;
  }) =>
    request<{ id: number; intervention_code: string; status: string }>('/api/repairs/interventions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  compareRepairEvidence: async (
    repairId: number,
    afterFile: File,
    beforeImageId?: number | null,
    contextNotes = ''
  ) => {
    const form = new FormData();
    form.append('repair_id', String(repairId));
    form.append('after_file', afterFile);
    if (beforeImageId) form.append('before_image_id', String(beforeImageId));
    form.append('context_notes', contextNotes);
    return request<{
      ai_mode: 'gemini' | 'demo_mode';
      model_used: string;
      demo_mode_notice?: string | null;
      before_observed_facts: string[];
      after_observed_facts: string[];
      visual_change_summary: string;
      suggested_outcome: VerificationOutcome;
      confidence: number;
      evidence_limitations: string[];
      requires_human_confirmation: boolean;
      after_image_id?: number;
      after_image_url?: string;
    }>('/api/repairs/compare-evidence', {
      method: 'POST',
      body: form,
    });
  },

  verifyRepair: (payload: {
    repair_id: number;
    outcome: VerificationOutcome;
    verifier_name: string;
    inspector_notes: string;
    before_image_id?: number | null;
    after_image_id?: number | null;
    ai_comparison_mode: string;
    ai_comparison_summary?: Record<string, unknown> | null;
  }) =>
    request('/api/repairs/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getDebt: (weights?: {
    severity_weight: number;
    duration_weight: number;
    mobility_weight: number;
    confidence_weight: number;
    recurrence_multiplier: number;
  }) => {
    const q = weights
      ? `?${new URLSearchParams({
          severity_weight: String(weights.severity_weight),
          duration_weight: String(weights.duration_weight),
          mobility_weight: String(weights.mobility_weight),
          confidence_weight: String(weights.confidence_weight),
          recurrence_multiplier: String(weights.recurrence_multiplier),
        }).toString()}`
      : '';
    return request<DebtDashboardResponse>(`/api/debt${q}`);
  },

  recalculateDebtSnapshot: (weights: {
    severity_weight: number;
    duration_weight: number;
    mobility_weight: number;
    confidence_weight: number;
    recurrence_multiplier: number;
  }) =>
    request<DebtDashboardResponse>('/api/debt/recalculate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(weights),
    }),

  getPreventiveRecommendations: (refresh = false) =>
    request<PreventiveRecommendation[]>(
      `/api/prevention/recommendations?refresh=${refresh ? 'true' : 'false'}`
    ),

  updateRecommendationStatus: (id: number, status: string) =>
    request<PreventiveRecommendation>(`/api/prevention/recommendations/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, actor: 'Reviewer' }),
    }),

  getAdminOverview: () =>
    request<{
      is_demo_data: boolean;
      system: {
        ai_mode: string;
        gemini_model: string;
        database_backend: string;
        demo_station_name: string;
      };
      counts: Record<string, number>;
      audit_logs: {
        id: number;
        action: string;
        entity_type: string;
        entity_id: string | null;
        actor: string;
        details: Record<string, unknown>;
        created_at: string;
      }[];
      recent_images: {
        id: number;
        image_role: string;
        file_path: string;
        original_filename: string;
        ai_mode: string;
        uploaded_at: string;
      }[];
    }>('/api/admin/overview'),

  resetDemoDataset: () => request('/api/admin/reset-demo', { method: 'POST' }),
  clearAllData: () => request('/api/admin/clear-data', { method: 'POST' }),
};
