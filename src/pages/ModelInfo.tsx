import { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  BrainCircuit, RadioTower, Server, BellRing, Loader2,
  FlaskConical, ArrowRight, Database, CheckCircle2,
} from 'lucide-react';
import { api } from '../lib/api';
import type { ModelInfo, WhatIfResult } from '../lib/types';
import { RISK_COLORS, clamp, fmtDT } from '../lib/format';
import RiskGauge from '../components/RiskGauge';
import RiskBadge from '../components/RiskBadge';

const DEFAULT_FEATURES: Record<string, number> = {
  rain_24h: 40,
  rain_7d: 130,
  soil_moisture: 55,
  pore_pressure: 28,
  slope_angle: 32,
  vibration: 1.0,
  surface_temp: 16,
};

const PIPELINE = [
  { icon: RadioTower, title: 'Sensor Mesh', desc: 'Tipping-bucket rain gauges, capacitive moisture probes, piezometers and MEMS geophones on each slope.' },
  { icon: Server, title: 'Ingestion API', desc: 'POST /api/readings validates payloads and persists them to Postgres with millisecond timestamps.' },
  { icon: Database, title: 'Feature Engine', desc: 'Rolling 24h / 7d rainfall aggregates with decay-weighted antecedent index, plus caps-normalized scalars.' },
  { icon: BrainCircuit, title: 'Classifier', desc: 'Logistic head — p = σ(wᵀx + b) maps the feature vector to a failure probability.' },
  { icon: BellRing, title: 'Early Warning', desc: 'HIGH ≥ 55 and CRITICAL ≥ 80 scores raise deduplicated alerts in the operations feed instantly.' },
];

function sigmoid(z: number) {
  return 1 / (1 + Math.exp(-z));
}

export default function ModelInfo() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [vals, setVals] = useState<Record<string, number>>(DEFAULT_FEATURES);
  const [result, setResult] = useState<WhatIfResult | null>(null);
  const [scoring, setScoring] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setInfo(await api<ModelInfo>('/model-info'));
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const score = useCallback(async (features: Record<string, number>) => {
    setScoring(true);
    try {
      const r = await api<WhatIfResult>('/predict', { method: 'POST', body: JSON.stringify({ features }) });
      setResult(r);
    } catch {
      /* keep last result */
    } finally {
      setScoring(false);
    }
  }, []);

  // Initial score + debounced re-score on slider movement.
  useEffect(() => { score(DEFAULT_FEATURES); }, [score]);
  const onSlide = (key: string, v: number) => {
    const next = { ...vals, [key]: v };
    setVals(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => score(next), 220);
  };

  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="h-7 w-7 animate-spin text-emerald-400" />
      </div>
    );
  }

  if (error || !info) {
    return (
      <div className="panel mx-auto mt-16 max-w-md p-8 text-center">
        <h2 className="text-lg font-semibold">Model registry unavailable</h2>
        <p className="mt-1 text-sm text-mist">{error}</p>
      </div>
    );
  }

  const maxWeight = Math.max(...info.features.map((f) => f.weight));

  // Sigmoid curve geometry (z from -10 to +5, matching the model's operating range).
  const W = 560;
  const H = 190;
  const zMin = -10;
  const zMax = 5;
  const xFor = (z: number) => ((z - zMin) / (zMax - zMin)) * (W - 30) + 15;
  const yFor = (p: number) => H - 16 - p * (H - 36);
  const curvePts: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const z = zMin + (i / 80) * (zMax - zMin);
    curvePts.push(`${i === 0 ? 'M' : 'L'}${xFor(z).toFixed(1)},${yFor(sigmoid(z)).toFixed(1)}`);
  }
  // Current operating point of the what-if lab.
  const zNow = info.bias + info.features.reduce((s, f) => s + f.weight * clamp((vals[f.key] ?? 0) / f.max, 0, 1), 0);
  const pNow = sigmoid(zNow);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Model Intelligence</h1>
        <p className="mt-1 text-sm text-mist">
          {info.type} · <span className="font-mono text-emerald-300">{info.version}</span>
        </p>
      </div>

      {/* Training metrics */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: 'Accuracy', value: `${(info.training.metrics.accuracy * 100).toFixed(1)}%`, accent: '#34d399' },
          { label: 'ROC AUC', value: info.training.metrics.auc.toFixed(3), accent: '#22d3ee' },
          { label: 'Precision', value: `${(info.training.metrics.precision * 100).toFixed(1)}%`, accent: '#a78bfa' },
          { label: 'Recall', value: `${(info.training.metrics.recall * 100).toFixed(1)}%`, accent: '#facc15' },
        ].map((m, i) => (
          <motion.div key={m.label} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className="panel p-5">
            <div className="font-mono text-[10px] uppercase tracking-widest text-faint">{m.label}</div>
            <div className="mt-2 font-mono text-2xl font-semibold" style={{ color: m.accent }}>{m.value}</div>
          </motion.div>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left column: pipeline + features + thresholds */}
        <div className="space-y-6 lg:col-span-2">
          {/* Pipeline */}
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="panel p-6">
            <h2 className="font-semibold">Inference Pipeline</h2>
            <p className="mb-5 text-xs text-faint">How a raw sensor burst becomes an evacuation advisory</p>
            <div className="flex flex-col gap-0">
              {PIPELINE.map((s, i) => (
                <div key={s.title} className="relative flex gap-4 pb-5 last:pb-0">
                  {i < PIPELINE.length - 1 && <span className="absolute left-[19px] top-10 h-[calc(100%-2.5rem)] w-px bg-line" />}
                  <span className="z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-300">
                    <s.icon className="h-4 w-4" />
                  </span>
                  <div className="pt-1">
                    <div className="flex items-center gap-2 text-sm font-medium">
                      <span className="font-mono text-[10px] text-faint">{String(i + 1).padStart(2, '0')}</span> {s.title}
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-mist">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Feature weights */}
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="panel p-6">
            <h2 className="font-semibold">Feature Space</h2>
            <p className="mb-5 text-xs text-faint">Learned weights · values are capped-normalized before scoring</p>
            <div className="space-y-4">
              {info.features.map((f) => (
                <div key={f.key}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-sm font-medium">
                      {f.label} <span className="font-mono text-[10px] text-faint">{f.unit} · cap {f.max}</span>
                    </span>
                    <span className="font-mono text-xs text-cyan-300">w = {f.weight.toFixed(1)}</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line">
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${(f.weight / maxWeight) * 100}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, ease: 'easeOut' }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400"
                    />
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-faint">{f.blurb}</p>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-xl border border-line bg-abyss/50 p-4 font-mono text-xs leading-relaxed text-mist">
              p(failure) = σ( {info.features.map((f) => `${f.weight}·${f.short}`).join(' + ')} {info.bias < 0 ? `− ${Math.abs(info.bias)}` : `+ ${info.bias}`} )
            </div>
          </motion.section>

          {/* Thresholds */}
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className="panel p-6">
            <h2 className="font-semibold">Risk Thresholds & Protocol</h2>
            <p className="mb-4 text-xs text-faint">Alerting policy bound to classifier output bands</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {info.riskLevels.map((l) => (
                <div key={l.key} className="rounded-xl border p-4" style={{ borderColor: `${l.color}44`, background: `${l.color}0d` }}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-widest" style={{ color: l.color }}>{l.label}</span>
                    <span className="font-mono text-[10px] text-faint">
                      {l.min}–{l.max > 100 ? 100 : Math.round(l.max)}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-mist">{l.action}</p>
                </div>
              ))}
            </div>
          </motion.section>

          {/* Training corpus */}
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="panel p-6">
            <h2 className="font-semibold">Training Corpus</h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-line bg-abyss/50 p-4">
                <div className="font-mono text-2xl font-semibold text-emerald-300">{info.training.samples.toLocaleString()}</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-faint">Slope-day samples</div>
              </div>
              <div className="rounded-xl border border-line bg-abyss/50 p-4">
                <div className="font-mono text-2xl font-semibold text-red-300">{info.training.positives.toLocaleString()}</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-faint">Confirmed failures</div>
              </div>
              <div className="rounded-xl border border-line bg-abyss/50 p-4">
                <div className="font-mono text-2xl font-semibold text-cyan-300">{info.serving.predictionsServed.toLocaleString()}</div>
                <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-faint">Inferences served (live)</div>
              </div>
            </div>
            <p className="mt-4 text-xs leading-relaxed text-faint">
              Source: {info.training.corpus} · {info.training.window} · Last calibrated {fmtDT(info.training.lastCalibrated)} ·{' '}
              {info.serving.readingsIngested.toLocaleString()} readings ingested to date.
            </p>
          </motion.section>
        </div>

        {/* Right column: what-if lab + sigmoid */}
        <div className="space-y-6">
          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="panel p-6">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-4 w-4 text-emerald-300" />
              <h2 className="font-semibold">What-If Lab</h2>
            </div>
            <p className="mb-5 mt-1 text-xs text-faint">Drag conditions — scoring runs server-side against the live model</p>
            <div className="space-y-4">
              {info.features.map((f) => (
                <div key={f.key}>
                  <div className="flex items-center justify-between">
                    <label className="font-mono text-[10px] uppercase tracking-wider text-faint">{f.label}</label>
                    <span className="font-mono text-xs text-mist">
                      {vals[f.key]} {f.unit}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={f.max}
                    step={f.max > 100 ? 5 : f.max > 40 ? 1 : 0.1}
                    value={vals[f.key]}
                    onChange={(e) => onSlide(f.key, Number(e.target.value))}
                    className="mt-1 w-full"
                  />
                </div>
              ))}
            </div>

            <div className="mt-6 border-t border-line pt-5">
              {result ? (
                <div className="flex flex-col items-center">
                  <div className={`relative ${scoring ? 'opacity-60' : ''} transition-opacity`}>
                    <RiskGauge score={result.riskScore} level={result.riskLevel} size={170} label="Failure risk" />
                    {scoring && <Loader2 className="absolute right-1 top-1 h-3.5 w-3.5 animate-spin text-emerald-400" />}
                  </div>
                  <RiskBadge level={result.riskLevel} large />
                  <p className="mt-3 text-center text-xs leading-relaxed text-mist">{result.summary}</p>
                  <div className="mt-4 w-full space-y-1.5">
                    {result.contributions.slice(0, 4).map((c) => (
                      <div key={c.key} className="flex items-center gap-2">
                        <span className="w-20 truncate font-mono text-[9.5px] uppercase text-faint">{c.short}</span>
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-line">
                          <div className="h-full rounded-full bg-cyan-400/70 transition-all duration-500" style={{ width: `${c.share}%` }} />
                        </div>
                        <span className="w-10 text-right font-mono text-[9.5px] text-cyan-300">{c.share}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex justify-center py-6">
                  <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
                </div>
              )}
            </div>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }} className="panel p-6">
            <h2 className="font-semibold">Decision Surface</h2>
            <p className="mb-2 text-xs text-faint">p(failure) = σ(z) · marker tracks the What-If Lab</p>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
              {[0.25, 0.5, 0.75, 1].map((p) => (
                <g key={p}>
                  <line x1={15} x2={W - 15} y1={yFor(p)} y2={yFor(p)} stroke="#1d2a25" strokeDasharray="3 4" />
                  <text x={18} y={yFor(p) - 3} fill="#5d7268" fontSize={9} fontFamily="IBM Plex Mono">{p.toFixed(2)}</text>
                </g>
              ))}
              <path d={curvePts.join(' ')} fill="none" stroke="#34d399" strokeWidth={2.2} style={{ filter: 'drop-shadow(0 0 5px rgba(52,211,153,0.5))' }} />
              <line x1={xFor(zNow)} x2={xFor(zNow)} y1={H - 16} y2={yFor(pNow)} stroke="#22d3ee" strokeDasharray="3 3" />
              <circle cx={xFor(zNow)} cy={yFor(pNow)} r={5} fill="#22d3ee" style={{ filter: 'drop-shadow(0 0 6px #22d3ee)' }} />
              <text x={Math.min(xFor(zNow) + 8, W - 120)} y={yFor(pNow) - 8} fill="#22d3ee" fontSize={10} fontFamily="IBM Plex Mono">
                z={zNow.toFixed(2)} · p={pNow.toFixed(3)}
              </text>
              <text x={xFor(zMin)} y={H - 2} fill="#5d7268" fontSize={9} fontFamily="IBM Plex Mono">z={zMin}</text>
              <text x={xFor(zMax) - 26} y={H - 2} fill="#5d7268" fontSize={9} fontFamily="IBM Plex Mono">z={zMax}</text>
            </svg>
          </motion.section>

          <motion.section initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="panel p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <p className="text-xs leading-relaxed text-mist">
                <span className="font-medium text-white">Continuous validation.</span> Every confirmed slope event is folded back into the
                calibration set nightly; weights are refit with L2 regularization and drift-monitored against a 30-day rolling baseline.
              </p>
            </div>
            <div className="mt-3 flex items-center gap-1.5 border-t border-line pt-3 font-mono text-[10px] uppercase tracking-widest text-faint">
              Artifact <ArrowRight className="h-3 w-3" /> {info.version}.bin
            </div>
          </motion.section>
        </div>
      </div>

    </div>
  );
}
