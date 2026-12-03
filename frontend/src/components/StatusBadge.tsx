import type { EvidenceSource } from '../types';

const SOURCE_STYLES: Record<EvidenceSource, { label: string; cls: string }> = {
  field_verified: {
    label: 'Field Verified',
    cls: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  },
  citizen_reported: {
    label: 'Citizen Reported',
    cls: 'bg-sky-100 text-sky-800 border-sky-300',
  },
  ai_predicted: {
    label: 'AI Predicted',
    cls: 'bg-violet-100 text-violet-800 border-violet-300',
  },
  unknown: {
    label: 'Unknown (Not Accessible)',
    cls: 'bg-slate-200 text-slate-800 border-slate-400',
  },
};

export function EvidenceBadge({ source }: { source: string }) {
  const key = (source in SOURCE_STYLES ? source : 'unknown') as EvidenceSource;
  const cfg = SOURCE_STYLES[key];
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full border ${cfg.cls}`}
    >
      {cfg.label}
    </span>
  );
}

const SEVERITY_STYLES: Record<string, string> = {
  critical: 'bg-rose-100 text-rose-800 border-rose-300',
  high: 'bg-amber-100 text-amber-800 border-amber-300',
  medium: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  low: 'bg-slate-100 text-slate-700 border-slate-300',
};

export function SeverityBadge({ severity }: { severity: string }) {
  const cls = SEVERITY_STYLES[severity.toLowerCase()] || SEVERITY_STYLES.medium;
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold uppercase tracking-wide rounded border ${cls}`}
    >
      {severity}
    </span>
  );
}

export function DemoDataTag({ label = 'DEMO DATA' }: { label?: string }) {
  return (
    <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded bg-amber-100 text-amber-900 border border-amber-300">
      {label}
    </span>
  );
}
