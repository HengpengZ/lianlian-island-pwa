import { GlassCard } from './glass-card';

export function MetricRing({
  title,
  subtitle,
  value,
  accent,
}: {
  title: string;
  subtitle: string;
  value: number;
  accent: string;
}) {
  const clamped = Math.max(0.03, Math.min(value, 1));

  return (
    <GlassCard className="metric-ring-card">
      <div
        className="metric-ring"
        style={{
          background: `conic-gradient(${accent} ${clamped * 360}deg, rgba(255,255,255,0.45) 0deg)`,
        }}
      >
        <div className="metric-ring__inner">
          <strong>{Math.round(Math.min(value, 1) * 100)}%</strong>
          <span>{subtitle}</span>
        </div>
      </div>
      <h3>{title}</h3>
    </GlassCard>
  );
}

