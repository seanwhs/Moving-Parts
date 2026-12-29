import { beatMeta } from './beatMeta';
import type { Beat } from '../../data/types';
import { cn } from '../../lib/utils';

export function BeatBadge({ beat, size = 'md' }: { beat: Beat; size?: 'sm' | 'md' }) {
  const meta = beatMeta[beat];
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-medium',
        meta.chip,
        size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs',
      )}
    >
      <Icon size={size === 'sm' ? 12 : 14} aria-hidden />
      {meta.label}
    </span>
  );
}
