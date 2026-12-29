/**
 * SceneRenderer — the one component that draws every diagram on the site.
 *
 * It consumes a declarative SceneSpec (plain data) and renders SVG. All
 * colors come from CSS variables (see index.css) so diagrams follow the
 * theme. Movement between steps animates via CSS transitions on
 * `transform`/`opacity`; `prefers-reduced-motion` disables them globally.
 */
import { useMemo } from 'react';
import type { SceneElement, SceneNode, SceneSpec } from '../../data/types';

/* ── geometry ───────────────────────────────────────────────────────────── */

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
}

const DEFAULT_SIZE: Record<SceneNode['shape'], { w: number; h: number }> = {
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

function boxOf(el: SceneNode): Box {
  const d = DEFAULT_SIZE[el.shape];
  const w = el.w ?? d.w;
  const h = el.h ?? d.h;
  return { x: el.x, y: el.y, w, h, cx: el.x + w / 2, cy: el.y + h / 2 };
}

function inBox(px: number, py: number, b: Box, pad: number): boolean {
  return px >= b.x - pad && px <= b.x + b.w + pad && py >= b.y - pad && py <= b.y + b.h + pad;
}

const SAMPLES = 64;

/** Quadratic bezier sampled points between two node centers. */
function sampleCurve(a: Box, b: Box, curve: number): Array<[number, number]> {
  const dx = b.cx - a.cx;
  const dy = b.cy - a.cy;
  const dist = Math.hypot(dx, dy) || 1;
  const mx = a.cx + dx / 2 - (dy / dist) * curve * dist;
  const my = a.cy + dy / 2 + (dx / dist) * curve * dist;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const u = 1 - t;
    pts.push([
      u * u * a.cx + 2 * u * t * mx + t * t * b.cx,
      u * u * a.cy + 2 * u * t * my + t * t * b.cy,
    ]);
  }
  return pts;
}

/** Self-loop: a small arc bulging right from the node. */
function sampleLoop(a: Box): Array<[number, number]> {
  const sx = a.x + a.w + 2;
  const sy0 = a.cy - Math.min(18, a.h / 3);
  const sy1 = a.cy + Math.min(18, a.h / 3);
  const bulge = 46;
  const mx = sx + bulge;
  const my = (sy0 + sy1) / 2;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const u = 1 - t;
    pts.push([
      u * u * sx + 2 * u * t * mx + t * t * sx,
      u * u * sy0 + 2 * u * t * my + t * t * sy1,
    ]);
  }
  return pts;
}

/** Trim sampled points so the line starts/ends outside node boxes. */
function trim(pts: Array<[number, number]>, a: Box, b: Box): Array<[number, number]> {
  let start = 0;
  while (start < pts.length - 1 && inBox(pts[start][0], pts[start][1], a, 2)) start++;
  let end = pts.length - 1;
  while (end > start && inBox(pts[end][0], pts[end][1], b, 8)) end--;
  return pts.slice(start, end + 1);
}

function pointAt(pts: Array<[number, number]>, t: number): [number, number] {
  if (pts.length === 0) return [0, 0];
  const i = Math.min(Math.max(t, 0), 1) * (pts.length - 1);
  const lo = Math.floor(i);
  const hi = Math.min(Math.ceil(i), pts.length - 1);
  const f = i - lo;
  return [pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f];
}

function pathD(pts: Array<[number, number]>): string {
  if (pts.length === 0) return '';
  return 'M ' + pts.map(([x, y]) => `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`).join(' L ');
}

/* ── text helpers ───────────────────────────────────────────────────────── */

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const word of words) {
    if (cur && (cur + ' ' + word).length > maxChars) {
      lines.push(cur);
      cur = word;
    } else {
      cur = cur ? cur + ' ' + word : word;
    }
  }
  if (cur) lines.push(cur);
  return lines.slice(0, 3);
}

function wrapNote(text: string, width: number): string[] {
  const maxChars = Math.max(14, Math.floor((width - 20) / 6.3));
  return wrapText(text, maxChars);
}

/* ── component ──────────────────────────────────────────────────────────── */

export function SceneRenderer({ spec, label }: { spec: SceneSpec; label?: string }) {
  const w = spec.w ?? 760;
  const h = spec.h ?? 440;

  const nodes = useMemo(
    () => new Map(spec.elements.filter((e): e is SceneNode => e.kind === 'node').map((n) => [n.id, n])),
    [spec],
  );

  const isHidden = (el: SceneElement) => el.hidden === true;

  const edgeVisible = (fromId: string, toId: string) => {
    const from = nodes.get(fromId);
    const to = nodes.get(toId);
    if (fromId === toId) return !!from && !isHidden(from);
    return !!from && !!to && !isHidden(from) && !isHidden(to);
  };

  // Precompute geometry for visible edges.
  const edgeGeom = useMemo(() => {
    const map = new Map<string, Array<[number, number]>>();
    for (const el of spec.elements) {
      if (el.kind !== 'edge' || el.hidden) continue;
      const from = nodes.get(el.from);
      const to = nodes.get(el.to);
      if (!from || !to) continue;
      const fb = boxOf(from);
      const tb = boxOf(to);
      const pts = el.from === el.to ? sampleLoop(fb) : trim(sampleCurve(fb, tb, el.curve ?? 0), fb, tb);
      map.set(el.id, pts);
    }
    return map;
  }, [spec, nodes]);

  const zones = spec.elements.filter((e) => e.kind === 'zone');
  const edges = spec.elements.filter((e) => e.kind === 'edge');
  const tokens = spec.elements.filter((e) => e.kind === 'token');
  const nodeList = spec.elements.filter((e) => e.kind === 'node') as SceneNode[];
  const notes = spec.elements.filter((e) => e.kind === 'note');

  // Tokens parked at a node spread horizontally.
  const tokensAtNode = new Map<string, SceneElement[]>();
  for (const t of tokens) {
    if (t.kind === 'token' && t.at) {
      const arr = tokensAtNode.get(t.at) ?? [];
      arr.push(t);
      tokensAtNode.set(t.at, arr);
    }
  }

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="block h-auto w-full"
      role="img"
      aria-label={label}
      data-testid="scene"
    >
      <defs>
        <pattern id="sc-grid" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="1.2" cy="1.2" r="1.2" fill="var(--sc-grid)" />
        </pattern>
      </defs>
      <rect width={w} height={h} fill="url(#sc-grid)" />

      {zones.map((z) =>
        isHidden(z) ? null : (
          <g key={z.id} className={`sc-el sc-zone ${z.state ?? 'idle'}`} opacity={isHidden(z) ? 0 : 1}>
            <rect
              x={z.x}
              y={z.y}
              width={z.w}
              height={z.h}
              rx={14}
              fill={z.state === 'accent' ? 'var(--sc-accent-soft)' : 'transparent'}
              stroke="var(--sc-zone)"
              strokeDasharray="5 6"
            />
            <text
              x={z.x + 12}
              y={z.y + 18}
              fontSize={10.5}
              fill="var(--sc-sub)"
              className="font-mono uppercase tracking-wider"
            >
              {z.label}
            </text>
          </g>
        ),
      )}

      {edges.map((e) => {
        if (isHidden(e) || !edgeVisible(e.from, e.to)) return null;
        const pts = edgeGeom.get(e.id) ?? [];
        if (pts.length < 2) return null;
        const [tx, ty] = pts[pts.length - 1];
        const [bx, by] = pts[Math.max(0, pts.length - 3)];
        const angle = (Math.atan2(ty - by, tx - bx) * 180) / Math.PI;
        const dash = e.dashed ? { strokeDasharray: '4 5' } : {};
        const flow = e.state === 'active' || e.state === 'accent';
        // Self-loop labels sit to the right of the arc apex, clear of the node.
        const [mx, my] =
          e.from === e.to
            ? [Math.max(...pts.map((p) => p[0])) + 32, (pts[0][1] + pts[pts.length - 1][1]) / 2 - 4]
            : pointAt(pts, 0.5);
        return (
          <g key={e.id} className={`sc-el ${e.state ?? 'idle'}`}>
            <path
              d={pathD(pts)}
              fill="none"
              className={flow ? 'sc-flow' : undefined}
              stroke={
                e.state === 'error'
                  ? 'var(--sc-error)'
                  : flow
                    ? 'var(--sc-accent)'
                    : e.state === 'dim'
                      ? 'var(--sc-edge)'
                      : 'var(--sc-edge)'
              }
              strokeWidth={flow ? 2 : 1.6}
              opacity={e.state === 'dim' ? 0.55 : 1}
              {...dash}
            />
            <polygon
              points="0,-4.6 9,0 0,4.6"
              fill={
                e.state === 'error'
                  ? 'var(--sc-error)'
                  : flow
                    ? 'var(--sc-accent)'
                    : 'var(--sc-edge)'
              }
              transform={`translate(${tx} ${ty}) rotate(${angle})`}
            />
            {e.label ? (
              <g>
                <rect
                  x={mx - (e.label.length * 6.1) / 2 - 6}
                  y={my - 9}
                  width={e.label.length * 6.1 + 12}
                  height={17}
                  rx={8}
                  fill="var(--mp-surface)"
                  opacity={0.92}
                />
                <text
                  x={mx}
                  y={my + 3}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill={
                    e.state === 'error'
                      ? 'var(--sc-error)'
                      : flow
                        ? 'var(--sc-accent)'
                        : 'var(--sc-sub)'
                  }
                  className="font-mono"
                >
                  {e.label}
                </text>
              </g>
            ) : null}
          </g>
        );
      })}

      {tokens.map((t) => {
        if (t.kind !== 'token' || t.hidden) return null;
        let px: number | undefined;
        let py: number | undefined;
        if (t.on) {
          const pts = edgeGeom.get(t.on);
          const parentEdge = spec.elements.find((e) => e.kind === 'edge' && e.id === t.on);
          if (!pts || !parentEdge || parentEdge.kind !== 'edge' || !edgeVisible(parentEdge.from, parentEdge.to)) return null;
          [px, py] = pointAt(pts, t.t ?? 0);
        } else if (t.at) {
          const n = nodes.get(t.at);
          if (!n || n.hidden) return null;
          const b = boxOf(n);
          const siblings = tokensAtNode.get(t.at) ?? [];
          const idx = siblings.findIndex((s) => s.id === t.id);
          const spread = siblings.length > 1 ? (idx - (siblings.length - 1) / 2) * (t.label.length * 6.4 + 20) : 0;
          px = b.cx + spread;
          py = b.cy;
        } else if (t.x !== undefined && t.y !== undefined) {
          px = t.x;
          py = t.y;
        }
        if (px === undefined || py === undefined) return null;
        const tw = Math.max(36, t.label.length * 6.4 + 14);
        return (
          <g
            key={t.id}
            className={`sc-move sc-token ${t.state ?? 'accent'}`}
            transform={`translate(${px} ${py})`}
            opacity={t.hidden ? 0 : 1}
          >
            <rect
              x={-tw / 2}
              y={-11}
              width={tw}
              height={22}
              rx={10}
              fill={
                t.state === 'error'
                  ? 'var(--sc-error-soft)'
                  : t.state === 'success'
                    ? 'var(--sc-success-soft)'
                    : 'var(--sc-accent-soft)'
              }
              stroke={
                t.state === 'error'
                  ? 'var(--sc-error)'
                  : t.state === 'success'
                    ? 'var(--sc-success)'
                    : 'var(--sc-accent)'
              }
              strokeWidth={1.4}
            />
            <text
              x={0}
              y={3.5}
              textAnchor="middle"
              fontSize={10}
              className="font-mono"
              fill={
                t.state === 'error'
                  ? 'var(--sc-error)'
                  : t.state === 'success'
                    ? 'var(--sc-success)'
                    : 'var(--sc-accent)'
              }
            >
              {t.label}
            </text>
          </g>
        );
      })}

      {nodeList.map((n) => (
        <NodeView key={n.id} el={n} />
      ))}

      {notes.map((nt) => {
        if (nt.hidden) return null;
        const width = nt.w ?? 190;
        const bodyLines = wrapNote(nt.text, width);
        const titleLines = nt.title ? wrapText(nt.title, Math.floor((width - 20) / 7)) : [];
        const bh = 12 + titleLines.length * 15 + bodyLines.length * 14.5 + 10;
        return (
          <g key={nt.id} className={`sc-el sc-note ${nt.state ?? 'idle'}`}>
            <rect
              x={nt.x}
              y={nt.y}
              width={width}
              height={bh}
              rx={9}
              fill="var(--mp-surface)"
              stroke={
                nt.state === 'accent'
                  ? 'var(--sc-accent)'
                  : nt.state === 'error'
                    ? 'var(--sc-error)'
                    : nt.state === 'success'
                      ? 'var(--sc-success)'
                      : 'var(--sc-stroke)'
              }
              strokeWidth={nt.state && nt.state !== 'idle' && nt.state !== 'dim' ? 1.5 : 1}
              opacity={nt.state === 'dim' ? 0.55 : 1}
            />
            {titleLines.map((line, i) => (
              <text key={i} x={nt.x + 10} y={nt.y + 20 + i * 15} fontSize={11.5} fontWeight={600} fill="var(--sc-text)">
                {line}
              </text>
            ))}
            {bodyLines.map((line, i) => (
              <text
                key={i}
                x={nt.x + 10}
                y={nt.y + 20 + titleLines.length * 15 + i * 14.5}
                fontSize={10.5}
                fill="var(--sc-sub)"
              >
                {line}
              </text>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

/* ── node shapes ────────────────────────────────────────────────────────── */

function cloudPath(x: number, y: number, h: number): string {
  const x0 = x + 14;
  const yb = y + h - 10;
  return [
    `M ${x0} ${yb}`,
    `a 15 15 0 0 1 6 -27`,
    `a 21 21 0 0 1 40 -11`,
    `a 18 18 0 0 1 30 9`,
    `a 14 14 0 0 1 4 29`,
    `z`,
  ].join(' ');
}

function NodeView({ el }: { el: SceneNode }) {
  const b = boxOf(el);
  const state = el.state ?? 'idle';

  const stateColor =
    state === 'error'
      ? 'var(--sc-error)'
      : state === 'success'
        ? 'var(--sc-success)'
        : state === 'accent' || state === 'active'
          ? 'var(--sc-accent)'
          : undefined;

  const fill =
    state === 'error'
      ? 'var(--sc-error-soft)'
      : state === 'success'
        ? 'var(--sc-success-soft)'
        : state === 'accent' || state === 'active'
          ? 'var(--sc-accent-soft)'
          : 'var(--sc-fill)';

  const stroke = stateColor ?? 'var(--sc-stroke)';

  const maxLabelChars = Math.floor((b.w - 16) / 7.1);
  const labelLines = wrapText(el.label, Math.max(8, maxLabelChars));
  const labelY = b.cy - ((labelLines.length - 1) * 14) / 2 + 4.5;

  const body = (() => {
    switch (el.shape) {
      case 'rect':
        return <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={11} fill={fill} stroke={stroke} strokeWidth={1.6} />;
      case 'pill':
        return <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={b.h / 2} fill={fill} stroke={stroke} strokeWidth={1.6} />;
      case 'circle':
        return <circle cx={b.cx} cy={b.cy} r={b.w / 2} fill={fill} stroke={stroke} strokeWidth={1.6} />;
      case 'diamond':
        return (
          <polygon
            points={`${b.cx},${b.y} ${b.x + b.w},${b.cy} ${b.cx},${b.y + b.h} ${b.x},${b.cy}`}
            fill={fill}
            stroke={stroke}
            strokeWidth={1.6}
          />
        );
      case 'db': {
        const ry = 9;
        return (
          <g>
            <path
              d={`M ${b.x} ${b.y + ry} L ${b.x} ${b.y + b.h - ry} A ${b.w / 2} ${ry} 0 0 0 ${b.x + b.w} ${b.y + b.h - ry} L ${b.x + b.w} ${b.y + ry}`}
              fill={fill}
              stroke={stroke}
              strokeWidth={1.6}
            />
            <ellipse cx={b.cx} cy={b.y + ry} rx={b.w / 2} ry={ry} fill={fill} stroke={stroke} strokeWidth={1.6} />
          </g>
        );
      }
      case 'doc':
        return (
          <g>
            <path
              d={`M ${b.x} ${b.y} L ${b.x + b.w - 15} ${b.y} L ${b.x + b.w} ${b.y + 15} L ${b.x + b.w} ${b.y + b.h} L ${b.x} ${b.y + b.h} Z`}
              fill={fill}
              stroke={stroke}
              strokeWidth={1.6}
            />
            <path
              d={`M ${b.x + b.w - 15} ${b.y} L ${b.x + b.w - 15} ${b.y + 15} L ${b.x + b.w} ${b.y + 15}`}
              fill="none"
              stroke={stroke}
              strokeWidth={1.2}
              opacity={0.7}
            />
            <line x1={b.x + 10} y1={b.y + 34} x2={b.x + b.w - 10} y2={b.y + 34} stroke={stroke} strokeWidth={1} opacity={0.5} />
            <line x1={b.x + 10} y1={b.y + 44} x2={b.x + b.w - 18} y2={b.y + 44} stroke={stroke} strokeWidth={1} opacity={0.5} />
            <line x1={b.x + 10} y1={b.y + 54} x2={b.x + b.w - 24} y2={b.y + 54} stroke={stroke} strokeWidth={1} opacity={0.5} />
          </g>
        );
      case 'user':
        return (
          <g fill="none">
            <circle cx={b.cx} cy={b.y + 13} r={11} fill={fill} stroke={stroke} strokeWidth={1.6} />
            <path
              d={`M ${b.cx - 17} ${b.y + 56} C ${b.cx - 17} ${b.y + 33} ${b.cx + 17} ${b.y + 33} ${b.cx + 17} ${b.y + 56}`}
              fill={fill}
              stroke={stroke}
              strokeWidth={1.6}
            />
          </g>
        );
      case 'cloud':
        return <path d={cloudPath(b.x, b.y, b.h)} fill={fill} stroke={stroke} strokeWidth={1.6} />;
      case 'list':
        return (
          <g>
            <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={9} fill={fill} stroke={stroke} strokeWidth={1.6} />
            <rect x={b.x + 14} y={b.y + b.h - 44} width={b.w - 46} height={6} rx={3} fill={stroke} opacity={0.45} />
            <rect x={b.x + 14} y={b.y + b.h - 30} width={b.w - 28} height={6} rx={3} fill={stroke} opacity={0.3} />
            <rect x={b.x + 14} y={b.y + b.h - 16} width={b.w - 60} height={6} rx={3} fill={stroke} opacity={0.2} />
          </g>
        );
    }
  })();

  const labelAnchorY = el.shape === 'user' ? b.y + b.h + 14 : labelY;

  return (
    <g
      className={`sc-el sc-node ${state}${state === 'active' ? ' sc-pulse' : ''}`}
      opacity={el.hidden ? 0 : 1}
    >
      {body}
      {/* label(s) */}
      {el.shape === 'user' ? (
        <text x={b.cx} y={labelAnchorY} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--sc-text)">
          {el.label}
        </text>
      ) : (
        labelLines.map((line, i) => (
          <text
            key={i}
            x={b.cx}
            y={labelY + i * 14}
            textAnchor="middle"
            fontSize={12.5}
            fontWeight={600}
            fill={state === 'dim' ? 'var(--sc-sub)' : 'var(--sc-text)'}
          >
            {line}
          </text>
        ))
      )}
      {el.sublabel && el.shape !== 'user' ? (
        <text x={b.cx} y={labelY + labelLines.length * 14 + 2} textAnchor="middle" fontSize={10} fill="var(--sc-sub)" className="font-mono">
          {el.sublabel}
        </text>
      ) : null}
      {el.badge ? (
        <g>
          <circle
            cx={b.x + b.w - 4}
            cy={b.y + 4}
            r={12}
            fill={state === 'error' ? 'var(--sc-error)' : state === 'success' ? 'var(--sc-success)' : 'var(--sc-accent)'}
            stroke="var(--mp-surface)"
            strokeWidth={2}
          />
          <text
            x={b.x + b.w - 4}
            y={b.y + 8}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={700}
            fill="#ffffff"
            className="font-mono"
          >
            {el.badge}
          </text>
        </g>
      ) : null}
    </g>
  );
}
