import { Check } from 'lucide-react';
import type { DiagramStep } from '../../data/types';
import { beatMeta } from './beatMeta';
import { cn } from '../../lib/utils';

export function StepList({
  steps,
  current,
  seenIds,
  onSelect,
}: {
  steps: DiagramStep[];
  current: number;
  seenIds: Set<string>;
  onSelect: (index: number) => void;
}) {
  return (
    <ol className="flex flex-col gap-1" aria-label="Lesson steps">
      {steps.map((s, i) => {
        const isCurrent = i === current;
        const seen = seenIds.has(s.id);
        return (
          <li key={s.id}>
            <button
              onClick={() => onSelect(i)}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                isCurrent ? 'bg-accent-soft' : 'hover:bg-surface-2',
              )}
            >
              <span
                className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', beatMeta[s.beat].dot, !isCurrent && !seen && 'opacity-35')}
                aria-hidden
              />
              <span className="flex-1">
                <span
                  className={cn(
                    'block text-[13px] leading-snug font-medium',
                    isCurrent ? 'text-accent-ink' : seen ? 'text-ink' : 'text-muted',
                  )}
                >
                  {s.label}
                </span>
                <span className="mt-0.5 block text-[10.5px] tracking-wide text-muted/70 uppercase">
                  {beatMeta[s.beat].label}
                </span>
              </span>
              <span className="mt-0.5 flex h-4 w-4 items-center justify-center font-mono text-[10px] text-muted/70">
                {seen && !isCurrent ? <Check size={12} aria-label="seen" /> : i + 1}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}
