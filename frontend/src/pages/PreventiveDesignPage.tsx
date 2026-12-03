import { useEffect, useState } from 'react';
import { RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { PreventiveRecommendation } from '../types';
import { DemoDataTag } from '../components/StatusBadge';

export function PreventiveDesignPage() {
  const [recs, setRecs] = useState<PreventiveRecommendation[]>([]);
  const [loading, setLoading] = useState(false);

  const load = async (refresh = false) => {
    setLoading(true);
    try {
      setRecs(await api.getPreventiveRecommendations(refresh));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(false);
  }, []);

  const updateStatus = async (id: number, status: string) => {
    await api.updateRecommendationStatus(id, status);
    await load(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">Preventive Design Intelligence</h2>
            <DemoDataTag />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Synthesizes recurring failure genealogy and network breakpoint data into structural
            prevention actions. Recommendations guide engineering investigation — never guaranteed
            predictions.
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Re-run Prevention Engine
        </button>
      </div>

      <div className="space-y-4">
        {recs.map((rec) => (
          <div
            key={rec.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono font-bold text-indigo-700">
                    {rec.recommendation_code}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold uppercase">
                    {rec.priority_level} priority
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                    Confidence: {Math.round(rec.confidence * 100)}%
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
                  {rec.title}
                </h3>
              </div>

              <select
                value={rec.status}
                onChange={(e) => updateStatus(rec.id, e.target.value)}
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
              >
                <option value="proposed">Proposed</option>
                <option value="under_review">Under Field Review</option>
                <option value="approved_for_design">Approved for Design</option>
              </select>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
              <strong>Recommended Preventive Action:</strong> {rec.recommended_action}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">Supporting Historical Evidence</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {rec.supporting_evidence.map((ev, i) => (
                    <li key={i}>{ev}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">Possible Contributing Factors</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {rec.contributing_factors.map((cf, i) => (
                    <li key={i}>{cf}</li>
                  ))}
                </ul>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                <div className="font-bold text-slate-800">Suggested Field Investigation</div>
                <p className="text-slate-700">{rec.suggested_field_investigation}</p>
                <div className="font-bold text-slate-800 pt-1">Locations</div>
                <ul className="list-disc pl-4 text-slate-600">
                  {rec.related_locations.map((loc, i) => (
                    <li key={i}>{loc}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
