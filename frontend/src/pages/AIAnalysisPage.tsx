import { useState } from 'react';
import { Camera, FileUp, Loader2, Sparkles } from 'lucide-react';
import { api } from '../api/client';
import type { ImageAnalysisResponse } from '../types';
import {
  captureNativePhoto,
  isNativeAndroid,
  prepareImageFile,
} from '../utils/imageCompress';
import { GeminiAnalysisCard } from '../components/GeminiAnalysisCard';

export function AIAnalysisPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ImageAnalysisResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handlePickedFile = async (raw: File | undefined) => {
    if (!raw) return;
    setPreparing(true);
    setError(null);
    try {
      const prep = await prepareImageFile(raw);
      setFile(prep.file);
      setPreview(prep.previewUrl);
      setResult(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to prepare photo');
    } finally {
      setPreparing(false);
    }
  };

  const handleNative = async (mode: 'camera' | 'gallery') => {
    setPreparing(true);
    setError(null);
    try {
      const prep = await captureNativePhoto(mode);
      setFile(prep.file);
      setPreview(prep.previewUrl);
      setResult(null);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Camera capture cancelled';
      if (!msg.toLowerCase().includes('cancel')) setError(msg);
    } finally {
      setPreparing(false);
    }
  };

  const runAnalysis = async () => {
    if (!file) {
      setError('Take or upload a photograph first.');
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
      <div className="bg-gradient-to-r from-[#0f1a30] to-[#12333f] text-white rounded-3xl p-5 shadow-sm border border-teal-500/20">
        <h2 className="text-xl sm:text-2xl font-bold">AI Vision Inspector</h2>
        <p className="text-xs sm:text-sm text-slate-300 mt-1">
          Inspect any street photo with Google Gemini Vision. Clearly separates observed facts from
          possible root causes and photo limitations.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
          {error}
        </div>
      )}

      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-5 space-y-4">
        {isNativeAndroid() ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={preparing}
              onClick={() => handleNative('camera')}
              className="py-3 px-3 rounded-2xl border border-teal-300 bg-teal-50 hover:bg-teal-100 text-teal-950 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <Camera className="w-4 h-4 text-teal-700" />
              Take Photo
            </button>
            <button
              type="button"
              disabled={preparing}
              onClick={() => handleNative('gallery')}
              className="py-3 px-3 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <FileUp className="w-4 h-4" />
              Gallery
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
                  handlePickedFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
            <label className="py-3 px-3 rounded-2xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2">
              <FileUp className="w-4 h-4" />
              Upload Image
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handlePickedFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
        )}

        {preview ? (
          <img
            src={preview}
            alt="Selected infrastructure"
            className="w-full h-64 object-cover rounded-2xl border border-slate-200"
          />
        ) : (
          <div className="h-48 rounded-2xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-slate-400 text-xs gap-2">
            <Camera className="w-8 h-8" />
            Take or upload a street photo to inspect with Gemini Vision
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
          disabled={loading || preparing || !file}
          className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0b1324] to-[#0f3443] hover:opacity-95 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-teal-300" />}
          {loading ? 'Analyzing...' : 'Inspect Image with Gemini Vision'}
        </button>
      </div>

      {result && <GeminiAnalysisCard result={result} />}
    </div>
  );
}
