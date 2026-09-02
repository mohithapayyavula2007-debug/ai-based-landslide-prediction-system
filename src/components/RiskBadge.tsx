import { RISK_COLORS } from '../lib/format';

export default function RiskBadge({ level, large = false }: { level: string; large?: boolean }) {
  const color = RISK_COLORS[level] || '#93aca1';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-mono uppercase tracking-wider ${
        large ? 'px-3.5 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'
      }`}
      style={{ color, borderColor: `${color}55`, background: `${color}14` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 6px ${color}` }} />
      {level}
    </span>
  );
}
