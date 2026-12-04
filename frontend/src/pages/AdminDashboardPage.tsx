import { useEffect, useState } from 'react';
import { Database, ShieldCheck, Trash2 } from 'lucide-react';
import { api, resolveAssetUrl } from '../api/client';
import type { PedestrianSegment } from '../types';
import { EvidenceBadge } from '../components/StatusBadge';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof api.getAdminOverview>> | null>(
    null
  );
  const [segments, setSegments] = useState<PedestrianSegment[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const load = async () => {
    const [ov, mapData] = await Promise.all([api.getAdminOverview(), api.getMapOverview()]);
    setOverview(ov);
    setSegments(mapData.segments);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSegmentVerify = async (seg: PedestrianSegment, accessible: boolean | null) => {
    await api.updateSegmentStatus(seg.id, {
      is_accessible: accessible,
      evidence_source: accessible === null ? 'unknown' : 'field_verified',
      evidence_confidence: accessible === null ? 0.0 : 0.92,
      obstructions: accessible ? 'none' : seg.obstructions,
    });
    setStatusMsg(`Updated ${seg.segment_code}.`);
    await load();
  };

  const handleClearData = async () => {
    await api.clearAllData();
    setStatusMsg('All reports, images, and map entries cleared.');
    await load();
  };

  const handleLoadSample = async () => {
    await api.resetDemoDataset();
    setStatusMsg('Optional Civil Court Metro sample dataset loaded.');
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Workspace & Data</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Manage uploaded photos, audit logs, and clear or reset workspace records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleClearData}
            className="px-3.5 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-semibold flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
          <button
            onClick={handleLoadSample}
            className="px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5" />
            Load Sample Dataset
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-medium">
          {statusMsg}
        </div>
      )}

      {overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {['reports', 'assets', 'repairs', 'evidence_images'].map((key) => (
              <div key={key} className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
                <div className="text-[11px] uppercase text-slate-500 font-semibold">
                  {key.replace(/_/g, ' ')}
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">
                  {overview.counts[key] ?? 0}
                </div>
              </div>
            ))}
          </div>

          {segments.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                Segment Verification Controls
              </h3>
              <div className="space-y-2">
                {segments.map((seg) => (
                  <div
                    key={seg.id}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-slate-900">{seg.segment_code}</span> —{' '}
                      {seg.name} <EvidenceBadge source={seg.evidence_source} />
                    </div>
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => handleSegmentVerify(seg, true)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-semibold"
                      >
                        Accessible
                      </button>
                      <button
                        onClick={() => handleSegmentVerify(seg, false)}
                        className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-semibold"
                      >
                        Blocked
                      </button>
                      <button
                        onClick={() => handleSegmentVerify(seg, null)}
                        className="px-2.5 py-1 rounded-lg bg-slate-200 text-slate-800 font-semibold"
                      >
                        Unknown
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Uploaded Photos</h3>
              {overview.recent_images.length === 0 ? (
                <p className="text-xs text-slate-500">No photos uploaded yet.</p>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  {overview.recent_images.map((img) => (
                    <div key={img.id} className="border border-slate-200 rounded-xl p-2 text-xs">
                      <img
                        src={resolveAssetUrl(img.file_path)}
                        alt={img.original_filename}
                        className="w-full h-24 object-cover rounded-lg mb-1.5"
                      />
                      <div className="font-semibold truncate">{img.original_filename}</div>
                      <div className="text-slate-500">{img.ai_mode}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Activity Log</h3>
              {overview.audit_logs.length === 0 ? (
                <p className="text-xs text-slate-500">No activity recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto text-xs">
                  {overview.audit_logs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 flex justify-between gap-2"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{log.action}</div>
                        <div className="text-slate-600">
                          {log.entity_id || '-'} • {log.actor}
                        </div>
                      </div>
                      <span className="text-slate-400 shrink-0">
                        {new Date(log.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
