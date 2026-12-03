import { useEffect, useState } from 'react';
import { Flame, MapPin } from 'lucide-react';
import { api } from '../api/client';
import { DemoDataTag } from '../components/StatusBadge';

export function HotspotDashboardPage() {
  const [data, setData] = useState<Awaited<ReturnType<typeof api.getHotspots>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getHotspots()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : 'Failed to load hotspots'));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-2xl font-bold text-slate-900">Infrastructure Hotspot Dashboard</h2>
          <DemoDataTag />
        </div>
        <p className="text-sm text-slate-600 mt-1">
          Spatial concentration of defects, evidence provenance breakdown, and breakpoint overlap around
          Civil Court Metro Station.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {data && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Total Reports (DEMO)</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{data.total_reports}</div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Genealogy Links</div>
              <div className="text-2xl font-bold text-indigo-700 mt-1">
                {data.total_genealogy_links}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Top Defect Category</div>
              <div className="text-sm font-bold text-rose-700 mt-2">
                {Object.entries(data.by_category).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A'}
              </div>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <div className="text-xs text-slate-500">Hotspot Clusters</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">{data.hotspots.length}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Reports by Category</h3>
              {Object.entries(data.by_category).map(([cat, count]) => (
                <div key={cat} className="space-y-1 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{cat}</span>
                    <span>{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${Math.min(100, (count / data.total_reports) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Reports by Severity</h3>
              {Object.entries(data.by_severity).map(([sev, count]) => (
                <div key={sev} className="space-y-1 text-xs">
                  <div className="flex justify-between font-medium uppercase">
                    <span>{sev}</span>
                    <span>{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        sev === 'critical' ? 'bg-rose-600' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, (count / data.total_reports) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Evidence Source Breakdown</h3>
              {Object.entries(data.by_evidence_source).map(([src, count]) => (
                <div key={src} className="space-y-1 text-xs">
                  <div className="flex justify-between font-medium">
                    <span>{src}</span>
                    <span>{count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.min(100, (count / data.total_reports) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
            <h3 className="font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Flame className="w-4 h-4 text-rose-600" />
              Ranked Infrastructure Hotspots
            </h3>
            <div className="space-y-3">
              {data.hotspots.map((h) => (
                <div
                  key={h.hotspot_key}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{h.hotspot_key}</span>
                      {h.is_critical_breakpoint && (
                        <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-xs font-semibold">
                          Critical Network Breakpoint
                        </span>
                      )}
                    </div>
                    <div className="text-sm text-slate-700">{h.location_name}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {h.latitude.toFixed(5)}, {h.longitude.toFixed(5)} | Categories:{' '}
                      {h.categories.join(', ')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold text-slate-900">{h.report_count}</div>
                    <div className="text-xs text-slate-500">{h.open_count} currently open</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
