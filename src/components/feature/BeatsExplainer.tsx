import { BEAT_ORDER, beatMeta } from '../diagram/beatMeta';

/** Explains the five-beat lesson arc shown as tags on every step. */
export function BeatsExplainer() {
  return (
    <div>
      <p className="max-w-2xl text-[14px] leading-relaxed text-muted">
        Every lesson walks the same five-beat arc. The tag on each step tells you where you are —
        so you always know whether you&apos;re watching something break, work, or pay off.
      </p>
      <ol className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {BEAT_ORDER.map((beat, i) => {
          const meta = beatMeta[beat];
          const Icon = meta.icon;
          return (
            <li
              key={beat}
              className="rounded-xl border border-line bg-surface p-4 transition-colors hover:border-accent/40"
            >
              <div className="flex items-center gap-2">
                <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} aria-hidden />
                <span className="text-[13px] font-semibold text-ink">{meta.label}</span>
                <span className="ml-auto font-mono text-[10px] text-muted/60">{i + 1}/5</span>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{meta.blurb}</p>
              <Icon size={16} className="mt-3 text-muted/60" aria-hidden />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
