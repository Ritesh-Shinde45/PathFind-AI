import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flame, MapPin } from 'lucide-react';
import { api } from '../api/client';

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
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Hotspot Trends</h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          See where defects cluster most frequently and which mobility issues dominate.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {data && data.total_reports === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3">
          <Flame className="w-8 h-8 text-amber-500 mx-auto" />
          <h3 className="font-bold text-base text-slate-900">No hotspots yet</h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Upload photos in Scan & Report to see recurring locations and defect breakdowns here.
          </p>
          <Link
            to="/report"
            className="inline-block px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-xs sm:text-sm font-semibold"
          >
            Upload Photo
          </Link>
        </div>
      ) : (
        data && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Total Reports</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{data.total_reports}</div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Pattern Links</div>
                <div className="text-2xl font-bold text-indigo-700 mt-1">
                  {data.total_genealogy_links}
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Top Category</div>
                <div className="text-xs font-bold text-rose-700 mt-2">
                  {(
                    Object.entries(data.by_category).sort((a, b) => b[1] - a[1])[0]?.[0] || 'N/A'
                  ).replace(/_/g, ' ')}
                </div>
              </div>
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500">Locations</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{data.hotspots.length}</div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
                <h3 className="font-bold text-slate-900 text-sm">By Issue Category</h3>
                {Object.entries(data.by_category).map(([cat, count]) => (
                  <div key={cat} className="space-y-1 text-xs">
                    <div className="flex justify-between font-medium">
                      <span>{cat.replace(/_/g, ' ')}</span>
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
                <h3 className="font-bold text-slate-900 text-sm">By Severity</h3>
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
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Flame className="w-4 h-4 text-rose-600" />
                Top Hotspot Locations
              </h3>
              {data.hotspots.map((h) => (
                <div
                  key={h.hotspot_key}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="font-bold text-sm text-slate-900">{h.location_name}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {h.latitude.toFixed(4)}, {h.longitude.toFixed(4)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-bold text-slate-900">{h.report_count}</div>
                    <div className="text-[11px] text-slate-500">{h.open_count} open</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      )}
    </div>
  );
}
