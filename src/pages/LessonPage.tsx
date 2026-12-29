/**
 * The lesson view: diagram player hero, synchronized code, step rail,
 * beat arc, sources, and prev/next navigation. Step position is mirrored
 * to the ?step= URL param so any moment in a diagram is shareable.
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  ArrowLeft,
  ArrowRight,
  BookOpenCheck,
  Check,
  Circle,
  CircleCheckBig,
  RotateCcw,
} from 'lucide-react';
import { toast } from 'sonner';
import { LabPanel } from '../components/feature/LabPanel';
import { labs } from '../data/labs';
import { findCourse, trackOf } from '../data/catalog';
import { flattenCourse, loadCourse } from '../data/load';
import type { CourseFull, DiagramStep } from '../data/types';
import { BEAT_ORDER, beatMeta } from '../components/diagram/beatMeta';
import { DiagramPlayer } from '../components/diagram/DiagramPlayer';
import { CodePanel } from '../components/diagram/CodePanel';
import { StepList } from '../components/diagram/StepList';
import { Button, Skeleton } from '../components/ui/primitives';
import { lessonProgress, useProgress } from '../hooks/useProgress';
import { NotFoundCard } from './NotFoundPage';
import { cn } from '../lib/utils';

export default function LessonPage() {
  const { courseId, lessonId } = useParams();
  const course = courseId ? findCourse(courseId) : undefined;
  const track = course ? trackOf(course.id) : undefined;
  const [searchParams, setSearchParams] = useSearchParams();
  const [full, setFull] = useState<CourseFull | null>(null);
  const [missing, setMissing] = useState(false);

  const { progress, markSeen, setCompleted, setLastVisited } = useProgress();

  useEffect(() => {
    setFull(null);
    setMissing(false);
    if (!courseId) {
      setMissing(true);
      return;
    }
    let active = true;
    loadCourse(courseId)
      .then((d) => {
        if (!active) return;
        setFull(d);
        setMissing(d === null);
      })
      .catch(() => {
        if (active) setMissing(true);
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  const flat = useMemo(() => (full ? flattenCourse(full) : []), [full]);
  const entry = flat.find((f) => f.lesson.id === lessonId);

  const steps: DiagramStep[] = useMemo(() => entry?.lesson.steps ?? [], [entry]);
  const stepParam = searchParams.get('step');
  const parsedStep = stepParam === null ? 0 : Number.parseInt(stepParam, 10);
  const initialStep = Number.isFinite(parsedStep)
    ? Math.min(Math.max(parsedStep, 0), Math.max(steps.length - 1, 0))
    : 0;

  // Mark the entry step as seen once the lesson loads.
  useEffect(() => {
    if (!entry || steps.length === 0 || !courseId) return;
    const idx = Math.min(initialStep, steps.length - 1);
    markSeen(entry.lesson.id, steps[idx].id, idx);
    setLastVisited(courseId, entry.lesson.id);
  }, [entry, steps, initialStep, courseId, markSeen, setLastVisited]);

  if (missing || !course) {
    return (
      <NotFoundCard
        title={course ? 'Lesson not built yet' : 'No such lesson'}
        message={
          course
            ? 'This lesson is part of the course outline; its animated build is on the way.'
            : 'Check the course page for the lessons that exist.'
        }
      />
    );
  }

  if (!full || !entry) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 px-4 py-10">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-[420px] w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  const { lesson, chapter, index } = entry;
  const lp = lessonProgress(progress, lesson.id);
  const seenIds = new Set(lp?.seen ?? []);
  const prev = flat[index - 1];
  const next = flat[index + 1];

  const handleStepChange = (i: number) => {
    setSearchParams(
      (prevP) => {
        const p = new URLSearchParams(prevP);
        p.set('step', String(i));
        return p;
      },
      { replace: true },
    );
    markSeen(lesson.id, steps[i].id, i);
    if (courseId) setLastVisited(courseId, lesson.id);
  };

  const handleComplete = () => {
    if (!lp?.completed) {
      setCompleted(lesson.id, true);
      toast.success('Lesson complete — nice.', {
        description: next ? `Up next: ${next.lesson.title}` : 'That was the last lesson of the course.',
      });
    }
  };

  const beatsInLesson = BEAT_ORDER.filter((b) => steps.some((s) => s.beat === b));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 pb-20">
      {/* breadcrumb */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        <Link to="/courses" className="hover:text-ink">{track?.title}</Link>
        <span aria-hidden>/</span>
        <Link to={`/course/${course.id}`} className="hover:text-ink">{course.title}</Link>
        <span aria-hidden>/</span>
        <span className="text-ink">{lesson.title}</span>
      </nav>

      {/* header */}
      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] tracking-wide text-muted uppercase">
            chapter {String(course.chapters.findIndex((c) => c.id === chapter.id) + 1).padStart(2, '0')} — {chapter.title}
          </p>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">{lesson.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
            <span className="font-mono">
              lesson {index + 1} of {flat.length} · {lesson.minutes} min
            </span>
            <span className="inline-flex items-center gap-1.5">
              arc:
              {beatsInLesson.map((b) => (
                <span key={b} className={cn('inline-flex items-center gap-1', lp?.completed && 'text-emerald-600')}>
                  <span className={cn('h-2 w-2 rounded-full', beatMeta[b].dot)} aria-hidden />
                  {beatMeta[b].label}
                </span>
              ))}
            </span>
          </p>
        </div>
        <Button
          variant={lp?.completed ? 'soft' : 'outline'}
          size="sm"
          onClick={() => setCompleted(lesson.id, !lp?.completed)}
          aria-pressed={Boolean(lp?.completed)}
        >
          {lp?.completed ? (
            <>
              <Check size={14} aria-hidden /> Completed
            </>
          ) : (
            <>
              <Circle size={14} aria-hidden /> Mark complete
            </>
          )}
        </Button>
      </header>

      {/* main grid */}
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="min-w-0">
          <DiagramPlayer
            steps={steps}
            initialStep={initialStep}
            paceMs={3400}
            onStepChange={handleStepChange}
            onComplete={handleComplete}
            metricLabels={lesson.metricLabels}
          />
          {lesson.summary && (
            <p className="mt-4 rounded-xl border border-line bg-surface-2/60 px-4 py-3 text-[13.5px] leading-relaxed text-muted">
              {lesson.summary}
            </p>
          )}
          <div className="mt-4">
            <CodePanel files={lesson.code} codeRef={steps[initialStep]?.codeRef} />
          </div>
        </div>

        {/* rail */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="rounded-2xl border border-line bg-surface p-3">
            <h2 className="px-1.5 pb-2 text-[12px] font-semibold tracking-wide text-muted uppercase">
              Steps
            </h2>
            <StepList steps={steps} current={initialStep} seenIds={seenIds} onSelect={handleStepChange} />
            <p className="px-1.5 pt-2 text-[11px] leading-relaxed text-muted/70">
              Steps you have seen keep a check. Progress is stored in this browser only.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-muted uppercase">
              <BookOpenCheck size={13} aria-hidden /> Go deeper
            </h2>
            <ul className="mt-2.5 space-y-2">
              {lesson.sources.map((s) => (
                <li key={s.url} className="text-[12.5px] leading-snug">
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-accent-ink hover:underline">
                    {s.title}
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-2.5 text-[10.5px] text-muted/70">
              Further reading. Verify details against these sources.
            </p>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-4">
            <h2 className="text-[12px] font-semibold tracking-wide text-muted uppercase">Reset</h2>
            <button
              onClick={() => {
                setSearchParams({}, { replace: true });
                markSeen(lesson.id, steps[0].id, 0);
              }}
              className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[12.5px] text-muted hover:text-ink"
            >
              <RotateCcw size={13} aria-hidden /> Restart this lesson&apos;s progress
            </button>
          </div>
        </aside>
      </div>

      {/* prev / next */}
      {labs[course.id] && (
        <details key={course.id} className="mt-6 rounded-2xl border border-line bg-surface p-4">
          <summary className="cursor-pointer text-[14px] font-semibold text-ink">Try the course lab</summary>
          <div className="mt-4">{labs[course.id]!.map((l) => <LabPanel key={l.title} lab={l} />)}</div>
        </details>
      )}
      <nav className="mt-10 grid gap-3 sm:grid-cols-2" aria-label="Lesson navigation">
        {prev ? (
          <Link
            to={`/course/${course.id}/lesson/${prev.lesson.id}`}
            className="group rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-accent/40"
          >
            <span className="flex items-center gap-1.5 text-[11.5px] text-muted">
              <ArrowLeft size={13} aria-hidden /> Previous
            </span>
            <span className="mt-1 block text-[13.5px] font-medium text-ink group-hover:text-accent-ink">
              {prev.lesson.title}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            to={`/course/${course.id}/lesson/${next.lesson.id}`}
            className="group rounded-2xl border border-line bg-surface p-4 text-right transition-colors hover:border-accent/40"
          >
            <span className="flex items-center justify-end gap-1.5 text-[11.5px] text-muted">
              Next <ArrowRight size={13} aria-hidden />
            </span>
            <span className="mt-1 block text-[13.5px] font-medium text-ink group-hover:text-accent-ink">
              {next.lesson.title}
            </span>
          </Link>
        ) : (
          <Link
            to={`/course/${course.id}`}
            className="group rounded-2xl border border-accent/40 bg-accent-soft p-4 text-right transition-colors hover:border-accent"
          >
            <span className="flex items-center justify-end gap-1.5 text-[11.5px] text-accent-ink">
              <CircleCheckBig size={13} aria-hidden /> Course finished
            </span>
            <span className="mt-1 block text-[13.5px] font-medium text-ink">Back to {course.title}</span>
          </Link>
        )}
      </nav>
    </div>
  );
}
