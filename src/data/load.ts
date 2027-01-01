/**
 * Lazy course loading. Heavy lesson data is code-split per course; the
 * initial bundle only carries catalog metadata.
 */
import type { Chapter, CourseFull, CourseMeta, Lesson } from './types';


const registry: Record<string, () => Promise<{ course: CourseFull }>> = {
  'agent-loop': () => import('./courses/agent-loop'),
  'db-row': () => import('./courses/db-row'),
  'llm-internals': () => import('./courses/llm-internals'),
  'structured-output': () => import('./courses/structured-output'),
  transactions: () => import('./courses/transactions'),
  'evals-guardrails': () => import('./courses/evals-guardrails'),
  'rate-limiting': () => import('./courses/rate-limiting'),
  caching: () => import('./courses/caching'),
  queues: () => import('./courses/queues'),
  'rag-grounding': () => import('./courses/rag-grounding'),
  'load-balancer': () => import('./courses/load-balancer'),
  'http-request': () => import('./courses/http-request'),
  dns: () => import('./courses/dns'),
  'git-internals': () => import('./courses/git-internals'),
  replication: () => import('./courses/replication'),
  containers: () => import('./courses/containers'),
};

export async function loadCourse(id: string): Promise<CourseFull | null> {
  const loader = registry[id];
  if (!loader) return null;
  const mod = await loader();
  return mod.course;
}

export interface FlatLesson {
  chapter: Chapter;
  lesson: Lesson;
  /** index among all lessons of the course (0-based) */
  index: number;
}

export function flattenCourse(course: CourseFull): FlatLesson[] {
  const out: FlatLesson[] = [];
  for (const chapter of course.chapters) {
    for (const lesson of chapter.lessons) {
      out.push({ chapter, lesson, index: out.length });
    }
  }
  return out;
}

export function allLessonIds(course: CourseMeta): string[] {
  return course.chapters.flatMap((ch) => ch.lessons.map((l) => l.id));
}

export function builtLessonIds(course: CourseMeta): string[] {
  return course.chapters.flatMap((ch) => ch.lessons.filter((l) => l.built).map((l) => l.id));
}
