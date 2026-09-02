import { motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';

interface Props {
  icon: LucideIcon;
  label: string;
  value: string;
  sub?: string;
  accent: string;
  delay?: number;
}

export default function StatCard({ icon: Icon, label, value, sub, accent, delay = 0 }: Props) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.45, ease: 'easeOut' }}
      className="panel relative overflow-hidden p-5"
    >
      <div
        className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-[0.07]"
        style={{ background: `radial-gradient(circle, ${accent}, transparent 70%)` }}
      />
      <div className="flex items-center justify-between">
        <span className="font-mono text-[11px] uppercase tracking-widest text-faint">{label}</span>
        <span className="rounded-lg border border-line bg-abyss/60 p-2" style={{ color: accent }}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 font-mono text-3xl font-semibold" style={{ color: accent }}>
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-mist">{sub}</div>}
    </motion.div>
  );
}
