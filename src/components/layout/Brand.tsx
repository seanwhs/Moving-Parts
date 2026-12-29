import { Link } from 'react-router';
import { SITE } from '../../lib/site';
import { cn } from '../../lib/utils';

export function Brand({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <Link to="/" className={cn('group flex items-center gap-2', className)} aria-label={SITE.name}>
      <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden className="shrink-0">
        <rect width="64" height="64" rx="14" className="fill-accent" />
        <path d="M14 20h36" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" opacity="0.35" />
        <circle cx="16" cy="40" r="6.5" fill="#ffffff" className="transition-opacity group-hover:opacity-100" />
        <circle cx="32" cy="40" r="6.5" fill="#ffffff" opacity="0.72" />
        <circle cx="48" cy="40" r="6.5" fill="#ffffff" opacity="0.42" />
      </svg>
      {!compact && (
        <span className="text-[15px] font-semibold tracking-tight text-ink">
          {SITE.name}
        </span>
      )}
    </Link>
  );
}
