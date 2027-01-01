/**
 * Chapter 2 — Layers. The same axiom running at three distances: nanometers
 * from the CPU core (cache lines and locality), kilometers from the visitor
 * (CDN edges and response headers), and milliseconds from the application
 * (a memoization layer that must survive its own misses).
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const MATRIX_BENCH = `// matrix_bench.ts -- same reads, different order: locality decides the speed.
const N = 512;
const a = new Float64Array(N * N);

// row-major: the inner loop walks memory in order, so every cache
// line is fully used before the next one is fetched.
function rowSum(): number {
  let sum = 0;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) sum += a[i * N + j];
  }
  return sum;
}

// column-major: the inner loop jumps N floats between reads, so every
// touch lands on a new cache line that dies half-used.
function colSum(): number {
  let sum = 0;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) sum += a[i * N + j];
  }
  return sum;
}

function time(fn: () => number, label: string): void {
  const t0 = performance.now();
  fn();
  const ms = performance.now() - t0;
  console.log(label, ms.toFixed(0), "ms");
}

time(rowSum, "row-major");    // a few ms for the same math
time(colSum, "column-major"); // often 2-5x slower: the lines are wasted
`;

const PERF_STAT = `# perf_stat.sh -- do not guess: count the cache misses
# one binary, two loop orders, one counter each

perf stat -e cycles,cache-misses ./node matrix_bench.js

#  Performance counter stats for 'row-major build':
#      1,203,441,772      cycles
#             41,208      cache-misses        <- 0.003% of all reads

#  Performance counter stats for 'column-major build':
#      4,987,220,834      cycles
#        189,556,102      cache-misses        <- every read a new line

# 4x the cycles for identical arithmetic: the hardware did not change,
# the ORDER of the reads did. Profile before you optimize.
`;

const CDN_HEADERS = `# cdn_headers.sh -- the edge obeys the headers the origin sends
# ask for headers only, and read what the cache is allowed to do

$ curl -sI https://shop.example.com/assets/app-9f31.css | grep -Ei "cache|age|cf-"
cache-control: public, max-age=31536000, immutable
age: 84321                # seconds this copy has already sat at the edge
cf-cache-status: HIT      # served by the edge; the origin never saw this

$ curl -sI https://shop.example.com/account | grep -Ei "cache|set-"
cache-control: private, no-store
set-cookie: session=...   # personal data: never parked on a shared edge

# the vocabulary the origin speaks to every layer below it:
#   max-age=N                 any cache may keep the copy for N seconds
#   private                   one user's copy: browser yes, shared edges no
#   no-store                  do not keep it at all
#   s-maxage=N                the shared cache's own TTL, above max-age
#   stale-while-revalidate=N  serve the old copy, refresh in the background
`;

const SINGLEFLIGHT = `// singleflight.ts -- one miss loads; every other caller waits on the same promise.
type Loader<K, V> = (key: K) => Promise<V>;

export class SingleFlightCache<K, V> {
  private store = new Map<K, { value: V; expiresAt: number }>();
  private inflight = new Map<K, Promise<V>>();

  constructor(private loader: Loader<K, V>, private ttlMs = 60_000) {}

  get(key: K): Promise<V> {
    const hit = this.store.get(key);
    if (hit && Date.now() < hit.expiresAt) return Promise.resolve(hit.value);

    const loading = this.inflight.get(key);
    if (loading) return loading;             // five callers, one origin query

    const job = this.loader(key).then((value) => {
      this.store.set(key, { value, expiresAt: Date.now() + this.jittered() });
      this.inflight.delete(key);
      return value;
    });
    this.inflight.set(key, job);
    return job;
  }

  // a fixed TTL means popular keys expire in sync -- a stampede you
  // scheduled yourself. Jitter spreads the expiries apart.
  private jittered(): number {
    const spread = this.ttlMs * 0.1 * (2 * Math.random() - 1);
    return this.ttlMs + spread;
  }
}
`;

/* ── s-ca-3: CPU caches ─────────────────────────────────────────────────── */

const cCore = node('rect', 'core', 60, 255, 'cpu core', { w: 150, sublabel: 'runs the loop' });
const cL1 = node('rect', 'l1', 300, 255, 'L1', { w: 110, sublabel: '~4 cycles' });
const cL2 = node('rect', 'l2', 450, 255, 'L2', { w: 100, sublabel: '~14 cycles' });
const cRam = node('db', 'ram', 610, 240, 'RAM', { sublabel: '~200 cycles' });
const cZhier = zone('z-hier', 280, 228, 460, 100, 'THE HIERARCHY');
const cEc1 = edge('e-c1', 'core', 'l1', { label: 'load' });
const cE12 = edge('e-12', 'l1', 'l2', { label: 'miss' });
const cE2r = edge('e-2r', 'l2', 'ram', { label: 'miss' });
const cEfill = edge('e-fill', 'ram', 'l1', { label: '64 B line', dashed: true, curve: -0.35 });

function arrayDoc(id: string, x: number, label: string, sub?: string): ReturnType<typeof node> {
  return node('doc', id, x, 30, label, { w: 70, h: 84, sublabel: sub });
}
const cA0 = arrayDoc('a0', 40, 'a[0]', 'one line');
const cA1 = arrayDoc('a1', 120, 'a[1]');
const cA2 = arrayDoc('a2', 200, 'a[2]');
const cA3 = arrayDoc('a3', 280, 'a[3]');
const cA4 = arrayDoc('a4', 360, 'a[4]');
const cA5 = arrayDoc('a5', 440, 'a[5]');
const cA6 = arrayDoc('a6', 520, 'a[6]');
const cA7 = arrayDoc('a7', 600, 'a[7]');
const cA8 = arrayDoc('a8', 680, 'a[8]', 'next line');

const cpuLesson: Lesson = {
  id: 's-ca-3',
  title: 'CPU caches',
  minutes: 6,
  summary:
    'Your CPU already runs the biggest cache hierarchy you own: L1 answers in 4 cycles, RAM in 200 — so walking memory in line order is worth more than any clever algorithm tweak.',
  code: [
    { file: 'matrix_bench.ts', lang: 'ts', source: MATRIX_BENCH },
    { file: 'perf_stat.sh', lang: 'bash', source: PERF_STAT },
  ],
  sources: [
    { title: 'Cloudflare: What is caching?', url: 'https://www.cloudflare.com/learning/cdn/what-is-caching/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Locality', cost: 'Cycles/read' },
  steps: [
    {
      id: 'ca3-1',
      beat: 'problem',
      label: 'A loop over numbers',
      description:
        'Start with the humblest program there is: sum an array. Eight numbers in a row, one loop counter. The interesting question is what happens between the core and the memory.',
      metrics: { context: 'reads: 1', cost: 'cycles: 0' },
      scene: withStates(
        scene(
          cCore, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8,
          token('idx', 'i=0', { x: 75, y: 72 }, { state: 'accent' }),
          note('n1', 250, 355, 'Sum an array: the loop reads every element exactly once, in order.', { w: 230, title: 'The loop' }),
        ),
        { core: 'active' },
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [7, 8, 9, 10] },
    },
    {
      id: 'ca3-2',
      beat: 'technique',
      label: 'First read: double miss',
      description:
        'The core asks for a[0]. L1 does not have it, L2 does not either, so the request falls all the way to RAM: about two hundred cycles before the first byte moves.',
      metrics: { context: 'reads: 1', cost: 'cycles: ~218' },
      scene: badge(
        withStates(
          scene(
            cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEc1, cE12, cE2r,
            token('t1', 'load', { on: 'e-c1', t: 0.5 }, { state: 'accent' }),
            token('t2', 'fetch', { on: 'e-2r', t: 0.5 }, { state: 'active' }),
          ),
          { 'z-hier': 'accent', l1: 'active', 'e-c1': 'active' },
        ),
        'l1', 'miss',
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [9, 10] },
    },
    {
      id: 'ca3-3',
      beat: 'technique',
      label: 'A line, not a byte',
      description:
        'RAM does not send one number; it sends the whole 64-byte line that contains a[0]. Seven neighbours ride along for free — that is spatial locality, and it is the hardware betting you will read them next.',
      metrics: { context: 'line fill', cost: 'cycles: ~218' },
      scene: badge(
        withStates(
          scene(
            cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEc1, cEfill,
            token('t3', '64 B', { on: 'e-fill', t: 0.5 }, { state: 'accent' }),
            note('n2', 250, 355, 'The line brings a[0]..a[7] together. The neighbours ride along for free.', { w: 235, state: 'accent', title: 'Spatial locality' }),
          ),
          { l1: 'accent', ram: 'active' },
        ),
        'l1', '64 B line',
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [5, 6] },
    },
    {
      id: 'ca3-4',
      beat: 'technique',
      label: 'Seven hits in a row',
      description:
        'a[1] through a[7] are now in L1, four cycles each. The loop is still the same loop — the hardware quietly made it thirty times faster.',
      metrics: { context: 'in L1', cost: 'cycles: ~246' },
      scene: badge(
        withStates(
          scene(
            cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEc1,
            token('idx', 'i=4', { x: 395, y: 72 }, { state: 'success' }),
          ),
          { l1: 'success', core: 'active' },
        ),
        'l1', 'hit x7',
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [10] },
    },
    {
      id: 'ca3-5',
      beat: 'technique',
      label: 'Cross the line boundary',
      description:
        'a[8] lives on the next line, so L1 misses again — but this time L2 answers in about fourteen cycles instead of RAM at two hundred.',
      metrics: { context: 'L2 hit', cost: 'cycles: ~260' },
      scene: badge(
        withStates(
          scene(
            cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEc1, cE12,
            token('idx', 'i=8', { x: 715, y: 72 }, { state: 'accent' }),
            token('t4', 'miss', { on: 'e-12', t: 0.5 }, { state: 'active' }),
          ),
          { l1: 'active', l2: 'active', 'e-12': 'active' },
        ),
        'l1', 'miss',
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [10] },
    },
    {
      id: 'ca3-6',
      beat: 'technique',
      label: 'L2 answers, RAM fills',
      description:
        'L2 hands over the second line, and a fresh 64 bytes land in L1. Each level is bigger and slower; the misses pay only the next level down, not the whole way.',
      metrics: { context: '2 lines in', cost: 'cycles: ~274' },
      scene: badge(
        withStates(
          scene(
            cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEfill,
            token('t5', 'line 2', { on: 'e-fill', t: 0.5 }, { state: 'success' }),
          ),
          { l2: 'success', l1: 'success' },
        ),
        'l2', 'hit',
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [16, 17] },
    },
    {
      id: 'ca3-7',
      beat: 'technique',
      label: 'RAM moves lines, not bytes',
      description:
        'Even the last level refuses to deal in single bytes: memory buses move full lines. Every part of the machine is betting on your next read being near your last one.',
      metrics: { context: '2 lines in', cost: 'cycles: ~274' },
      scene: withStates(
        scene(
          cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEfill,
          token('t6', '64 B', { on: 'e-fill', t: 0.8 }, { state: 'accent' }),
          note('n3', 250, 355, 'RAM moves 64 B at a time too. The whole hierarchy bets on your next read.', { w: 240, title: 'Bulk moves' }),
        ),
        { ram: 'active' },
      ),
      codeRef: { file: 'perf_stat.sh', highlightLines: [4] },
    },
    {
      id: 'ca3-8',
      beat: 'insight',
      label: 'Locality: time and space',
      description:
        'Two properties decide everything: temporal locality (you will read it again soon) and spatial locality (you will read its neighbours). Memory in order has both; that is why the loop flies.',
      metrics: { context: 'locality: 2x', cost: 'cycles: ~4' },
      scene: withStates(
        scene(
          cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEc1,
          note('n4', 250, 355, 'Temporal: read it again soon. Spatial: read its neighbours. Sequential reads have both.', { w: 245, state: 'accent', title: 'Locality' }),
        ),
        { l1: 'accent' },
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [1] },
    },
    {
      id: 'ca3-9',
      beat: 'case',
      label: 'Same data, wrong order',
      description:
        'Walk the same matrix column by column and every single read lands on a fresh line. Identical arithmetic, ten times the cycles — the hardware never changed, the order did.',
      metrics: { context: 'column-major', cost: 'cycles: 10x' },
      scene: withStates(
        scene(
          cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cE12, cE2r,
          token('i1', 'i=0', { x: 75, y: 72 }, { state: 'active' }),
          token('j1', 'j=1', { x: 715, y: 72 }, { state: 'error' }),
          note('n5', 250, 355, 'Column-major touches a new line per read; each line dies half-used.', { w: 235, state: 'error', title: 'Wasted lines' }),
        ),
        { l1: 'error', 'e-12': 'error' },
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [19] },
    },
    {
      id: 'ca3-10',
      beat: 'case',
      label: 'Pointers defeat lines',
      description:
        'A linked list scatters its nodes anywhere the allocator likes, so every hop is a fresh miss and the neighbours on the line are useless. Pointer chasing is the anti-pattern the cache line cannot save.',
      metrics: { context: 'pointer chase', cost: 'cycles: ~600' },
      scene: withStates(
        scene(
          cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cE2r,
          node('doc', 'p1', 80, 128, 'node 1', { w: 80, h: 56, state: 'error' }),
          node('doc', 'p2', 320, 128, 'node 2', { w: 80, h: 56, state: 'error' }),
          node('doc', 'p3', 560, 128, 'node 3', { w: 80, h: 56, state: 'error' }),
          edge('e-p12', 'p1', 'p2', { label: 'next', dashed: true, state: 'error' }),
          edge('e-p23', 'p2', 'p3', { label: 'next', dashed: true, state: 'error' }),
          token('hop', 'hop', { on: 'e-p12', t: 0.5 }, { state: 'error' }),
          note('n6', 250, 355, 'Each node lands on a random line: every hop pays the full miss price.', { w: 240, state: 'error', title: 'Chasing' }),
        ),
        { l1: 'error' },
      ),
      codeRef: { file: 'perf_stat.sh', highlightLines: [12] },
    },
    {
      id: 'ca3-11',
      beat: 'technique',
      label: 'Measure, do not guess',
      description:
        'The hardware exposes its counters: perf stat prints cache-misses and cycles side by side. Two loop orders, one binary, and the truth is in the numbers, not in intuition.',
      metrics: { context: 'miss 0.003%', cost: 'cycles: 1.2B' },
      scene: badge(
        withStates(
          scene(
            cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8, cEc1,
            note('n7', 250, 355, 'perf stat: 41 thousand misses walking rows, 189 million walking columns.', { w: 240, state: 'accent', title: 'Counters' }),
          ),
          { l1: 'accent' },
        ),
        'l1', 'miss 0.003%',
      ),
      codeRef: { file: 'perf_stat.sh', highlightLines: [4, 8, 12] },
    },
    {
      id: 'ca3-12',
      beat: 'recap',
      label: 'Walk memory in order',
      description:
        'Before reaching for a better algorithm, check the access order: sequential reads turn L1 into a 30x accelerator, and scattered ones turn it off. Profile the loop you already have.',
      metrics: { context: 'row-major', cost: 'cycles: ~4/read' },
      scene: withStates(
        scene(
          cCore, cZhier, cL1, cL2, cRam, cA0, cA1, cA2, cA3, cA4, cA5, cA6, cA7, cA8,
          note('r1', 60, 360, '1 · Lines move in bulk; read them in order.', { w: 205, title: 'Takeaway' }),
          note('r2', 300, 360, '2 · Scattered access wastes every line.', { w: 205, title: 'Takeaway' }),
          note('r3', 530, 360, '3 · perf counters beat intuition.', { w: 185, title: 'Takeaway' }),
        ),
        { core: 'success', l1: 'success', l2: 'success', ram: 'success' },
      ),
      codeRef: { file: 'matrix_bench.ts', highlightLines: [10, 19] },
    },
  ],
};

/* ── s-ca-4: CDN edges ──────────────────────────────────────────────────── */

const du = node('user', 'u', 30, 170, 'visitor', { sublabel: 'Europe' });
const du2 = node('user', 'u2', 30, 310, 'visitor', { sublabel: 'Asia' });
const dE1 = node('db', 'e1', 280, 55, 'edge · Frankfurt', { sublabel: 'nearest POP' });
const dE2 = node('db', 'e2', 280, 260, 'edge · Singapore', { sublabel: 'other POP' });
const dOrigin = node('cloud', 'origin', 590, 155, 'origin', { sublabel: 'US East · 140 ms' });
const dHdr = node('doc', 'hdr', 470, 30, 'response headers', { w: 150, h: 90, sublabel: 'cache-control: ...' });
const dHdrPriv = node('doc', 'hdr', 470, 30, 'response headers', { w: 150, h: 90, sublabel: 'private, no-store' });
const dEuo = edge('e-uo', 'u', 'origin', { label: '140 ms', curve: 0.2 });
const dEue1 = edge('e-ue1', 'u', 'e1', { label: '12 ms' });
const dEue2 = edge('e-ue2', 'u2', 'e2', { label: '62 ms' });
const dE1o = edge('e-e1o', 'e1', 'origin', { label: '140 ms', dashed: true });
const dE2o = edge('e-e2o', 'e2', 'origin', { label: '45 ms', dashed: true });

const cdnLesson: Lesson = {
  id: 's-ca-4',
  title: 'CDN edges',
  minutes: 6,
  summary:
    'A CDN is the cache axiom at ocean scale: copies parked in edge POPs serve repeat visitors in milliseconds, response headers decide what may stick, and the origin only pays for cold and personal paths.',
  code: [{ file: 'cdn_headers.sh', lang: 'bash', source: CDN_HEADERS }],
  sources: [
    { title: 'Cloudflare: What is caching?', url: 'https://www.cloudflare.com/learning/cdn/what-is-caching/' },
    { title: 'MDN: HTTP caching', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Edge hit rate', cost: 'p95 TTFB' },
  steps: [
    {
      id: 'ca4-1',
      beat: 'problem',
      label: 'Every visitor crosses the ocean',
      description:
        'One origin serves the whole planet, and every request pays the physics: 140 milliseconds of round trip before a single byte of the page can render.',
      metrics: { context: 'edge: none', cost: 'p95 140 ms' },
      scene: withStates(
        scene(
          du, dOrigin, dEuo,
          token('t1', 'request', { on: 'e-uo', t: 0.5 }, { state: 'accent' }),
          note('n1', 90, 60, 'One origin, one ocean: every visitor pays the same 140 ms round trip.', { w: 210, title: 'The physics' }),
        ),
        { u: 'active', origin: 'active', 'e-uo': 'active' },
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [1, 2] },
    },
    {
      id: 'ca4-2',
      beat: 'technique',
      label: 'Park copies at the edge',
      description:
        'A CDN runs racks of caches in datacenters near the users. Each edge POP is just the axiom again: a copy of the origin, placed where the RTT is small.',
      metrics: { context: 'edge: none', cost: 'p95 140 ms' },
      scene: withStates(
        scene(du, dE1, dE2, dOrigin, dEue1, dE1o, dE2o),
        { e1: 'accent', e2: 'accent' },
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [1] },
    },
    {
      id: 'ca4-3',
      beat: 'technique',
      label: 'The first visitor pays',
      description:
        'The first request for a page finds nothing at the edge, so the edge fetches from the origin and the visitor eats the full 152 ms. Every cache makes the first user subsidize the rest.',
      metrics: { context: 'edge: cold', cost: 'p95 152 ms' },
      scene: badge(
        withStates(
          scene(
            du, dE1, dOrigin, dEue1, dE1o,
            token('t2', 'miss', { on: 'e-ue1', t: 0.5 }, { state: 'error' }),
            token('t3', 'fetch', { on: 'e-e1o', t: 0.5 }, { state: 'active' }),
          ),
          { e1: 'active', 'e-ue1': 'error', origin: 'active' },
        ),
        'e1', 'miss',
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [4, 5] },
    },
    {
      id: 'ca4-4',
      beat: 'technique',
      label: 'Stored 12 ms away',
      description:
        'The response now sits on the edge disk, twelve milliseconds from the visitor. The expensive round trip happened once and is banked.',
      metrics: { context: 'edge: 1 obj', cost: 'p95 152 ms' },
      scene: badge(
        withStates(
          scene(du, dE1, dOrigin, dEue1, dE1o),
          { e1: 'success', origin: 'dim' },
        ),
        'e1', '1 object',
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [5, 6] },
    },
    {
      id: 'ca4-5',
      beat: 'technique',
      label: 'Everyone else: 12 ms',
      description:
        'Every later visitor hits the copy and starts rendering in twelve milliseconds. The origin never sees them; its load drops to the miss rate.',
      metrics: { context: 'edge: warm', cost: 'p95 12 ms' },
      scene: badge(
        withStates(
          scene(
            du, dE1, dOrigin, dEue1,
            token('t4', 'hit', { on: 'e-ue1', t: 0.5 }, { state: 'success' }),
          ),
          { e1: 'success', 'e-ue1': 'active', origin: 'dim' },
        ),
        'e1', 'hit',
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [7] },
    },
    {
      id: 'ca4-6',
      beat: 'technique',
      label: 'The far side of the world',
      description:
        'A visitor in Asia is nowhere near Frankfurt, so the CDN fills a second POP there. Each edge caches independently; distance is served by placement, not by one global copy.',
      metrics: { context: 'edges: 2', cost: 'p95 62 ms' },
      scene: badge(
        withStates(
          scene(
            du, du2, dE1, dE2, dOrigin, dEue1, dEue2, dE1o, dE2o,
            token('t5', 'hit', { on: 'e-ue2', t: 0.5 }, { state: 'success' }),
          ),
          { u2: 'active', e2: 'success', 'e-ue2': 'active' },
        ),
        'e2', 'hit',
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [1, 7] },
    },
    {
      id: 'ca4-7',
      beat: 'technique',
      label: 'Headers decide what sticks',
      description:
        'What the edge may store is not the CDN operator\'s choice: the origin states it in Cache-Control. max-age is a permission slip with a lifetime; the edge obeys it mechanically.',
      metrics: { context: 'edges: 2', cost: 'p95 62 ms' },
      scene: withStates(
        scene(du, dE1, dOrigin, dEue1, dHdr, dE1o),
        { hdr: 'accent', e1: 'accent' },
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [13, 14, 15, 16, 17, 18] },
    },
    {
      id: 'ca4-8',
      beat: 'case',
      label: 'Personal pages never stick',
      description:
        'An account page is one user\'s data: private, no-store tells every shared cache to keep its hands off. Those requests bypass the edge entirely and pay the full origin trip, forever.',
      metrics: { context: 'private: 0%', cost: 'p95 140 ms' },
      scene: withStates(
        scene(
          du, dE1, dOrigin, dEue1, dE1o, dEuo, dHdrPriv,
          token('t6', 'bypass', { on: 'e-uo', t: 0.5 }, { state: 'error' }),
          note('n2', 90, 340, 'no-store: shared edges must not hold personal responses. The full trip is the price of correctness.', { w: 250, state: 'error', title: 'Personal' }),
        ),
        { e1: 'dim', origin: 'active', 'e-uo': 'error', hdr: 'error' },
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [9, 10, 11] },
    },
    {
      id: 'ca4-9',
      beat: 'case',
      label: 'Publish: 200 edges, old copies',
      description:
        'The article changes at the origin, but every edge POP still holds the version it fetched. They all keep serving it until their TTL runs out or you purge them by hand.',
      metrics: { context: 'edge: stale', cost: 'stale window: TTL' },
      scene: badge(
        withStates(
          scene(
            du, dE1, dE2, dOrigin, dEue1, dE1o, dE2o, dHdr,
            token('t7', 'stale page', { on: 'e-ue1', t: 0.5 }, { state: 'error' }),
            note('n3', 430, 330, 'Publishing does not delete copies: hundreds of POPs age out at their own pace.', { w: 250, state: 'error', title: 'Purge or wait' }),
          ),
          { e1: 'error', 'e-ue1': 'error', hdr: 'active' },
        ),
        'e1', 'stale',
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [6] },
    },
    {
      id: 'ca4-10',
      beat: 'insight',
      label: 'The axiom at ocean scale',
      description:
        'Nothing new was invented here: hits, misses, hit rate, a fast copy and a slow origin. The CDN is the axiom with datacenters, which is why every lesson from chapter 1 still applies.',
      metrics: { context: 'edge: warm', cost: 'p95 12 ms' },
      scene: withStates(
        scene(du, dE1, dOrigin, dEue1),
        { e1: 'accent', origin: 'dim' },
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [1] },
    },
    {
      id: 'ca4-11',
      beat: 'recap',
      label: 'Move the copy, not the user',
      description:
        'Cacheable at the edge means public, with a max-age you chose on purpose. Personal means no-store and an origin trip. Stale means purge or wait — decide before you publish, not after.',
      metrics: { context: 'edge: warm', cost: 'p95 12 ms' },
      scene: withStates(
        scene(
          du, du2, dE1, dE2, dOrigin, dEue1, dEue2, dE1o, dE2o, dHdr,
          note('r1', 240, 360, '1 · Public + max-age: the edge serves it.', { w: 220, title: 'Takeaway' }),
          note('r2', 480, 360, '2 · Personal means no-store and an origin trip.', { w: 220, title: 'Takeaway' }),
        ),
        { e1: 'success', e2: 'success', hdr: 'success' },
      ),
      codeRef: { file: 'cdn_headers.sh', highlightLines: [14, 16] },
    },
  ],
};

/* ── s-ca-5: Application caching ────────────────────────────────────────── */

const saApi = node('rect', 'api', 50, 170, 'app server', { sublabel: 'handlers' });
const saCache = node('db', 'cache', 290, 160, 'redis', { sublabel: 'key: user:42' });
const saPg = node('db', 'pg', 560, 150, 'postgres', { sublabel: 'the source' });
const saEac = edge('e-ac', 'api', 'cache', { label: 'GET' });
const saEcp = edge('e-cp', 'cache', 'pg', { label: 'miss: query' });
const saEap = edge('e-ap', 'api', 'pg', { label: '80 ms' });
const saZone = zone('z-stamp', 270, 130, 430, 120, 'THE STAMPEDE');

const stampedeLesson: Lesson = {
  id: 's-ca-5',
  title: 'Application caching',
  minutes: 5,
  summary:
    'Memoizing an expensive query is easy; surviving the moment the entry expires is the real design work — single-flight, TTL jitter, and stale-while-revalidate exist because misses cluster.',
  code: [{ file: 'singleflight.ts', lang: 'ts', source: SINGLEFLIGHT }],
  sources: [
    { title: 'Redis docs: Develop with Redis', url: 'https://redis.io/docs/latest/develop/' },
    { title: 'Cloudflare: What is caching?', url: 'https://www.cloudflare.com/learning/cdn/what-is-caching/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Hit rate', cost: 'DB queries/s' },
  steps: [
    {
      id: 'ca5-1',
      beat: 'problem',
      label: 'The 80 ms query',
      description:
        'Every page view loads the same user profile from Postgres: eighty milliseconds of index walk, hundreds of times a second. The database does nothing but repeat itself.',
      metrics: { context: 'no cache', cost: 'DB: every read' },
      scene: withStates(
        scene(
          saApi, saPg, saEap,
          token('t1', 'SELECT', { on: 'e-ap', t: 0.5 }, { state: 'accent' }),
          note('n1', 240, 300, 'The same query, hundreds of times a second. The database repeats itself.', { w: 240, title: 'Waste' }),
        ),
        { api: 'active', pg: 'active', 'e-ap': 'active' },
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [2, 8] },
    },
    {
      id: 'ca5-2',
      beat: 'technique',
      label: 'Memoize in Redis',
      description:
        'Drop a Redis between the app and the database: check it first with a cheap GET, fall through to the query only when the key is absent.',
      metrics: { context: 'cache: on', cost: 'DB: every read' },
      scene: withStates(scene(saApi, saCache, saPg, saEac, saEcp), { cache: 'accent' }),
      codeRef: { file: 'singleflight.ts', highlightLines: [5] },
    },
    {
      id: 'ca5-3',
      beat: 'technique',
      label: 'First call: miss, then fill',
      description:
        'The first read misses, pays the eighty milliseconds at Postgres, and writes the result back. One expensive query, banked for later.',
      metrics: { context: 'cache: cold', cost: 'DB queries: 1' },
      scene: badge(
        withStates(
          scene(
            saApi, saCache, saPg, saEac, saEcp,
            token('t2', 'GET', { on: 'e-ac', t: 0.5 }, { state: 'active' }),
            token('t3', 'SELECT', { on: 'e-cp', t: 0.5 }, { state: 'error' }),
          ),
          { cache: 'active', pg: 'active', 'e-cp': 'error' },
        ),
        'cache', 'miss',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [11, 12, 17] },
    },
    {
      id: 'ca5-4',
      beat: 'technique',
      label: 'Stored with a TTL',
      description:
        'The entry carries an expiry, sixty seconds. That TTL is the second half of the design: it bounds how wrong the copy can be, and it guarantees the miss will come back.',
      metrics: { context: 'cache: warm', cost: 'DB queries: 1' },
      scene: badge(
        withStates(scene(saApi, saCache, saPg, saEac, saEcp), { cache: 'success' }),
        'cache', 'TTL 60 s',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [18] },
    },
    {
      id: 'ca5-5',
      beat: 'technique',
      label: 'Hits for a minute',
      description:
        'For the next sixty seconds every read is a two-millisecond GET. Postgres settles into near-idle, and the app\'s p95 collapses.',
      metrics: { context: 'hit rate 99%', cost: 'DB queries: 1/min' },
      scene: badge(
        withStates(
          scene(
            saApi, saCache, saPg, saEac, saEcp,
            token('t4', 'hit', { on: 'e-ac', t: 0.5 }, { state: 'success' }),
          ),
          { cache: 'success', 'e-ac': 'active', pg: 'dim' },
        ),
        'cache', 'hit rate 99%',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [12] },
    },
    {
      id: 'ca5-6',
      beat: 'case',
      label: 'The TTL fires',
      description:
        'Sixty seconds in, the key expires. The cache is suddenly empty again, and this moment is scheduled: every request arriving after the expiry will miss.',
      metrics: { context: 'cache: expired', cost: 'DB queries: pending' },
      scene: badge(
        withStates(scene(saApi, saCache, saPg, saEac, saEcp), { cache: 'error' }),
        'cache', 'expired',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [11, 12] },
    },
    {
      id: 'ca5-7',
      beat: 'case',
      label: 'The stampede',
      description:
        'Because user:42 is popular, the requests do not trickle — they arrive together. All of them miss at the same instant and all of them race to Postgres with the same query.',
      metrics: { context: 'stampede', cost: 'DB queries: 4 at once' },
      scene: badge(
        withStates(
          scene(
            saApi, saCache, saPg, saEac, saEcp, saZone,
            token('r1', 'req', { on: 'e-ac', t: 0.3 }, { state: 'error' }),
            token('r2', 'req', { on: 'e-ac', t: 0.45 }, { state: 'error' }),
            token('r3', 'req', { on: 'e-ac', t: 0.6 }, { state: 'error' }),
            token('r4', 'req', { on: 'e-ac', t: 0.75 }, { state: 'error' }),
            token('s1', 'SELECT', { on: 'e-cp', t: 0.4 }, { state: 'error' }),
            token('s2', 'SELECT', { on: 'e-cp', t: 0.6 }, { state: 'error' }),
          ),
          { 'z-stamp': 'error', cache: 'error', 'e-ac': 'error' },
        ),
        'cache', '4 misses',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [17] },
    },
    {
      id: 'ca5-8',
      beat: 'case',
      label: 'Postgres buckles',
      description:
        'A thousand concurrent identical queries is a small denial-of-service attack, and you scheduled it yourself by choosing a fixed TTL on a hot key.',
      metrics: { context: 'stampede', cost: 'p99 latency: 5 s' },
      scene: badge(
        withStates(
          scene(
            saApi, saCache, saPg, saEac, saEcp, saZone,
            token('s1', 'SELECT', { on: 'e-cp', t: 0.5 }, { state: 'error' }),
            token('s2', 'SELECT', { on: 'e-cp', t: 0.7 }, { state: 'error' }),
            note('n2', 240, 300, 'A hot key expiring is a coordinated attack on the origin, timed by you.', { w: 240, state: 'error', title: 'Buckled' }),
          ),
          { cache: 'error', pg: 'error', 'e-cp': 'error' },
        ),
        'pg', 'overload',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [17] },
    },
    {
      id: 'ca5-9',
      beat: 'technique',
      label: 'Single-flight',
      description:
        'The fix: the first caller starts the load and stores the promise itself. The other four await that same promise, so five callers produce exactly one query.',
      metrics: { context: 'single-flight', cost: 'DB queries: 1' },
      scene: badge(
        withStates(
          scene(
            saApi, saCache, saPg, saEac, saEcp,
            token('w1', 'wait', { at: 'api' }, { state: 'dim' }),
            token('w2', 'wait', { at: 'api' }, { state: 'dim' }),
            token('t9', 'load x1', { on: 'e-cp', t: 0.5 }, { state: 'accent' }),
            note('n3', 240, 300, 'The first caller loads; the rest await the same promise. One query, five callers.', { w: 240, state: 'accent', title: 'Single-flight' }),
          ),
          { cache: 'active', pg: 'active' },
        ),
        'cache', '1 flight',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [14, 15, 22] },
    },
    {
      id: 'ca5-10',
      beat: 'technique',
      label: 'Jitter the TTL',
      description:
        'A fixed TTL makes all popular keys expire together. Add ten percent of randomness to each entry\'s lifetime and the expiries spread out instead of aligning.',
      metrics: { context: 'jittered TTL', cost: 'DB queries: 1/min' },
      scene: badge(
        withStates(scene(saApi, saCache, saPg, saEac, saEcp), { cache: 'accent' }),
        'cache', 'TTL 60s ±10%',
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [26, 27, 28, 29, 30] },
    },
    {
      id: 'ca5-11',
      beat: 'insight',
      label: 'Design for the miss path',
      description:
        'The hit path takes care of itself. The engineering is all in the miss: one flight, jittered expiries, and stale-while-revalidate to serve the old copy while one worker refreshes.',
      metrics: { context: 'miss-ready', cost: 'DB queries: 1/min' },
      scene: withStates(
        scene(
          saApi, saCache, saPg, saEac, saEcp,
          edge('e-stale', 'cache', 'api', { label: 'stale served', dashed: true, curve: 0.3, state: 'accent' }),
          note('n4', 240, 300, 'Hits are free; the miss path is the design. Single-flight, jitter, stale-while-revalidate.', { w: 245, state: 'accent', title: 'The work' }),
        ),
        { cache: 'accent' },
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [1] },
    },
    {
      id: 'ca5-12',
      beat: 'recap',
      label: 'Memoize, then survive it',
      description:
        'Add the cache, then add the protection the cache needs: deduplicate concurrent loads, spread the expiries, and decide what stale is acceptable to serve while a refresh runs.',
      metrics: { context: 'hit rate 99%', cost: 'DB queries: 1/min' },
      scene: withStates(
        scene(
          saApi, saCache, saPg, saEac, saEcp,
          note('r1', 60, 300, '1 · Check the cache before the query.', { w: 215, title: 'Takeaway' }),
          note('r2', 310, 300, '2 · Single-flight collapses N misses into one query.', { w: 225, title: 'Takeaway' }),
          note('r3', 550, 300, '3 · Jitter the TTL so expiries never align.', { w: 205, title: 'Takeaway' }),
        ),
        { api: 'success', cache: 'success', pg: 'success' },
      ),
      codeRef: { file: 'singleflight.ts', highlightLines: [15, 18] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-layers',
  title: 'Layers',
  blurb: 'The axiom at three distances: inside the CPU, at the network edge, inside your app.',
  lessons: [cpuLesson, cdnLesson, stampedeLesson],
};
