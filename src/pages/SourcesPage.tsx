import { ExternalLink } from 'lucide-react';
import { sourceRegistry, sourcesNote } from '../data/sources';
import { findCourse } from '../data/catalog';
import { SITE } from '../lib/site';

export default function SourcesPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 pb-20">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Checked against the sources</h1>
      <p className="mt-3 text-[14px] leading-relaxed text-muted">
        Every lesson is written against primary documentation. This is the registry: what was
        consulted, roughly how big it is, when it was accessed, and where it is used. {sourcesNote}
      </p>

      <ul className="mt-7 space-y-3">
        {sourceRegistry.map((s) => (
          <li key={s.id} className="rounded-2xl border border-line bg-surface p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-[14px] font-medium text-ink hover:text-accent"
              >
                {s.title}
                <ExternalLink size={13} className="text-muted" aria-hidden />
              </a>
              <span className="font-mono text-[11px] text-muted">
                {s.pages ? `≈ ${s.pages} pages` : '—'} · accessed {s.accessed}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-muted">{s.publisher}</p>
            <p className="mt-2 flex flex-wrap gap-1.5">
              {s.usedIn.map((id) => {
                const c = findCourse(id);
                return (
                  <span
                    key={id}
                    className="rounded-full bg-surface-2 px-2 py-0.5 font-mono text-[10.5px] text-muted"
                  >
                    {c?.title ?? id}
                  </span>
                );
              })}
            </p>
          </li>
        ))}
      </ul>

      <p className="mt-8 text-[12px] leading-relaxed text-muted/80">
        Last sweep: {SITE.sourcesCheckedOn}. Specifications drift; when a primary source changes,
        the affected lessons get re-checked and this page updates.
      </p>
    </div>
  );
}
