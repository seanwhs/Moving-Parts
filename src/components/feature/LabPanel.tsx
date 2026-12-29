import { useState } from 'react';
import type { Lab } from '../../data/labs';

export function LabPanel({ lab }: { lab: Lab }) {
  const [values, setValues] = useState(() => lab.inputs.map((i) => i[3]));
  const { rows, note } = lab.run(values);
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <div className="mb-6 space-y-3 text-[13px] text-ink">
      <h3 className="font-semibold">{lab.title}</h3>
      {lab.inputs.map(([label, lo, hi, , step = 1], i) => (
        <label key={label} className="block">
          {label}: <strong>{values[i]}</strong>
          <input type="range" className="block w-full" min={lo} max={hi} step={step} value={values[i]}
            onChange={(e) => setValues(values.map((v, j) => (j === i ? Number(e.target.value) : v)))} />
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
    </div>
  );
}
