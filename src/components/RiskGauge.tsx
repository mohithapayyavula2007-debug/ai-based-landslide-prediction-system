import { RISK_COLORS, clamp } from '../lib/format';

interface Props {
  score: number;
  level?: string;
  size?: number;
  label?: string;
}

export default function RiskGauge({ score, level, size = 132, label }: Props) {
  const s = clamp(Number(score) || 0, 0, 100);
  const color = RISK_COLORS[level || levelFor(s)] || '#34d399';
  const r = size / 2 - 9;
  const cx = size / 2;
  const cy = size / 2 + 4;
  const arcLen = Math.PI * r;
  const filled = (s / 100) * arcLen;
  const d = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;

  return (
    <svg width={size} height={size / 2 + 26} viewBox={`0 0 ${size} ${size / 2 + 26}`}>
      <path d={d} fill="none" stroke="#1d2a25" strokeWidth={9} strokeLinecap="round" />
      <path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={9}
        strokeLinecap="round"
        strokeDasharray={`${filled} ${arcLen}`}
        style={{ filter: `drop-shadow(0 0 7px ${color}66)`, transition: 'stroke-dasharray 0.9s ease, stroke 0.4s ease' }}
      />
      <text
        x={cx}
        y={cy - 10}
        textAnchor="middle"
        fill={color}
        fontSize={size * 0.22}
        fontFamily="IBM Plex Mono, monospace"
        fontWeight={600}
      >
        {s.toFixed(1)}
      </text>
      <text
        x={cx}
        y={cy + 6}
        textAnchor="middle"
        fill="#5d7268"
        fontSize={9.5}
        fontFamily="IBM Plex Mono, monospace"
        letterSpacing={1.5}
      >
        {(label || 'RISK INDEX').toUpperCase()}
      </text>
    </svg>
  );
}

function levelFor(score: number) {
  if (score < 25) return 'low';
  if (score < 55) return 'moderate';
  if (score < 80) return 'high';
  return 'critical';
}
