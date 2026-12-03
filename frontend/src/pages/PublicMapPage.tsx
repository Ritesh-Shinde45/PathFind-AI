import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, HelpCircle, Navigation, RefreshCw, ShieldAlert } from 'lucide-react';
import { api } from '../api/client';
import type {
  AccessibilityReport,
  InfrastructureAsset,
  NetworkAnalysis,
  PedestrianSegment,
} from '../types';
import { DemoDataTag, EvidenceBadge, SeverityBadge } from '../components/StatusBadge';

export function PublicMapPage() {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [assets, setAssets] = useState<InfrastructureAsset[]>([]);
  const [segments, setSegments] = useState<PedestrianSegment[]>([]);
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [network, setNetwork] = useState<NetworkAnalysis | null>(null);
  const [originNode, setOriginNode] = useState('NODE-METRO-MAIN-GATE');
  const [destNode, setDestNode] = useState('NODE-METRO-SOUTH-GATE');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async (orig = originNode, dest = destNode) => {
    setLoading(true);
    setError(null);
    try {
      const [overview, reps] = await Promise.all([
        api.getMapOverview(orig, dest),
        api.listReports(),
      ]);
      setAssets(overview.assets);
      setSegments(overview.segments);
      setNetwork(overview.network_analysis);
      setReports(reps);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load map data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current).setView([18.5309, 73.8477], 17);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    if (!group) return;
    group.clearLayers();

    // Draw pedestrian segments
    segments.forEach((seg) => {
      const latlngs: L.LatLngExpression[] =
        seg.coordinates_json && seg.coordinates_json.length >= 2
          ? seg.coordinates_json.map(([lat, lon]) => [lat, lon])
          : [
              [seg.from_lat, seg.from_lon],
              [seg.to_lat, seg.to_lon],
            ];

      let color = '#64748b'; // unknown
      let dashArray: string | undefined = '4 6';
      if (seg.is_accessible === true) {
        color = '#059669';
        dashArray = undefined;
      } else if (seg.is_accessible === false) {
        color = '#e11d48';
        dashArray = '8 5';
      }

      const line = L.polyline(latlngs, {
        color,
        weight: seg.is_critical_breakpoint ? 6 : 4,
        opacity: 0.9,
        dashArray,
      });

      const statusLabel =
        seg.is_accessible === true
          ? 'Verified Accessible'
          : seg.is_accessible === false
          ? 'Impaired / Blocked'
          : 'UNKNOWN (Not assumed accessible)';

      line.bindPopup(`
        <div style="min-width:220px;font-size:12px;">
          <strong>${seg.segment_code}: ${seg.name}</strong><br/>
          <span>Status: <b>${statusLabel}</b></span><br/>
          <span>Source: ${seg.evidence_source} (conf: ${Math.round(seg.evidence_confidence * 100)}%)</span><br/>
          <span>Width: ${seg.width_m ?? 'Unknown'}m | Slope: ${seg.slope_percent ?? 'Unknown'}%</span><br/>
          <span>Tactile: ${seg.tactile_paving_continuity} | Obstruction: ${seg.obstructions}</span>
          ${seg.is_critical_breakpoint ? '<br/><b style="color:#be123c;">CRITICAL NETWORK BREAKPOINT</b>' : ''}
        </div>
      `);
      line.addTo(group);
    });

    // Draw assets
    assets.forEach((asset) => {
      const fill =
        asset.accessibility_status === 'accessible'
          ? '#10b981'
          : asset.accessibility_status === 'blocked' || asset.accessibility_status === 'disconnected'
          ? '#e11d48'
          : '#64748b';

      const marker = L.circleMarker([asset.latitude, asset.longitude], {
        radius: asset.asset_type === 'metro_entrance' ? 10 : 7,
        color: '#0f172a',
        weight: 2,
        fillColor: fill,
        fillOpacity: 0.95,
      });
      marker.bindPopup(`
        <div style="min-width:200px;font-size:12px;">
          <strong>${asset.name}</strong><br/>
          <span>Type: ${asset.asset_type} | Status: <b>${asset.accessibility_status}</b></span><br/>
          <span>Evidence: ${asset.evidence_source}</span><br/>
          <span>${asset.notes || ''}</span>
        </div>
      `);
      marker.addTo(group);
    });

    // Draw open/active defect reports
    reports
      .filter((r) => r.current_status !== 'closed_recurred')
      .forEach((rep) => {
        const marker = L.circleMarker([rep.latitude, rep.longitude], {
          radius: 9,
          color: '#ffffff',
          weight: 2,
          fillColor: rep.severity === 'critical' ? '#be123c' : '#d97706',
          fillOpacity: 0.9,
        });
        marker.bindPopup(`
          <div style="min-width:210px;font-size:12px;">
            <strong>${rep.report_code}: ${rep.title}</strong><br/>
            <span>Category: ${rep.defect_category}</span><br/>
            <span>Severity: <b>${rep.severity.toUpperCase()}</b> | Status: ${rep.current_status}</span><br/>
            <span>Source: ${rep.evidence_source} (${Math.round(rep.evidence_confidence * 100)}%)</span>
          </div>
        `);
        marker.addTo(group);
      });
  }, [assets, segments, reports]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">Public Accessibility Map</h2>
            <DemoDataTag />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Civil Court Metro Station pedestrian network (OpenStreetMap). Unknown segments are never
            treated as accessible.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/report"
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
          >
            + Report Defect Photo
          </Link>
          <button
            onClick={() => loadData()}
            className="px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-sm font-medium flex items-center gap-1.5"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {/* Map + Breakpoint Intelligence Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-4 h-1 bg-emerald-600 inline-block" /> Verified Accessible
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-4 h-1 bg-rose-600 inline-block" /> Blocked / Defective
              </span>
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-4 h-1 border-t-2 border-dotted border-slate-500 inline-block" />{' '}
                Unknown (Unverified)
              </span>
            </div>
            <span className="text-slate-500">OpenStreetMap Tiles</span>
          </div>
          <div ref={mapContainerRef} className="h-[440px] w-full" />
        </div>

        {/* Network Breakpoint Intelligence */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <Navigation className="w-4 h-4 text-indigo-600" />
              Network Breakpoint Intelligence
            </h3>
          </div>

          {network && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Accessible Connectivity</div>
                  <div className="text-2xl font-bold text-slate-900">
                    {network.accessible_connectivity_score}%
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {network.reachable_destinations_strict.length} strict reachable
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-xs text-rose-700">Unknown / Blocked</div>
                  <div className="text-2xl font-bold text-rose-900">
                    {network.unknown_segments_count} / {network.blocked_or_defective_segments}
                  </div>
                  <div className="text-[11px] text-rose-700">Excluded from safe routing</div>
                </div>
              </div>

              {/* Alternative Path Query */}
              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2">
                <div className="text-xs font-semibold text-indigo-950">
                  Alternative Accessible Path Check (Strict Verified Only)
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs">
                  <select
                    value={originNode}
                    onChange={(e) => {
                      setOriginNode(e.target.value);
                      loadData(e.target.value, destNode);
                    }}
                    className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5"
                  >
                    {assets.map((a) => (
                      <option key={a.node_id} value={a.node_id}>
                        From: {a.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={destNode}
                    onChange={(e) => {
                      setDestNode(e.target.value);
                      loadData(originNode, e.target.value);
                    }}
                    className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5"
                  >
                    {assets
                      .filter((a) => a.node_id !== originNode)
                      .map((a) => (
                        <option key={a.node_id} value={a.node_id}>
                          To: {a.name}
                        </option>
                      ))}
                  </select>
                </div>
                {network.alternative_accessible_path && (
                  <div className="text-xs pt-1">
                    {network.alternative_accessible_path.accessible_path_found ? (
                      <div className="text-emerald-800 flex items-start gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>
                          Verified route ({network.alternative_accessible_path.total_length_m}m):{' '}
                          {network.alternative_accessible_path.segment_codes.join(' -> ')}
                        </span>
                      </div>
                    ) : (
                      <div className="text-rose-800 flex items-start gap-1.5">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{network.alternative_accessible_path.verification_note}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Critical Breakpoints */}
              <div className="space-y-2 max-h-52 overflow-y-auto">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Critical Network Breakpoints
                </div>
                {network.critical_breakpoints.map((bp) => (
                  <div
                    key={bp.segment_code}
                    className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                        {bp.segment_code}
                      </span>
                      <EvidenceBadge source={bp.evidence_source} />
                    </div>
                    <p className="text-slate-700">{bp.impact_summary}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Segment Attribute Inventory */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">
            Pedestrian Segment Attributes & Provenance (DEMO DATA)
          </h3>
          <span className="text-xs text-slate-500 flex items-center gap-1">
            <HelpCircle className="w-3.5 h-3.5" /> Unknown attributes are never assumed accessible
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Segment</th>
                <th className="px-4 py-3">Width / Slope</th>
                <th className="px-4 py-3">Surface / Tactile</th>
                <th className="px-4 py-3">Obstructions</th>
                <th className="px-4 py-3">Provenance</th>
                <th className="px-4 py-3">Accessible?</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {segments.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{s.segment_code}</div>
                    <div className="text-slate-500">{s.name}</div>
                  </td>
                  <td className="px-4 py-3">
                    {s.width_m ? `${s.width_m}m` : 'Unknown'} /{' '}
                    {s.slope_percent !== null ? `${s.slope_percent}%` : 'Unknown'}
                  </td>
                  <td className="px-4 py-3">
                    {s.surface_quality} / {s.tactile_paving_continuity}
                  </td>
                  <td className="px-4 py-3">{s.obstructions}</td>
                  <td className="px-4 py-3">
                    <EvidenceBadge source={s.evidence_source} />
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    {s.is_accessible === true ? (
                      <span className="text-emerald-700">Verified Accessible</span>
                    ) : s.is_accessible === false ? (
                      <span className="text-rose-700">Impaired</span>
                    ) : (
                      <span className="text-slate-600">Unknown (Unsafe)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Latest Reports Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5">
        <h3 className="font-bold text-slate-900 mb-3">Recent Defect Reports Around Station</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {reports.slice(0, 6).map((r) => (
            <div key={r.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-sm text-slate-900">{r.report_code}</span>
                <div className="flex items-center gap-1.5">
                  <SeverityBadge severity={r.severity} />
                  <EvidenceBadge source={r.evidence_source} />
                </div>
              </div>
              <div className="text-sm font-medium text-slate-800">{r.title}</div>
              <div className="text-xs text-slate-600">{r.description}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
