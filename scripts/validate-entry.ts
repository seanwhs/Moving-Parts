/* eslint-disable no-console */
/**
 * Validation entry: imports every course module (bespoke or compact fallback)
 * plus the catalog, then checks structure and references. Extended as courses
 * land; a course still on the compact builder gets only shallow checks.
 *
 * Two bars:
 *  - FLAGSHIP (agent-loop, db-row): reference integrity + code/source checks.
 *  - STRICT (every course authored in this expansion): also >= 8 steps, full
 *    five-beat coverage, problem first, recap last.
 */
import { tracks } from '../src/data/catalog';
import { paths } from '../src/data/paths';
import type { CourseFull, DiagramStep, Lesson, SceneSpec } from '../src/data/types';

import { course as agentLoop } from '../src/data/courses/agent-loop';
import { course as dbRow } from '../src/data/courses/db-row';
import { course as ragGrounding } from '../src/data/courses/rag-grounding';
import { course as httpRequest } from '../src/data/courses/http-request';
import { course as loadBalancer } from '../src/data/courses/load-balancer';
import { course as dns } from '../src/data/courses/dns';
import { course as gitInternals } from '../src/data/courses/git-internals';
import { course as llmInternals } from '../src/data/courses/llm-internals';
import { course as structuredOutput } from '../src/data/courses/structured-output';
import { course as transactions } from '../src/data/courses/transactions';
import { course as evalsGuardrails } from '../src/data/courses/evals-guardrails';
import { course as rateLimiting } from '../src/data/courses/rate-limiting';
import { course as caching } from '../src/data/courses/caching';
import { course as replication } from '../src/data/courses/replication';
import { course as containers } from '../src/data/courses/containers';
import { course as queues } from '../src/data/courses/queues';

const bespoke: Record<string, CourseFull> = {
  'agent-loop': agentLoop,
  'db-row': dbRow,
  'rag-grounding': ragGrounding,
  'http-request': httpRequest,
  'load-balancer': loadBalancer,
  dns,
  'git-internals': gitInternals,
  'llm-internals': llmInternals,
  'structured-output': structuredOutput,
  transactions,
  'evals-guardrails': evalsGuardrails,
  'rate-limiting': rateLimiting,
  caching,
  queues,
  replication,
  containers,
};

const FLAGSHIP = new Set(['agent-loop', 'db-row']);

/** Per-shape default sizes, mirroring SceneRenderer's DEFAULT_SIZE. */
const SHAPE_SIZE: Record<string, { w: number; h: number }> = {
  rect: { w: 150, h: 54 },
  pill: { w: 140, h: 40 },
  circle: { w: 52, h: 52 },
  db: { w: 118, h: 78 },
  doc: { w: 86, h: 104 },
  user: { w: 48, h: 58 },
  cloud: { w: 132, h: 64 },
  diamond: { w: 98, h: 70 },
  list: { w: 150, h: 92 },
};

const errors: string[] = [];
const warns: string[] = [];

const err = (id: string, msg: string) => errors.push(`[${id}] ${msg}`);
const warn = (id: string, msg: string) => warns.push(`[${id}] ${msg}`);

function sceneBounds(s: SceneSpec, lessonId: string, stepId: string) {
  const w = s.w ?? 760;
  const h = s.h ?? 440;
  for (const el of s.elements) {
    if (el.kind === 'token') continue;
    const x = el.x;
    const y = el.y;
    const ew = 'w' in el && el.w ? el.w : el.kind === 'node' ? (SHAPE_SIZE[el.shape]?.w ?? 150) : 220;
    const eh = 'h' in el && el.h ? el.h : el.kind === 'node' ? (SHAPE_SIZE[el.shape]?.h ?? 54) : 60;
    if (x < -6 || y < -6 || x + ew > w + 6 || y + eh > h + 6) {
      err(lessonId, `step ${stepId}: ${el.kind} '${el.id}' out of bounds (x=${x}, y=${y}, w=${ew}, h=${eh}, canvas ${w}x${h})`);
    }
  }
  const nodes = s.elements.filter(
    (e): e is Extract<SceneElement, { kind: 'node' }> => e.kind === 'node' && !e.hidden,
  );
  for (let i = 0; i < nodes.length; i++) {
    for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i]!;
      const b = nodes[j]!;
      const da = SHAPE_SIZE[a.shape]!;
      const db = SHAPE_SIZE[b.shape]!;
      const aw = a.w ?? da.w;
      const ah = a.h ?? da.h;
      const bw = b.w ?? db.w;
      const bh = b.h ?? db.h;
      const ox = Math.min(a.x + aw, b.x + bw) - Math.max(a.x, b.x);
      const oy = Math.min(a.y + ah, b.y + bh) - Math.max(a.y, b.y);
      if (ox > 12 && oy > 12) {
        warn(lessonId, `step ${stepId}: nodes '${a.id}' and '${b.id}' overlap by ${Math.round(ox)}x${Math.round(oy)}`);
      }
    }
  }
}

function checkStep(lesson: Lesson, step: DiagramStep, codeFiles: Map<string, number>) {
  const ids = new Set<string>();
  const nodeIds = new Set<string>();
  const edgeIds = new Set<string>();
  for (const el of step.scene.elements) {
    if (ids.has(el.id)) err(lesson.id, `step ${step.id}: duplicate element id '${el.id}'`);
    ids.add(el.id);
    if (el.kind === 'node') nodeIds.add(el.id);
    if (el.kind === 'edge') edgeIds.add(el.id);
    if (el.kind === 'note' && !el.hidden && el.text.length > 200) {
      warn(lesson.id, `step ${step.id}: note '${el.id}' is very long (${el.text.length} chars)`);
    }
  }
  for (const el of step.scene.elements) {
    if (el.kind === 'edge') {
      if (!nodeIds.has(el.from)) err(lesson.id, `step ${step.id}: edge '${el.id}' from '${el.from}' is not a node`);
      if (!nodeIds.has(el.to)) err(lesson.id, `step ${step.id}: edge '${el.id}' to '${el.to}' is not a node`);
    }
    if (el.kind === 'token') {
      if (el.on && !edgeIds.has(el.on)) err(lesson.id, `step ${step.id}: token '${el.id}' rides missing edge '${el.on}'`);
      if (el.at && !nodeIds.has(el.at)) err(lesson.id, `step ${step.id}: token '${el.id}' sits on missing node '${el.at}'`);
    }
  }
  sceneBounds(step.scene, lesson.id, step.id);
  if (step.codeRef) {
    const n = codeFiles.get(step.codeRef.file);
    if (n === undefined) err(lesson.id, `step ${step.id}: codeRef file '${step.codeRef.file}' not in lesson.code`);
    else {
      const maxLine = Math.max(...step.codeRef.highlightLines, 0);
      if (step.codeRef.highlightLines.length === 0) err(lesson.id, `step ${step.id}: empty highlightLines`);
      if (maxLine > n) err(lesson.id, `step ${step.id}: codeRef line ${maxLine} beyond file '${step.codeRef.file}' (${n} lines)`);
      if (step.codeRef.highlightLines.some((l) => l < 1)) err(lesson.id, `step ${step.id}: highlightLines must be >= 1`);
    }
  }
  if (step.description.length > 320) warn(lesson.id, `step ${step.id}: description very long (${step.description.length})`);
}

function checkLesson(lesson: Lesson, expected: { id: string; title: string; minutes: number }, strict: boolean) {
  if (lesson.id !== expected.id) err(lesson.id, `lesson id mismatch with catalog (${expected.id})`);
  if (lesson.title !== expected.title) warn(lesson.id, `title drifts from catalog ('${lesson.title}' vs '${expected.title}')`);
  if (lesson.minutes !== expected.minutes) warn(lesson.id, `minutes drift (${lesson.minutes} vs ${expected.minutes})`);
  const codeFiles = new Map(lesson.code.map((c) => [c.file, c.source.split('\n').length]));
  if (lesson.code.length === 0) err(lesson.id, 'no code samples');
  if (lesson.sources.length === 0) err(lesson.id, 'no sources');
  for (const s of lesson.sources) {
    if (!/^https?:\/\//.test(s.url) && !s.url.startsWith('/')) err(lesson.id, `source url neither absolute nor site-relative: ${s.url}`);
  }
  if (!lesson.summary) warn(lesson.id, 'no summary (flashcards fall back to last step)');
  if (lesson.steps.length === 0) err(lesson.id, 'no steps');
  for (const s of lesson.steps) checkStep(lesson, s, codeFiles);
  if (!strict) return;
  if (lesson.steps.length < 8) err(lesson.id, `only ${lesson.steps.length} steps (quality bar: >= 8)`);
  const beats = new Set(lesson.steps.map((s) => s.beat));
  for (const b of ['problem', 'technique', 'recap']) {
    if (!beats.has(b)) err(lesson.id, `missing '${b}' beat`);
  }
  if (lesson.steps[0]!.beat !== 'problem') warn(lesson.id, 'first step is not a problem beat');
  if (lesson.steps.at(-1)!.beat !== 'recap') warn(lesson.id, 'last step is not a recap beat');
  if (lesson.steps.length > 16) warn(lesson.id, `${lesson.steps.length} steps is a lot for one lesson`);
  const stepsWithMetrics = lesson.steps.filter((s) => s.metrics && Object.keys(s.metrics).length > 0).length;
  if (stepsWithMetrics < lesson.steps.length / 2) {
    warn(lesson.id, `only ${stepsWithMetrics}/${lesson.steps.length} steps carry metrics`);
  }
}

function checkCourse(id: string, full: CourseFull | undefined, strict: boolean): number {
  const catalogCourse = tracks.flatMap((t) => t.courses).find((c) => c.id === id);
  if (!catalogCourse) {
    err(id, 'course exists in data but not in catalog');
    return 0;
  }
  if (!full) {
    err(id, 'no course data module');
    return 0;
  }
  if (full.id !== id) err(id, `module id is '${full.id}'`);
  let steps = 0;
  if (full.chapters.length !== catalogCourse.chapters.length) {
    err(id, `chapter count ${full.chapters.length} != catalog ${catalogCourse.chapters.length}`);
  }
  for (let ci = 0; ci < Math.min(full.chapters.length, catalogCourse.chapters.length); ci++) {
    const ch = full.chapters[ci]!;
    const meta = catalogCourse.chapters[ci]!;
    if (ch.id !== meta.id) err(id, `chapter ${ci}: id '${ch.id}' != catalog '${meta.id}'`);
    if (ch.title !== meta.title) err(id, `chapter ${ci}: title '${ch.title}' != catalog '${meta.title}'`);
    if (ch.lessons.length !== meta.lessons.length) {
      err(id, `chapter ${ch.id}: lesson count ${ch.lessons.length} != catalog ${meta.lessons.length}`);
    }
    for (let li = 0; li < Math.min(ch.lessons.length, meta.lessons.length); li++) {
      checkLesson(ch.lessons[li]!, meta.lessons[li]!, strict);
      steps += ch.lessons[li]!.steps.length;
    }
  }
  return steps;
}

export function run(): boolean {
  const courseIds = tracks.flatMap((t) => t.courses).map((c) => c.id);

  // Learning paths must reference real catalog lessons, without duplicates.
  for (const p of paths) {
    const seen = new Set<string>();
    for (const step of p.steps) {
      const key = `${step.courseId}/${step.lessonId}`;
      if (seen.has(key)) err(p.id, `path repeats lesson ${key}`);
      seen.add(key);
      const course = tracks.flatMap((t) => t.courses).find((c) => c.id === step.courseId);
      if (!course) {
        err(p.id, `path step references unknown course '${step.courseId}'`);
        continue;
      }
      const lesson = course.chapters.flatMap((ch) => ch.lessons).find((l) => l.id === step.lessonId);
      if (!lesson) err(p.id, `path step references unknown lesson '${step.courseId}/${step.lessonId}'`);
    }
    if (p.steps.length < 5) warn(p.id, 'path is short (fewer than 5 steps)');
  }
  console.log(`ok    paths: ${paths.length} journeys, ${paths.reduce((a, p) => a + p.steps.length, 0)} steps`);

  let lessons = 0;
  let steps = 0;
  let strictCourses = 0;
  for (const id of courseIds) {
    const bespokeFull = bespoke[id];
    if (bespokeFull) {
      const s = checkCourse(id, bespokeFull, !FLAGSHIP.has(id));
      steps += s;
      const n = bespokeFull.chapters.reduce((a, ch) => a + ch.lessons.length, 0);
      lessons += n;
      if (!FLAGSHIP.has(id)) strictCourses++;
      console.log(`ok    ${id}: ${n} lessons (bespoke), ${s} steps`);
    } else {
      err(id, 'no data source registered');
    }
  }
  console.log(`\n${lessons} lessons · ${steps} steps · ${strictCourses} strict-bar courses · ${courseIds.length} total courses`);
  if (warns.length) {
    console.log(`\n── warnings (${warns.length}) ──`);
    for (const w of warns) console.log('warn', w);
  }
  if (errors.length) {
    console.log(`\n── ERRORS (${errors.length}) ──`);
    for (const e of errors) console.error('ERR ', e);
    console.log('VALIDATION FAILED');
    return true;
  }
  console.log('VALIDATION PASSED');
  return false;
}
