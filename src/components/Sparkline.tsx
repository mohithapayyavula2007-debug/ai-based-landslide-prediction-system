import { RISK_COLORS } from '../lib/format';

interface Props {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  max?: number;
}

export default function Sparkline({ values, width = 120, height = 34, color, max }: Props) {
  if (!values || values.length === 0) return null;
  const top = max ?? Math.max(...values, 1);
  const step = values.length > 1 ? width / (values.length - 1) : width;
  const pts = values.map((v, i) => [i * step, height - 3 - (Math.min(v, top) / top) * (height - 8)] as const);
  const d = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const last = pts[pts.length - 1];
  const stroke = color || RISK_COLORS.low;

  return (
    <svg width={width} height={height} className="overflow-visible">
      <path d={`${d} L${last[0].toFixed(1)},${height} L0,${height} Z`} fill={stroke} opacity={0.08} />
      <path d={d} fill="none" stroke={stroke} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={last[0]} cy={last[1]} r={2.4} fill={stroke} style={{ filter: `drop-shadow(0 0 4px ${stroke})` }} />
    </svg>
  );
}
