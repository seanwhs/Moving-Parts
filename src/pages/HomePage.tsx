import { Link } from 'react-router';
import { ArrowRight, BookOpenCheck, Clock, PlayCircle } from 'lucide-react';
import { tracks, findCourse, courseTotals } from '../data/catalog';
import { teaserSteps } from '../data/teaser';
import { sourceRegistry } from '../data/sources';
import { DiagramPlayer } from '../components/diagram/DiagramPlayer';
import { TrackSection } from '../components/feature/CourseCatalog';
import { BeatsExplainer } from '../components/feature/BeatsExplainer';
import { Button } from '../components/ui/primitives';
import { useProgress } from '../hooks/useProgress';
import { SITE } from '../lib/site';
import { formatHours } from '../lib/utils';

export default function HomePage() {
  const { progress } = useProgress();
  const recommended = tracks[0].courses.find((c) => c.recommended) ?? tracks[0].courses[0];
  const lastVisited = progress.lastVisited;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-20">
      {/* ── hero ─────────────────────────────────────────────────────────── */}
      <section className="grid items-center gap-10 pt-12 pb-14 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <div>
          <p className="font-mono text-[12px] tracking-widest text-accent uppercase">
            animated-diagram lessons
          </p>
          <h1 className="mt-3 text-4xl leading-[1.1] font-semibold tracking-tight text-ink sm:text-[44px]">
            Understand it by
            <br />
            watching it run.
          </h1>
          <p className="mt-5 max-w-xl text-[15px] leading-relaxed text-muted">
            {SITE.description} Step through an agent calling its tools, a database finding one
            row, a load balancer carrying a million users — with the code next to the diagram.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Link to={`/course/${recommended.id}`}>
              <Button size="lg">
                <PlayCircle size={18} aria-hidden /> Start the recommended course
              </Button>
            </Link>
            <Link to="/courses">
              <Button size="lg" variant="outline">
                Browse all courses <ArrowRight size={16} aria-hidden />
              </Button>
            </Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-1.5 text-[12.5px] text-muted">
            <li>Free</li>
            <li>No sign-in required</li>
            <li>Progress stays in your browser</li>
            <li>Keyboard steppable — <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px]">←</kbd> <kbd className="rounded border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[10px]">→</kbd></li>
          </ul>
        </div>

        <div>
          <div className="mb-2.5 flex items-center justify-between px-1">
            <span className="font-mono text-[11px] tracking-wide text-muted uppercase">
              live demo — the agent loop
            </span>
            <Link
              to="/course/agent-loop/lesson/l-loop"
              className="text-[12px] text-accent hover:underline"
            >
              full lesson →
            </Link>
          </div>
          <DiagramPlayer steps={teaserSteps} autoPlay compact paceMs={3400} />
        </div>
      </section>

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
            Checked against the sources
          </h2>
        </div>
        <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted">
          Lesson content is written against primary documentation, not vibes. Page counts are
          approximate, measured {SITE.sourcesCheckedOn}.
        </p>
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {sourceRegistry.slice(0, 4).map((s) => (
            <li key={s.id} className="flex items-start justify-between gap-3 rounded-lg bg-surface-2 px-3 py-2.5">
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
