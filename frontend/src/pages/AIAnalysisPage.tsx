import { useState } from 'react';
import { Camera, FileUp, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { ImageAnalysisResponse } from '../types';

export function AIAnalysisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImageAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const runAnalysis = async () => {
    if (!file) {
      setError('Upload a photograph first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setResult(await api.analyzeImage(file, hint, 'analysis'));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">AI Vision Inspector</h2>
        <p className="text-xs sm:text-sm text-slate-600 mt-1">
          Test Google Gemini Vision on any street photo. Separates visible facts from unverified
          hypotheses and states photo limitations clearly.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="py-2.5 px-3 rounded-xl border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5">
              <Camera className="w-4 h-4" />
              Take Photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFile(f);
                    setPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
            <label className="py-2.5 px-3 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5">
              <FileUp className="w-4 h-4" />
              Upload Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setFile(f);
                    setPreview(URL.createObjectURL(f));
                  }
                }}
              />
            </label>
          </div>

          {preview ? (
            <img
              src={preview}
              alt="Selected infrastructure"
              className="w-full h-60 object-cover rounded-2xl border border-slate-200"
            />
          ) : (
            <div className="h-56 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
              <Camera className="w-8 h-8" />
              Take or upload a photo to inspect with Gemini Vision
            </div>
          )}

          <input
            type="text"
            placeholder="Optional context (e.g. 'footpath crossing near station')"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
          />

          <button
            onClick={runAnalysis}
            disabled={loading || !file}
            className="w-full py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Analyzing...' : 'Inspect Image'}
          </button>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="font-bold text-slate-900">AI Inspection Summary</h3>
          {!result ? (
            <p className="text-sm text-slate-500">
              Upload a photo and tap <strong>Inspect Image</strong> to view structured accessibility
              findings.
            </p>
          ) : (
            <div className="space-y-4 text-xs">
              {result.demo_mode_notice && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-medium flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <span>{result.demo_mode_notice}</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Detected Issue</div>
                  <div className="font-bold text-sm text-slate-900">
                    {result.analysis.defect_category.replace(/_/g, ' ')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Severity & Confidence</div>
                  <div className="font-bold text-sm text-slate-900">
                    {result.analysis.severity.toUpperCase()} ({Math.round(result.analysis.confidence * 100)}
                    %)
                  </div>
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-900 mb-1">Affected Mobility Groups</div>
                <div className="flex flex-wrap gap-1.5">
                  {result.analysis.affected_mobility_groups.map((g) => (
                    <span
                      key={g}
                      className="px-2.5 py-0.5 rounded-full bg-indigo-100 text-indigo-900 font-medium"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <div className="font-semibold text-emerald-900 mb-1">Observed Facts</div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {result.analysis.observed_facts.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-indigo-900 mb-1">
                  Possible Root Causes (Hypotheses)
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {result.analysis.possible_root_causes.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-amber-900 mb-1">
                  Recommended Field Check & Limitations
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {result.analysis.recommended_inspection.map((r, i) => (
                    <li key={`rec-${i}`}>{r}</li>
                  ))}
                  {result.analysis.evidence_limitations.map((l, i) => (
                    <li key={`lim-${i}`} className="text-amber-800">
                      {l}
                    </li>
                  ))}
                </ul>
              </div>

              <details className="rounded-xl border border-slate-200 bg-slate-900 text-slate-100 p-3">
                <summary className="cursor-pointer font-semibold">Developer JSON ({result.model_used})</summary>
                <pre className="mt-2 overflow-x-auto text-[11px]">
                  {JSON.stringify(result.analysis, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
