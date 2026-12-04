import { useEffect, useState } from 'react';
import { Activity, ChevronDown, ChevronUp, Save } from 'lucide-react';
import { api } from '../api/client';
import type { DebtDashboardResponse } from '../types';
import { EvidenceBadge, SeverityBadge } from '../components/StatusBadge';

export function DebtDashboardPage() {
  const [data, setData] = useState<DebtDashboardResponse | null>(null);
  const [showControls, setShowControls] = useState(false);
  const [weights, setWeights] = useState({
    severity_weight: 1.0,
    duration_weight: 1.0,
    mobility_weight: 1.0,
    confidence_weight: 1.0,
    recurrence_multiplier: 1.35,
  });
  const [saving, setSaving] = useState(false);

  const load = async (w = weights) => {
    const res = await api.getDebt(w);
    setData(res);
  };

  useEffect(() => {
    load();
  }, []);

  const handleWeightChange = (key: keyof typeof weights, value: number) => {
    const next = { ...weights, [key]: value };
    setWeights(next);
    load(next);
  };

  const handleSaveSnapshot = async () => {
    setSaving(true);
    try {
      const res = await api.recalculateDebtSnapshot(weights);
      setData(res);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Accessibility Impact Score</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Experimental project metric showing how unresolved defects burden different pedestrian
            groups.
          </p>
        </div>
        {data && data.open_defect_count > 0 && (
          <button
            onClick={handleSaveSnapshot}
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Snapshot'}
          </button>
        )}
      </div>

      {data && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm">
              <div className="text-xs text-slate-300 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-emerald-400" /> Overall Impact
              </div>
              <div className="text-3xl font-extrabold mt-1">
                {data.overall_normalized_score}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {data.open_defect_count} active issue(s)
              </div>
            </div>

            {Object.entries(data.group_scores).map(([group, score]) => (
              <div key={group} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs font-medium text-slate-500">{group}</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {score.normalized_score}
                  <span className="text-xs font-normal text-slate-400"> / 100</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 mt-2 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      score.normalized_score > 65 ? 'bg-rose-600' : 'bg-amber-500'
                    }`}
                    style={{ width: `${score.normalized_score}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <button
              type="button"
              onClick={() => setShowControls(!showControls)}
              className="w-full px-5 py-3.5 flex items-center justify-between text-xs sm:text-sm font-bold text-slate-900 hover:bg-slate-50"
            >
              <span>Formula & Configurable Weights</span>
              {showControls ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            {showControls && (
              <div className="p-5 pt-2 border-t border-slate-100 space-y-4 text-xs">
                <div className="font-mono text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                  {data.formula}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                  {(
                    [
                      ['severity_weight', 'Severity', 0.2, 3.0, 0.1],
                      ['duration_weight', 'Duration', 0.2, 3.0, 0.1],
                      ['mobility_weight', 'Mobility Impact', 0.2, 3.0, 0.1],
                      ['confidence_weight', 'Confidence', 0.2, 3.0, 0.1],
                      ['recurrence_multiplier', 'Recurrence', 1.0, 2.5, 0.05],
                    ] as const
                  ).map(([key, label, min, max, step]) => (
                    <label key={key} className="space-y-1 block">
                      <div className="flex justify-between font-semibold text-slate-700">
                        <span>{label}</span>
                        <span>{weights[key].toFixed(2)}x</span>
                      </div>
                      <input
                        type="range"
                        min={min}
                        max={max}
                        step={step}
                        value={weights[key]}
                        onChange={(e) => handleWeightChange(key, parseFloat(e.target.value))}
                        className="w-full accent-indigo-600"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>

          {data.factor_breakdown.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Per-Issue Breakdown</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.factor_breakdown.map((row) => (
                  <div
                    key={row.report_id}
                    className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{row.report_code}</span>
                      <span className="font-bold text-rose-700 text-sm">
                        +{row.defect_debt_contribution}
                      </span>
                    </div>
                    <div className="font-medium text-slate-800">{row.title}</div>
                    <div className="flex flex-wrap gap-1.5">
                      <SeverityBadge severity={row.severity} />
                      <EvidenceBadge source={row.evidence_source} />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Severity {row.severity_factor} × Duration {row.duration_factor} × Impact{' '}
                      {row.mobility_impact_factor} × Conf {row.confidence_factor}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
