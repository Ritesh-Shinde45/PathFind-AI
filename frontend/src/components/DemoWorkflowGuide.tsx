import { Link } from 'react-router-dom';
import { X, ArrowRight } from 'lucide-react';

const STEPS = [
  { step: 1, title: 'Open Public Accessibility Map', to: '/' },
  { step: 2, title: 'Upload photo of blocked wheelchair ramp', to: '/report' },
  { step: 3, title: 'Gemini Vision / Demo Mode returns structured facts & limitations', to: '/ai-analysis' },
  { step: 4, title: 'Submit structured defect report', to: '/report' },
  { step: 5, title: 'View new report on Civil Court Metro map', to: '/' },
  { step: 6, title: 'System links related historical reports', to: '/genealogy' },
  { step: 7, title: 'Failure genealogy highlights chronic recurrence', to: '/genealogy' },
  { step: 8, title: 'Inspect & validate possible root-cause hypotheses', to: '/genealogy' },
  { step: 9, title: 'Scoring engine ranks repair priority & Debt Index', to: '/prioritization' },
  { step: 10, title: 'Inspector logs repair intervention', to: '/verification' },
  { step: 11, title: 'Upload after-repair verification photo', to: '/verification' },
  { step: 12, title: 'Compare before-and-after evidence (never auto-verified)', to: '/verification' },
  { step: 13, title: 'Record human verification outcome', to: '/verification' },
  { step: 14, title: 'Review Preventive Design Intelligence recommendations', to: '/prevention' },
];

export function DemoWorkflowGuide({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl border border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="font-bold text-lg text-slate-900">
              PathFind AI — 14-Step End-to-End Hackathon Demo
            </h2>
            <p className="text-xs text-slate-500">
              All steps execute against live FastAPI endpoints and persistent database state.
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
            aria-label="Close guide"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto space-y-2">
          {STEPS.map((s) => (
            <Link
              key={s.step}
              to={s.to}
              onClick={onClose}
              className="flex items-center justify-between p-3 rounded-xl border border-slate-200 hover:border-emerald-400 hover:bg-emerald-50/40 transition"
            >
              <div className="flex items-center gap-3">
                <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {s.step}
                </span>
                <span className="text-sm font-medium text-slate-800">{s.title}</span>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
