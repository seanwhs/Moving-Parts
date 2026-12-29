import { exercises } from '../../data/exercises';
import { labs } from '../../data/labs';
import { CodeExercise } from './CodeExercise';
import { LabPanel } from './LabPanel';

export function CourseLab({ courseId }: { courseId: string }) {
  return (
    <div>
      {labs[courseId]?.map((l) => <LabPanel key={l.title} lab={l} />)}
      <h3 className="mb-3 text-[14px] font-semibold text-ink">Coding exercises (JavaScript, runs in your browser)</h3>
      {exercises[courseId]?.map((e, i) => <CodeExercise key={e.task} exercise={e} n={i + 1} />)}
    </div>
  );
}
