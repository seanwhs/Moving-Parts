/**
 * The five-beat arc metadata: label, icon, and Tailwind classes for chips,
 * dots and mini-bars. Color is never the only signal — every beat also has
 * its icon and text label.
 */
import { AlertCircle, CheckCircle2, FlaskConical, Lightbulb, Wrench, type LucideIcon } from 'lucide-react';
import type { Beat } from '../../data/types';

export interface BeatMeta {
  label: string;
  blurb: string;
  icon: LucideIcon;
  chip: string;
  dot: string;
  bar: string;
}

export const beatMeta: Record<Beat, BeatMeta> = {
  problem: {
    label: 'Problem',
    blurb: 'A concrete situation the obvious approach cannot handle.',
    icon: AlertCircle,
    chip: 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300',
    dot: 'bg-rose-500',
    bar: 'bg-rose-500',
  },
  technique: {
    label: 'Technique',
    blurb: 'Each part appears at the moment it is needed.',
    icon: Wrench,
    chip: 'bg-sky-500/12 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300',
    dot: 'bg-sky-500',
    bar: 'bg-sky-500',
  },
  insight: {
    label: 'Insight',
    blurb: 'Why the mechanism works, apart from the details.',
    icon: Lightbulb,
    chip: 'bg-violet-500/12 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
    dot: 'bg-violet-500',
    bar: 'bg-violet-500',
  },
  case: {
    label: 'Case',
    blurb: 'Push the system until it breaks to see its limits.',
    icon: FlaskConical,
    chip: 'bg-amber-500/15 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
  },
  recap: {
    label: 'Recap',
    blurb: 'A few points to take back to your own project.',
    icon: CheckCircle2,
    chip: 'bg-emerald-500/12 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-500',
  },
};

export const BEAT_ORDER: Beat[] = ['problem', 'technique', 'insight', 'case', 'recap'];
