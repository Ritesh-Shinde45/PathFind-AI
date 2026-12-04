import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { PreventiveRecommendation } from '../types';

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Prevention Advice</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Structural design suggestions derived from your reported issues to prevent repeat
            failures.
          </p>
        </div>
        <button
          onClick={() => load(true)}
          disabled={loading}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh Advice
        </button>
      </div>

      {recs.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-amber-500 mx-auto" />
          <h3 className="font-bold text-base text-slate-900">No preventive advice yet</h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Upload street photos in Scan & Report and PathFind AI will generate evidence-backed
            prevention recommendations here.
          </p>
          <Link
            to="/report"
            className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold"
          >
            Scan & Report Issue
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {recs.map((rec) => (
            <div
              key={rec.id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold uppercase">
                      {rec.priority_level}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                      {Math.round(rec.confidence * 100)}% confidence
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">{rec.title}</h3>
                </div>

                <select
                  value={rec.status}
                  onChange={(e) => updateStatus(rec.id, e.target.value)}
                  className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold"
                >
                  <option value="proposed">Proposed</option>
                  <option value="under_review">Under Review</option>
                  <option value="approved_for_design">Approved</option>
                </select>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-950">
                <strong>Recommended Action:</strong> {rec.recommended_action}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-800">Supporting Evidence</div>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-600">
                    {rec.supporting_evidence.map((ev, i) => (
                      <li key={i}>{ev}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="font-bold text-slate-800">Field Investigation Check</div>
                  <p className="text-slate-700">{rec.suggested_field_investigation}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
