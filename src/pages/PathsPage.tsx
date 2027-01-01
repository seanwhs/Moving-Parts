/**
 * Learning paths — role-shaped journeys across courses. Progress reuses the
 * shared lesson store, so finishing a lesson anywhere marks it here too.
 */
import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { ArrowRight, Check, CirclePlay, Clock, RotateCcw } from 'lucide-react';
import { findPath, paths } from '../data/paths';
import { findCourse, lessonMeta } from '../data/catalog';
import { MiniMotif } from '../components/feature/MiniMotif';
import { Button, ProgressBar } from '../components/ui/primitives';
import { completedCount, useProgress, visitedCount } from '../hooks/useProgress';
import { NotFoundCard } from './NotFoundPage';
import { cn } from '../lib/utils';

function PathJourney({ pathId }: { pathId: string }) {
  const path = findPath(pathId);
  const { progress } = useProgress();
  if (!path) return <NotFoundCard title="No such path" message="Pick one from the paths page." />;

  const lessonIds = path.steps.map((s) => s.lessonId);
  const done = completedCount(progress, lessonIds);
  const touched = visitedCount(progress, lessonIds);
  const nextIndex = path.steps.findIndex((s) => !progress.lessons[s.lessonId]?.completed);
  const firstStep = nextIndex === -1 ? path.steps[0]! : path.steps[nextIndex]!;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 pb-20">
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-muted">
        <Link to="/paths" className="hover:text-ink">Learning paths</Link>
        <span aria-hidden>/</span>
        <span className="text-ink">{path.title}</span>
      </nav>

      <header className="mt-4 rounded-2xl border border-line bg-surface p-6">
        <div className="flex items-start gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <MiniMotif motif={path.motif} size={26} />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{path.title}</h1>
            <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-muted">{path.blurb}</p>
            <p className="mt-2 text-[12.5px] text-muted">{path.audience}</p>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="min-w-45 flex-1">
            <div className="mb-1.5 flex items-center justify-between font-mono text-[11px] text-muted">
              <span>
                {done} / {lessonIds.length} lessons complete
              </span>
              <span>
                {touched > 0 ? `${touched} visited` : 'not started yet'}
              </span>
            </div>
            <ProgressBar value={done} max={lessonIds.length} label="Path progress" />
          </div>
          <Link to={`/course/${firstStep.courseId}/lesson/${firstStep.lessonId}`}>
            <Button size="md">
              <CirclePlay size={16} aria-hidden />
              {done === 0 ? 'Start the path' : done === lessonIds.length ? 'Revisit from the start' : 'Continue the path'}
            </Button>
          </Link>
        </div>
      </header>

      <ol className="mt-6 space-y-3">
        {path.steps.map((step, i) => {
          const course = findCourse(step.courseId);
          const meta = course ? lessonMeta(course, step.lessonId) : undefined;
          const lp = progress.lessons[step.lessonId];
          const isDone = lp?.completed;
          const isTouched = lp && !lp.completed;
          return (
            <li key={step.lessonId}>
              <Link
                to={`/course/${step.courseId}/lesson/${step.lessonId}`}
                className={cn(
                  'group flex gap-4 rounded-2xl border bg-surface p-4 transition-colors hover:border-accent/40',
                  isDone ? 'border-emerald-500/35' : 'border-line',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[12px] font-medium',
                    isDone
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : isTouched
                        ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : 'bg-surface-2 text-muted',
                  )}
                  aria-hidden
                >
                  {isDone ? <Check size={14} /> : i + 1}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium text-ink group-hover:text-accent-ink">
                    {meta?.lesson.title ?? step.lessonId}
                  </span>
                  <span className="mt-0.5 block font-mono text-[11px] text-muted">
                    {course?.title} · step {i + 1} of {path.steps.length}
                    {meta ? ` · ${meta.lesson.minutes} min` : ''}
                  </span>
                  <span className="mt-1.5 block text-[13px] leading-relaxed text-muted">{step.why}</span>
                </span>
                <ArrowRight
                  size={15}
                  className="mt-1 shrink-0 text-muted transition-transform group-hover:translate-x-0.5"
                  aria-hidden
                />
              </Link>
            </li>
          );
        })}
      </ol>

      <p className="mt-6 flex items-center gap-1.5 text-[12px] text-muted/80">
        <RotateCcw size={12} aria-hidden />
        Progress comes from the same store as lessons — mark lessons complete as you go, on any device you keep in this browser.
      </p>
    </div>
  );
}

export default function PathsPage() {
  const { pathId } = useParams();
  if (pathId) return <PathJourney pathId={pathId} />;
  return <PathsIndex />;
}

function PathsIndex() {
  const { progress } = useProgress();

  const cards = useMemo(() => {
    return paths.map((p) => {
      const lessonIds = p.steps.map((s) => s.lessonId);
      const done = completedCount(progress, lessonIds);
      const minutes = p.steps.reduce((sum, step) => {
        const course = findCourse(step.courseId);
        const meta = course ? lessonMeta(course, step.lessonId) : undefined;
        return sum + (meta?.lesson.minutes ?? 0);
      }, 0);
      return { path: p, done, total: lessonIds.length, minutes };
    });
  }, [progress]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-20">
      <header className="max-w-2xl">
        <p className="font-mono text-[11px] tracking-wide text-muted uppercase">role-shaped journeys</p>
        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">Learning paths</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-muted">
          Courses teach mechanisms; paths teach jobs. Each one chains lessons from several courses into a
          story for a specific role or goal — with the reason each stop earns its place.
        </p>
      </header>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {cards.map(({ path, done, total, minutes }) => {
          const nextIndex = path.steps.findIndex((s) => !progress.lessons[s.lessonId]?.completed);
          const next = nextIndex === -1 ? path.steps[0]! : path.steps[nextIndex]!;
          const nextCourse = findCourse(next.courseId);
          const nextMeta = nextCourse ? lessonMeta(nextCourse, next.lessonId) : undefined;
          return (
            <div key={path.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
              <div className="flex items-start gap-3.5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <MiniMotif motif={path.motif} size={24} />
                </span>
                <div className="min-w-0">
                  <h2 className="text-[16px] font-semibold text-ink">{path.title}</h2>
                  <p className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-muted">
                    <Clock size={11} aria-hidden />
                    {total} lessons · about {minutes < 60 ? `${minutes} min` : `${Math.round((minutes / 60) * 10) / 10} h`}
                    {done > 0 && ` · ${done} done`}
                  </p>
                </div>
              </div>
              <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-muted">{path.blurb}</p>
              <div className="mt-4">
                <ProgressBar value={done} max={total} label={`${path.title} progress`} />
              </div>
              <Link
                to={`/course/${next.courseId}/lesson/${next.lessonId}`}
                className="group mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-accent-ink"
              >
                {done === 0 ? 'Begin with' : done === total ? 'Revisit' : 'Resume with'}
                <span className="text-ink">{nextMeta?.lesson.title}</span>
                <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link
                to={`/paths/${path.id}`}
                className="mt-1 inline-flex items-center gap-1 text-[12px] text-muted hover:text-ink"
              >
                see the full journey <ArrowRight size={12} aria-hidden />
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export { PathJourney };
