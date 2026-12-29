import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowLeft, Check, CirclePlay, Lock, Users } from 'lucide-react';
import { findCourse, trackOf, courseTotals } from '../data/catalog';
import { builtLessonIds, loadCourse } from '../data/load';
import type { CourseFull } from '../data/types';
import { completedCount, useProgress, lessonProgress } from '../hooks/useProgress';
import { CourseExtras } from '../components/feature/CourseExtras';
import { MiniMotif } from '../components/feature/MiniMotif';
import { Button, ProgressBar } from '../components/ui/primitives';
import { NotFoundCard } from './NotFoundPage';
import { cn, formatHours } from '../lib/utils';

export default function CoursePage() {
  const { courseId } = useParams();
  const course = courseId ? findCourse(courseId) : undefined;
  const track = course ? trackOf(course.id) : undefined;
  const [full, setFull] = useState<CourseFull | null>(null);

  useEffect(() => {
    setFull(null);
    if (!courseId) return;
    let active = true;
    loadCourse(courseId).then((d) => {
      if (active) setFull(d);
    });
    return () => {
      active = false;
    };
  }, [courseId]);

  const { progress } = useProgress();

  if (!course) return <NotFoundCard title="No such course" message="Check the catalog for the real ones." />;

  const totals = courseTotals(course);
  const builtIds = builtLessonIds(course);
  const done = completedCount(progress, builtIds);
  const nextLesson = builtIds.find((id) => !progress.lessons[id]?.completed) ?? builtIds[0];

  const sources = full
    ? (() => {
        const seen = new Set<string>();
        return full.chapters
          .flatMap((ch) => ch.lessons.map((l) => l.sources))
          .flat()
          .filter((s) => (seen.has(s.url) ? false : (seen.add(s.url), true)));
      })()
    : course.sources ?? [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-20">
      {/* breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-muted">
        <Link to="/courses" className="hover:text-ink">{track?.title ?? 'Courses'}</Link>
        <span aria-hidden>/</span>
        <span className="text-ink">{course.title}</span>
      </nav>

      {/* header */}
      <header className="mt-4 rounded-2xl border border-line bg-surface p-6">
        <div className="flex items-start gap-4">
          <span
            className={cn(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl',
              course.built ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted',
            )}
          >
            <MiniMotif motif={course.motif} size={26} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{course.title}</h1>
            <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-muted">{course.blurb}</p>
            <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-muted">
              <Users size={13} aria-hidden /> {course.audience}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="min-w-45 flex-1">
            {course.built ? (
              <>
                <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-muted">
                  <span>
                    {done} / {builtIds.length} lessons complete
                  </span>
                  <span>
                    {totals.lessons} lessons · about {formatHours(totals.minutes)}
                  </span>
                </div>
                <ProgressBar value={done} max={builtIds.length || 1} label="Course progress" />
              </>
            ) : (
              <p className="text-[13px] text-muted">
                {totals.lessons} lessons planned · about {formatHours(totals.minutes)} · animated lessons in progress
              </p>
            )}
          </div>
          {full && (
            <button type="button" className="rounded-lg border border-line px-3 py-2 text-[13px] font-medium text-ink hover:bg-surface-2"
              onClick={() => document.getElementById('practice')?.scrollIntoView({ behavior: 'smooth' })}>
              Labs, quiz &amp; game
            </button>
          )}
          {course.built && nextLesson && (
            <Link to={`/course/${course.id}/lesson/${nextLesson}`}>
              <Button size="md">
                <CirclePlay size={16} aria-hidden />
                {done > 0 ? 'Continue course' : 'Start course'}
              </Button>
            </Link>
          )}
        </div>
      </header>

      {/* chapters */}
      <div className="mt-6 space-y-4">
        {course.chapters.map((ch, ci) => (
          <section key={ch.id} className="rounded-2xl border border-line bg-surface" aria-labelledby={ch.id}>
            <div className="border-b border-line px-5 py-4">
              <h2 id={ch.id} className="text-[15px] font-semibold text-ink">
                <span className="mr-2 font-mono text-[12px] text-muted/70">{String(ci + 1).padStart(2, '0')}</span>
                {ch.title}
              </h2>
              {ch.blurb && <p className="mt-1 text-[12.5px] text-muted">{ch.blurb}</p>}
            </div>
            <ul className="px-2.5 py-2">
              {ch.lessons.map((l) => {
                const lp = lessonProgress(progress, l.id);
                const row = (
                  <span
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors',
                      l.built && 'group hover:bg-surface-2',
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-6.5 w-6.5 shrink-0 items-center justify-center rounded-full text-[11px] font-medium',
                        lp?.completed
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : lp
                            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                            : 'bg-surface-2 text-muted',
                      )}
                      aria-hidden
                    >
                      {lp?.completed ? <Check size={13} /> : l.built ? ch.lessons.indexOf(l) + 1 : <Lock size={11} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span
                        className={cn(
                          'block truncate text-[13.5px]',
                          l.built ? 'font-medium text-ink group-hover:text-accent-ink' : 'text-muted/80',
                        )}
                      >
                        {l.title}
                      </span>
                      {!l.built && (
                        <span className="text-[11px] text-muted/60">animated lesson in progress</span>
                      )}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] text-muted/70">{l.minutes} min</span>
                  </span>
                );
                return (
                  <li key={l.id}>
                    {l.built ? (
                      <Link to={`/course/${course.id}/lesson/${l.id}`} className="block">
                        {row}
                      </Link>
                    ) : (
                      <div>{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>

      {full && full.id === course.id && <CourseExtras key={full.id} course={full} title={course.title} />}

      {/* sources */}
      {sources.length > 0 && (
        <section className="mt-8 rounded-2xl border border-line bg-surface p-5" aria-labelledby="course-sources">
          <h2 id="course-sources" className="text-[14px] font-semibold text-ink">
            Sources and further reading
          </h2>
          <ul className="mt-3 space-y-1.5">
            {sources.map((s) => (
              <li key={s.url} className="text-[13px]">
                <a
                  href={s.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-ink hover:underline"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link to="/courses" className="mt-8 inline-flex items-center gap-1.5 text-[13px] text-muted hover:text-ink">
        <ArrowLeft size={14} aria-hidden /> All courses
      </Link>
    </div>
  );
}
