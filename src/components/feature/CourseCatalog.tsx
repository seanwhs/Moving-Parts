/**
 * The course catalog: track sections + course cards with chapter lists,
 * lesson counts, totals and per-course progress from localStorage.
 */
import { Link } from 'react-router';
import { ArrowRight, Lock, Sparkles } from 'lucide-react';
import type { CourseMeta, TrackMeta } from '../../data/types';
import { courseTotals } from '../../data/catalog';
import { completedCount, useProgress, visitedCount } from '../../hooks/useProgress';
import { allLessonIds } from '../../data/load';
import { formatHours } from '../../lib/utils';
import { cn } from '../../lib/utils';
import { MiniMotif } from './MiniMotif';
import { ProgressBar } from '../ui/primitives';

export function CourseCard({ course }: { course: CourseMeta }) {
  const { progress } = useProgress();
  const totals = courseTotals(course);
  const builtIds = allLessonIds(course).filter((id) => {
    for (const ch of course.chapters) {
      if (ch.lessons.some((l) => l.id === id && l.built)) return true;
    }
    return false;
  });
  const done = completedCount(progress, builtIds);
  const touched = visitedCount(progress, builtIds);

  return (
    <Link
      to={`/course/${course.id}`}
      className="group flex flex-col rounded-2xl border border-line bg-surface p-5 transition-all hover:border-accent/40 hover:shadow-[0_4px_18px_rgba(30,40,80,0.07)]"
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-xl',
            course.built ? 'bg-accent-soft text-accent' : 'bg-surface-2 text-muted',
          )}
        >
          <MiniMotif motif={course.motif} />
        </span>
        <div className="min-w-0 flex-1">
          {course.recommended && (
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] font-medium text-accent-ink">
              <Sparkles size={10} aria-hidden /> Start here
            </span>
          )}
          <h3 className="truncate text-[15px] font-semibold text-ink">{course.title}</h3>
        </div>
      </div>

      <p className="mt-3 text-[13px] leading-relaxed text-muted">{course.blurb}</p>

      <ul className="mt-3.5 flex-1 space-y-1.5">
        {course.chapters.slice(0, 3).map((ch) => (
          <li key={ch.id} className="flex items-baseline gap-2 text-[12.5px]">
            <span className="font-mono text-[10px] text-muted/60">
              {String(course.chapters.indexOf(ch) + 1).padStart(2, '0')}
            </span>
            <span className="text-muted">{ch.title}</span>
            <span className="ml-auto font-mono text-[10.5px] text-muted/70">{ch.lessons.length}</span>
          </li>
        ))}
        {course.chapters.length > 3 && (
          <li className="pl-6 text-[12px] text-muted/60">
            + {course.chapters.length - 3} more chapters
          </li>
        )}
      </ul>

      <div className="mt-4 border-t border-line pt-3.5">
        {course.built ? (
          <>
            <ProgressBar
              value={done}
              max={builtIds.length || 1}
              label={`${course.title} progress`}
              className="mb-2"
            />
            <div className="flex items-center justify-between text-[11.5px] text-muted">
              <span className="font-mono">
                {done} / {builtIds.length} lessons
                {touched > done ? ` · ${touched} visited` : ''}
              </span>
              <span>
                All {totals.lessons} lessons · about {formatHours(totals.minutes)}
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-3 text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Lock size={12} aria-hidden /> Under construction
            </span>
            <span>
              {totals.lessons} lessons planned · about {formatHours(totals.minutes)}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
}

export function TrackSection({ track }: { track: TrackMeta }) {
  return (
    <section className="mt-12" aria-labelledby={`track-${track.id}`}>
      <div className="flex items-baseline gap-3">
        <h2 id={`track-${track.id}`} className="text-xl font-semibold tracking-tight text-ink">
          {track.title}
        </h2>
        <span className="font-mono text-[11px] text-muted/70">
          {track.courses.length} course{track.courses.length === 1 ? '' : 's'}
        </span>
      </div>
      <p className="mt-1.5 max-w-2xl text-[13.5px] leading-relaxed text-muted">{track.summary}</p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {track.courses.map((c) => (
          <CourseCard key={c.id} course={c} />
        ))}
      </div>
    </section>
  );
}

export function CatalogView({ tracks, heading }: { tracks: TrackMeta[]; heading?: string }) {
  return (
    <div>
      {heading && (
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{heading}</h1>
          <Link to="/" className="inline-flex items-center gap-1 text-[13px] text-muted hover:text-ink">
            Home <ArrowRight size={13} aria-hidden />
          </Link>
        </div>
      )}
      {tracks.map((t) => (
        <TrackSection key={t.id} track={t} />
      ))}
    </div>
  );
}
