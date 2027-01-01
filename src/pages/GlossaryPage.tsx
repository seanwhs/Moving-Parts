/**
 * The site-wide glossary: every course's terms in one searchable place.
 * Terms link back to the course that teaches them.
 */
import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { tracks } from '../data/catalog';
import { practice } from '../data/practice';
import { EmptyState } from '../components/feature/EmptyState';

interface Entry {
  term: string;
  meaning: string;
  courseId: string;
  courseTitle: string;
}

function allEntries(): Entry[] {
  const out: Entry[] = [];
  for (const t of tracks) {
    for (const c of t.courses) {
      for (const [term, meaning] of practice[c.id]?.glossary ?? []) {
        out.push({ term, meaning, courseId: c.id, courseTitle: c.title });
      }
    }
  }
  return out.sort((a, b) => a.term.localeCompare(b.term));
}

export default function GlossaryPage() {
  const entries = useMemo(() => allEntries(), []);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = q
    ? entries.filter((e) => `${e.term} ${e.meaning} ${e.courseTitle}`.toLowerCase().includes(q))
    : entries;

  const grouped = useMemo(() => {
    const groups: [string, Entry[]][] = [];
    for (const e of found) {
      const letter = e.term[0]?.toUpperCase() ?? '#';
      const last = groups.at(-1);
      if (last && last[0] === letter) last[1].push(e);
      else groups.push([letter, [e]]);
    }
    return groups;
  }, [found]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-20">
      <header className="max-w-2xl">
        <p className="font-mono text-[11px] tracking-wide text-muted uppercase">every course, one index</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">Glossary</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          {entries.length} terms collected from every course — the vocabulary that shows up in code
          reviews, incident channels and system design conversations.
        </p>
      </header>

      <div className="mt-6">
        <div className="flex h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 focus-within:border-accent">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search terms, definitions, courses…"
            aria-label="Search the glossary"
            className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-muted/70"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[12px] text-muted hover:text-ink"
            >
              clear
            </button>
          )}
        </div>
        <p className="mt-2 font-mono text-[11px] text-muted" role="status">
          {found.length} of {entries.length} terms
        </p>
      </div>

      {found.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No matching term"
            message={`Nothing matches “${query}”. Try a shorter fragment — glossary entries are short on purpose.`}
          />
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {grouped.map(([letter, list]) => (
            <section key={letter} aria-label={`Terms starting with ${letter}`}>
              <h2 className="font-mono text-[12px] font-semibold tracking-wide text-muted">{letter}</h2>
              <dl className="mt-2 grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {list.map((e) => (
                  <div key={`${e.term}-${e.courseId}`} className="rounded-xl border border-line bg-surface px-3.5 py-3">
                    <dt className="text-[13.5px] font-medium text-ink">
                      {e.term}
                      <span className="ml-1.5 font-mono text-[10.5px] text-muted/80">{e.courseTitle}</span>
                    </dt>
                    <dd className="mt-0.5 text-[12.5px] leading-relaxed text-muted">
                      {e.meaning}{' '}
                      <Link to={`/course/${e.courseId}`} className="text-accent-ink hover:underline">
                        the course →
                      </Link>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
