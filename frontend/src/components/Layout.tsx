import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import {
  Activity,
  Camera,
  CheckCircle2,
  Compass,
  Flame,
  GitBranch,
  LayoutGrid,
  ListOrdered,
  LogIn,
  MapPin,
  PlusCircle,
  ShieldCheck,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ErrorBoundary } from './ErrorBoundary';

const NAV_GROUPS = [
  {
    heading: 'Explore & Report',
    items: [
      { to: '/', label: 'Accessibility Map', icon: MapPin },
      { to: '/report', label: 'Scan & Report Issue', icon: PlusCircle },
      { to: '/ai-analysis', label: 'AI Vision Inspector', icon: Camera },
    ],
  },
  {
    heading: 'Patterns & Impact',
    items: [
      { to: '/genealogy', label: 'Recurring Failures', icon: GitBranch },
      { to: '/hotspots', label: 'Hotspot Trends', icon: Flame },
      { to: '/debt', label: 'Accessibility Impact', icon: Activity },
    ],
  },
  {
    heading: 'Fix & Prevent',
    items: [
      { to: '/prioritization', label: 'Fix Priority Queue', icon: ListOrdered },
      { to: '/verification', label: 'Verify Repairs', icon: CheckCircle2 },
      { to: '/prevention', label: 'Prevention Advice', icon: Sparkles },
      { to: '/admin', label: 'Workspace & Data', icon: ShieldCheck },
    ],
  },
];

const MOBILE_TABS = [
  { to: '/', label: 'Map', icon: MapPin },
  { to: '/report', label: 'Report', icon: PlusCircle },
  { to: '/genealogy', label: 'Patterns', icon: GitBranch },
  { to: '/verification', label: 'Repairs', icon: CheckCircle2 },
];

export function Layout() {
  const { user } = useAuth();
  const [moreOpen, setMoreOpen] = useState(false);
  const [aiMode, setAiMode] = useState<'gemini' | 'demo_mode'>('demo_mode');
  const [geminiModel, setGeminiModel] = useState('gemini-3.1-flash-lite');

  useEffect(() => {
    api
      .getHealth()
      .then((h) => {
        setAiMode(h.ai_mode);
        setGeminiModel(h.gemini_model);
      })
      .catch(() => {
        /* safe defaults */
      });
  }, []);

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#eef2f6] text-slate-900">
      {/* Rich Midnight Navy Mobile Top Header */}
      <header className="lg:hidden pt-safe flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#0b1324] via-[#101e36] to-[#0f2b36] text-white border-b border-teal-500/25 sticky top-0 z-30 shadow-md">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 text-slate-950 flex items-center justify-center shadow">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-white leading-none tracking-tight">
              PathFind AI
            </div>
            <div className="text-[11px] text-teal-300 mt-1 flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  aiMode === 'gemini' ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
              />
              {aiMode === 'gemini' ? 'Gemini Vision Live' : 'Demo AI Mode'}
            </div>
          </div>
        </Link>

        <Link
          to="/login"
          className="px-3 py-1.5 rounded-full text-xs font-semibold border border-white/15 bg-white/10 hover:bg-white/15 text-white flex items-center gap-1.5"
        >
          {user ? (
            <>
              <User className="w-3.5 h-3.5 text-teal-300" />
              <span className="max-w-[95px] truncate">{user.full_name.split(' ')[0]}</span>
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5 text-teal-300" />
              <span>Sign In</span>
            </>
          )}
        </Link>
      </header>

      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:sticky top-0 left-0 h-screen w-72 bg-gradient-to-b from-[#0b1324] via-[#0f1a30] to-[#0d222c] text-slate-100 flex-col shrink-0 border-r border-slate-800">
        <div className="p-5 border-b border-white/10">
          <Link to="/" className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-teal-400 to-emerald-500 text-slate-950 shadow">
              <Compass className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight text-white">PathFind AI</h1>
              <p className="text-xs text-teal-300/90">Civic Accessibility Intelligence</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">
                {group.heading}
              </div>
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-gradient-to-r from-teal-500/25 to-emerald-500/15 text-teal-200 border border-teal-400/30 shadow-sm'
                        : 'text-slate-300 hover:bg-white/5 hover:text-white border border-transparent'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5 text-xs">
          <Link
            to="/login"
            className="w-full py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/10 text-white font-semibold flex items-center justify-between transition"
          >
            <span className="flex items-center gap-2 truncate">
              <User className="w-4 h-4 text-teal-300 shrink-0" />
              <span className="truncate">{user ? user.email : 'Sign In / Sign Up (OTP)'}</span>
            </span>
          </Link>
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
            <span>AI Engine</span>
            <span
              className={
                aiMode === 'gemini'
                  ? 'text-teal-300 font-semibold'
                  : 'text-amber-300 font-semibold'
              }
            >
              {aiMode === 'gemini' ? geminiModel : 'Demo AI'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Desktop Styled Top Header Bar */}
        <div className="hidden lg:flex bg-gradient-to-r from-[#0e192f] via-[#132544] to-[#12333f] text-slate-200 border-b border-teal-500/20 px-8 py-3 items-center justify-between text-xs shadow-sm">
          <span>
            Independent Hackathon Prototype • Sandbox Contact:{' '}
            <strong className="text-white">riteshdadashinde472@gmail.com</strong>
          </span>
          <span
            className={`px-3 py-1 rounded-full font-semibold border ${
              aiMode === 'gemini'
                ? 'bg-teal-500/20 text-teal-200 border-teal-400/30'
                : 'bg-amber-500/20 text-amber-200 border-amber-400/30'
            }`}
          >
            {aiMode === 'gemini' ? `Gemini Vision Live (${geminiModel})` : 'Demo AI Mode'}
          </span>
        </div>

        <main className="flex-1 p-4 pb-24 lg:p-8 lg:pb-10 max-w-6xl w-full mx-auto">
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      {/* Rich Dark Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden pb-safe fixed bottom-0 inset-x-0 z-30 bg-[#0b1324] border-t border-teal-500/25 grid grid-cols-5 h-16 shadow-[0_-4px_20px_rgba(11,19,36,0.25)]">
        {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors ${
                isActive ? 'text-teal-300' : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <div
                  className={`px-3 py-1 rounded-full transition ${
                    isActive ? 'bg-teal-500/20' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold ${
            moreOpen ? 'text-teal-300' : 'text-slate-400'
          }`}
        >
          <div className={`px-3 py-1 rounded-full ${moreOpen ? 'bg-teal-500/20' : ''}`}>
            <LayoutGrid className="w-4 h-4" />
          </div>
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More Features" Sheet */}
      {moreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs flex items-end"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="bg-[#0f1a30] text-white border-t border-teal-500/30 w-full rounded-t-3xl p-5 pb-safe space-y-4 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-white">All Tools & Dashboards</h3>
              <button
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-full bg-white/10 text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_GROUPS.flatMap((g) => g.items).map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMoreOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 p-3 rounded-2xl border text-xs font-semibold ${
                      isActive
                        ? 'bg-teal-500/20 border-teal-400/40 text-teal-200'
                        : 'bg-white/5 border-white/10 text-slate-200'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0 text-teal-300" />
                  <span>{label}</span>
                </NavLink>
              ))}
              <NavLink
                to="/login"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-2.5 p-3 rounded-2xl border bg-teal-500/15 border-teal-400/30 text-teal-200 text-xs font-semibold col-span-2"
              >
                <User className="w-4 h-4 shrink-0" />
                <span>{user ? `Account (${user.email})` : 'Sign In / Sign Up with Email OTP'}</span>
              </NavLink>
            </div>
            <p className="text-[11px] text-slate-400 text-center">
              Independent Hackathon Prototype • riteshdadashinde472@gmail.com
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
