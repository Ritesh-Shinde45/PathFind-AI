import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Link, useNavigate } from 'react-router-dom';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  MapPin,
  Navigation,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api/client';
import type {
  AccessibilityReport,
  InfrastructureAsset,
  NetworkAnalysis,
  PedestrianSegment,
} from '../types';
import { EvidenceBadge, SeverityBadge } from '../components/StatusBadge';

export function PublicMapPage() {
  const navigate = useNavigate();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  const [assets, setAssets] = useState<InfrastructureAsset[]>([]);
  const [segments, setSegments] = useState<PedestrianSegment[]>([]);
  const [reports, setReports] = useState<AccessibilityReport[]>([]);
  const [network, setNetwork] = useState<NetworkAnalysis | null>(null);
  const [showNetworkDetails, setShowNetworkDetails] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [overview, reps] = await Promise.all([api.getMapOverview(), api.listReports()]);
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
    const map = L.map(mapContainerRef.current).setView([18.5308, 73.8475], 16);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      const { lat, lng } = ev.latlng;
      const popup = L.popup()
        .setLatLng(ev.latlng)
        .setContent(
          `<div style="font-size:12px;">
            <strong>Selected Location</strong><br/>
            ${lat.toFixed(5)}, ${lng.toFixed(5)}<br/>
            <a href="/report?lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}" style="color:#059669;font-weight:700;text-decoration:underline;">Report issue here &rarr;</a>
          </div>`
        );
      popup.openOn(map);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const group = layerGroupRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    segments.forEach((seg) => {
      const latlngs: L.LatLngExpression[] =
        seg.coordinates_json && seg.coordinates_json.length >= 2
          ? seg.coordinates_json.map(([lat, lon]) => [lat, lon])
          : [
              [seg.from_lat, seg.from_lon],
              [seg.to_lat, seg.to_lon],
            ];

      let color = '#64748b';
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
      line.bindPopup(`
        <div style="min-width:200px;font-size:12px;">
          <strong>${seg.segment_code}: ${seg.name}</strong><br/>
          <span>Status: <b>${
            seg.is_accessible === true
              ? 'Verified Accessible'
              : seg.is_accessible === false
              ? 'Blocked / Impaired'
              : 'Unknown (Unverified)'
          }</b></span>
        </div>
      `);
      line.addTo(group);
    });

    assets.forEach((asset) => {
      const fill =
        asset.accessibility_status === 'accessible'
          ? '#10b981'
          : asset.accessibility_status === 'blocked' || asset.accessibility_status === 'disconnected'
          ? '#e11d48'
          : '#64748b';

      const marker = L.circleMarker([asset.latitude, asset.longitude], {
        radius: 8,
        color: '#0f172a',
        weight: 2,
        fillColor: fill,
        fillOpacity: 0.95,
      });
      marker.bindPopup(`
        <div style="min-width:190px;font-size:12px;">
          <strong>${asset.name}</strong><br/>
          <span>Status: <b>${asset.accessibility_status}</b></span>
        </div>
      `);
      marker.addTo(group);
    });

    const activeReports = reports.filter((r) => r.current_status !== 'closed_recurred');
    activeReports.forEach((rep) => {
      const marker = L.circleMarker([rep.latitude, rep.longitude], {
        radius: 10,
        color: '#ffffff',
        weight: 2,
        fillColor: rep.severity === 'critical' ? '#be123c' : '#d97706',
        fillOpacity: 0.95,
      });
      marker.bindPopup(`
        <div style="min-width:200px;font-size:12px;">
          <strong>${rep.report_code}: ${rep.title}</strong><br/>
          <span>${rep.defect_category.replace(/_/g, ' ')}</span><br/>
          <span>Severity: <b>${rep.severity.toUpperCase()}</b></span>
        </div>
      `);
      marker.addTo(group);
    });

    if (activeReports.length > 0) {
      const latest = activeReports[0];
      map.setView([latest.latitude, latest.longitude], 16);
    }
  }, [assets, segments, reports]);

  const openReports = reports.filter((r) => ['open', 'reopened', 'repair_pending_verification'].includes(r.current_status));

  return (
    <div className="space-y-5">
      {/* Simple Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Accessibility Map</h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Tap anywhere on the map to pin an issue, or scan a photo with Gemini Vision.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/report"
            className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-sm"
          >
            <Camera className="w-4 h-4" />
            Scan & Report
          </Link>
          <button
            onClick={loadData}
            aria-label="Refresh map"
            className="p-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      {/* 3 Quick Summary Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-[11px] text-slate-500 font-medium">Total Reports</div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5">{reports.length}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-[11px] text-slate-500 font-medium">Open Issues</div>
          <div className="text-xl sm:text-2xl font-bold text-rose-600 mt-0.5">{openReports.length}</div>
        </div>
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="text-[11px] text-slate-500 font-medium">Mapped Spots</div>
          <div className="text-xl sm:text-2xl font-bold text-emerald-700 mt-0.5">{assets.length}</div>
        </div>
      </div>

      {/* Map Card */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div ref={mapContainerRef} className="h-[340px] sm:h-[440px] w-full" />
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> Accessible
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600 inline-block" /> Blocked
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-500 inline-block" /> Unverified
            </span>
          </div>
          <span>Tap map to report at exact GPS</span>
        </div>
      </div>

      {/* Empty State or Uploaded Reports List */}
      {reports.length === 0 ? (
        <div className="bg-white rounded-3xl border border-dashed border-slate-300 p-6 sm:p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
            <MapPin className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            No accessibility issues uploaded yet
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
            Start by uploading a photo of a sidewalk, curb ramp, or crossing. Gemini Vision will
            extract structured facts and add it right onto this map.
          </p>
          <button
            onClick={() => navigate('/report')}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
          >
            <Camera className="w-4 h-4" />
            Upload Your First Photo
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <h3 className="font-bold text-slate-900 text-sm sm:text-base">Reported Issues</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reports.map((r) => (
              <div
                key={r.id}
                className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-xs text-slate-500">{r.report_code}</span>
                  <div className="flex items-center gap-1.5">
                    <SeverityBadge severity={r.severity} />
                    <EvidenceBadge source={r.evidence_source} />
                  </div>
                </div>
                <div className="font-semibold text-sm text-slate-900">{r.title}</div>
                <p className="text-xs text-slate-600 line-clamp-2">{r.description}</p>
                <div className="text-[11px] text-slate-400">
                  {r.latitude.toFixed(4)}, {r.longitude.toFixed(4)} • Status:{' '}
                  {r.current_status.replace(/_/g, ' ')}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Collapsible Network Breakpoints Panel (Progressive Disclosure) */}
      {network && network.total_segments > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowNetworkDetails(!showNetworkDetails)}
            className="w-full px-5 py-3.5 flex items-center justify-between text-left hover:bg-slate-50"
          >
            <div className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Navigation className="w-4 h-4 text-indigo-600" />
              Network Connectivity & Breakpoints ({network.accessible_connectivity_score}%)
            </div>
            {showNetworkDetails ? (
              <ChevronUp className="w-4 h-4 text-slate-500" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {showNetworkDetails && (
            <div className="p-4 pt-0 space-y-3 border-t border-slate-100 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                {network.critical_breakpoints.map((bp) => (
                  <div
                    key={bp.segment_code}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="font-bold text-slate-900 flex items-center gap-1">
                      <ShieldAlert className="w-3.5 h-3.5 text-rose-600" />
                      {bp.segment_code} — {bp.name}
                    </div>
                    <p className="text-slate-600">{bp.impact_summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
