import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Camera, CheckCircle2, FileUp, GitBranch, Loader2, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { ImageAnalysisResponse } from '../types';
import { DemoDataTag } from '../components/StatusBadge';

const MOBILITY_OPTIONS = [
  'Wheelchair users',
  'Blind and low-vision pedestrians',
  'Elderly pedestrians',
  'General pedestrians',
];

export function CitizenReportPage() {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [contextHint, setContextHint] = useState(
    'Two-wheelers parked across Civil Court Metro Gate B wheelchair ramp'
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [aiResult, setAiResult] = useState<ImageAnalysisResponse | null>(null);

  const [title, setTitle] = useState('Blocked wheelchair ramp at Civil Court Gate B (DEMO)');
  const [description, setDescription] = useState(
    'Commuter two-wheelers parked over the curb ramp apron blocking wheelchair exit toward PMPML bus bay.'
  );
  const [latitude, setLatitude] = useState(18.53115);
  const [longitude, setLongitude] = useState(73.84812);
  const [defectCategory, setDefectCategory] = useState('blocked_wheelchair_ramp');
  const [severity, setSeverity] = useState<'low' | 'medium' | 'high' | 'critical'>('critical');
  const [tempPerm, setTempPerm] = useState<'temporary' | 'permanent' | 'unknown'>('temporary');
  const [mobilityGroups, setMobilityGroups] = useState<string[]>([
    'Wheelchair users',
    'Elderly pedestrians',
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [submittedInfo, setSubmittedInfo] = useState<{
    reportCode: string;
    clusterKey: string | null;
    recurrence: boolean;
    matches: number;
    priority: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSamplePhoto = async () => {
    setError(null);
    const res = await fetch('/demo-samples/blocked_wheelchair_ramp.png');
    const blob = await res.blob();
    const sampleFile = new File([blob], 'blocked_wheelchair_ramp.png', { type: 'image/png' });
    setFile(sampleFile);
    setPreviewUrl(URL.createObjectURL(blob));
  };

  const handleAnalyze = async () => {
    if (!file) {
      setError('Please upload a street photograph or click "Load Blocked Ramp Sample".');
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
        title,
        description,
        station_name: 'Civil Court Metro Station',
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-2xl font-bold text-slate-900">Citizen Defect Reporting</h2>
            <DemoDataTag />
          </div>
          <p className="text-sm text-slate-600 mt-1">
            Upload a street image, run Gemini Vision structured analysis, and submit an evidence-backed
            defect report that links automatically into Failure Genealogy.
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      {submittedInfo && (
        <div className="p-5 rounded-2xl bg-emerald-50 border border-emerald-300 space-y-3">
          <div className="flex items-center gap-2 text-emerald-900 font-bold text-base">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            Report {submittedInfo.reportCode} Persisted & Analyzed!
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3 bg-white rounded-xl border border-emerald-200">
              <div className="text-slate-500">Failure Genealogy Links Created</div>
              <div className="text-lg font-bold text-slate-900">{submittedInfo.matches} link(s)</div>
              <div className="text-emerald-700 font-medium">
                {submittedInfo.recurrence ? 'RECURRENCE DETECTED!' : 'New spatial record'}
              </div>
            </div>
            <div className="p-3 bg-white rounded-xl border border-emerald-200">
              <div className="text-slate-500">Assigned Cluster</div>
              <div className="text-sm font-bold text-slate-900 truncate">
                {submittedInfo.clusterKey || 'Standalone'}
              </div>
            </div>
            <div className="p-3 bg-white rounded-xl border border-emerald-200">
              <div className="text-slate-500">Computed Priority Score</div>
              <div className="text-lg font-bold text-slate-900">{submittedInfo.priority}</div>
            </div>
          </div>
          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/"
              className="px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold"
            >
              View on Accessibility Map
            </Link>
            <Link
              to="/genealogy"
              className="px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <GitBranch className="w-3.5 h-3.5" /> Investigate Failure Genealogy
            </Link>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Step A: Upload & AI Analysis */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="font-bold text-slate-900 flex items-center gap-2">
            <Camera className="w-4 h-4 text-emerald-600" />
            Step 1: Photo Evidence & Gemini Vision Inspection
          </h3>

          <div className="flex flex-wrap gap-2">
            <label className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
              <FileUp className="w-4 h-4" />
              Choose Photo
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFile(f);
                    setPreviewUrl(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
            <button
              type="button"
              onClick={loadSamplePhoto}
              className="px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-xs font-semibold"
            >
              Load Blocked Ramp Sample
            </button>
          </div>

          {previewUrl && (
            <img
              src={previewUrl}
              alt="Defect preview"
              className="w-full h-52 object-cover rounded-xl border border-slate-200"
            />
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Optional Location / Context Hint
            </label>
            <input
              type="text"
              value={contextHint}
              onChange={(e) => setContextHint(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={analyzing}
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {analyzing ? 'Analyzing Evidence...' : 'Analyze Photograph (Gemini / Demo Mode)'}
          </button>

          {aiResult && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
              {aiResult.demo_mode_notice && (
                <div className="p-2 rounded bg-amber-100 text-amber-950 font-medium">
                  {aiResult.demo_mode_notice}
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  Category: {aiResult.analysis.defect_category}
                </span>
                <span className="font-semibold text-indigo-700">
                  Confidence: {Math.round(aiResult.analysis.confidence * 100)}%
                </span>
              </div>
              <div>
                <div className="font-semibold text-slate-800">Observed Facts (Direct Visual):</div>
                <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                  {aiResult.analysis.observed_facts.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-slate-800">
                  Possible Root-Cause Hypotheses (Unverified):
                </div>
                <ul className="list-disc pl-4 text-slate-600 space-y-0.5">
                  {aiResult.analysis.possible_root_causes.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
              <div>
                <div className="font-semibold text-amber-900">Evidence Limitations:</div>
                <ul className="list-disc pl-4 text-amber-800 space-y-0.5">
                  {aiResult.analysis.evidence_limitations.map((l, i) => (
                    <li key={i}>{l}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        {/* Step B: Structured Report Submission */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
        >
          <h3 className="font-bold text-slate-900">
            Step 2: Structured Defect Report (Civil Court Metro Demo)
          </h3>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Report Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Latitude</label>
              <input
                type="number"
                step="0.00001"
                value={latitude}
                onChange={(e) => setLatitude(parseFloat(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Longitude</label>
              <input
                type="number"
                step="0.00001"
                value={longitude}
                onChange={(e) => setLongitude(parseFloat(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                value={defectCategory}
                onChange={(e) => setDefectCategory(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Severity</label>
              <select
                value={severity}
                onChange={(e) =>
                  setSeverity(e.target.value as 'low' | 'medium' | 'high' | 'critical')
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nature</label>
              <select
                value={tempPerm}
                onChange={(e) =>
                  setTempPerm(e.target.value as 'temporary' | 'permanent' | 'unknown')
                }
                className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs"
              >
                <option value="temporary">Temporary</option>
                <option value="permanent">Permanent</option>
                <option value="unknown">Unknown</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Affected Mobility Groups
            </label>
            <div className="flex flex-wrap gap-2">
              {MOBILITY_OPTIONS.map((g) => {
                const active = mobilityGroups.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGroup(g)}
                    className={`px-2.5 py-1 rounded-full text-xs font-medium border transition ${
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

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
            <strong>Hackathon Concept Sandbox:</strong> Reports are stored only in this demo
            database (demo contact: <strong>riteshdadashinde472@gmail.com</strong>). No real
            complaint is sent to any municipal or transit authority.
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold"
          >
            {submitting ? 'Submitting & Linking Genealogy...' : 'Submit Citizen Report (DEMO)'}
          </button>
        </form>
      </div>
    </div>
  );
}
