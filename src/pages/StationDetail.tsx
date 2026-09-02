import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ComposedChart, Bar, Line, AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import {
  ArrowLeft, BrainCircuit, Loader2, CloudRain, Droplets, Activity,
  Thermometer, Gauge, Waves, MapPin, Timer,
} from 'lucide-react';
import { api } from '../lib/api';
import type { Station, Prediction, Reading } from '../lib/types';
import { fmtTime, fmtDT, timeAgo, RISK_COLORS } from '../lib/format';
import RiskGauge from '../components/RiskGauge';
import RiskBadge from '../components/RiskBadge';
import Sparkline from '../components/Sparkline';

const tooltipStyle = {
  background: '#0e1513',
  border: '1px solid #1d2a25',
  borderRadius: 12,
  fontFamily: 'IBM Plex Mono, monospace',
  fontSize: 11,
};
const tickStyle = { fill: '#5d7268', fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' };

export default function StationDetail() {
  const { id } = useParams<{ id: string }>();
  const [station, setStation] = useState<Station | null>(null);
  const [readings, setReadings] = useState<Reading[]>([]);
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [s, r, p] = await Promise.all([
        api<Station>(`/stations?id=${id}`),
        api<Reading[]>(`/readings?station_id=${id}&hours=72`),
        api<Prediction[]>(`/predictions?station_id=${id}`),
      ]);
      setStation(s);
      setReadings(r);
      setPredictions(p);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const runPrediction = async () => {
    setRunning(true);
    try {
      const out = await api<{ prediction: Prediction; alert: unknown }>('/predict', {
        method: 'POST',
        body: JSON.stringify({ station_id: Number(id) }),
      });
      const sc = Number(out.prediction.risk_score);
      setToast(`Inference complete \u2014 risk ${sc.toFixed(1)} (${out.prediction.risk_level.toUpperCase()})${out.alert ? ' \u00b7 new alert raised' : ''}`);
      await load();
      setTimeout(() => setToast(null), 6000);
    } catch (e) {
      setToast(`Inference failed: ${(e as Error).message}`);
      setTimeout(() => setToast(null), 6000);
    } finally {
      setRunning(false);
    }
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (error || !station) {
    return (
      <div className="panel mx-auto mt-16 max-w-md p-8 text-center">
        <h2 className="text-lg font-semibold">Station unavailable</h2>
        <p className="mt-1 text-sm text-mist">{error || 'Not found'}</p>
        <Link to="/stations" className="mt-4 inline-block text-sm text-emerald-300 hover:underline">\u2190 Back to stations</Link>
      </div>
    );
  }

  const latest = readings[readings.length - 1];
  const pred = predictions[0] || null;
  const chartData = readings.map((r) => ({
    t: r.recorded_at,
    rain: Number(r.rainfall_mm),
    moisture: Number(r.soil_moisture),
    pore: Number(r.pore_pressure),
    vib: Number(r.ground_vibration),
  }));
  const historyScores = [...predictions].reverse().map((p) => Number(p.risk_score));

  const tiles = latest
    ? [
        { icon: CloudRain, label: 'Rainfall (interval)', value: `${Number(latest.rainfall_mm).toFixed(1)} mm`, color: '#22d3ee' },
        { icon: Droplets, label: 'Soil moisture', value: `${Number(latest.soil_moisture).toFixed(1)} %`, color: '#34d399' },
        { icon: Gauge, label: 'Pore pressure', value: `${Number(latest.pore_pressure).toFixed(1)} kPa`, color: '#fb923c' },
        { icon: Activity, label: 'Ground vibration', value: `${Number(latest.ground_vibration).toFixed(2)} mm/s`, color: '#f87171' },
        { icon: Thermometer, label: 'Ground temp', value: `${Number(latest.temperature).toFixed(1)} \u00b0C`, color: '#facc15' },
        { icon: Waves, label: 'Humidity', value: `${Number(latest.humidity).toFixed(0)} %`, color: '#a78bfa' },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link to="/stations" className="mb-2 flex items-center gap-1 text-xs text-faint hover:text-mist">
            <ArrowLeft className="h-3.5 w-3.5" /> All stations
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{station.name}</h1>
            <span className="rounded-lg border border-line bg-abyss/60 px-2.5 py-1 font-mono text-[10px] tracking-widest text-cyan-300">{station.code}</span>
            <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: station.status === 'online' ? '#34d399' : '#facc15' }}>
              \u25cf {station.status}
            </span>
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-sm text-mist">
            <MapPin className="h-3.5 w-3.5" />
            {station.region} \u00b7 {Number(station.latitude).toFixed(3)}\u00b0N {Number(station.longitude).toFixed(3)}\u00b0E \u00b7 {Number(station.slope_angle)}\u00b0 slope \u00b7 {station.elevation_m} m \u00b7 {station.soil_type}
          </p>
        </div>
        <button
          onClick={runPrediction}
          disabled={running || readings.length === 0}
          className="flex items-center gap-2.5 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-semibold text-emerald-950 shadow-[0_0_20px_rgba(52,211,153,0.3)] hover:bg-emerald-300 disabled:opacity-50"
        >
          {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <BrainCircuit className="h-4 w-4" />}
          {running ? 'Running inference\u2026' : 'Run AI prediction'}
        </button>
      </div>

      {readings.length === 0 ? (
        <div className="panel p-10 text-center">
          <Timer className="mx-auto h-8 w-8 text-faint" />
          <h3 className="mt-3 font-semibold">No telemetry yet</h3>
          <p className="mt-1 text-sm text-mist">Trigger a sensor sweep from the Overview page, or push a reading via POST /api/readings.</p>
        </div>
      ) : (
        <>
          {/* Latest prediction + XAI */}
          {pred && (
            <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="panel p-6">
              <div className="flex flex-col gap-6 lg:flex-row">
                <div className="flex flex-col items-center justify-center border-line lg:w-56 lg:border-r lg:pr-6">
                  <RiskGauge score={Number(pred.risk_score)} level={pred.risk_level} size={168} />
                  <RiskBadge level={pred.risk_level} large />
                  <span className="mt-2 font-mono text-[10px] text-faint">{timeAgo(pred.created_at)} \u00b7 {pred.model_version}</span>
                </div>
                <div className="flex-1">
                  <h2 className="font-semibold">Model Assessment</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-mist">{pred.summary}</p>
                  <div className="mt-4 space-y-2">
                    <div className="font-mono text-[10px] uppercase tracking-widest text-faint">Feature attribution (log-odds share)</div>
                    {pred.factors.slice(0, 5).map((f) => {
                      const maxShare = pred.factors[0]?.share || 1;
                      return (
                        <div key={f.key} className="flex items-center gap-3">
                          <span className="w-28 truncate font-mono text-[10px] uppercase tracking-wider text-faint">{f.short || f.key}</span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${(f.share / maxShare) * 100}%` }}
                              transition={{ duration: 0.7, ease: 'easeOut' }}
                              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                            />
                          </div>
                          <span className="w-20 text-right font-mono text-[10px] text-mist">{f.value}{f.unit}</span>
                          <span className="w-12 text-right font-mono text-[10px] text-cyan-300">{f.share}%</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </motion.section>
          )}

          {/* Sensor tiles */}
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {tiles.map((t, i) => (
              <motion.div key={t.label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="panel p-4">
                <t.icon className="h-4 w-4" style={{ color: t.color }} />
                <div className="mt-2.5 font-mono text-sm font-semibold">{t.value}</div>
                <div className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-faint">{t.label}</div>
              </motion.div>
            ))}
          </section>

          {/* Charts */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="panel p-5">
              <h3 className="font-semibold">Rainfall intensity</h3>
              <p className="mb-3 text-xs text-faint">Per-interval precipitation \u00b7 trailing 72h</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 4, right: 0, left: -22, bottom: 0 }}>
                    <CartesianGrid stroke="#1d2a25" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="t" tickFormatter={fmtTime} tick={tickStyle} stroke="#1d2a25" minTickGap={40} />
                    <YAxis tick={tickStyle} stroke="#1d2a25" />
                    <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => fmtDT(String(l))} formatter={(v) => [`${v} mm`, 'Rain']} />
                    <Bar dataKey="rain" fill="#22d3ee" radius={[3, 3, 0, 0]} maxBarSize={18} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel p-5">
              <h3 className="font-semibold">Soil saturation & pore pressure</h3>
              <p className="mb-3 text-xs text-faint">Moisture (%) and piezometric head (kPa)</p>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={chartData} margin={{ top: 4, right: 0, left: -22, bottom: 0 }}>
                    <CartesianGrid stroke="#1d2a25" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="t" tickFormatter={fmtTime} tick={tickStyle} stroke="#1d2a25" minTickGap={40} />
                    <YAxis tick={tickStyle} stroke="#1d2a25" />
                    <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => fmtDT(String(l))} />
                    <Legend wrapperStyle={{ fontSize: 10, fontFamily: 'IBM Plex Mono' }} />
                    <Line type="monotone" dataKey="moisture" name="Moisture %" stroke="#34d399" strokeWidth={1.8} dot={false} />
                    <Line type="monotone" dataKey="pore" name="Pore kPa" stroke="#fb923c" strokeWidth={1.8} dot={false} />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel p-5">
              <h3 className="font-semibold">Ground vibration</h3>
              <p className="mb-3 text-xs text-faint">Peak particle velocity \u00b7 mm/s</p>
              <div className="h-44">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 0, left: -22, bottom: 0 }}>
                    <defs>
                      <linearGradient id="vibGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f87171" stopOpacity={0.4} />
                        <stop offset="100%" stopColor="#f87171" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="#1d2a25" strokeDasharray="3 4" vertical={false} />
                    <XAxis dataKey="t" tickFormatter={fmtTime} tick={tickStyle} stroke="#1d2a25" minTickGap={40} />
                    <YAxis tick={tickStyle} stroke="#1d2a25" />
                    <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => fmtDT(String(l))} formatter={(v) => [`${v} mm/s`, 'PGV']} />
                    <Area type="monotone" dataKey="vib" stroke="#f87171" strokeWidth={1.6} fill="url(#vibGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="panel">
              <div className="flex items-center justify-between border-b border-line px-5 py-4">
                <div>
                  <h3 className="font-semibold">Inference history</h3>
                  <p className="text-xs text-faint">Risk-score trajectory for this station</p>
                </div>
                <Sparkline values={historyScores} width={130} height={36} max={100} color={pred ? RISK_COLORS[pred.risk_level] : '#34d399'} />
              </div>
              <div className="max-h-44 divide-y divide-line overflow-y-auto">
                {predictions.slice(0, 14).map((p) => (
                  <div key={p.id} className="flex items-center gap-3 px-5 py-2.5">
                    <span className="w-24 font-mono text-[10px] text-faint">{fmtDT(p.created_at)}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                      <div className="h-full rounded-full" style={{ width: `${Number(p.risk_score)}%`, background: RISK_COLORS[p.risk_level] }} />
                    </div>
                    <span className="w-12 text-right font-mono text-xs" style={{ color: RISK_COLORS[p.risk_level] }}>{Number(p.risk_score).toFixed(1)}</span>
                    <RiskBadge level={p.risk_level} />
                  </div>
                ))}
              </div>
            </section>
          </div>
        </>
      )}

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
