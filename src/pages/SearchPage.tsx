/**
 * Full-text search across courses, lessons and diagram steps. Catalog-level
 * results appear instantly; step-level text arrives after the lazy course
 * chunks load. Filtering runs inside useTransition so typing stays snappy.
 */
import { useEffect, useMemo, useState, useTransition } from 'react';
import { Link, useSearchParams } from 'react-router';
import { BookOpen, Loader2, Search } from 'lucide-react';
import { tracks } from '../data/catalog';
import { paths } from '../data/paths';
import { practice } from '../data/practice';
import { loadCourse } from '../data/load';
import type { DiagramStep } from '../data/types';
import { EmptyState } from '../components/feature/EmptyState';
import { cn } from '../lib/utils';

type DocKind = 'course' | 'lesson' | 'step' | 'path' | 'term';

interface Doc {
  kind: DocKind;
  courseId: string;
  courseTitle: string;
  lessonId?: string;
  lessonTitle?: string;
  stepIndex?: number;
  title: string;
  text: string;
}

function catalogDocs(): Doc[] {
  const out: Doc[] = [];
  for (const t of tracks) {
    for (const c of t.courses) {
      out.push({ kind: 'course', courseId: c.id, courseTitle: c.title, title: c.title, text: `${c.blurb} ${c.audience}` });
      for (const ch of c.chapters) {
        for (const l of ch.lessons) {
          out.push({
            kind: 'lesson',
            courseId: c.id,
            courseTitle: c.title,
            lessonId: l.id,
            lessonTitle: l.title,
            title: l.title,
            text: `${c.title} — ${ch.title}`,
          });
        }
      }
      for (const [term, meaning] of practice[c.id]?.glossary ?? []) {
        out.push({
          kind: 'term',
          courseId: c.id,
          courseTitle: c.title,
          title: term,
          text: `${meaning} (${c.title} glossary)`,
        });
      }
    }
  }
  for (const p of paths) {
    out.push({ kind: 'path', courseId: p.id, courseTitle: 'Learning path', title: p.title, text: `${p.blurb} ${p.audience}` });
  }
  return out;
}

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(q);
  const [docs, setDocs] = useState<Doc[]>(() => catalogDocs());
  const [fullLoaded, setFullLoaded] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Lazy-load every built course so diagram-step text becomes searchable.
  useEffect(() => {
    let active = true;
    const built = tracks.flatMap((t) => t.courses.filter((c) => c.built).map((c) => c.id));
    Promise.all(built.map((id) => loadCourse(id))).then((courses) => {
      if (!active) return;
      const extra: Doc[] = [];
      for (const course of courses) {
        if (!course) continue;
        const meta = tracks.flatMap((t) => t.courses).find((c) => c.id === course.id);
        if (!meta) continue;
        for (const ch of course.chapters) {
          for (const l of ch.lessons) {
            for (let i = 0; i < l.steps.length; i++) {
              const s: DiagramStep = l.steps[i];
              extra.push({
                kind: 'step',
                courseId: course.id,
                courseTitle: meta.title,
                lessonId: l.id,
                lessonTitle: l.title,
                stepIndex: i,
                title: s.label,
                text: `${s.description} ${s.beat}`,
              });
            }
          }
        }
      }
      setDocs([...catalogDocs(), ...extra]);
      setFullLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Keep the URL param in sync.
  useEffect(() => {
    const current = searchParams.get('q') ?? '';
    if (query !== current) {
      const t = window.setTimeout(() => {
        setSearchParams(query ? { q: query } : {}, { replace: true });
      }, 180);
      return () => window.clearTimeout(t);
    }
  }, [query, searchParams, setSearchParams]);

  // Update the input when the URL changes externally.
  useEffect(() => {
    setQuery(q);
  }, [q]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return [];
    const score = (d: Doc) => {
      const title = d.title.toLowerCase();
      const text = d.text.toLowerCase();
      if (title === needle) return 100;
      if (title.startsWith(needle)) return 90;
      if (title.includes(needle)) return 70;
      if (text.includes(needle)) return 40;
      return 0;
    };
    return docs
      .map((d) => ({ d, s: score(d) }))
      .filter((r) => r.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((r) => r.d);
  }, [q, docs]);

  const urlFor = (d: Doc) =>
    d.kind === 'course'
      ? `/course/${d.courseId}`
      : d.kind === 'path'
        ? `/paths/${d.courseId}`
        : d.kind === 'term'
          ? `/glossary`
          : `/course/${d.courseId}/lesson/${d.lessonId}${d.stepIndex !== undefined ? `?step=${d.stepIndex}` : ''}`;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 pb-20">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">Search</h1>

      <div className="mt-5 flex h-12 items-center gap-3 rounded-2xl border border-line bg-surface px-4 focus-within:border-accent">
        <Search size={17} className="shrink-0 text-muted" aria-hidden />
        <input
          value={query}
          onChange={(e) => startTransition(() => setQuery(e.target.value))}
          placeholder="Try “stop_reason”, “b-tree”, “compaction”…"
          className="w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted/60"
          aria-label="Search query"
          autoFocus
        />
        {isPending && <Loader2 size={16} className="animate-spin text-muted" aria-label="filtering" />}
      </div>

      {!q.trim() ? (
        <div className="mt-8">
          <EmptyState
            icon={<BookOpen size={22} />}
            title="Search the whole library"
            message="Courses, lessons and every step of every diagram are searchable — no sign-in needed."
          />
        </div>
      ) : (
        <div aria-live="polite" className="mt-7">
          <p className="text-[12.5px] text-muted">
            {results.length} result{results.length === 1 ? '' : 's'} for{' '}
            <span className="font-mono text-ink">“{q.trim()}”</span>
            {!fullLoaded && (
              <span className="ml-2 inline-flex items-center gap-1">
                <Loader2 size={12} className="animate-spin" aria-hidden /> indexing full diagram text…
              </span>
            )}
          </p>
          <ul className="mt-4 space-y-2">
            {results.map((d, i) => (
              <li key={`${d.kind}-${d.courseId}-${d.lessonId}-${d.stepIndex ?? 'x'}-${i}`}>
                <Link
                  to={urlFor(d)}
                  className={cn(
                    'block rounded-xl border border-line bg-surface px-4 py-3 transition-colors hover:border-accent/40',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide',
                        d.kind === 'course'
                          ? 'bg-accent-soft text-accent-ink'
                          : d.kind === 'path'
                            ? 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300'
                            : d.kind === 'lesson'
                              ? 'bg-surface-2 text-muted'
                              : 'bg-surface-2 text-muted/80',
                      )}
                    >
                      {d.kind}
                    </span>
                    <span className="min-w-0 truncate text-[13.5px] font-medium text-ink">{d.title}</span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[12.5px] text-muted">
                    {d.lessonTitle ? `${d.courseTitle} › ${d.lessonTitle} — ` : `${d.courseTitle} — `}
                    {d.text}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {results.length === 0 && !isPending && (
            <div className="mt-6">
              <EmptyState
                icon={<Search size={22} />}
                title="Nothing found"
                message={`No course, lesson or diagram step mentions “${q.trim()}”. Try a shorter fragment.`}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
