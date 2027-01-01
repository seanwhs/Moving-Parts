/**
 * The account / progress page. Works identically with and without Clerk:
 * with auth enabled it is route-guarded; without it, it doubles as the
 * "your data lives here" dashboard.
 */
import { Link } from 'react-router';
import { Download, ShieldCheck, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ProtectedRoute } from '../auth/ProtectedRoute';
import { useAuthInfo } from '../auth/context';
import { builtLessonIds } from '../data/load';
import { paths } from '../data/paths';
import { completedCount, useProgress, visitedCount } from '../hooks/useProgress';
import { tracks, findCourse } from '../data/catalog';
import { Button } from '../components/ui/primitives';

export default function AccountPage() {
  return (
    <ProtectedRoute>
      <AccountInner />
    </ProtectedRoute>
  );
}

function AccountInner() {
  const auth = useAuthInfo();
  const { progress, clearAll, resetLessons } = useProgress();

  const exportProgress = () => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'moving-parts-progress.json';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Progress exported as JSON');
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 pb-20">
      <h1 className="text-2xl font-semibold tracking-tight text-ink">
        {auth.enabled && auth.isSignedIn ? 'Your account' : 'Your progress'}
      </h1>
      <p className="mt-2.5 text-[14px] leading-relaxed text-muted">
        {auth.enabled && auth.isSignedIn ? (
          <>
            Signed in{auth.userId ? ` as ${auth.userId.slice(0, 18)}…` : ''}. Learning content stays
            public either way — the account only exists for optional features like syncing.
          </>
        ) : (
          <>
            This site runs entirely in your browser: no account, no server, no tracking. Your
            step positions and lesson checkmarks live in <code className="font-mono text-[12.5px]">localStorage</code>{' '}
            — and you own them.
          </>
        )}
      </p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <Download size={15} aria-hidden /> Export
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            Download everything this browser remembers as JSON — handy for backup or moving to
            another machine.
          </p>
          <Button variant="outline" size="sm" className="mt-3" onClick={exportProgress}>
            Export progress
          </Button>
        </div>

        <div className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="flex items-center gap-2 text-[14px] font-semibold text-ink">
            <Trash2 size={15} aria-hidden /> Erase
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">
            Delete all stored progress from this browser. The site keeps working; you just start
            fresh.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() => {
              if (window.confirm('Delete all progress stored in this browser?')) {
                clearAll();
                toast.success('All progress erased');
              }
            }}
          >
            Erase all progress
          </Button>
        </div>
      </div>

      <section className="mt-8" aria-labelledby="per-course">
        <h2 id="per-course" className="text-[15px] font-semibold text-ink">
          Progress by course
        </h2>
        <ul className="mt-3 space-y-2">
          {tracks
            .flatMap((t) => t.courses)
            .filter((c) => c.built)
            .map((c) => {
              const ids = builtLessonIds(c);
              const done = completedCount(progress, ids);
              const touched = visitedCount(progress, ids);
              return (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3"
                >
                  <Link to={`/course/${c.id}`} className="text-[13.5px] font-medium text-ink hover:text-accent-ink">
                    {findCourse(c.id)?.title ?? c.id}
                  </Link>
                  <span className="font-mono text-[11.5px] text-muted">
                    {done} / {ids.length} complete{touched > done ? ` · ${touched} visited` : ''}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={touched === 0}
                    onClick={() => {
                      if (window.confirm(`Reset progress for “${c.title}”?`)) {
                        resetLessons(ids);
                        toast.success(`Reset “${c.title}”`);
                      }
                    }}
                  >
                    Reset
                  </Button>
                </li>
              );
            })}
        </ul>
      </section>

      <section className="mt-8" aria-labelledby="per-path">
        <h2 id="per-path" className="text-[15px] font-semibold text-ink">
          Progress by path
        </h2>
        <ul className="mt-3 space-y-2">
          {paths.map((p) => {
            const ids = p.steps.map((s) => s.lessonId);
            const done = completedCount(progress, ids);
            return (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3"
              >
                <Link to={`/paths/${p.id}`} className="text-[13.5px] font-medium text-ink hover:text-accent-ink">
                  {p.title}
                </Link>
                <span className="font-mono text-[11.5px] text-muted">
                  {done} / {ids.length} steps
                  {done === ids.length ? ' · finished' : ''}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={done === 0}
                  onClick={() => {
                    if (window.confirm(`Reset path progress for “${p.title}”? This also resets the underlying lessons.`)) {
                      resetLessons(ids);
                      toast.success(`Reset “${p.title}”`);
                    }
                  }}
                >
                  Reset
                </Button>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-[11.5px] text-muted/70">
          Paths share the lesson store — resetting a path resets the lessons it includes.
        </p>
      </section>

      <p className="mt-8 flex items-center gap-2 text-[12px] text-muted">
        <ShieldCheck size={14} aria-hidden />
        Nothing here is ever sent anywhere — there is no server to send it to.
      </p>
    </div>
  );
}
