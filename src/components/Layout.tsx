import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { LayoutDashboard, RadioTower, BellRing, BrainCircuit, Mountain, Radar } from 'lucide-react';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/stations', label: 'Stations', icon: RadioTower },
  { to: '/alerts', label: 'Alerts', icon: BellRing },
  { to: '/model', label: 'AI Model', icon: BrainCircuit },
];

const TITLES: Record<string, string> = {
  '/': 'Network Overview',
  '/stations': 'Monitoring Stations',
  '/alerts': 'Alert Operations',
  '/model': 'Model Intelligence',
};

export default function Layout() {
  const { pathname } = useLocation();
  const title = TITLES[pathname] || (pathname.startsWith('/stations/') ? 'Station Detail' : 'TerraSense');

  return (
    <div className="min-h-screen bg-abyss font-display">
      {/* Sidebar (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-line bg-[#0a100e] md:flex">
        <div className="flex items-center gap-3 border-b border-line px-5 py-5">
          <span className="relative rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-2.5 text-emerald-300">
            <Mountain className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          </span>
          <div>
            <div className="text-[15px] font-semibold tracking-tight">TerraSense</div>
            <div className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-faint">Landslide Intelligence</div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all ${
                  isActive
                    ? 'border border-emerald-400/25 bg-emerald-400/10 text-emerald-200'
                    : 'border border-transparent text-mist hover:bg-white/[0.04] hover:text-white'
                }`
              }
            >
              <n.icon className="h-4 w-4" />
              {n.label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-line p-4">
          <div className="rounded-xl border border-line bg-abyss/70 p-3.5">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-faint">
              <Radar className="h-3.5 w-3.5 text-emerald-400" />
              Inference Engine
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="font-mono text-xs text-emerald-300">v2.3.1</span>
              <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-emerald-400">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Online
              </span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-line">
              <div className="h-full w-[94%] rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400" />
            </div>
            <div className="mt-1.5 font-mono text-[9.5px] text-faint">CALIBRATION 94.2% ACC</div>
          </div>
        </div>
      </aside>

      {/* Mobile header */}
      <div className="sticky top-0 z-40 border-b border-line bg-abyss/90 backdrop-blur md:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-2 text-emerald-300">
              <Mountain className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold">TerraSense</span>
          </div>
          <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase text-emerald-400">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Online
          </span>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs ${
                  isActive ? 'bg-emerald-400/10 text-emerald-200' : 'text-mist'
                }`
              }
            >
              <n.icon className="h-3.5 w-3.5" />
              {n.label}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Main */}
      <div className="bg-grid-lines min-h-screen md:pl-60">
        <header className="sticky top-0 z-30 hidden border-b border-line bg-abyss/85 backdrop-blur md:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-3.5">
            <div className="font-mono text-[11px] uppercase tracking-[0.25em] text-faint">
              TerraSense / <span className="text-mist">{title}</span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-widest text-faint">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Telemetry link active
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
