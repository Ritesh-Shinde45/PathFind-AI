import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Eye,
  Lightbulb,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import type { ImageAnalysisResponse } from '../types';

const SEVERITY_BADGE: Record<string, string> = {
  critical: 'bg-rose-500 text-white',
  high: 'bg-amber-500 text-slate-950',
  medium: 'bg-yellow-400 text-slate-950',
  low: 'bg-emerald-500 text-white',
};

export function GeminiAnalysisCard({ result }: { result: ImageAnalysisResponse }) {
  const [showJson, setShowJson] = useState(false);
  const { analysis } = result;
  const confPct = Math.round(analysis.confidence * 100);
  const sevStyle = SEVERITY_BADGE[analysis.severity.toLowerCase()] || SEVERITY_BADGE.medium;

  return (
    <div className="rounded-3xl border border-slate-200 bg-white shadow-md overflow-hidden">
      {/* Dark Executive Header */}
      <div className="bg-gradient-to-r from-[#0b1324] via-[#10213d] to-[#0f2f38] text-white p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-500/20 border border-teal-400/30 text-teal-200 text-[11px] font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            {result.ai_mode === 'gemini'
              ? `Gemini Vision (${result.model_used})`
              : 'Demo AI Mode (Fallback)'}
          </div>
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${sevStyle}`}>
              {analysis.severity}
            </span>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-white/10 text-slate-200 capitalize">
              {analysis.temporary_or_permanent}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-slate-400">
              Detected Accessibility Issue
            </div>
            <h4 className="text-lg sm:text-xl font-bold text-white capitalize mt-0.5">
              {analysis.defect_category.replace(/_/g, ' ')}
            </h4>
          </div>

          <div className="sm:text-right min-w-[140px]">
            <div className="text-[11px] text-slate-300 mb-1">
              AI Confidence: <strong className="text-teal-300">{confPct}%</strong>
            </div>
            <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-400 to-emerald-400"
                style={{ width: `${confPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Body Content */}
      <div className="p-5 space-y-4">
        {result.demo_mode_notice && (
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-medium flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{result.demo_mode_notice}</span>
          </div>
        )}

        {/* Affected Mobility Groups */}
        <div className="space-y-1.5">
          <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-teal-600" />
            Affected Pedestrian Groups
          </div>
          <div className="flex flex-wrap gap-2">
            {analysis.affected_mobility_groups.map((grp) => (
              <span
                key={grp}
                className="px-3 py-1 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 text-xs font-semibold"
              >
                {grp}
              </span>
            ))}
          </div>
        </div>

        {/* 2-Column Visual Breakdown: Facts vs Hypotheses */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2">
            <div className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-emerald-600" />
              Observed Visual Facts
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700">
              {analysis.observed_facts.map((fact, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{fact}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
              <Lightbulb className="w-4 h-4 text-indigo-600" />
              Possible Root Causes (Hypotheses)
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {analysis.possible_root_causes.map((cause, idx) => (
                <li key={idx}>{cause}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Recommended Field Inspection & Limitations */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 text-xs">
          {analysis.recommended_inspection.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                <ClipboardCheck className="w-4 h-4 text-slate-700" />
                Recommended Field Check
              </div>
              <ul className="list-disc pl-4 space-y-1 text-slate-600">
                {analysis.recommended_inspection.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {analysis.evidence_limitations.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5">
              <div className="font-bold text-amber-950 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Photo & Evidence Limitations
              </div>
              <ul className="list-disc pl-4 space-y-1 text-amber-900">
                {analysis.evidence_limitations.map((lim, idx) => (
                  <li key={idx}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Optional Raw JSON Toggle */}
        <div>
          <button
            type="button"
            onClick={() => setShowJson(!showJson)}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 flex items-center gap-1"
          >
            {showJson ? 'Hide Developer JSON' : 'Inspect Developer JSON'}
            {showJson ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {showJson && (
            <pre className="mt-2 p-3 rounded-2xl bg-slate-950 text-teal-200 text-[11px] overflow-x-auto">
              {JSON.stringify(analysis, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
