import { useState } from 'react';
import type { CourseFull, Lesson } from '../../data/types';
import { CourseLab } from './CourseLab';
import { practice } from '../../data/practice';
import { more } from '../../data/more';
import { current } from '../../data/current';
import { extras } from '../../data/extras';
import { flattenCourse } from '../../data/load';
import { cn } from '../../lib/utils';

const TABS = ['Use cases', 'What’s current', 'Assessment', 'Flashcards', 'Lab', 'Challenges', 'Project', 'Glossary', 'Game', 'Cheat sheet'] as const;
const btn = 'rounded-lg border border-line px-3 py-2 text-left text-[13px] text-ink enabled:hover:bg-surface-2';
const good = 'border-emerald-500 bg-emerald-500/15';
const bad = 'border-rose-500 bg-rose-500/15';

/** Deterministic shuffle: stable across renders, different per seed. */
function mix<T>(items: T[], seed: string): T[] {
  const rank = (i: number) => [...`${seed}:${i}`].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return items.map((v, i) => [rank(i), v] as const).sort((a, b) => a[0] - b[0]).map((p) => p[1]);
}

const takeaway = (l: Lesson) => l.summary ?? l.steps.at(-1)?.description ?? '';

function Quiz({ questions }: { questions: string[] }) {
  const [picked, setPicked] = useState<Record<number, string>>({});
  const [round, setRound] = useState(0);
  const score = questions.filter((q, i) => picked[i] === q.split('|')[1]).length;
  const done = Object.keys(picked).length === questions.length;
  return (
    <div className="space-y-5">
      {questions.map((q, i) => {
        const [prompt, right = '', ...wrong] = q.split('|');
        return (
          <fieldset key={q}>
            <legend className="mb-2 text-[13.5px] font-medium text-ink">{i + 1}. {prompt}</legend>
            <div className="flex flex-col gap-1.5">
              {mix([right, ...wrong], `${round}${q}`).map((o) => (
                <button key={o} type="button" disabled={i in picked} onClick={() => setPicked({ ...picked, [i]: o })}
                  className={cn(btn, i in picked && o === right && good, picked[i] === o && o !== right && bad)}>
                  {o}{i in picked && o === right ? ' ✓' : picked[i] === o ? ' ✗' : ''}
                </button>
              ))}
            </div>
          </fieldset>
        );
      })}
      {done && (
        <p role="status" className="text-[14px] text-ink">
          Score: {score} / {questions.length}. {score >= questions.length * 0.75 ? 'Passed.' : 'Review the lessons and retry.'}{' '}
          <button type="button" className={btn} onClick={() => { setPicked({}); setRound(round + 1); }}>Retry</button>
        </p>
      )}
    </div>
  );
}

const pitfall = (l: Lesson) => l.steps.find((s) => s.beat === 'recap')?.description;

/** Cards you miss go to the back of the pile until you know them. */
function Flashcards({ lessons }: { lessons: Lesson[] }) {
  const [pile, setPile] = useState(lessons);
  const [flipped, setFlipped] = useState(false);
  const card = pile[0];
  if (!card) {
    return <button type="button" className={btn} onClick={() => setPile(lessons)}>All cards known. Start again</button>;
  }
  const next = (rest: Lesson[]) => { setPile(rest); setFlipped(false); };
  return (
    <div className="space-y-3">
      <p className="font-mono text-[11px] text-muted">{pile.length} of {lessons.length} left</p>
      <button type="button" aria-live="polite" className={cn(btn, 'min-h-32 w-full text-center')} onClick={() => setFlipped(!flipped)}>
        {flipped ? takeaway(card) : `${card.title} (tap to flip)`}
      </button>
      <div className="flex gap-2">
        <button type="button" className={btn} onClick={() => next([...pile.slice(1), card])}>Again</button>
        <button type="button" className={btn} onClick={() => next(pile.slice(1))}>Got it</button>
      </div>
    </div>
  );
}

/** Match each takeaway to its lesson. Three lives; streaks score extra. */
function Game({ lessons }: { lessons: Lesson[] }) {
  const [g, setG] = useState({ round: 0, turn: 0, lives: 3, score: 0, streak: 0 });
  const [pick, setPick] = useState<string | null>(null);
  const deck = mix(lessons, `deck${g.round}`);
  const card = deck[g.turn];
  const over = g.lives === 0 || !card;
  if (over && pick === null) {
    return (
      <div role="status" className="text-[14px] text-ink">
        Game over. Score: {g.score}{' '}
        <button type="button" className={btn} onClick={() => setG({ round: g.round + 1, turn: 0, lives: 3, score: 0, streak: 0 })}>Play again</button>
      </div>
    );
  }
  if (!card) return null;
  const others = mix(lessons.filter((l) => l.id !== card.id), card.id + g.round).slice(0, 2);
  const answer = (id: string) => {
    const ok = id === card.id;
    setPick(id);
    setG({ ...g, lives: g.lives - (ok ? 0 : 1), streak: ok ? g.streak + 1 : 0, score: g.score + (ok ? 10 + 2 * g.streak : 0) });
  };
  return (
    <div>
      <p className="font-mono text-[11px] text-muted">Card {g.turn + 1}/{deck.length} · Lives {g.lives} · Score {g.score} · Streak {g.streak}</p>
      <p className="my-3 text-[14px] text-ink">Which lesson is this? “{takeaway(card)}”</p>
      <div className="flex flex-col gap-1.5">
        {mix([card, ...others], `${g.round}${card.id}`).map((l) => (
          <button key={l.id} type="button" disabled={pick !== null} onClick={() => answer(l.id)}
            className={cn(btn, pick !== null && l.id === card.id && good, pick === l.id && l.id !== card.id && bad)}>
            {l.title}{pick !== null && l.id === card.id ? ' ✓' : pick === l.id ? ' ✗' : ''}
          </button>
        ))}
      </div>
      {pick !== null && (
        <button type="button" className={cn(btn, 'mt-3')} onClick={() => { setPick(null); setG({ ...g, turn: g.turn + 1 }); }}>Next</button>
      )}
    </div>
  );
}

/** Browser storage can be blocked, so reads and writes are best effort. */
function useSaved(key: string) {
  const [value, setValue] = useState<number[]>(() => {
    try { return JSON.parse(localStorage.getItem(key) ?? '[]') as number[]; } catch { return []; }
  });
  const save = (next: number[]) => {
    setValue(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* keep in memory */ }
  };
  return [value, save] as const;
}

function Project({ storageKey, items }: { storageKey: string; items: string[] }) {
  const [done, setDone] = useSaved(storageKey);
  const [goal, ...steps] = items;
  return (
    <div className="space-y-2 text-[13.5px] text-ink">
      <h3 className="font-semibold">{goal}</h3>
      {steps.map((s, i) => (
        <label key={s} className="flex gap-2">
          <input type="checkbox" checked={done.includes(i)} onChange={() => setDone(done.includes(i) ? done.filter((d) => d !== i) : [...done, i])} />
          {s}
        </label>
      ))}
      <p role="status" className="text-muted">{done.length} of {steps.length} done. Saved in this browser.</p>
    </div>
  );
}

function Challenges({ id }: { id: string }) {
  const all = [...(practice[id]?.challenges ?? []), ...(more[id]?.challenges ?? [])];
  const [solved, setSolved] = useSaved(`moving-parts.challenges.${id}`);
  return (
    <div className="space-y-3 text-[13.5px] text-ink">
      <p className="font-medium">{solved.length} of {all.length} solved</p>
      {all.map(([problem, fix], i) => (
        <details key={problem} className={cn('rounded-xl border p-4', solved.includes(i) ? good : 'border-line')}>
          <summary className="cursor-pointer font-medium">Incident {i + 1}: {problem}</summary>
          <textarea aria-label={`Your plan for incident ${i + 1}`} rows={3} placeholder="Likely cause, how you would confirm it, and the fix" className="my-3 w-full rounded-lg border border-line bg-surface p-2" />
          <details><summary className="cursor-pointer text-accent-ink">Compare with a suggested fix</summary><p className="mt-2">{fix}</p></details>
          <label className="mt-3 flex gap-2"><input type="checkbox" checked={solved.includes(i)} onChange={() => setSolved(solved.includes(i) ? solved.filter((s) => s !== i) : [...solved, i])} />My plan covered this</label>
        </details>
      ))}
    </div>
  );
}

function Projects({ id }: { id: string }) {
  const levels = [
    ['Starter', `moving-parts.project.${id}`, practice[id]?.project],
    ['Builder', `moving-parts.builder.${id}`, more[id]?.builder],
    ['Stretch', `moving-parts.stretch.${id}`, more[id]?.stretch],
  ] as const;
  return (
    <div className="grid gap-3 md:grid-cols-3">
      {levels.map(([name, key, items]) => items && (
        <article key={key} className="rounded-xl border border-line border-t-4 border-t-accent p-4">
          <p className="mb-1 text-[12px] text-muted">{name} project</p>
          <Project storageKey={key} items={name === 'Starter' ? items : items.slice(0, -1)} />
          {name !== 'Starter' && <p className="mt-3 text-[13px] text-ink"><strong>Done when:</strong> {items.at(-1)}.</p>}
        </article>
      ))}
    </div>
  );
}

const HOW: Record<(typeof TABS)[number], string> = {
  'Use cases': 'Pick one that resembles your work and name the part of this course it depends on.',
  'What’s current': 'Researched updates (most recent: 1 January 2027). Open the source, then test the claim on your own setup.',
  Assessment: 'Answer every question before reviewing. Six of eight correct is a pass.',
  Flashcards: 'Say the answer aloud before flipping. Choose Again if you hesitated.',
  Lab: 'Predict what a slider will do, move it, then explain any surprise. Finish both missions, then write code until the tests pass. Try before opening the solution.',
  Challenges: 'Treat each as a live incident. Write the likely cause, the evidence you would check and the smallest safe fix, then compare. Other fixes may also be valid.',
  Project: 'Work in order on your own machine, in any language. Commit after each step, note what broke, and tick it only once you have seen it work.',
  Glossary: 'Cover a definition and try to explain the term to someone new.',
  Game: 'Match each takeaway to its lesson. Three mistakes end the run; streaks add points.',
  'Cheat sheet': 'Download it, then add an example of your own beside each line.',
};

function Glossary({ terms }: { terms: string[][] }) {
  const [query, setQuery] = useState('');
  const found = terms.filter((t) => t.join(' ').toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="text-[13px] text-ink">
      <input type="search" aria-label="Search glossary" placeholder="Search terms" value={query} onChange={(e) => setQuery(e.target.value)} className="mb-3 w-full rounded-lg border border-line bg-surface px-3 py-2" />
      <dl className="space-y-2">
        {found.map(([term, meaning]) => <div key={term}><dt className="font-medium">{term}</dt><dd className="text-muted">{meaning}</dd></div>)}
      </dl>
      {found.length === 0 && <p>No matching term.</p>}
    </div>
  );
}

async function downloadPdf(id: string, title: string, lessons: Lesson[], uses: string[]) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 18;
  const write = (text: string, size = 10, bold = false) => {
    // Built-in PDF fonts lack these symbols.
    const safe = text.replace(/→/g, '->').replace(/≤/g, '<=').replace(/≥/g, '>=');
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(size);
    for (const line of doc.splitTextToSize(safe, 180) as string[]) {
      if (y > 282) { doc.addPage(); y = 18; }
      doc.text(line, 15, y);
      y += size * 0.5;
    }
    y += 1.5;
  };
  write(`${title}: cheat sheet`, 16, true);
  for (const l of lessons) { write(l.title, 11, true); write(takeaway(l)); const p = pitfall(l); if (p) write(`Pitfall: ${p}`, 9); }
  write('Glossary', 12, true);
  for (const [term, meaning] of practice[id]?.glossary ?? []) write(`${term}: ${meaning}`);
  write('Real-world use cases', 12, true);
  for (const u of uses) write(`- ${u}`);
  doc.save(`${id}-cheat-sheet.pdf`);
}

export function CourseExtras({ course, title }: { course: CourseFull; title: string }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Lab');
  const [failed, setFailed] = useState(false);
  const data = extras[course.id];
  if (!data) return null;
  const lessons = flattenCourse(course).map((f) => f.lesson);
  return (
    <section id="practice" className="mt-8 rounded-2xl border border-line bg-surface p-5" aria-label="Practice and reference">
      <h2 className="text-xl font-semibold tracking-tight text-ink">Practice studio</h2>
      <div className="mt-3 flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1">
        {TABS.map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}
            className={cn('rounded-lg px-3 py-2 text-[13px]', tab === name ? 'bg-accent font-semibold text-white dark:text-slate-900' : 'text-ink hover:bg-surface')}>{name}</button>
        ))}
      </div>
      <p className="my-4 rounded-r-lg border-l-4 border-accent bg-accent-soft px-4 py-3 text-[13.5px] text-ink"><strong>How to use this:</strong> {HOW[tab]}</p>
      {/* Panels stay mounted so progress survives tab switches. */}
      <ul hidden={tab !== 'Use cases'} className="space-y-2 text-[13.5px] text-ink">
        {data.uses.map((u) => {
          const split = u.indexOf(': ');
          return (
            <li key={u} className="rounded-xl border border-line bg-surface-2/40 px-3.5 py-2.5">
              {split > 0 ? (
                <>
                  <strong className="font-semibold">{u.slice(0, split)}</strong>
                  <span className="text-muted"> — {u.slice(split + 2)}</span>
                </>
              ) : (
                u
              )}
            </li>
          );
        })}
      </ul>
      <div hidden={tab !== 'What’s current'} className="space-y-3 text-[13.5px] text-ink">
        {current[course.id]?.map(([head, note, source, url]) => (
          <article key={head} className="rounded-xl border border-line p-4">
            <h3 className="font-semibold">{head}</h3>
            <p className="my-1">{note}</p>
            <a href={url} target="_blank" rel="noopener noreferrer" className="text-accent-ink underline">{source}</a>
          </article>
        ))}
        {!current[course.id] && <p>No researched updates for this course yet.</p>}
      </div>
      <div hidden={tab !== 'Assessment'}><Quiz questions={data.quiz} /></div>
      <div hidden={tab !== 'Flashcards'}><Flashcards lessons={lessons} /></div>
      <div hidden={tab !== 'Lab'}><CourseLab courseId={course.id} /></div>
      <div hidden={tab !== 'Challenges'}><Challenges id={course.id} /></div>
      <div hidden={tab !== 'Project'}><Projects id={course.id} /></div>
      <div hidden={tab !== 'Glossary'}><Glossary terms={practice[course.id]?.glossary ?? []} /></div>
      <div hidden={tab !== 'Game'}><Game lessons={lessons} /></div>
      <div hidden={tab !== 'Cheat sheet'}>
        <button type="button" className={cn(btn, 'mb-4')} onClick={() => { setFailed(false); downloadPdf(course.id, title, lessons, data.uses).catch(() => setFailed(true)); }}>Download PDF</button>
        {failed && <p role="alert" className="mb-3 text-[13px] text-ink">The PDF could not be created. Try again.</p>}
        <dl className="space-y-3 text-[13px]">
          {lessons.map((l) => (
            <div key={l.id}><dt className="font-medium text-ink">{l.title}</dt><dd className="text-muted">{takeaway(l)}</dd></div>
          ))}
        </dl>
      </div>
    </section>
  );
}
