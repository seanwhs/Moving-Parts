/**
 * The typed content layer. Every lesson is data: a sequence of DiagramSteps,
 * each holding a declarative SceneSpec that the diagram renderer consumes.
 * No lesson hand-codes its own drawing code — scenes are plain objects.
 */

/** The five-beat lesson arc. Rendered as a visible tag on every step. */
export type Beat = 'problem' | 'technique' | 'insight' | 'case' | 'recap';

export type MetricKey = 'turn' | 'toolCalls' | 'context' | 'cost';
export type MetricValue = string | number;

export type ElementState = 'idle' | 'accent' | 'active' | 'success' | 'error' | 'dim';

export type NodeShape =
  | 'rect' // rounded box — a program, a component
  | 'pill' // smaller chip — an operation
  | 'circle' // a decision point or endpoint
  | 'db' // cylinder — durable storage
  | 'doc' // document — text, a prompt, a summary
  | 'user' // a person
  | 'cloud' // an external service / API
  | 'diamond' // a branch decision
  | 'list'; // a checklist — plans, message arrays

export interface SceneNode {
  kind: 'node';
  id: string;
  shape: NodeShape;
  /** top-left corner in scene coordinates */
  x: number;
  y: number;
  w?: number;
  h?: number;
  label: string;
  sublabel?: string;
  state?: ElementState;
  /** small counter chip rendered at the node's corner */
  badge?: string;
  hidden?: boolean;
}

export interface SceneEdge {
  kind: 'edge';
  id: string;
  from: string; // node id
  to: string; // node id — same as `from` draws a self-loop
  label?: string;
  state?: ElementState;
  /** bend factor: 0 = straight, ±0.4 typical arc */
  curve?: number;
  dashed?: boolean;
  hidden?: boolean;
}

export interface SceneToken {
  kind: 'token';
  id: string;
  label: string;
  /** ride along an edge: t in [0..1] from `from` → `to` */
  on?: string;
  t?: number;
  /** or sit at a node */
  at?: string;
  /** or raw coordinates */
  x?: number;
  y?: number;
  state?: ElementState;
  hidden?: boolean;
}

export interface SceneZone {
  kind: 'zone';
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  state?: ElementState;
  hidden?: boolean;
}

export interface SceneNote {
  kind: 'note';
  id: string;
  x: number;
  y: number;
  title?: string;
  text: string;
  /** wrap width in scene units (approx chars * 7.4) */
  w?: number;
  state?: ElementState;
  hidden?: boolean;
}

export type SceneElement = SceneNode | SceneEdge | SceneToken | SceneZone | SceneNote;

export interface SceneSpec {
  /** full ordered element list for this step — drawn zones → edges → tokens → nodes → notes */
  elements: SceneElement[];
  /** canvas size; defaults to 760×440 */
  w?: number;
  h?: number;
}

export interface SourceLink {
  title: string;
  url: string;
}

export interface CodeSample {
  file: string;
  lang: 'ts' | 'tsx' | 'python' | 'sql' | 'bash';
  source: string;
}

export interface DiagramStep {
  id: string;
  beat: Beat;
  /** short title of this beat of the mechanism */
  label: string;
  /** 1–2 sentences; doubles as the accessible live-region text */
  description: string;
  codeRef?: { file: string; highlightLines: number[] };
  metrics?: Partial<Record<MetricKey, MetricValue>>;
  scene: SceneSpec;
}

export interface Lesson {
  id: string;
  title: string;
  minutes: number;
  summary?: string;
  steps: DiagramStep[];
  code: CodeSample[];
  sources: SourceLink[];
  /** relabel (or hide with null) telemetry chips for non-agent lessons */
  metricLabels?: Partial<Record<MetricKey, string | null>>;
}

export interface Chapter {
  id: string;
  title: string;
  blurb?: string;
  lessons: Lesson[];
}

/** Fully-built course data lives in lazy-loaded modules (src/data/courses/*). */
export interface CourseFull {
  id: string;
  chapters: Chapter[];
}

/* ── Catalog metadata (static, small, ships in the initial bundle) ───────── */

export type TrackId = 'ai' | 'systems';

export type MotifId =
  | 'loop'
  | 'tokens'
  | 'vectors'
  | 'docs'
  | 'tree'
  | 'scale'
  | 'packet'
  | 'globe'
  | 'branch'
  | 'bolt'
  | 'queue'
  | 'copies'
  | 'box';

export interface LessonMeta {
  id: string;
  title: string;
  minutes: number;
  built?: boolean;
}

export interface ChapterMeta {
  id: string;
  title: string;
  blurb?: string;
  lessons: LessonMeta[];
}

export interface CourseMeta {
  id: string;
  title: string;
  track: TrackId;
  blurb: string;
  audience: string;
  motif: MotifId;
  chapters: ChapterMeta[];
  /** true once the animated lessons exist; stubs show a scaffold outline */
  built: boolean;
  /** surfaced as the recommended first course for newcomers */
  recommended?: boolean;
  /** stub courses list what was checked so far */
  sources?: SourceLink[];
}

export interface TrackMeta {
  id: TrackId;
  title: string;
  summary: string;
  courses: CourseMeta[];
}
