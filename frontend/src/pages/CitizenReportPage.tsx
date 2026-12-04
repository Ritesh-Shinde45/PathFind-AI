import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  Crosshair,
  FileUp,
  GitBranch,
  Loader2,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import type { ImageAnalysisResponse } from '../types';
import {
  captureNativePhoto,
  isNativeAndroid,
  prepareImageFile,
} from '../utils/imageCompress';
import { getCurrentCoordinates } from '../utils/locationHelper';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { GeminiAnalysisCard } from '../components/GeminiAnalysisCard';

const MOBILITY_OPTIONS = [
  'Wheelchair users',
  'Blind and low-vision pedestrians',
  'Elderly pedestrians',
  'General pedestrians',
];

export function CitizenReportPage() {
  const [searchParams] = useSearchParams();
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [contextHint, setContextHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<ImageAnalysisResponse | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [areaName, setAreaName] = useState('Pune Street Approach');
  const [latitude, setLatitude] = useState(18.5308);
  const [longitude, setLongitude] = useState(73.8475);
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationLabel, setLocationLabel] = useState('Default map pin (tap map or Use GPS)');

  const [defectCategory, setDefectCategory] = useState('blocked_wheelchair_ramp');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('high');
  const [tempPerm, setTempPerm] = useState<'temporary' | 'permanent' | 'unknown'>('unknown');
  const [mobilityGroups, setMobilityGroups] = useState<string[]>(['Wheelchair users']);
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    reportCode: string;
    clusterKey: string | null;
    recurrence: boolean;
    matches: number;
    priority: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qLat = Number(searchParams.get('lat'));
    const qLon = Number(searchParams.get('lon'));
    if (!Number.isNaN(qLat) && qLat !== 0 && !Number.isNaN(qLon) && qLon !== 0) {
      setLatitude(qLat);
      setLongitude(qLon);
      setLocationLabel('Pinned from map');
    }
  }, [searchParams]);

  const handleFileInput = async (raw: File | undefined) => {
    if (!raw) return;
    setPreparingPhoto(true);
    setError(null);
    try {
      const prepared = await prepareImageFile(raw);
      setFile(prepared.file);
      setPreviewUrl(prepared.previewUrl);
      setAiResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to process photo');
    } finally {
      setPreparingPhoto(false);
    }
  };

  const handleNativeCamera = async (mode: 'camera' | 'gallery') => {
    setPreparingPhoto(true);
    setError(null);
    try {
      const prepared = await captureNativePhoto(mode);
      setFile(prepared.file);
      setPreviewUrl(prepared.previewUrl);
      setAiResult(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Camera capture cancelled';
      if (!msg.toLowerCase().includes('cancel')) {
        setError(msg);
      }
    } finally {
      setPreparingPhoto(false);
    }
  };

  const handleUseGps = async () => {
    setLocatingGps(true);
    setError(null);
    try {
      const coords = await getCurrentCoordinates();
      setLatitude(coords.latitude);
      setLongitude(coords.longitude);
      setLocationLabel(
        coords.accuracyMeters
          ? `Current GPS location (±${coords.accuracyMeters}m)`
          : 'Current GPS location'
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not fetch GPS coordinates');
    } finally {
      setLocatingGps(false);
    }
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError('Please capture or upload a street photograph first.');
      return;
    }
    setAnalyzing(true);
    setError(null);
    try {
      const res = await api.analyzeImage(file, contextHint, 'defect');
      setAiResult(res);
      setDefectCategory(res.analysis.defect_category);
      if (['low', 'medium', 'high', 'critical'].includes(res.analysis.severity)) {
        setSeverity(res.analysis.severity as 'low' | 'medium' | 'high' | 'critical');
      }
      setTempPerm(res.analysis.temporary_or_permanent);
      if (res.analysis.affected_mobility_groups.length > 0) {
        setMobilityGroups(res.analysis.affected_mobility_groups);
      }
      if (!title.trim()) {
        setTitle(
          res.analysis.defect_category
            .replace(/_/g, ' ')
            .replace(/\b\w/g, (c) => c.toUpperCase())
        );
      }
      if (!description.trim() && res.analysis.observed_facts.length > 0) {
        setDescription(res.analysis.observed_facts.join(' '));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Image analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.createReport({
        title: title.trim() || defectCategory.replace(/_/g, ' '),
        description: description.trim() || 'User-submitted accessibility issue photo.',
        station_name: areaName.trim() || 'Pune Street Approach',
        latitude,
        longitude,
        defect_category: defectCategory,
        severity,
        affected_mobility_groups: mobilityGroups,
        temporary_or_permanent: tempPerm,
        evidence_source: 'citizen_reported',
        evidence_confidence: aiResult ? aiResult.analysis.confidence : 0.78,
        ai_mode: aiResult ? aiResult.ai_mode : 'demo_mode',
        ai_analysis_json: aiResult ? (aiResult.analysis as unknown as Record<string, unknown>) : null,
        image_id: aiResult?.image_id ?? null,
      });
      setSubmittedInfo({
        reportCode: res.report.report_code,
        clusterKey: res.detected_cluster_key,
        recurrence: res.recurrence_detected,
        matches: res.genealogy_matches_created,
        priority: res.priority_score,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to submit report');
    } finally {
      setSubmitting(false);
    }
  };

  const toggleGroup = (g: string) => {
    setMobilityGroups((prev) => (prev.includes(g) ? prev.filter((x) => x !== g) : [...prev, g]));
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="bg-gradient-to-r from-[#0f1a30] to-[#12333f] text-white rounded-3xl p-5 shadow-sm border border-teal-500/20">
        <h2 className="text-xl sm:text-2xl font-bold">Scan & Report Accessibility Issue</h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          Capture or upload a street photo, inspect it with Gemini Vision, and pin its exact map
          location.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {submittedInfo && (
        <div className="p-5 rounded-3xl bg-emerald-50 border border-emerald-300 shadow-sm space-y-3">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-base">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Saved as {submittedInfo.reportCode}
          </div>
          <p className="text-xs text-emerald-900">
            Pinned to ({latitude.toFixed(5)}, {longitude.toFixed(5)}) •{' '}
            {submittedInfo.recurrence
              ? `Recurring pattern detected (${submittedInfo.matches} historical match).`
              : `Linked ${submittedInfo.matches} nearby pattern(s) • Priority score ${submittedInfo.priority.toFixed(1)}.`}
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/"
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold"
            >
              View on Map
            </Link>
            <Link
              to="/genealogy"
              className="px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5" /> See Failure Patterns
            </Link>
          </div>
        </div>
      )}

      {/* STEP 1: Crash-Proof Photo Capture & Gemini Vision */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-full bg-[#0b1324] text-teal-300 text-xs font-bold flex items-center justify-center">
            1
          </span>
          <h3 className="font-bold text-slate-900 text-sm sm:text-base">
            Capture or Upload Street Photo
          </h3>
        </div>

        {isNativeAndroid() ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={preparingPhoto}
              onClick={() => handleNativeCamera('camera')}
              className="py-3 px-3 rounded-2xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-950 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4 text-teal-700" />
              Take Photo
            </button>
            <button
              type="button"
              disabled={preparingPhoto}
              onClick={() => handleNativeCamera('gallery')}
              className="py-3 px-3 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <FileUp className="w-4 h-4 text-slate-700" />
              Choose from Gallery
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <label className="py-3 px-3 rounded-2xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-950 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2">
              <Camera className="w-4 h-4 text-teal-700" />
              Take Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  handleFileInput(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <label className="py-3 px-3 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2">
              <FileUp className="w-4 h-4 text-slate-700" />
              Choose File
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleFileInput(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        )}

        {preparingPhoto && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-teal-600" />
            Optimizing photo for analysis...
          </div>
        )}

        {previewUrl && !preparingPhoto && (
          <img
            src={previewUrl}
            alt="Street issue preview"
            className="w-full h-56 object-cover rounded-2xl border border-slate-200 shadow-inner"
          />
        )}

        <input
          type="text"
          placeholder="Optional note (e.g. 'ramp near metro exit', 'broken tactile tiles')"
          value={contextHint}
          onChange={(e) => setContextHint(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing || preparingPhoto || !file}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0b1324] to-[#0f3443] hover:opacity-95 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
        >
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-teal-300" />}
          {analyzing ? 'Analyzing with Gemini Vision...' : 'Analyze Photo with Gemini AI'}
        </button>

        {aiResult && <GeminiAnalysisCard result={aiResult} />}
      </div>

      {/* STEP 2: Pin Exact Photo Location (GPS OR Map Tap) & Submit */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-[#0b1324] text-teal-300 text-xs font-bold flex items-center justify-center">
              2
            </span>
            <div>
              <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                Pin Exact Image Location & Submit
              </h3>
              <p className="text-[11px] text-slate-500 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-teal-600" />
                {locationLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={locatingGps}
            onClick={handleUseGps}
            className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
          >
            {locatingGps ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Crosshair className="w-3.5 h-3.5" />
            )}
            {locatingGps ? 'Getting GPS...' : 'Use Current GPS'}
          </button>
        </div>

        {/* Embedded Interactive Map Picker */}
        <LocationPickerMap
          latitude={latitude}
          longitude={longitude}
          onChange={(lat, lon) => {
            setLatitude(lat);
            setLongitude(lon);
            setLocationLabel('Custom spot pinned on map');
          }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Area / Landmark
            </label>
            <input
              type="text"
              value={areaName}
              onChange={(e) => setAreaName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
            <input
              type="number"
              step="0.00001"
              value={latitude}
              onChange={(e) => {
                setLatitude(parseFloat(e.target.value) || 0);
                setLocationLabel('Manual coordinates');
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
            <input
              type="number"
              step="0.00001"
              value={longitude}
              onChange={(e) => {
                setLongitude(parseFloat(e.target.value) || 0);
                setLocationLabel('Manual coordinates');
              }}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-mono"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Issue Title</label>
          <input
            type="text"
            required
            placeholder="e.g. Blocked wheelchair curb ramp"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
          <textarea
            rows={2}
            required
            placeholder="Brief description of the accessibility barrier..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Severity</label>
            <select
              value={severity}
              onChange={(e) =>
                setSeverity(e.target.value as 'low' | 'medium' | 'high' | 'critical')
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="critical">Critical (Impassable)</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Duration Type</label>
            <select
              value={tempPerm}
              onChange={(e) =>
                setTempPerm(e.target.value as 'temporary' | 'permanent' | 'unknown')
              }
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
            >
              <option value="temporary">Temporary Obstruction</option>
              <option value="permanent">Permanent Damage</option>
              <option value="unknown">Unknown</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
            Who Is Affected?
          </label>
          <div className="flex flex-wrap gap-2">
            {MOBILITY_OPTIONS.map((g) => {
              const active = mobilityGroups.includes(g);
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => toggleGroup(g)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                    active
                      ? 'bg-teal-600 text-white border-teal-600'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {g}
                </button>
              );
            })}
          </div>
        </div>

        <p className="text-[11px] text-slate-500">
          Sandbox notice: Saved only in this prototype (review contact: riteshdadashinde472@gmail.com).
        </p>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 px-4 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:opacity-95 disabled:opacity-60 text-white text-sm font-bold shadow-sm"
        >
          {submitting ? 'Saving Report & Tagging Location...' : 'Submit Report at Pinned Location'}
        </button>
      </form>
    </div>
  );
}
