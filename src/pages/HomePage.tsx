import { Link } from 'react-router';
import { ArrowRight, BookOpenCheck, Clock } from 'lucide-react';
import { tracks, findCourse, courseTotals } from '../data/catalog';
import { paths } from '../data/paths';
import { sourceRegistry } from '../data/sources';
import { Hero } from '../components/feature/Hero';
import { TrackSection } from '../components/feature/CourseCatalog';
import { BeatsExplainer } from '../components/feature/BeatsExplainer';
import { MiniMotif } from '../components/feature/MiniMotif';
import { useProgress } from '../hooks/useProgress';
import { formatHours } from '../lib/utils';

export default function HomePage() {
  const { progress } = useProgress();
  const recommended = tracks[0].courses.find((c) => c.recommended) ?? tracks[0].courses[0];
  const lastVisited = progress.lastVisited;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      <Hero startId={recommended.id} />

      {/* ── continue / recommended band ──────────────────────────────────── */}
      <section className="grid gap-4 sm:grid-cols-2">
        {lastVisited ? (
          <ContinueCard courseId={lastVisited.courseId} lessonId={lastVisited.lessonId} />
        ) : (
          <RecommendedCard />
        )}
        <div className="rounded-2xl border border-line bg-surface p-5">
          <p className="font-mono text-[11px] tracking-wide text-muted uppercase">the promise</p>
          <p className="mt-2 text-[14px] leading-relaxed text-ink">
            No lectures. Each lesson is one mechanism, one diagram, one file of code —
            and you can scrub it like a video until it clicks.
          </p>
        </div>
      </section>

      {/* ── catalog ──────────────────────────────────────────────────────── */}
      <div className="mt-4 flex items-baseline justify-between">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">The catalog</h2>
        <Link to="/courses" className="text-[13px] text-accent hover:underline">
          everything →
        </Link>
      </div>
      {tracks.map((t) => (
        <TrackSection key={t.id} track={t} />
      ))}

      {/* ── learning paths ──────────────────────────────────────────────── */}
      <section className="mt-16" aria-labelledby="paths">
        <div className="flex items-baseline justify-between">
          <h2 id="paths" className="text-2xl font-semibold tracking-tight text-ink">
            Not sure where to start? Take a path.
          </h2>
          <Link to="/paths" className="text-[13px] text-accent hover:underline">
            all paths →
          </Link>
        </div>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Role-shaped journeys that chain lessons across courses — for joining a backend team, shipping
          an AI feature, or surviving the pager.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {paths.slice(0, 3).map((p) => (
            <Link
              key={p.id}
              to={`/paths/${p.id}`}
              className="group rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent/40"
            >
              <div className="flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-soft text-accent">
                  <MiniMotif motif={p.motif} size={18} />
                </span>
                <h3 className="text-[14.5px] font-semibold text-ink group-hover:text-accent-ink">{p.title}</h3>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{p.audience}</p>
              <p className="mt-2 font-mono text-[11px] text-muted/80">
                {p.steps.length} lessons · 6 paths total
              </p>
            </Link>
          ))}
        </div>
      </section>

      {/* ── how lessons work ─────────────────────────────────────────────── */}
      <section className="mt-16" aria-labelledby="how">
        <h2 id="how" className="text-2xl font-semibold tracking-tight text-ink">
          How lessons work
        </h2>
        <div className="mt-5">
          <BeatsExplainer />
        </div>
      </section>

      {/* ── sources strip ────────────────────────────────────────────────── */}
      <section className="mt-16 rounded-2xl border border-line bg-surface p-6" aria-labelledby="src">
        <div className="flex items-center gap-2.5">
          <BookOpenCheck size={18} className="text-accent" aria-hidden />
          <h2 id="src" className="text-lg font-semibold text-ink">
            Sources and further reading
          </h2>
        </div>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Use these to go deeper and to verify what you read in the lessons.
        </p>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {sourceRegistry.slice(0, 4).map((s) => (
            <li key={s.id} className="flex min-w-0 items-start justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2.5">
              <div className="min-w-0">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block truncate text-[13px] font-medium text-ink hover:text-accent"
                >
                  {s.title}
                </a>
                <span className="text-[11.5px] text-muted">{s.publisher}</span>
              </div>
              <span className="shrink-0 font-mono text-[11px] text-muted">
                {s.pages ? `≈ ${s.pages} pp` : ''}
              </span>
            </li>
          ))}
        </ul>
        <Link to="/sources" className="mt-4 inline-flex items-center gap-1 text-[13px] text-accent hover:underline">
          <Clock size={13} aria-hidden /> the full registry <ArrowRight size={13} aria-hidden />
        </Link>
      </section>
    </div>
  );
}

function RecommendedCard() {
  const course = findCourse('agent-loop');
  if (!course) return null;
  const totals = courseTotals(course);
  return (
    <Link
      to={`/course/${course.id}`}
      className="group rounded-2xl border border-accent/35 bg-accent-soft p-5 transition-all hover:border-accent"
    >
      <p className="font-mono text-[11px] tracking-wide text-accent-ink uppercase">recommended first course</p>
      <h3 className="mt-2 text-[16px] font-semibold text-ink">{course.title}</h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{course.audience}</p>
      <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-ink">
        {totals.lessons} lessons · about {formatHours(totals.minutes)}
        <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
      </p>
    </Link>
  );
}

function ContinueCard({ courseId, lessonId }: { courseId: string; lessonId: string }) {
  const course = findCourse(courseId);
  if (!course) return <RecommendedCard />;
  return (
    <Link
      to={`/course/${courseId}/lesson/${lessonId}`}
      className="group rounded-2xl border border-accent/35 bg-accent-soft p-5 transition-all hover:border-accent"
    >
      <p className="font-mono text-[11px] tracking-wide text-accent-ink uppercase">continue where you left off</p>
      <h3 className="mt-2 text-[16px] font-semibold text-ink">{course.title}</h3>
      <p className="mt-1.5 text-[13px] text-muted">Jump back into your last lesson — the diagram remembers your step.</p>
      <p className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-ink">
        Resume lesson
        <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
      </p>
    </Link>
  );
}
