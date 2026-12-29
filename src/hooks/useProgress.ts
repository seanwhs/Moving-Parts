/**
 * Progress that stays in the browser. A tiny external store persisted to
 * localStorage, consumed with useSyncExternalStore — no account, no server.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { SITE } from '../lib/site';

export interface LessonProgress {
  /** step ids the learner has seen */
  seen: string[];
  completed: boolean;
  /** highest step index reached (0-based) */
  lastStep?: number;
  updatedAt?: number;
}

export interface ProgressState {
  lessons: Record<string, LessonProgress>;
  lastVisited?: { courseId: string; lessonId: string; at: number };
}

const EMPTY: ProgressState = { lessons: {} };

let state: ProgressState = read();
const listeners = new Set<() => void>();

function read(): ProgressState {
  try {
    const raw = localStorage.getItem(SITE.storageKey);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as ProgressState;
    return { lessons: parsed.lessons ?? {}, lastVisited: parsed.lastVisited };
  } catch {
    return EMPTY;
  }
}

function commit(next: ProgressState) {
  state = next;
  try {
    localStorage.setItem(SITE.storageKey, JSON.stringify(next));
  } catch {
    /* private mode etc. — progress just won't persist */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useProgress() {
  const progress = useSyncExternalStore(subscribe, () => state, () => EMPTY);

  const markSeen = useCallback((lessonId: string, stepId: string, stepIndex: number) => {
    const prev = state.lessons[lessonId] ?? { seen: [], completed: false };
    if (prev.seen.includes(stepId) && prev.lastStep !== undefined && prev.lastStep >= stepIndex) return;
    commit({
      ...state,
      lessons: {
        ...state.lessons,
        [lessonId]: {
          seen: prev.seen.includes(stepId) ? prev.seen : [...prev.seen, stepId],
          completed: prev.completed,
          lastStep: Math.max(prev.lastStep ?? 0, stepIndex),
          updatedAt: Date.now(),
        },
      },
    });
  }, []);

  const setCompleted = useCallback((lessonId: string, completed: boolean) => {
    const prev = state.lessons[lessonId] ?? { seen: [], completed: false };
    if (prev.completed === completed) return;
    commit({
      ...state,
      lessons: {
        ...state.lessons,
        [lessonId]: { ...prev, completed, updatedAt: Date.now() },
      },
    });
  }, []);

  const resetLesson = useCallback((lessonId: string) => {
    const lessons = { ...state.lessons };
    delete lessons[lessonId];
    commit({ ...state, lessons });
  }, []);

  const resetLessons = useCallback((lessonIds: string[]) => {
    const lessons = { ...state.lessons };
    for (const id of lessonIds) delete lessons[id];
    commit({ ...state, lessons });
  }, []);

  const clearAll = useCallback(() => commit({ lessons: {} }), []);

  const setLastVisited = useCallback((courseId: string, lessonId: string) => {
    commit({ ...state, lastVisited: { courseId, lessonId, at: Date.now() } });
  }, []);

  return { progress, markSeen, setCompleted, resetLesson, resetLessons, clearAll, setLastVisited };
}

/* ── derived selectors (pure functions over ProgressState) ──────────────── */

export function lessonProgress(p: ProgressState, lessonId: string): LessonProgress | undefined {
  return p.lessons[lessonId];
}

export function isLessonSeen(p: ProgressState, lessonId: string, stepId: string): boolean {
  return p.lessons[lessonId]?.seen.includes(stepId) ?? false;
}

export function completedCount(p: ProgressState, lessonIds: string[]): number {
  return lessonIds.reduce((n, id) => (p.lessons[id]?.completed ? n + 1 : n), 0);
}

export function visitedCount(p: ProgressState, lessonIds: string[]): number {
  return lessonIds.reduce((n, id) => (p.lessons[id] ? n + 1 : n), 0);
}
