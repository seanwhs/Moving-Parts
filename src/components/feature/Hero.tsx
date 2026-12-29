import { Link } from 'react-router';
import { tracks } from '../../data/catalog';
import { teaserSteps } from '../../data/teaser';
import { DiagramPlayer } from '../diagram/DiagramPlayer';
import { MiniMotif } from './MiniMotif';

const grid = {
  backgroundColor: '#102a5c',
  backgroundImage: 'linear-gradient(#ffffff12 1px, transparent 1px), linear-gradient(90deg, #ffffff12 1px, transparent 1px)',
  backgroundSize: '28px 28px',
};
const stations = ['Read', 'Predict', 'Run', 'Break', 'Build'];

export function Hero({ startId }: { startId: string }) {
  return (
    <section className="mt-6 mb-12 overflow-hidden rounded-3xl text-white" style={grid}>
      <div className="grid items-center gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_1.05fr]">
        <div>
          <h1 className="text-4xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">See how it works. Then break it.</h1>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-blue-100">
            Step through animated systems, push their limits in the labs, fix realistic failures and build your own.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to={`/course/${startId}`} className="rounded-xl bg-amber-300 px-5 py-3 text-[14px] font-semibold text-slate-900 hover:bg-amber-200">Start your first course</Link>
            <Link to="/courses" className="rounded-xl border border-white/40 px-5 py-3 text-[14px] font-medium hover:bg-white/10">Browse all courses</Link>
          </div>
          <p className="mt-4 text-[13px] text-blue-200">Free, no sign-in, and your progress stays in this browser.</p>
        </div>
        <div className="rounded-2xl bg-surface p-3 text-ink shadow-2xl">
          <DiagramPlayer steps={teaserSteps} autoPlay compact paceMs={3400} />
        </div>
      </div>
      <ol aria-label="How you learn" className="mx-6 flex items-center gap-2 border-t border-white/20 py-4 text-[13px] sm:mx-10">
        {stations.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2 last:flex-none">
            {s}
            {i < stations.length - 1 && <span aria-hidden className="h-px flex-1 border-t-2 border-dashed border-amber-300/70" />}
          </li>
        ))}
      </ol>
      <nav aria-label="Jump to a course" className="flex flex-wrap gap-2 bg-black/20 px-6 py-4 sm:px-10">
        {tracks.flatMap((t) => t.courses).map((c) => (
          <Link key={c.id} to={`/course/${c.id}`} className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-[12.5px] hover:bg-white/25">
            <MiniMotif motif={c.motif} size={14} />
            {c.title}
          </Link>
        ))}
      </nav>
    </section>
  );
}
