import { useEffect, useState } from 'react';
import { Activity, Info, Save } from 'lucide-react';
import { api } from '../api/client';
import type { DebtDashboardResponse } from '../types';
import { DemoDataTag, EvidenceBadge, SeverityBadge } from '../components/StatusBadge';

export function DebtDashboardPage() {
  const [data, setData] = useState<DebtDashboardResponse | null>(null);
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">Accessibility Debt Dashboard</h2>
            <DemoDataTag label="PROPOSED PROJECT METRIC (DEMO)" />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Transparent, configurable formula measuring accumulated civic accessibility burden across
            four mobility groups.
          </p>
        </div>
        <button
          onClick={handleSaveSnapshot}
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" />
          {saving ? 'Recording...' : 'Record Debt Snapshot'}
        </button>
      </div>

      {data && (
        <>
          <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <Info className="w-4 h-4 text-indigo-700" />
              {data.metric_label}
            </div>
            <div className="font-mono text-[11px] bg-white/80 px-2.5 py-1.5 rounded border border-indigo-200">
              {data.formula}
            </div>
            <p className="text-indigo-900">{data.disclaimer}</p>
          </div>

          {/* 4 Mobility Groups + Overall Score */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-sm">
              <div className="text-xs text-slate-300 flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-emerald-400" /> Overall Debt Index
              </div>
              <div className="text-3xl font-extrabold mt-1">
                {data.overall_normalized_score}
                <span className="text-sm font-normal text-slate-400"> / 100</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Raw total: {data.raw_debt_total} ({data.open_defect_count} active)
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
                <div className="text-[11px] text-slate-500 mt-1">Raw: {score.raw_debt}</div>
              </div>
            ))}
          </div>

          {/* Configurable Weights */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <h3 className="font-bold text-slate-900 text-sm">
              Configurable Scoring Weights (Live Recalculation)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
              {(
                [
                  ['severity_weight', 'Severity Weight', 0.2, 3.0, 0.1],
                  ['duration_weight', 'Duration Weight', 0.2, 3.0, 0.1],
                  ['mobility_weight', 'Mobility Impact Weight', 0.2, 3.0, 0.1],
                  ['confidence_weight', 'Evidence Confidence Weight', 0.2, 3.0, 0.1],
                  ['recurrence_multiplier', 'Recurrence Multiplier', 1.0, 2.5, 0.05],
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

          {/* Factor Breakdown Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 font-bold text-slate-900">
              Auditable Per-Defect Factor Breakdown
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Defect</th>
                    <th className="px-4 py-3">Severity ×</th>
                    <th className="px-4 py-3">Duration ×</th>
                    <th className="px-4 py-3">Mobility ×</th>
                    <th className="px-4 py-3">Confidence ×</th>
                    <th className="px-4 py-3">Recurrence</th>
                    <th className="px-4 py-3">Debt Contribution</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.factor_breakdown.map((row) => (
                    <tr key={row.report_id}>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">
                          {row.report_code} — {row.title}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1">
                          <SeverityBadge severity={row.severity} />
                          <EvidenceBadge source={row.evidence_source} />
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">{row.severity_factor}</td>
                      <td className="px-4 py-3 font-mono">
                        {row.duration_factor} ({row.days_open}d)
                      </td>
                      <td className="px-4 py-3 font-mono">{row.mobility_impact_factor}</td>
                      <td className="px-4 py-3 font-mono">{row.confidence_factor}</td>
                      <td className="px-4 py-3 font-mono">
                        {row.is_recurring ? `${row.recurrence_multiplier}x (Recurring)` : '1.0x'}
                      </td>
                      <td className="px-4 py-3 font-bold text-rose-700 text-sm">
                        {row.defect_debt_contribution}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
