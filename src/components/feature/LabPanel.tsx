import { useState } from 'react';
import { missions } from '../../data/exercises';
import type { Lab } from '../../data/labs';

export function LabPanel({ lab }: { lab: Lab }) {
  const [values, setValues] = useState(() => lab.inputs.map((i) => i[3]));
  const { rows, note } = lab.run(values);
  const goals = missions[lab.title] ?? [];
  const [won, setWon] = useState<string[]>([]);
  // A mission stays ticked once reached.
  const change = (next: number[]) => {
    setValues(next);
    const result = lab.run(next).rows.map((r) => r[1]);
    setWon([...new Set([...won, ...goals.filter(([, ok]) => ok(next, result)).map(([text]) => text)])]);
  };
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="mb-6 space-y-3 text-[13px] text-ink">
      <h3 className="font-semibold">{lab.title}</h3>
      {lab.inputs.map(([label, lo, hi, , step = 1], i) => (
        <label key={label} className="block">
          {label}: <strong>{values[i]}</strong>
          <input type="range" className="block w-full" min={lo} max={hi} step={step} value={values[i]}
            onChange={(e) => change(values.map((v, j) => (j === i ? Number(e.target.value) : v)))} />
        </label>
      ))}
      <ul className="space-y-2" aria-live="polite">
        {rows.map(([label, value, unit = '']) => (
          <li key={label}>
            {label}: {value.toLocaleString()} {unit}
            <div className="h-2 rounded-full bg-accent" style={{ width: `${unit === '%' ? value : (value / max) * 100}%` }} />
          </li>
        ))}
      </ul>
      <p className="text-muted">{note}</p>
      <ul aria-label="Missions" className="space-y-1">
        {goals.map(([text]) => <li key={text}>{won.includes(text) ? '✅' : '⬜'} Mission: {text}</li>)}
      </ul>
    </div>
  );
}
