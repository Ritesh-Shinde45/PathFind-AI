import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  Camera,
  CheckCircle2,
  Compass,
  Flame,
  GitBranch,
  ListOrdered,
  MapPin,
  Menu,
  PlayCircle,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { DemoWorkflowGuide } from './DemoWorkflowGuide';

const NAV_ITEMS = [
  { to: '/', label: '1. Public Accessibility Map', icon: MapPin },
  { to: '/report', label: '2. Citizen Defect Reporting', icon: AlertTriangle },
  { to: '/ai-analysis', label: '3. AI Image Analysis', icon: Camera },
  { to: '/hotspots', label: '4. Infrastructure Hotspots', icon: Flame },
  { to: '/genealogy', label: '5. Failure Genealogy', icon: GitBranch },
  { to: '/prioritization', label: '6. Repair Prioritization', icon: ListOrdered },
  { to: '/verification', label: '7. Repair Verification', icon: CheckCircle2 },
  { to: '/debt', label: '8. Accessibility Debt Index', icon: Activity },
  { to: '/prevention', label: '9. Preventive Intelligence', icon: Sparkles },
  { to: '/admin', label: '10. Inspector / Admin', icon: ShieldCheck },
];

export function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [aiMode, setAiMode] = useState<'gemini' | 'demo_mode'>('demo_mode');
  const [geminiModel, setGeminiModel] = useState('gemini-2.5-flash');
  const [dbBackend, setDbBackend] = useState('sqlite_demo_fallback');

  useEffect(() => {
    api
      .getHealth()
      .then((h) => {
        setAiMode(h.ai_mode);
        setGeminiModel(h.gemini_model);
        setDbBackend(h.database_backend);
      })
      .catch(() => {
        /* keep safe defaults */
      });
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Mobile Header */}
      <header className="lg:hidden flex items-center justify-between px-4 py-3 bg-slate-900 text-white sticky top-0 z-30 shadow">
        <div className="flex items-center gap-2">
          <Compass className="w-6 h-6 text-emerald-400" />
          <div>
            <div className="font-bold text-sm leading-tight">PathFind AI</div>
            <div className="text-[11px] text-slate-300">Pune Metro Accessibility</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setGuideOpen(true)}
            className="px-2.5 py-1.5 rounded bg-emerald-600 text-xs font-semibold flex items-center gap-1"
          >
            <PlayCircle className="w-3.5 h-3.5" /> Demo
          </button>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label="Toggle navigation"
            className="p-2 rounded hover:bg-slate-800"
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 fixed lg:sticky top-0 left-0 z-40 h-screen w-72 bg-slate-900 text-slate-100 flex flex-col transition-transform duration-200 shrink-0`}
      >
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/20 border border-emerald-400/30">
              <Compass className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight text-white">PathFind AI</h1>
              <p className="text-xs text-slate-400">Pune Metro Civic Intelligence</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-300 leading-relaxed">
            Helping cities become accessible, not just helping people navigate them.
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5 text-xs">
          <button
            onClick={() => setGuideOpen(true)}
            className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-2 transition"
          >
            <PlayCircle className="w-4 h-4" />
            14-Step Demo Guide
          </button>
          <div className="rounded-lg bg-slate-800/80 p-2.5 space-y-1 text-[11px] text-slate-300">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">AI Engine:</span>
              <span
                className={`font-semibold ${
                  aiMode === 'gemini' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {aiMode === 'gemini' ? `Gemini (${geminiModel})` : 'DEMO MODE (Mock AI)'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">DB:</span>
              <span className="font-mono text-slate-200">{dbBackend}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Transparency Banner */}
        <div className="bg-amber-50 border-b border-amber-200 px-4 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <strong>HACKATHON CONCEPT DEMO:</strong> Illustrative sandbox around{' '}
              <strong>Civil Court Metro Station, Pune</strong>. Not affiliated with or connected to
              any civic/transit authority; simulated reports route only to{' '}
              <strong>riteshdadashinde472@gmail.com</strong>.{' '}
              <em>Unknown status never implies accessible.</em>
            </span>
          </div>
          <span
            className={`px-2.5 py-0.5 rounded-full font-semibold border ${
              aiMode === 'gemini'
                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                : 'bg-amber-200 text-amber-950 border-amber-400'
            }`}
          >
            {aiMode === 'gemini' ? 'Gemini API Live' : 'AI: DEMO MODE (No API Key)'}
          </span>
        </div>

        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {guideOpen && <DemoWorkflowGuide onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
