/**
 * Lazy course loading. Heavy lesson data is code-split per course; the
 * initial bundle only carries catalog metadata.
 */
import type { Chapter, CourseFull, CourseMeta, Lesson } from './types';

import { compactLoaders } from './courses/compact';

const registry: Record<string, () => Promise<{ course: CourseFull }>> = {
  ...compactLoaders,
  'agent-loop': () => import('./courses/agent-loop'),
  'db-row': () => import('./courses/db-row'),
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
