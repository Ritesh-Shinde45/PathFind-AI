import { useState } from 'react';
import { Camera, FileUp, Loader2, ShieldAlert, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { ImageAnalysisResponse } from '../types';
import { DemoDataTag } from '../components/StatusBadge';

export function AIAnalysisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImageAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadSample = async (name: 'blocked' | 'cleared') => {
    const url =
      name === 'blocked'
        ? '/demo-samples/blocked_wheelchair_ramp.png'
        : '/demo-samples/cleared_wheelchair_ramp.png';
    const res = await fetch(url);
    const blob = await res.blob();
    const fname = name === 'blocked' ? 'blocked_wheelchair_ramp.png' : 'cleared_wheelchair_ramp.png';
    setFile(new File([blob], fname, { type: 'image/png' }));
    setPreview(URL.createObjectURL(blob));
    setHint(
      name === 'blocked'
        ? 'Blocked wheelchair ramp at Civil Court Gate B'
        : 'After bollards and clearance at Civil Court Gate B'
    );
  };

  const runAnalysis = async () => {
    if (!file) {
      setError('Select or load a sample image first.');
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
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-2xl font-bold text-slate-900">AI Image Analysis Studio</h2>
          <DemoDataTag />
        </div>
        <p className="text-sm text-slate-600 mt-1">
          Evidence-based Google Gemini Vision inspection separating directly observable facts from
          root-cause hypotheses and explicit evidence limitations.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            <label className="px-3.5 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold cursor-pointer flex items-center gap-1.5">
              <FileUp className="w-4 h-4" />
              Upload Photo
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
            <button
              onClick={() => loadSample('blocked')}
              className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold"
            >
              Sample: Blocked Ramp
            </button>
            <button
              onClick={() => loadSample('cleared')}
              className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
            >
              Sample: Cleared + Bollards
            </button>
          </div>

          {preview ? (
            <img
              src={preview}
              alt="Selected infrastructure"
              className="w-full h-60 object-cover rounded-xl border border-slate-200"
            />
          ) : (
            <div className="h-60 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-sm gap-2">
              <Camera className="w-8 h-8" />
              Upload or select a sample image to inspect
            </div>
          )}

          <input
            type="text"
            placeholder="Optional context (e.g. 'tactile paving gap near Civil Court crossing')"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />

          <button
            onClick={runAnalysis}
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            {loading ? 'Running Vision Analysis...' : 'Run Structured Analysis'}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <h3 className="font-bold text-slate-900">Structured JSON & Evidence Reasoning</h3>
          {!result ? (
            <p className="text-sm text-slate-500">
              Run an analysis to inspect observed facts, affected mobility groups, hypotheses, and
              limitations.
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
                  <div className="text-slate-500">Defect Category</div>
                  <div className="font-bold text-sm text-slate-900">
                    {result.analysis.defect_category}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Severity / Confidence</div>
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
                <div className="font-semibold text-emerald-900 mb-1">
                  1. Directly Observed Facts (Image Evidence)
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {result.analysis.observed_facts.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-indigo-900 mb-1">
                  2. Possible Root Causes (Hypotheses Requiring Field Check)
                </div>
                <ul className="list-disc pl-4 space-y-1 text-slate-700">
                  {result.analysis.possible_root_causes.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>

              <div>
                <div className="font-semibold text-amber-900 mb-1">
                  3. Recommended Inspection & Evidence Limitations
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
                <summary className="cursor-pointer font-semibold">Raw Structured JSON</summary>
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
