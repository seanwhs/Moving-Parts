/**
 * The live telemetry readout under the diagram: Turn, Tool calls, Context,
 * Cost — monospace chips that highlight when a value changes between steps.
 */
import { CircleDollarSign, Database, Hash, Wrench } from 'lucide-react';
import type { MetricKey, MetricValue } from '../../data/types';
import { cn } from '../../lib/utils';

const CHIPS: Array<{ key: MetricKey; label: string; icon: typeof Hash }> = [
  { key: 'turn', label: 'Turn', icon: Hash },
  { key: 'toolCalls', label: 'Tool calls', icon: Wrench },
  { key: 'context', label: 'Context', icon: Database },
  { key: 'cost', label: 'Cost', icon: CircleDollarSign },
];

type Metrics = Partial<Record<MetricKey, MetricValue>>;

export function TelemetryStrip({
  metrics,
  prev,
  labels,
}: {
  metrics?: Metrics;
  prev?: Metrics;
  labels?: Partial<Record<MetricKey, string | null>>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="diagram telemetry">
      {CHIPS.map(({ key, label, icon: Icon }) => {
        const custom = labels?.[key];
        if (custom === null) return null;
        const value = metrics?.[key];
        const prevValue = prev?.[key];
        const changed = value !== undefined && prevValue !== undefined && value !== prevValue;
        return (
          <span
            key={key}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono text-[11px] transition-colors',
              changed
                ? 'border-accent/60 bg-accent-soft text-accent-ink'
                : value === undefined
                  ? 'border-line text-muted/60'
                  : 'border-line bg-surface-2 text-muted',
            )}
            title={label}
          >
            <Icon size={12} aria-hidden className={changed ? 'text-accent' : 'opacity-60'} />
            <span className="uppercase tracking-wide opacity-70">{custom ?? label}</span>
            <span className={cn('font-semibold', value === undefined && 'opacity-50')}>
              {value === undefined ? '—' : String(value)}
            </span>
          </span>
        );
      })}
    </div>
  );
}
