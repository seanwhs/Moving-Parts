/**
 * Chapter 4 — Render. Bytes to pixels along the critical rendering path,
 * and the hydration pass that makes server HTML come alive.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const RENDER_TS = `// render.ts — the main thread pays for every layout you force

// BAD: read-write ping-pong. each read forces a synchronous
// layout because the write before it invalidated the tree
const cards = document.querySelectorAll<HTMLElement>(".card");
for (const el of cards) {
  const top = el.offsetTop;          // READ: forces layout
  el.style.top = \`\${top + 8}px\`;     // WRITE: dirties it again
}
// 40 cards = 40 layouts; the frame budget is 16ms

// GOOD: batch every read, then every write
const tops = Array.from(cards, (el) => el.offsetTop); // reads only
requestAnimationFrame(() => {
  for (let i = 0; i < cards.length; i++) {
    cards[i].style.top = \`\${tops[i] + 8}px\`;          // writes only
  }
});
// 1 layout, inside one animation frame

// find the offenders in production: tasks over 50ms delay paint
new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    console.log("long task:", Math.round(entry.duration), "ms");
  }
}).observe({ entryTypes: ["longtask"] });
`;

const HYDRATE_TSX = `// hydrate.tsx — attach behavior to markup the server already sent
import { useState } from "react";
import { hydrateRoot } from "react-dom/client";

function Counter({ initial }: { initial: number }) {
  // this handler only exists after the bundle has run
  const [count, setCount] = useState(initial);
  return <button onClick={() => setCount(count + 1)}>count: {count}</button>;
}

// the server's HTML is already on screen; hydration wires it up
// without re-rendering it
hydrateRoot(document.getElementById("root")!, <Counter initial={41} />);

// before hydration completes: painted, but clicks do nothing.
// some frameworks queue those clicks so they are not lost.

// server HTML must equal the first client render. when they
// differ, the client throws the server markup away and
// re-renders — the flicker users see on hydration mismatches
`;

/* ── s-ht-8: The critical rendering path ────────────────────────────────── */

const crpHtml = node('doc', 'html', 40, 50, 'index.html', { sublabel: 'bytes from the wire' });
const crpJs = node('doc', 'js', 40, 150, 'app.js', { sublabel: 'defer' });
const crpCss = node('doc', 'css', 40, 250, 'styles.css');
const crpDom = node('list', 'dom', 250, 55, 'DOM', { w: 130, sublabel: 'parsed tree' });
const crpCssom = node('list', 'cssom', 250, 250, 'CSSOM', { w: 130, sublabel: 'style rules' });
const crpLayout = node('rect', 'layout', 440, 145, 'layout', { sublabel: 'geometry pass' });
const crpZone = zone('z-paint', 565, 85, 180, 200, 'PAINT + COMPOSITE');
const crpPaint = node('pill', 'paint', 600, 175, 'paint', { sublabel: 'rasterize · composite' });
const crpEHd = edge('e-hd', 'html', 'dom', { label: 'parse' });
const crpECd = edge('e-cd', 'css', 'cssom', { label: 'parse' });
const crpEMerge = edge('e-merge', 'dom', 'layout', { label: 'render tree' });
const crpEMerge2 = edge('e-merge2', 'cssom', 'layout', { label: 'match rules' });
const crpEPl = edge('e-pl', 'layout', 'paint', { label: 'rasterize' });
const crpEJs = edge('e-js', 'js', 'dom', { label: 'later', dashed: true });

const crpLesson: Lesson = {
  id: 's-ht-8',
  title: 'The critical rendering path',
  minutes: 6,
  summary:
    'Bytes become pixels in a fixed order — DOM, CSSOM, render tree, layout, paint — and the path only runs forward: CSSOM blocks rendering, layout invalidations cost frames, and batching reads before writes is the fix.',
  code: [{ file: 'render.ts', lang: 'ts', source: RENDER_TS }],
  sources: [
    { title: 'MDN Web Docs — How browsers work (the rendering path)', url: 'https://developer.mozilla.org/en-US/docs/Web/Performance/How_browsers_work' },
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Stage', cost: 'Reflows' },
  steps: [
    {
      id: 'h8-1',
      beat: 'problem',
      label: 'Bytes arrived, screen blank',
      description:
        'The HTML is downloaded and the tab is still white. Between bytes and pixels sits an ordered pipeline the browser cannot reorder for you.',
      metrics: { context: 'bytes', cost: 'reflow 0' },
      scene: withStates(
        scene(crpHtml, crpCss, note('n0', 300, 330, 'Two documents arrive. Neither is a picture yet — the pipeline must run.', { w: 220, state: 'accent', title: 'Blank tab' })),
        { html: 'accent', css: 'accent' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [5] },
    },
    {
      id: 'h8-2',
      beat: 'technique',
      label: 'Parse HTML into the DOM',
      description:
        'The parser tokenizes the bytes and builds the DOM: the page\'s object model. Parsing is incremental, so rendering can start before the file ends.',
      metrics: { context: 'DOM', cost: 'reflow 0' },
      scene: withStates(
        scene(crpHtml, crpDom, crpEHd, token('t-parse', 'parse', { on: 'e-hd', t: 0.5 }, { state: 'accent' })),
        { html: 'active', 'e-hd': 'active', dom: 'accent' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [5, 6] },
    },
    {
      id: 'h8-3',
      beat: 'technique',
      label: 'CSSOM blocks, on purpose',
      description:
        'Stylesheets parse into the CSSOM, and the render tree waits for it. Unstyled HTML would flash wrong, so CSS is render-blocking by design.',
      metrics: { context: 'CSSOM', cost: 'reflow 0' },
      scene: withStates(
        scene(crpHtml, crpCss, crpDom, crpCssom, crpECd, token('t-parse2', 'parse', { on: 'e-cd', t: 0.5 }, { state: 'accent' })),
        { css: 'active', 'e-cd': 'active', cssom: 'accent', dom: 'dim' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [5, 7] },
    },
    {
      id: 'h8-4',
      beat: 'technique',
      label: 'Render tree = DOM x rules',
      description:
        'The browser walks the DOM and attaches matching CSSOM rules. Nodes with display:none drop out — they exist in the DOM, not on screen.',
      metrics: { context: 'render tree', cost: 'reflow 1' },
      scene: withStates(
        scene(crpHtml, crpCss, crpDom, crpCssom, crpLayout, crpEMerge, crpEMerge2, token('t-merge', 'render tree', { on: 'e-merge', t: 0.55 }, { state: 'accent' })),
        { dom: 'active', cssom: 'active', layout: 'accent', 'e-merge': 'active', 'e-merge2': 'active' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [7, 8] },
    },
    {
      id: 'h8-5',
      beat: 'technique',
      label: 'Layout: the geometry pass',
      description:
        'The render tree has no coordinates. Layout computes positions and sizes top-down; any style change invalidates some or all of it.',
      metrics: { context: 'layout', cost: 'reflow 1' },
      scene: withStates(
        scene(crpHtml, crpCss, crpDom, crpCssom, crpEMerge, crpEMerge2, badge(crpLayout, 'layout', 'reflow 1')),
        { layout: 'accent', dom: 'success', cssom: 'success' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [7, 10] },
    },
    {
      id: 'h8-6',
      beat: 'technique',
      label: 'Paint + composite',
      description:
        'Layers are rasterized into pixels, then composited on the GPU. Pure compositing — scrolling, transforms — can skip layout entirely.',
      metrics: { context: 'pixels', cost: 'reflow 1' },
      scene: withStates(
        scene(crpDom, crpCssom, crpLayout, crpZone, crpPaint, crpEPl, token('t-paint', 'paint', { on: 'e-pl', t: 0.55 }, { state: 'success' })),
        { 'z-paint': 'accent', paint: 'success', layout: 'success' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [14, 19] },
    },
    {
      id: 'h8-7',
      beat: 'insight',
      label: 'Order explains the advice',
      description:
        'CSS in the head exists so CSSOM parsing starts early; scripts that touch the DOM wait for it. The pipeline only runs forward — that is where the classic rules come from.',
      metrics: { context: 'pipeline', cost: 'reflow 1' },
      scene: withStates(
        scene(crpHtml, crpCss, crpDom, crpCssom, crpLayout, crpZone, crpPaint, note('n1', 300, 330, 'Every load-time rule of thumb is downstream of this five-stage order.', { w: 225, state: 'accent', title: 'Why the rules' })),
        { 'z-paint': 'success', layout: 'accent' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [3, 4] },
    },
    {
      id: 'h8-8',
      beat: 'technique',
      label: 'async and defer scripts',
      description:
        'A deferred script downloads without stopping the parser and runs before DOMContentLoaded. The parser keeps going; the JS waits its turn.',
      metrics: { context: 'defer', cost: 'reflow 1' },
      scene: withStates(
        scene(crpHtml, crpJs, crpCss, crpDom, crpCssom, crpEJs, token('t-defer', 'defer', { on: 'e-js', t: 0.5 }, { state: 'accent' })),
        { js: 'accent', 'e-js': 'active', html: 'dim', css: 'dim' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [5, 6] },
    },
    {
      id: 'h8-9',
      beat: 'case',
      label: 'Layout thrashing',
      description:
        'A loop that reads offsetTop then writes style, per card, forces a synchronous layout on every read. Forty cards, forty layouts, sixteen-millisecond budget gone.',
      metrics: { context: 'thrashing', cost: 'reflow 40' },
      scene: withStates(
        scene(crpDom, crpCssom, crpZone, crpPaint, crpEMerge, crpEMerge2, badge(crpLayout, 'layout', 'reflow 40'), note('n2', 300, 330, 'Read-write-read-write is the most expensive loop in the browser. render.ts shows the shape.', { w: 225, state: 'error', title: 'Jank' })),
        { layout: 'error', paint: 'error', 'e-merge': 'error', 'e-merge2': 'error' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [6, 7, 8, 9, 10] },
    },
    {
      id: 'h8-10',
      beat: 'technique',
      label: 'Batch reads, then writes',
      description:
        'Collect all the reads first, then apply all the writes inside one requestAnimationFrame. One invalidation, one layout, one frame.',
      metrics: { context: 'batched', cost: 'reflow 1' },
      scene: withStates(
        scene(crpDom, crpCssom, crpZone, crpPaint, badge(crpLayout, 'layout', 'reflow 1'), note('n3', 300, 330, 'Reads before writes. One rAF. The difference between 4fps and 60fps.', { w: 225, state: 'success', title: 'The fix' })),
        { layout: 'success', paint: 'success' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [12, 13, 14, 15, 16, 17, 18, 19] },
    },
    {
      id: 'h8-11',
      beat: 'technique',
      label: 'Measure before tuning',
      description:
        'PerformanceObserver catches long tasks; First Contentful Paint and Time to Interactive are the scorecard. Tune what the numbers name, not what feels slow.',
      metrics: { context: 'measured', cost: 'FCP 1.2s' },
      scene: withStates(
        scene(crpHtml, crpCss, crpDom, crpCssom, crpLayout, crpZone, crpPaint, note('n4', 300, 330, 'Long tasks over 50ms are where frames die. Find them, then batch them.', { w: 225, state: 'accent', title: 'Scorecard' })),
        { 'z-paint': 'accent', paint: 'accent' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [21, 22, 23, 24, 25, 26] },
    },
    {
      id: 'h8-12',
      beat: 'recap',
      label: 'Five stages, forward only',
      description:
        'DOM, CSSOM, render tree, layout, paint. CSSOM blocks, scripts defer, batches save frames — and measurement beats guessing every time.',
      metrics: { context: 'pixels', cost: 'reflow 1' },
      scene: withStates(
        scene(
          crpHtml,
          crpJs,
          crpCss,
          crpDom,
          crpCssom,
          crpLayout,
          crpZone,
          crpPaint,
          crpEHd,
          crpECd,
          crpEPl,
          note('r1', 200, 340, 'DOM + CSSOM = render tree.', { w: 190, title: '1 · Build' }),
          note('r2', 410, 355, 'Layout then paint, in order.', { w: 190, title: '2 · Draw' }),
          note('r3', 555, 340, 'Batch reads before writes.', { w: 190, title: '3 · Protect' }),
        ),
        { dom: 'success', cssom: 'success', layout: 'success', paint: 'success', 'z-paint': 'success' },
      ),
      codeRef: { file: 'render.ts', highlightLines: [12, 14] },
    },
  ],
};

/* ── s-ht-9: Hydration ──────────────────────────────────────────────────── */

const hyServer = node('cloud', 'srv', 30, 60, 'server', { w: 130, sublabel: 'sends static HTML' });
const hyMarkup = node('doc', 'markup', 210, 50, 'static HTML', { w: 130, sublabel: 'painted at ~200ms' });
const hyRoot = node('rect', 'root', 400, 140, '#root', { sublabel: 'server markup in DOM' });
const hyBundle = node('doc', 'bundle', 30, 300, 'bundle.js', { sublabel: 'framework + app' });
const hyH1 = node('pill', 'h1', 580, 60, 'onClick', { w: 100 });
const hyH2 = node('pill', 'h2', 580, 140, 'onChange', { w: 100 });
const hyH3 = node('pill', 'h3', 580, 220, 'onSubmit', { w: 100 });
const hyUser = node('user', 'user', 30, 150, 'user', { sublabel: 'clicks the counter' });
const hyESend = edge('e-send', 'srv', 'markup', { label: 'send' });
const hyEParse = edge('e-parse', 'markup', 'root', { label: 'parse' });
const hyEDl = edge('e-dl', 'bundle', 'root', { label: 'download + eval' });
const hyEAt1 = edge('e-at1', 'root', 'h1', { label: 'attach' });
const hyEAt2 = edge('e-at2', 'root', 'h2', { label: 'attach' });
const hyEAt3 = edge('e-at3', 'root', 'h3', { label: 'attach' });

const hydrateLesson: Lesson = {
  id: 's-ht-9',
  title: 'Hydration',
  minutes: 5,
  summary:
    'Server-rendered HTML paints fast but does nothing until the framework bundle hydrates it: walking the DOM, matching the component tree, and attaching event handlers one node at a time.',
  code: [{ file: 'hydrate.tsx', lang: 'tsx', source: HYDRATE_TSX }],
  sources: [
    { title: 'MDN Web Docs — How browsers work (client-side rendering)', url: 'https://developer.mozilla.org/en-US/docs/Web/Performance/How_browsers_work' },
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Interactive', cost: 'TTI' },
  steps: [
    {
      id: 'h9-1',
      beat: 'problem',
      label: 'Painted but dead',
      description:
        'The server-rendered page paints in 200 milliseconds. The user clicks the counter button. Nothing happens — and the network tab shows a large bundle still loading.',
      metrics: { context: 'painted', cost: 'TTI pending' },
      scene: withStates(
        scene(hyServer, hyMarkup, hyRoot, hyEParse, note('n0', 190, 330, 'Markup on screen, zero listeners attached. Static HTML cannot respond to clicks.', { w: 220, state: 'error', title: 'The gap' })),
        { markup: 'accent', root: 'accent' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [15, 16] },
    },
    {
      id: 'h9-2',
      beat: 'technique',
      label: 'Markup arrives first',
      description:
        'Server-side rendering ships complete HTML: the browser paints it without waiting for any JavaScript.',
      metrics: { context: 'FCP 200ms', cost: 'TTI pending' },
      scene: withStates(
        scene(hyServer, hyMarkup, hyRoot, hyESend, hyEParse, token('t-send', 'HTML', { on: 'e-send', t: 0.5 }, { state: 'success' })),
        { srv: 'active', 'e-send': 'active', markup: 'success' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [11, 12, 13] },
    },
    {
      id: 'h9-3',
      beat: 'technique',
      label: 'The bundle downloads',
      description:
        'The framework, the components and the app code arrive in the background, parse and evaluate. Nothing on screen changes yet.',
      metrics: { context: 'loading', cost: '180 kB' },
      scene: withStates(
        scene(hyServer, hyMarkup, hyBundle, hyEParse, hyEDl, badge(hyRoot, 'root', 'parse+eval'), token('t-bundle', 'js', { on: 'e-dl', t: 0.45 }, { state: 'accent' })),
        { bundle: 'accent', 'e-dl': 'active' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [2, 3] },
    },
    {
      id: 'h9-4',
      beat: 'technique',
      label: 'Hydration: wire by matching',
      description:
        'hydrateRoot walks the existing DOM and matches it against the component tree. Where they agree, it attaches event handlers instead of rebuilding markup.',
      metrics: { context: 'hydrating', cost: '180 kB' },
      scene: withStates(
        scene(hyMarkup, hyRoot, hyBundle, hyH1, hyEParse, hyEDl, hyEAt1, token('t-attach', 'attach', { on: 'e-at1', t: 0.5 }, { state: 'accent' })),
        { root: 'active', h1: 'accent', 'e-at1': 'active' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [5, 6, 7, 8, 13] },
    },
    {
      id: 'h9-5',
      beat: 'technique',
      label: 'Handlers light up',
      description:
        'onClick, onChange, onSubmit each get bound to their nodes. The page looks identical to the previous frame; its behavior has changed completely.',
      metrics: { context: 'hydrated', cost: 'TTI 1.4s' },
      scene: withStates(
        scene(hyMarkup, hyRoot, hyEAt1, hyEAt2, hyEAt3, badge(hyH1, 'h1', 'on'), badge(hyH2, 'h2', 'on'), badge(hyH3, 'h3', 'on')),
        { root: 'success', h1: 'success', h2: 'success', h3: 'success' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [5, 6, 7, 8] },
    },
    {
      id: 'h9-6',
      beat: 'technique',
      label: 'Now the click works',
      description:
        'A click now reaches the attached handler and state updates in place. The same pixel position, finally interactive.',
      metrics: { context: 'interactive', cost: 'TTI 1.4s' },
      scene: withStates(
        scene(hyUser, hyRoot, hyH1, hyH2, hyH3, hyEAt1, hyEAt2, hyEAt3, token('t-click', 'click', { at: 'h1' }, { state: 'success' })),
        { user: 'active', h1: 'success', root: 'success' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'h9-7',
      beat: 'insight',
      label: 'FCP is not TTI',
      description:
        'First Contentful Paint says something is visible; Time to Interactive says it responds. Hydration is exactly the distance between those two numbers.',
      metrics: { context: 'gap', cost: 'FCP 0.2s / TTI 1.4s' },
      scene: withStates(
        scene(hyMarkup, hyRoot, hyBundle, hyH1, hyH2, hyH3, note('n1', 190, 330, 'Users judge FCP with their eyes and TTI with their cursor. Ship both numbers.', { w: 225, state: 'accent', title: 'Two clocks' })),
        { markup: 'accent', root: 'accent' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [15, 16, 17] },
    },
    {
      id: 'h9-8',
      beat: 'technique',
      label: 'Partial hydration',
      description:
        'Islands architecture hydrates only the interactive parts — a search box, a menu. The other thirty-seven nodes of static HTML keep costing nothing.',
      metrics: { context: 'islands', cost: 'TTI 0.6s' },
      scene: withStates(
        scene(hyMarkup, hyH1, hyH2, hyH3, hyEAt1, hyEAt2, hyEAt3, badge(hyRoot, 'root', '3/40 nodes'), note('n2', 190, 330, 'Hydrate what clicks; leave what does not. The bundle shrinks with the behavior.', { w: 225, state: 'accent', title: 'Islands' })),
        { h1: 'accent', root: 'accent', h2: 'dim', h3: 'dim' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [13] },
    },
    {
      id: 'h9-9',
      beat: 'case',
      label: 'Hydration mismatch',
      description:
        'The server rendered count: 41, but the client\'s first render computes 42 from a new cookie. React discards the server markup and re-renders everything — the flicker users see.',
      metrics: { context: 'mismatch', cost: 'full re-render' },
      scene: withStates(
        scene(hyMarkup, hyRoot, hyBundle, hyH1, hyH2, hyH3, hyEAt1, hyEAt2, hyEAt3, note('n3', 190, 330, 'Server HTML and first client render must agree exactly, or the client throws the server\'s work away.', { w: 225, state: 'error', title: 'Wasted paint' })),
        { root: 'error', markup: 'error', 'e-at1': 'error', 'e-at2': 'error', 'e-at3': 'error' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [18, 19, 20, 21] },
    },
    {
      id: 'h9-10',
      beat: 'case',
      label: 'Cost scales with the page',
      description:
        'Hydration cost grows with every interactive node: a 900kB bundle walking ten thousand nodes is a phone fan. Streaming SSR, islands and resumability exist because of this curve.',
      metrics: { context: 'too big', cost: 'TTI 4s+' },
      scene: withStates(
        scene(hyMarkup, hyRoot, hyH1, hyH2, hyH3, badge(hyBundle, 'bundle', '900 kB'), note('n4', 190, 330, 'Every framework\'s rendering story is really an answer to this cost curve.', { w: 225, state: 'error', title: 'The bill' })),
        { bundle: 'error', root: 'error' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [2, 3, 13] },
    },
    {
      id: 'h9-11',
      beat: 'recap',
      label: 'Markup, then behavior',
      description:
        'Server HTML paints immediately; the bundle hydrates it by matching and attaching, not re-rendering. Keep the two renders identical and the interactive set small.',
      metrics: { context: 'interactive', cost: 'TTI 1.4s' },
      scene: withStates(
        scene(
          hyServer,
          hyMarkup,
          hyRoot,
          hyBundle,
          hyH1,
          hyH2,
          hyH3,
          hyESend,
          hyEDl,
          hyEAt1,
          hyEAt2,
          hyEAt3,
          note('r1', 60, 200, 'Static HTML paints first.', { w: 185, title: '1 · Paint' }),
          note('r2', 260, 220, 'Hydration attaches handlers.', { w: 195, title: '2 · Wire' }),
          note('r3', 460, 200, 'Match exactly, hydrate little.', { w: 195, title: '3 · Discipline' }),
        ),
        { markup: 'success', root: 'success', h1: 'success', h2: 'success', h3: 'success' },
      ),
      codeRef: { file: 'hydrate.tsx', highlightLines: [13, 15] },
    },
  ],
};

export const ch4: Chapter = {
  id: 'ch-render',
  title: 'Render',
  blurb: 'The five-stage path from bytes to pixels, and the wiring pass that makes markup interactive.',
  lessons: [crpLesson, hydrateLesson],
};
