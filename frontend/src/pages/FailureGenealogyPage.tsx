import { useEffect, useState } from 'react';
import { CheckCircle, Clock, GitBranch, HelpCircle } from 'lucide-react';
import { api } from '../api/client';
import type { GenealogyResponse } from '../types';
import { GenealogyGraph } from '../components/GenealogyGraph';
import { DemoDataTag, EvidenceBadge } from '../components/StatusBadge';

export function FailureGenealogyPage() {
  const [data, setData] = useState<GenealogyResponse | null>(null);
  const [selectedCluster, setSelectedCluster] = useState<string>('');
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = async (cluster?: string) => {
    try {
      const res = await api.getGenealogy(cluster || undefined);
      setData(res);
      if (res.active_cluster && !cluster) {
        setSelectedCluster(res.active_cluster);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load genealogy');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateHypothesis = async (id: number, validation_status: string) => {
    setSavingId(id);
    try {
      await api.validateHypothesis(id, {
        validation_status,
        validated_by: 'Meera Deshmukh (Demo Inspector)',
        inspector_notes: `Marked ${validation_status} in Failure Genealogy workspace.`,
      });
      await load(selectedCluster);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">
              Failure Genealogy Investigation
            </h2>
            <DemoDataTag />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Connects spatially, categorically, and temporally linked defects and repair interventions
            to expose chronic recurrence patterns and root-cause hypotheses.
          </p>
        </div>

        {data && data.clusters.length > 0 && (
          <select
            value={selectedCluster}
            onChange={(e) => {
              setSelectedCluster(e.target.value);
              load(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium"
          >
            {data.clusters.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {data && (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Linked Reports</div>
              <div className="text-2xl font-bold text-slate-900">{data.summary.total_reports}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Prior Interventions</div>
              <div className="text-2xl font-bold text-emerald-700">
                {data.summary.total_interventions}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Detected Recurrences</div>
              <div className="text-2xl font-bold text-rose-700">
                {data.summary.recurrence_count}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Mean Time to Recurrence</div>
              <div className="text-2xl font-bold text-indigo-700">
                {data.summary.mean_days_between_repair_and_recurrence !== null
                  ? `${data.summary.mean_days_between_repair_and_recurrence} days`
                  : 'N/A'}
              </div>
            </div>
          </div>

          {/* NetworkX DAG Visualization */}
          <div className="space-y-2">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <GitBranch className="w-4 h-4 text-indigo-600" />
              NetworkX Failure Genealogy Graph
              {data.summary.chronic_pattern_detected && (
                <span className="px-2.5 py-0.5 rounded-full text-xs bg-rose-100 text-rose-800 font-semibold">
                  CHRONIC RECURRING PATTERN
                </span>
              )}
            </h3>
            <GenealogyGraph data={data} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chronological Event Timeline */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Clock className="w-4 h-4 text-slate-600" />
                Immutable Historical Event Timeline
              </h3>
              <div className="space-y-3 border-l-2 border-slate-200 pl-4 ml-2">
                {data.timeline.map((ev, idx) => (
                  <div key={idx} className="relative pb-2">
                    <span
                      className={`absolute -left-[23px] top-1 w-3 h-3 rounded-full border-2 border-white ${
                        ev.kind === 'report'
                          ? 'bg-rose-600'
                          : ev.kind === 'repair'
                          ? 'bg-emerald-600'
                          : 'bg-indigo-600'
                      }`}
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-slate-900">
                        {ev.code} — {ev.title}
                      </span>
                      <span className="text-slate-500">
                        {new Date(ev.timestamp).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{ev.detail}</p>
                    <div className="mt-1">
                      <EvidenceBadge source={ev.evidence_source} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Root-Cause Hypotheses with Inspector Validation */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-600" />
                  Root-Cause Hypotheses (Requires Field Validation)
                </h3>
              </div>
              <div className="space-y-3">
                {data.hypotheses.map((h) => (
                  <div
                    key={h.id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-bold text-sm text-slate-900">{h.hypothesis_title}</div>
                      <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold shrink-0">
                        {Math.round(h.confidence * 100)}% conf
                      </span>
                    </div>
                    <p className="text-slate-700">{h.description}</p>
                    <div className="text-slate-500">
                      <strong>Evidence:</strong> {h.evidence_summary}
                    </div>
                    <div className="text-indigo-900">
                      <strong>Field Check:</strong> {h.suggested_field_check}
                    </div>
                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
                      <span className="font-semibold flex items-center gap-1 text-slate-700">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                        Status: {h.validation_status.replace(/_/g, ' ')}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          disabled={savingId === h.id}
                          onClick={() => updateHypothesis(h.id, 'validated')}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                        >
                          Validate
                        </button>
                        <button
                          disabled={savingId === h.id}
                          onClick={() => updateHypothesis(h.id, 'needs_field_study')}
                          className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white font-semibold"
                        >
                          Field Study
                        </button>
                        <button
                          disabled={savingId === h.id}
                          onClick={() => updateHypothesis(h.id, 'rejected')}
                          className="px-2.5 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
