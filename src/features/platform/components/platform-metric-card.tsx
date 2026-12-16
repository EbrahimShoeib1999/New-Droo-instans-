import * as React from "react";
import { cn } from "@/lib/utils";

interface PlatformMetricCardProps {
  label: string;
  value: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  /** What the number is measured against, shown under it. */
  hint?: string;
  /** Signed percentage delta, rendered with direction. */
  trend?: React.ReactNode;
  loading?: boolean;
  onPress?: () => void;
  className?: string;
}

export function PlatformMetricCard({
  label,
  value,
  icon: Icon,
  hint,
  trend,
  loading = false,
  onPress,
  className,
}: PlatformMetricCardProps) {
  const body = (
    <div className={cn("pf-kpi", onPress && "transition-colors hover:border-[hsl(var(--pf-line-strong))]", className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="pf-kpi__label">{label}</span>
        <Icon className="h-4 w-4 shrink-0" style={{ color: "hsl(var(--pf-ink-3))" }} aria-hidden="true" />
      </div>
      <div className="pf-kpi__row">
        <span className="pf-kpi__value">{loading ? "\u2014" : value}</span>
        {trend}
      </div>
      {hint && <span className="pf-kpi__basis">{hint}</span>}
    </div>
  );

  if (!onPress) return body;
  return (
    <button type="button" onClick={onPress} className="w-full text-start">
      {body}
    </button>
  );
}

export default PlatformMetricCard;
