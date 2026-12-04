import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  FileUp,
  GitBranch,
  Loader2,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import type { ImageAnalysisResponse } from '../types';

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
  const [contextHint, setContextHint] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<ImageAnalysisResponse | null>(null);
  const [showTechDetails, setShowTechDetails] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [areaName, setAreaName] = useState('Pune Street Approach');
  const [latitude, setLatitude] = useState(18.5308);
  const [longitude, setLongitude] = useState(73.8475);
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
    if (!Number.isNaN(qLat) && qLat !== 0) setLatitude(qLat);
    if (!Number.isNaN(qLon) && qLon !== 0) setLongitude(qLon);
  }, [searchParams]);

  const handleFilePick = (f: File | undefined) => {
    if (!f) return;
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setAiResult(null);
    setError(null);
  };

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('GPS location is not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(5)));
        setLongitude(Number(pos.coords.longitude.toFixed(5)));
      },
      () => setError('Could not access GPS permission; you can enter coordinates or tap the map.')
    );
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError('Please capture or choose a street photograph first.');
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
        setTitle(res.analysis.defect_category.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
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
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">Scan & Report Issue</h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Upload a street photograph, inspect what Gemini Vision finds, and pin it to the map.
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      {submittedInfo && (
        <div className="p-5 rounded-3xl bg-emerald-50 border border-emerald-300 space-y-3">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-base">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Saved as {submittedInfo.reportCode}
          </div>
          <p className="text-xs text-emerald-900">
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
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5" /> See Patterns
            </Link>
          </div>
        </div>
      )}

      {/* STEP 1: Photo Upload + Gemini Analysis */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
            1
          </span>
          <h3 className="font-bold text-slate-900 text-sm sm:text-base">
            Upload or Take a Photo
          </h3>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="py-3 px-3 rounded-2xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2">
            <Camera className="w-4 h-4" />
            Take Photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
          </label>
          <label className="py-3 px-3 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2">
            <FileUp className="w-4 h-4" />
            Choose File
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleFilePick(e.target.files?.[0])}
            />
          </label>
        </div>

        {previewUrl && (
          <img
            src={previewUrl}
            alt="Street issue preview"
            className="w-full h-56 object-cover rounded-2xl border border-slate-200"
          />
        )}

        <input
          type="text"
          placeholder="Optional note (e.g. 'ramp near gate', 'broken footpath')"
          value={contextHint}
          onChange={(e) => setContextHint(e.target.value)}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
        />

        <button
          type="button"
          onClick={handleAnalyze}
          disabled={analyzing || !file}
          className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
        >
          {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {analyzing ? 'Analyzing with Gemini Vision...' : 'Analyze Photo with AI'}
        </button>

        {aiResult && (
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-sm text-slate-900">
                {aiResult.analysis.defect_category.replace(/_/g, ' ')}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-semibold ${
                  aiResult.ai_mode === 'gemini'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {aiResult.ai_mode === 'gemini'
                  ? `Gemini (${aiResult.model_used}) • ${Math.round(aiResult.analysis.confidence * 100)}%`
                  : `Demo AI • ${Math.round(aiResult.analysis.confidence * 100)}%`}
              </span>
            </div>

            {aiResult.demo_mode_notice && (
              <div className="p-2.5 rounded-xl bg-amber-100 text-amber-950 font-medium">
                {aiResult.demo_mode_notice}
              </div>
            )}

            <div>
              <div className="font-semibold text-slate-800 mb-1">What AI Sees in the Photo</div>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                {aiResult.analysis.observed_facts.map((f, i) => (
                  <li key={i}>{f}</li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => setShowTechDetails(!showTechDetails)}
              className="text-indigo-700 font-semibold flex items-center gap-1"
            >
              {showTechDetails ? 'Hide hypotheses & limitations' : 'See possible causes & limitations'}
              {showTechDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showTechDetails && (
              <div className="space-y-2 pt-1 border-t border-slate-200">
                <div>
                  <div className="font-semibold text-slate-800">Possible Root Causes (Hypotheses)</div>
                  <ul className="list-disc pl-4 text-slate-600">
                    {aiResult.analysis.possible_root_causes.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-amber-900">Evidence Limitations</div>
                  <ul className="list-disc pl-4 text-amber-800">
                    {aiResult.analysis.evidence_limitations.map((l, i) => (
                      <li key={i}>{l}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* STEP 2: Confirm Details & Location */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center">
              2
            </span>
            <h3 className="font-bold text-slate-900 text-sm sm:text-base">
              Confirm Location & Submit
            </h3>
          </div>
          <button
            type="button"
            onClick={handleUseGps}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1"
          >
            <Crosshair className="w-3.5 h-3.5" /> Use GPS
          </button>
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
          <label className="block text-xs font-semibold text-slate-700 mb-1">What Happened?</label>
          <textarea
            rows={2}
            required
            placeholder="Brief description of the accessibility barrier..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Area / Spot</label>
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
              onChange={(e) => setLatitude(parseFloat(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
            <input
              type="number"
              step="0.00001"
              value={longitude}
              onChange={(e) => setLongitude(parseFloat(e.target.value))}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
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
                      ? 'bg-emerald-600 text-white border-emerald-600'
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
          className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
        >
          {submitting ? 'Saving Report...' : 'Submit Report'}
        </button>
      </form>
    </div>
  );
}
