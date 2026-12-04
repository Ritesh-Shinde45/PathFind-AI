import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, Clock, GitBranch, HelpCircle } from 'lucide-react';
import { api } from '../api/client';
import type { GenealogyResponse } from '../types';
import { GenealogyGraph } from '../components/GenealogyGraph';
import { EvidenceBadge } from '../components/StatusBadge';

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
      setError(e instanceof Error ? e.message : 'Failed to load failure patterns');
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
        validated_by: 'Reviewer (riteshdadashinde472@gmail.com)',
        inspector_notes: `Marked ${validation_status} in Recurring Failures view.`,
      });
      await load(selectedCluster);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Recurring Failures</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Automatically links reports at the same spot to uncover why issues keep coming back
            after temporary fixes.
          </p>
        </div>

        {data && data.clusters.length > 0 && (
          <select
            value={selectedCluster}
            onChange={(e) => {
              setSelectedCluster(e.target.value);
              load(e.target.value);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm font-medium"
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
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {data && data.nodes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3">
          <GitBranch className="w-8 h-8 text-indigo-600 mx-auto" />
          <h3 className="font-bold text-base text-slate-900">No recurring patterns linked yet</h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Upload 2 or more reports within 45 meters of the same location (or across repair cycles)
            and PathFind AI will connect their Failure Genealogy here.
          </p>
          <Link
            to="/report"
            className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold"
          >
            Report an Issue
          </Link>
        </div>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Linked Reports</div>
                <div className="text-2xl font-bold text-slate-900">{data.summary.total_reports}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Repairs Attempted</div>
                <div className="text-2xl font-bold text-emerald-700">
                  {data.summary.total_interventions}
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Recurrences</div>
                <div className="text-2xl font-bold text-rose-700">
                  {data.summary.recurrence_count}
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Avg Days to Return</div>
                <div className="text-2xl font-bold text-indigo-700">
                  {data.summary.mean_days_between_repair_and_recurrence !== null
                    ? `${data.summary.mean_days_between_repair_and_recurrence}d`
                    : '—'}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-indigo-600" />
                Failure Genealogy Chain
                {data.summary.chronic_pattern_detected && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] bg-rose-100 text-rose-800 font-semibold">
                    CHRONIC PATTERN
                  </span>
                )}
              </h3>
              <GenealogyGraph data={data} />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-slate-600" />
                  Event Timeline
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

              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-amber-600" />
                  Possible Root Causes (Confirm on Site)
                </h3>
                <div className="space-y-3">
                  {data.hypotheses.map((h) => (
                    <div
                      key={h.id}
                      className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-sm text-slate-900">{h.hypothesis_title}</div>
                        <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 font-semibold shrink-0">
                          {Math.round(h.confidence * 100)}%
                        </span>
                      </div>
                      <p className="text-slate-700">{h.description}</p>
                      <div className="text-indigo-900">
                        <strong>Check on site:</strong> {h.suggested_field_check}
                      </div>
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200">
                        <span className="font-semibold flex items-center gap-1 text-slate-700">
                          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                          {h.validation_status.replace(/_/g, ' ')}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            disabled={savingId === h.id}
                            onClick={() => updateHypothesis(h.id, 'validated')}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                          >
                            Confirm
                          </button>
                          <button
                            disabled={savingId === h.id}
                            onClick={() => updateHypothesis(h.id, 'needs_field_study')}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-white font-semibold"
                          >
                            Study
                          </button>
                          <button
                            disabled={savingId === h.id}
                            onClick={() => updateHypothesis(h.id, 'rejected')}
                            className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 font-semibold"
                          >
                            Dismiss
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </>
        )
      )}
    </div>
  );
}
