import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ListOrdered, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import type { RepairPriorityItem } from '../types';
import { EvidenceBadge, SeverityBadge } from '../components/StatusBadge';

export function RepairPriorityPage() {
  const [items, setItems] = useState<RepairPriorityItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getRepairPriorities()
      .then((res) => setItems(res.items))
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load priorities'));
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Fix Priority Queue</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Ranks open issues by pedestrian impact, how long they remain unresolved, and repeat
            failures.
          </p>
        </div>
        <Link
          to="/verification"
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5"
        >
          Log & Verify Fix <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {items.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3">
          <ListOrdered className="w-8 h-8 text-indigo-600 mx-auto" />
          <h3 className="font-bold text-base text-slate-900">No open issues in the queue</h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Reported issues appear here ranked by urgency so repair teams fix high-impact blockers
            first.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div
              key={item.report_id}
              className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                    {idx + 1}
                  </span>
                  <span className="font-bold text-xs text-slate-500">{item.report_code}</span>
                  <SeverityBadge severity={item.severity} />
                  <EvidenceBadge source={item.evidence_source} />
                  {item.is_critical_breakpoint && (
                    <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[11px] font-semibold flex items-center gap-1">
                      <ShieldAlert className="w-3 h-3" /> Breakpoint
                    </span>
                  )}
                </div>
                <div className="text-sm sm:text-base font-semibold text-slate-900">{item.title}</div>
                <div className="text-xs text-slate-600">
                  Suggested action:{' '}
                  <strong className="text-indigo-700">
                    {item.recommended_intervention_type.replace(/_/g, ' ')}
                  </strong>{' '}
                  • Open {item.days_open}d
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                <div className="text-left sm:text-right">
                  <div className="text-[11px] text-slate-500">Priority Score</div>
                  <div className="text-2xl font-extrabold text-indigo-700">
                    {item.priority_score.toFixed(1)}
                  </div>
                </div>
                <Link
                  to={`/verification?reportId=${item.report_id}`}
                  className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
                >
                  Log Repair
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
