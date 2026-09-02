import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import {
  CloudRain, RadioTower, BellRing, Gauge, Zap, ChevronRight, Loader2,
  OctagonAlert, TriangleAlert, ShieldCheck, Droplets, Activity,
} from 'lucide-react';
import { api } from '../lib/api';
import type { DashboardData } from '../lib/types';
import { fmtTime, timeAgo, RISK_COLORS, factor } from '../lib/format';
import RiskGauge from '../components/RiskGauge';
import RiskBadge from '../components/RiskBadge';
import StatCard from '../components/StatCard';

export default function Overview() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const d = await api<DashboardData>('/dashboard');
      setData(d);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const simulate = async () => {
    setSimulating(true);
    try {
      const r = await api<{ readingsCreated: number; alertsCreated: number; processed: number }>('/simulate', { method: 'POST', body: '{}' });
      setToast(`Sensor sweep complete \u2014 ${r.readingsCreated} readings ingested from ${r.processed} stations, ${r.alertsCreated} new alert${r.alertsCreated === 1 ? '' : 's'} raised.`);
      await load();
      setTimeout(() => setToast(null), 6000);
    } catch (e) {
      setToast(`Simulation failed: ${(e as Error).message}`);
      setTimeout(() => setToast(null), 6000);
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-faint">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
        <span className="font-mono text-xs uppercase tracking-widest">Linking telemetry network\u2026</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="panel mx-auto mt-16 max-w-md p-8 text-center">
        <OctagonAlert className="mx-auto h-8 w-8 text-red-400" />
        <h2 className="mt-3 text-lg font-semibold">Network unreachable</h2>
        <p className="mt-1 text-sm text-mist">{error}</p>
        <button onClick={load} className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/10 px-5 py-2 text-sm text-emerald-200 hover:bg-emerald-400/20">
          Retry
        </button>
      </div>
    );
  }

  const { stats } = data;

  return (
    <div className="space-y-6">
      {/* Hero */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative overflow-hidden rounded-2xl border border-line"
      >
        <img src="/images/ridge-hero.png" alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        <div className="absolute inset-0 bg-gradient-to-r from-abyss via-abyss/80 to-abyss/30" />
        <div className="relative flex flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="font-mono text-[10px] uppercase tracking-[0.3em] text-emerald-400">Terrain Intelligence Network \u00b7 Live</div>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Landslide Early-Warning Console</h1>
            <p className="mt-2 text-sm leading-relaxed text-mist">
              {stats.online} IoT station{stats.online === 1 ? '' : 's'} streaming rainfall, pore-pressure and geophone telemetry into the
              TerraSense classifier. Every ingestion triggers a fresh inference pass and automated alerting.
            </p>
          </div>
          <div className="flex flex-col items-start gap-2">
            <button
              onClick={simulate}
              disabled={simulating}
              className="group flex items-center gap-2.5 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-emerald-950 shadow-[0_0_24px_rgba(52,211,153,0.35)] transition-all hover:bg-emerald-300 disabled:opacity-60"
            >
              {simulating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4 transition-transform group-hover:scale-110" />}
              {simulating ? 'Streaming telemetry\u2026' : 'Simulate live sensor sweep'}
            </button>
            <span className="font-mono text-[10px] text-faint">ingest \u2192 feature engine \u2192 classifier \u2192 alerting</span>
          </div>
        </div>
      </motion.section>

      {/* Stats */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={RadioTower} label="Stations Online" value={`${stats.online}/${stats.total}`} sub={stats.offline ? `${stats.offline} offline / maintenance` : 'Full network coverage'} accent="#34d399" delay={0} />
        <StatCard icon={BellRing} label="Active Alerts" value={String(stats.activeAlerts)} sub={`${stats.criticalAlerts} critical severity`} accent={stats.criticalAlerts ? '#f87171' : '#fb923c'} delay={0.08} />
        <StatCard icon={OctagonAlert} label="Highest Risk Site" value={stats.maxRiskStation ? stats.maxRisk.toFixed(1) : '\u2014'} sub={stats.maxRiskStation || 'No predictions yet'} accent="#f87171" delay={0.16} />
        <StatCard icon={Gauge} label="Network Avg Risk" value={stats.avgRisk.toFixed(1)} sub={`${stats.readings24h} readings in 24h`} accent="#22d3ee" delay={0.24} />
      </section>

      {/* Main grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Station risk board */}
        <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="panel lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <div>
              <h2 className="font-semibold">Station Risk Board</h2>
              <p className="text-xs text-faint">Latest inference per station, ranked by failure probability</p>
            </div>
            <Link to="/stations" className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-emerald-300 hover:text-emerald-200">
              Manage <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="divide-y divide-line">
            {data.stations.map((s, i) => {
              const p = s.prediction;
              const score = p ? Number(p.risk_score) : null;
              const rain = factor(p, 'rain_24h');
              const moist = factor(p, 'soil_moisture');
              const pore = factor(p, 'pore_pressure');
              const top = p?.factors?.[0];
              return (
                <motion.div key={s.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.06 }}>
                  <Link to={`/stations/${s.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-white/[0.03]">
                    <span className="w-6 font-mono text-xs text-faint">{String(i + 1).padStart(2, '0')}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium">{s.name}</span>
                        <span className="font-mono text-[10px] text-faint">{s.code}</span>
                        {s.status !== 'online' && (
                          <span className="rounded-full border border-yellow-400/40 bg-yellow-400/10 px-2 py-px font-mono text-[9px] uppercase text-yellow-300">{s.status}</span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-faint">{s.region}</div>
                      {top && (
                        <div className="mt-2 flex items-center gap-2">
                          <span className="font-mono text-[9.5px] uppercase tracking-wider text-faint">Top driver</span>
                          <span className="font-mono text-[10px] text-cyan-300">{top.short || top.key}</span>
                          <div className="h-1 w-24 overflow-hidden rounded-full bg-line">
                            <div className="h-full rounded-full bg-cyan-400/70" style={{ width: `${Math.min(100, top.share)}%` }} />
                          </div>
                          <span className="font-mono text-[10px] text-faint">{top.share}%</span>
                        </div>
                      )}
                    </div>
                    <div className="hidden grid-cols-3 gap-4 font-mono text-center sm:grid">
                      <div>
                        <div className="flex items-center justify-center gap-1 text-[9px] uppercase text-faint"><CloudRain className="h-3 w-3" />rain</div>
                        <div className="text-xs text-mist">{rain ? `${rain.value}mm` : '\u2014'}</div>
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-1 text-[9px] uppercase text-faint"><Droplets className="h-3 w-3" />vwc</div>
                        <div className="text-xs text-mist">{moist ? `${moist.value}%` : '\u2014'}</div>
                      </div>
                      <div>
                        <div className="flex items-center justify-center gap-1 text-[9px] uppercase text-faint"><Activity className="h-3 w-3" />pwp</div>
                        <div className="text-xs text-mist">{pore ? `${pore.value}kPa` : '\u2014'}</div>
                      </div>
                    </div>
                    <div className="flex w-24 flex-col items-center">
                      {p && score !== null ? (
                        <>
                          <span className="font-mono text-xl font-semibold" style={{ color: RISK_COLORS[p.risk_level] }}>{score.toFixed(1)}</span>
                          <RiskBadge level={p.risk_level} />
                        </>
                      ) : (
                        <span className="font-mono text-[10px] uppercase text-faint">No inference</span>
                      )}
                    </div>
                    <ChevronRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-1 group-hover:text-mist" />
                  </Link>
                </motion.div>
              );
            })}
            {data.stations.length === 0 && (
              <div className="flex flex-col items-center gap-2 px-5 py-12 text-center">
                <ShieldCheck className="h-7 w-7 text-faint" />
                <p className="text-sm text-mist">No stations registered yet.</p>
                <Link to="/stations" className="text-sm text-emerald-300 hover:underline">Add your first station</Link>
              </div>
            )}
          </div>
        </motion.section>

        {/* Right column */}
        <div className="space-y-6">
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="panel p-5">
            <div className="mb-3">
              <h2 className="font-semibold">Network Rainfall</h2>
              <p className="text-xs text-faint">Aggregate across stations \u00b7 trailing 24h</p>
            </div>
            <div className="h-44">
              {data.rainfallSeries.length ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.rainfallSeries} margin={{ top: 4, right: 0, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="rainGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.45} />
                        <stop offset="100%" stopColor="#22d3ee" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1d2a25" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="t" tickFormatter={fmtTime} tick={{ fill: '#5d7268', fontSize: 10, fontFamily: 'IBM Plex Mono' }} stroke="#1d2a25" />
                    <YAxis tick={{ fill: '#5d7268', fontSize: 10, fontFamily: 'IBM Plex Mono' }} stroke="#1d2a25" />
                    <Tooltip
                      contentStyle={{ background: '#0e1513', border: '1px solid #1d2a25', borderRadius: 12, fontFamily: 'IBM Plex Mono', fontSize: 11 }}
                      labelFormatter={(l) => fmtTime(String(l))}
                      formatter={(v) => [`${v} mm`, 'Rainfall']}
                    />
                    <Area type="monotone" dataKey="rain" stroke="#22d3ee" strokeWidth={1.8} fill="url(#rainGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center font-mono text-xs text-faint">No rainfall data in window</div>
              )}
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.38 }} className="panel">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-semibold">Alert Feed</h2>
              <Link to="/alerts" className="flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-emerald-300 hover:text-emerald-200">
                Ops <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="max-h-[380px] space-y-1.5 overflow-y-auto p-3">
              {data.alerts.map((a) => {
                const color = a.severity === 'critical' ? '#f87171' : '#fb923c';
                const Icon = a.severity === 'critical' ? OctagonAlert : TriangleAlert;
                return (
                  <div key={a.id} className="rounded-xl border border-line bg-abyss/50 p-3" style={{ borderLeft: `3px solid ${color}` }}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider" style={{ color }}>
                        <Icon className="h-3.5 w-3.5" /> {a.severity}
                      </span>
                      <span className="font-mono text-[10px] text-faint">{timeAgo(a.created_at)}</span>
                    </div>
                    <div className="mt-1 text-sm font-medium">{a.station_name}</div>
                    <div className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-mist">{a.message}</div>
                    <div className="mt-1.5 font-mono text-[9.5px] uppercase tracking-wider" style={{ color: a.status === 'active' ? '#f87171' : a.status === 'acknowledged' ? '#facc15' : '#34d399' }}>
                      \u25cf {a.status}
                    </div>
                  </div>
                );
              })}
              {data.alerts.length === 0 && (
                <div className="flex flex-col items-center gap-2 py-10 text-center">
                  <ShieldCheck className="h-6 w-6 text-emerald-400" />
                  <p className="text-sm text-mist">All quiet. No alerts raised.</p>
                </div>
              )}
            </div>
          </motion.section>
        </div>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-emerald-400/30 bg-panel px-4 py-3 text-sm text-emerald-100 shadow-2xl"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
