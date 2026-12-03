import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ListOrdered, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import type { RepairPriorityItem } from '../types';
import { DemoDataTag, EvidenceBadge, SeverityBadge } from '../components/StatusBadge';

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">Repair Prioritization</h2>
            <DemoDataTag />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Ranks active defects by Accessibility Debt contribution, network breakpoint disconnection
            impact, and failure genealogy recurrence.
          </p>
        </div>
        <Link
          to="/verification"
          className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-1.5"
        >
          Log Repair & Verify <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {items.map((item, idx) => (
          <div
            key={item.report_id}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
                  #{idx + 1}
                </span>
                <span className="font-bold text-slate-900">{item.report_code}</span>
                <SeverityBadge severity={item.severity} />
                <EvidenceBadge source={item.evidence_source} />
                {item.is_critical_breakpoint && (
                  <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-xs font-semibold flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" /> Network Breakpoint
                  </span>
                )}
                {item.is_recurring && (
                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-xs font-semibold">
                    Chronic Recurrence
                  </span>
                )}
              </div>
              <div className="text-base font-semibold text-slate-900">{item.title}</div>
              <div className="text-xs text-slate-600">
                Rationale: {item.priority_rationale} | Recommended fix:{' '}
                <strong className="text-indigo-700">
                  {item.recommended_intervention_type.replace(/_/g, ' ')}
                </strong>{' '}
                | Open for {item.days_open} days
              </div>
            </div>

            <div className="flex md:flex-col items-center md:items-end justify-between gap-2 shrink-0">
              <div className="text-right">
                <div className="text-xs text-slate-500 flex items-center gap-1 justify-end">
                  <ListOrdered className="w-3.5 h-3.5" /> Priority Score
                </div>
                <div className="text-3xl font-extrabold text-indigo-700">
                  {item.priority_score.toFixed(1)}
                </div>
              </div>
              <Link
                to={`/verification?reportId=${item.report_id}`}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold"
              >
                Dispatch Intervention
              </Link>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
