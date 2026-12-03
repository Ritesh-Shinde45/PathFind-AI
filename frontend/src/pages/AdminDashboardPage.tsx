import { useEffect, useState } from 'react';
import { RotateCcw, ShieldCheck } from 'lucide-react';
import { api, resolveAssetUrl } from '../api/client';
import type { PedestrianSegment } from '../types';
import { DemoDataTag, EvidenceBadge } from '../components/StatusBadge';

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
    setStatusMsg(`Updated ${seg.segment_code} accessibility status.`);
    await load();
  };

  const handleResetDemo = async () => {
    await api.resetDemoDataset();
    setStatusMsg('Demo dataset reset to clean initial Civil Court Metro state.');
    await load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">Inspector / Admin Dashboard</h2>
            <DemoDataTag />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Audit trail, field verification of unknown pedestrian segments, evidence archive, and
            demo environment controls.
          </p>
        </div>
        <button
          onClick={handleResetDemo}
          className="px-4 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 text-xs font-semibold flex items-center gap-1.5"
        >
          <RotateCcw className="w-4 h-4" />
          Reset Synthetic Demo Data
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-sm">
          {statusMsg}
        </div>
      )}

      {overview && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {Object.entries(overview.counts).map(([key, val]) => (
              <div key={key} className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-[11px] uppercase text-slate-500 font-semibold">
                  {key.replace(/_/g, ' ')}
                </div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{val}</div>
              </div>
            ))}
          </div>

          {/* Field Audit Segment Controls */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Pedestrian Segment Field Verification Controls
            </h3>
            <div className="space-y-2">
              {segments.map((seg) => (
                <div
                  key={seg.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{seg.segment_code}</span> — {seg.name}{' '}
                    <EvidenceBadge source={seg.evidence_source} />
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleSegmentVerify(seg, true)}
                      className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold"
                    >
                      Verify Accessible
                    </button>
                    <button
                      onClick={() => handleSegmentVerify(seg, false)}
                      className="px-2.5 py-1 rounded bg-rose-600 text-white font-semibold"
                    >
                      Mark Impaired
                    </button>
                    <button
                      onClick={() => handleSegmentVerify(seg, null)}
                      className="px-2.5 py-1 rounded bg-slate-200 text-slate-800 font-semibold"
                    >
                      Mark Unknown
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Evidence Image Archive */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Recent Uploaded Evidence Images</h3>
              {overview.recent_images.length === 0 ? (
                <p className="text-xs text-slate-500">No runtime photos uploaded yet.</p>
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
                      <div className="text-slate-500">
                        {img.image_role} | {img.ai_mode}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Immutable Audit Logs */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">System Audit Log</h3>
              <div className="space-y-2 max-h-80 overflow-y-auto text-xs">
                {overview.audit_logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900">{log.action}</div>
                      <div className="text-slate-600">
                        {log.entity_type} ({log.entity_id || '-'}) by {log.actor}
                      </div>
                    </div>
                    <span className="text-slate-400 shrink-0">
                      {new Date(log.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
