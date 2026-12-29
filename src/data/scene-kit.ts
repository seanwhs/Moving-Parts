/**
 * scene-kit — small authoring helpers for building SceneSpecs.
 *
 * Scenes stay declarative data (they are serialized into DiagramStep.scene),
 * but these helpers keep authoring terse: each step usually *mutates* the
 * previous scene — a node goes active, a token moves along an edge, a part
 * appears. Every helper returns a NEW spec (immutable updates).
 */
import type {
  ElementState,
  NodeShape,
  SceneEdge,
  SceneElement,
  SceneNote,
  SceneNode,
  SceneSpec,
  SceneToken,
  SceneZone,
} from './types';

export const DEFAULT_SCENE_W = 760;
export const DEFAULT_SCENE_H = 440;

/* ── element factories ──────────────────────────────────────────────────── */

export function node(
  shape: NodeShape,
  id: string,
  x: number,
  y: number,
  label: string,
  opts: Partial<Omit<SceneNode, 'kind' | 'shape' | 'id' | 'x' | 'y' | 'label'>> = {},
): SceneNode {
  return { kind: 'node', shape, id, x, y, label, ...opts };
}

export function edge(
  id: string,
  from: string,
  to: string,
  opts: Partial<Omit<SceneEdge, 'kind' | 'id' | 'from' | 'to'>> = {},
): SceneEdge {
  return { kind: 'edge', id, from, to, ...opts };
}

export function token(
  id: string,
  label: string,
  pos: Partial<Pick<SceneToken, 'on' | 't' | 'at' | 'x' | 'y' | 'state'>>,
  opts: Partial<Omit<SceneToken, 'kind' | 'id' | 'label' | 'on' | 't' | 'at' | 'x' | 'y'>> = {},
): SceneToken {
  return { kind: 'token', id, label, ...pos, ...opts };
}

export function zone(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  opts: Partial<Omit<SceneZone, 'kind' | 'id' | 'x' | 'y' | 'w' | 'h' | 'label'>> = {},
): SceneZone {
  return { kind: 'zone', id, x, y, w, h, label, ...opts };
}

export function note(
  id: string,
  x: number,
  y: number,
  text: string,
  opts: Partial<Omit<SceneNote, 'kind' | 'id' | 'x' | 'y' | 'text'>> = {},
): SceneNote {
  return { kind: 'note', id, x, y, text, ...opts };
}

/* ── composition ────────────────────────────────────────────────────────── */

export function scene(...elements: SceneElement[]): SceneSpec {
  return { elements };
}

export function withSize(s: SceneSpec, w: number, h: number): SceneSpec {
  return { ...s, w, h };
}

function findIndex(s: SceneSpec, id: string): number {
  return s.elements.findIndex((el) => el.id === id);
}

/** Patch any element by id (immutable). */
export function patch<P extends Partial<SceneElement>>(
  s: SceneSpec,
  id: string,
  changes: P,
): SceneSpec {
  const i = findIndex(s, id);
  if (i < 0) return s;
  const elements = s.elements.slice();
  elements[i] = { ...elements[i], ...changes } as SceneElement;
  return { ...s, elements };
}

/** Set the state of one element. */
export function withState(s: SceneSpec, id: string, state: ElementState): SceneSpec {
  return patch(s, id, { state });
}

/** Set states of many elements at once — the workhorse for steps. */
export function withStates(s: SceneSpec, states: Record<string, ElementState>): SceneSpec {
  let out = s;
  for (const [id, state] of Object.entries(states)) out = withState(out, id, state);
  return out;
}

/** Reveal an element (parts appear at the moment they are needed). */
export function show(s: SceneSpec, id: string): SceneSpec {
  return patch(s, id, { hidden: false });
}

/** Hide an element without removing it (keeps ids stable across steps). */
export function hide(s: SceneSpec, id: string): SceneSpec {
  return patch(s, id, { hidden: true });
}

/** Remove an element entirely. */
export function without(s: SceneSpec, id: string): SceneSpec {
  return { ...s, elements: s.elements.filter((el) => el.id !== id) };
}

/** Add (or replace) an element. */
export function add(s: SceneSpec, el: SceneElement): SceneSpec {
  const i = findIndex(s, el.id);
  if (i >= 0) {
    const elements = s.elements.slice();
    elements[i] = el;
    return { ...s, elements };
  }
  return { ...s, elements: [...s.elements, el] };
}

/** Set a node's counter badge, e.g. "3 calls". */
export function badge(s: SceneSpec, id: string, text: string | undefined): SceneSpec;
/** Element-level variant: badge a single node in place (for scene(...) lists). */
export function badge(el: SceneNode, _id: string, text: string): SceneNode;
export function badge(target: SceneSpec | SceneNode, id: string, text?: string): SceneSpec | SceneNode {
  if ('elements' in target) return patch(target, id, { badge: text });
  return { ...target, badge: text };
}

/** Element-level variant: give one node a badge (for use inside scene(...)). */
export function withBadge(el: SceneNode, text: string): SceneNode {
  return { ...el, badge: text };
}

/** Element-level state change (for use inside scene(...)). */
export function withElState<P extends SceneElement>(el: P, state: ElementState): P {
  return { ...el, state } as P;
}

/** Move a token along an edge or to a node. */
export function move(
  s: SceneSpec,
  tokenId: string,
  pos: { on: string; t: number } | { at: string } | { x: number; y: number },
): SceneSpec {
  return patch(s, tokenId, pos);
}
