import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { OctagonAlert, TriangleAlert, CheckCheck, Trash2, Loader2, ShieldCheck, ChevronRight } from 'lucide-react';
import { api } from '../lib/api';
import type { AlertRow } from '../lib/types';
import { timeAgo, SEVERITY_COLORS } from '../lib/format';

const TABS = ['all', 'active', 'acknowledged', 'resolved'] as const;

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>('all');
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      setAlerts(await api<AlertRow[]>('/alerts'));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const setStatus = async (id: number, status: string) => {
    setBusy(id);
    try {
      await api('/alerts', { method: 'PUT', body: JSON.stringify({ id, status }) });
      await load();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm('Delete this alert record?')) return;
    setBusy(id);
    try {
      await api('/alerts', { method: 'DELETE', body: JSON.stringify({ id }) });
      await load();
    } catch (e) {
      alert((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const filtered = tab === 'all' ? alerts : alerts.filter((a) => a.status === tab);
  const counts = {
    all: alerts.length,
    active: alerts.filter((a) => a.status === 'active').length,
    acknowledged: alerts.filter((a) => a.status === 'acknowledged').length,
    resolved: alerts.filter((a) => a.status === 'resolved').length,
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Alert Operations</h1>
          <p className="mt-1 text-sm text-mist">Automated advisories raised by the inference engine at HIGH (\u226555) and CRITICAL (\u226580) risk.</p>
        </div>
        <button onClick={load} className="rounded-xl border border-line px-4 py-2 text-xs text-mist hover:border-emerald-400/40 hover:text-emerald-300">
          Refresh
        </button>
      </div>

      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-full border px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider transition-colors ${
              tab === t ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200' : 'border-line text-faint hover:text-mist'
            }`}
          >
            {t} \u00b7 {counts[t]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex h-72 items-center justify-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
        </div>
      ) : error ? (
        <div className="panel border-red-400/30 p-4 text-sm text-red-300">
          {error} <button onClick={load} className="ml-2 underline">Retry</button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel flex flex-col items-center gap-3 py-16 text-center">
          <ShieldCheck className="h-8 w-8 text-emerald-400" />
          <p className="text-sm text-mist">No {tab === 'all' ? '' : tab} alerts. The network is quiet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((a, i) => {
            const color = SEVERITY_COLORS[a.severity] || '#fb923c';
            const Icon = a.severity === 'critical' ? OctagonAlert : TriangleAlert;
            const statusColor = a.status === 'active' ? '#f87171' : a.status === 'acknowledged' ? '#facc15' : '#34d399';
            return (
              <motion.div
                key={a.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.04, 0.4) }}
                className="panel p-5"
                style={{ borderLeft: `4px solid ${color}` }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-widest" style={{ color }}>
                        <Icon className="h-4 w-4" /> {a.severity}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-widest" style={{ color: statusColor }}>\u25cf {a.status}</span>
                      <span className="font-mono text-[10px] text-faint">{timeAgo(a.created_at)} \u00b7 prediction #{a.prediction_id}</span>
                    </div>
                    <h3 className="mt-2 font-semibold">{a.title}</h3>
                    <p className="mt-1 max-w-3xl text-sm leading-relaxed text-mist">{a.message}</p>
                    <Link to={`/stations/${a.station_id}`} className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-wider text-cyan-300 hover:text-cyan-200">
                      {a.station_name} ({a.station_code}) <ChevronRight className="h-3 w-3" />
                    </Link>
                  </div>
                  <div className="flex items-center gap-2">
                    {a.status === 'active' && (
                      <button
                        onClick={() => setStatus(a.id, 'acknowledged')}
                        disabled={busy === a.id}
                        className="rounded-lg border border-yellow-400/40 bg-yellow-400/10 px-3.5 py-2 text-xs font-medium text-yellow-200 hover:bg-yellow-400/20 disabled:opacity-50"
                      >
                        Acknowledge
                      </button>
                    )}
                    {a.status !== 'resolved' && (
                      <button
                        onClick={() => setStatus(a.id, 'resolved')}
                        disabled={busy === a.id}
                        className="flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-400/10 px-3.5 py-2 text-xs font-medium text-emerald-200 hover:bg-emerald-400/20 disabled:opacity-50"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Resolve
                      </button>
                    )}
                    <button
                      onClick={() => remove(a.id)}
                      disabled={busy === a.id}
                      className="rounded-lg border border-line p-2 text-mist hover:border-red-400/40 hover:text-red-300 disabled:opacity-40"
                      aria-label="Delete"
                    >
                      {busy === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
