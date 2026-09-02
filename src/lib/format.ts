import type { Prediction, Factor } from './types';

export const RISK_COLORS: Record<string, string> = {
  low: '#34d399',
  moderate: '#facc15',
  high: '#fb923c',
  critical: '#f87171',
};

export const SEVERITY_COLORS: Record<string, string> = {
  critical: '#f87171',
  high: '#fb923c',
};

export const STATUS_COLORS: Record<string, string> = {
  active: '#f87171',
  acknowledged: '#facc15',
  resolved: '#34d399',
  online: '#34d399',
  offline: '#64748b',
  maintenance: '#facc15',
};

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

export const fmtDT = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.floor(s)}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function factor(pred: Prediction | null | undefined, key: string): Factor | undefined {
  return pred?.factors?.find((f) => f.key === key);
}

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
