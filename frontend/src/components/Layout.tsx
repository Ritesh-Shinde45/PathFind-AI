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
    heading: 'Understand Patterns',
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 text-slate-900">
      {/* Clean Mobile Top Bar */}
      <header className="lg:hidden pt-safe flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 sticky top-0 z-30">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm text-slate-900 leading-none">PathFind AI</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {aiMode === 'gemini' ? 'Gemini Vision Active' : 'Demo AI Mode'}
            </div>
          </div>
        </Link>

        <Link
          to="/login"
          className="px-3 py-1.5 rounded-full text-xs font-semibold border border-slate-200 bg-slate-50 text-slate-800 flex items-center gap-1.5"
        >
          {user ? (
            <>
              <User className="w-3.5 h-3.5 text-emerald-600" />
              <span className="max-w-[95px] truncate">{user.full_name.split(' ')[0]}</span>
            </>
          ) : (
            <>
              <LogIn className="w-3.5 h-3.5 text-indigo-600" />
              <span>Sign In</span>
            </>
          )}
        </Link>
      </header>

      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:sticky top-0 left-0 h-screen w-68 bg-slate-900 text-slate-100 flex-col shrink-0">
        <div className="p-5 border-b border-slate-800">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-400/30">
              <Compass className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="font-bold text-lg tracking-tight text-white">PathFind AI</h1>
              <p className="text-xs text-slate-400">Accessibility Intelligence</p>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.heading} className="space-y-1">
              <div className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.heading}
              </div>
              {group.items.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={to === '/'}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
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
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2.5 text-xs">
          <Link
            to="/login"
            className="w-full py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-between transition"
          >
            <span className="flex items-center gap-2 truncate">
              <User className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="truncate">{user ? user.email : 'Sign In / Sign Up (OTP)'}</span>
            </span>
          </Link>
          <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
            <span>AI Engine</span>
            <span className={aiMode === 'gemini' ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'}>
              {aiMode === 'gemini' ? geminiModel : 'Demo AI'}
            </span>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Compact Subtle Header Note on Desktop */}
        <div className="hidden lg:flex bg-white border-b border-slate-200 px-8 py-2.5 items-center justify-between text-xs text-slate-600">
          <span>
            Independent Hackathon Prototype • Sandbox Contact:{' '}
            <strong className="text-slate-800">riteshdadashinde472@gmail.com</strong>
          </span>
          <span
            className={`px-2.5 py-0.5 rounded-full font-semibold border ${
              aiMode === 'gemini'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {aiMode === 'gemini' ? `Gemini Vision Live (${geminiModel})` : 'Demo AI Mode'}
          </span>
        </div>

        <main className="flex-1 p-4 pb-24 lg:p-8 lg:pb-10 max-w-6xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Native-style Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden pb-safe fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16">
        {MOBILE_TABS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            onClick={() => setMoreOpen(false)}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                isActive ? 'text-emerald-600' : 'text-slate-500'
              }`
            }
          >
            <Icon className="w-5 h-5" />
            <span>{label}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
            moreOpen ? 'text-emerald-600' : 'text-slate-500'
          }`}
        >
          <LayoutGrid className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Mobile "More Features" Sheet */}
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-40 bg-slate-900/50 flex items-end" onClick={() => setMoreOpen(false)}>
          <div
            className="bg-white w-full rounded-t-3xl p-5 pb-safe space-y-4 max-h-[82vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">All Tools & Dashboards</h3>
              <button
                onClick={() => setMoreOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600"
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
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`
                  }
                >
                  <Icon className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{label}</span>
                </NavLink>
              ))}
              <NavLink
                to="/login"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-2.5 p-3 rounded-2xl border bg-indigo-50 border-indigo-200 text-indigo-900 text-xs font-semibold col-span-2"
              >
                <User className="w-4 h-4 shrink-0" />
                <span>{user ? `Account (${user.email})` : 'Sign In / Sign Up with Email OTP'}</span>
              </NavLink>
            </div>
            <p className="text-[11px] text-slate-500 text-center">
              Independent Hackathon Prototype • Contact: riteshdadashinde472@gmail.com
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
