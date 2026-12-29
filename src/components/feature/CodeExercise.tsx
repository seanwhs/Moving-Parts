import { useState } from 'react';
import type { Exercise } from '../../data/exercises';

const btn = 'rounded-lg border border-line px-3 py-1.5 text-[13px] text-ink hover:bg-surface-2';

/** Runs the learner's code in a throwaway worker, so a loop cannot freeze the page. */
function run(code: string, tests: Exercise['tests']): Promise<string[]> {
  const source = `onmessage = ({ data: [code, tests] }) => postMessage(tests.map(([expr, want]) => {
    try {
      const got = new Function(code + '\\nreturn (' + expr + ');')();
      const ok = typeof want === 'number' ? Math.abs(got - want) < 1e-9 : JSON.stringify(got) === JSON.stringify(want);
      return (ok ? '✓ ' : '✗ ') + expr + (ok ? '' : ' gave ' + JSON.stringify(got) + ', expected ' + JSON.stringify(want));
    } catch (e) { return '✗ ' + expr + ': ' + e.message; }
  }));`;
  const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
  const worker = new Worker(url);
  return new Promise((resolve) => {
    const finish = (lines: string[]) => { clearTimeout(timer); worker.terminate(); URL.revokeObjectURL(url); resolve(lines); };
    const timer = setTimeout(() => finish(['✗ Timed out. Check for an endless loop.']), 2000);
    worker.onmessage = (e: MessageEvent<string[]>) => finish(e.data);
    worker.onerror = () => finish(['✗ The code could not run.']);
    worker.postMessage([code, tests]);
  });
}

export function CodeExercise({ exercise, n }: { exercise: Exercise; n: number }) {
  const [code, setCode] = useState(exercise.starter);
  const [output, setOutput] = useState<string[]>([]);
  const passed = output.length > 0 && output.every((l) => l.startsWith('✓'));
  return (
    <div className="mb-5 space-y-2 text-[13px] text-ink">
      <h4 className="font-semibold">Exercise {n}: {exercise.task}</h4>
      <textarea aria-label={`Code for exercise ${n}`} spellCheck={false} rows={Math.max(4, code.split('\n').length + 1)} value={code}
        onChange={(e) => { setCode(e.target.value); setOutput([]); }}
        className="w-full rounded-lg border border-line bg-surface-2 p-3 font-mono text-[12.5px]" />
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={() => void run(code, exercise.tests).then(setOutput)}>Run tests</button>
        <button type="button" className={btn} onClick={() => { setCode(exercise.solution); setOutput([]); }}>Show solution</button>
        <button type="button" className={btn} onClick={() => { setCode(exercise.starter); setOutput([]); }}>Reset</button>
      </div>
      <div role="status" className="font-mono text-[12px]">
        {output.map((l) => <p key={l}>{l}</p>)}
        {passed && <p className="font-semibold">All tests passed.</p>}
      </div>
    </div>
  );
}
