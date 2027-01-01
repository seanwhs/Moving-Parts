/**
 * Practice data module for caching: use cases, quiz, incident drills,
 * glossary, projects, current notes — plus two slider labs (hit-rate
 * economics, TTL vs staleness) and three in-browser katas on hit rates,
 * freshness and LRU eviction.
 */
import type { Exercise, Mission } from '../../exercises';
import type { Lab } from '../../labs';

/* ── uses ──────────────────────────────────────────────────────────────── */

export const uses: string[] = [
  'News sites: serve a viral article from the edge while the origin sleeps',
  'Shops: cache product and price pages, then purge the edges on publish',
  'Frontend teams: mark hashed asset URLs immutable so browsers never re-fetch',
  'Performance work: walk hot arrays in order so L1 serves every single read',
  'APIs: memoize an expensive profile query in Redis behind a jittered TTL',
  'Databases: trust the buffer pool so repeat pages never touch the disk',
  'DNS resolvers: cache answers for their TTL so the root zone is rarely asked',
  'Search: cache autocomplete prefixes, usually the highest-request keys on a site',
  'CI pipelines: cache dependency layers so rebuilds skip work that did not change',
  'ML serving: cache tokenized feature vectors keyed by model name and version',
  'Video platforms: serve popular segments from regional edge caches, not one origin',
  'On-call: read the hit-rate and origin-load gauges to price the next cache layer',
];

/* ── quiz ──────────────────────────────────────────────────────────────── */

export const quiz: string[] = [
  'What does a cache store?|A fast copy of data that was expensive to fetch|The only copy of the data|An encrypted backup',
  'What is a cache hit?|The cache can answer from its copy|The origin crashed|The entry just expired',
  'What does the hit rate decide?|How much load the origin ever sees|The size of the database|The network cable speed',
  'Why does the cache axiom pay?|Only misses pay the full origin price|Hits are also sent to the origin|Caches never go wrong',
  'Requests per key tend to be…|Pareto-shaped: few keys carry most requests|Perfectly even|Sorted alphabetically',
  'What does an LRU cache evict?|The least recently used entry|The largest entry|Everything on every write',
  'What does a CPU cache line contain?|64 bytes, including the neighbours of your read|Exactly one bit|A whole array, always',
  'Why is row-major summation faster?|Sequential reads use every fetched cache line|The CPU overclocks itself|Float64 rounds faster in rows',
  'What decides whether a CDN edge may store a response?|Cache-Control headers sent by the origin|The visitor\'s browser settings|The CDN operator\'s preference',
  'Which response must never sit on a shared edge?|A private account page|A public stylesheet|A company logo',
  'After you publish a changed page, edge copies are…|Stale until their TTL runs out or you purge them|Deleted instantly everywhere|Silently rewritten by the CDN',
  'What is a cache stampede?|Many callers miss at once and race the origin together|A TTL that is too long|A hit-rate counter overflowing',
  'What does single-flight do?|Collapses concurrent misses into one origin query|Drops every miss|Doubles the TTL',
  'Which invalidation cannot serve a stale copy?|Replacing the key with a new version, so old copies are unreachable|Restarting the cache process|Raising the hit-rate metric',
  'What bounds the worst-case staleness when events get lost?|The TTL|The hit rate|The CDN purge queue',
  'Why add jitter to TTLs?|So popular keys do not expire in sync and stampede|To encrypt the entries|To slow down reads',
];

/* ── challenges ────────────────────────────────────────────────────────── */

export const challenges: [string, string][] = [
  ['Origin CPU spiked for two minutes right after the top-seller\'s cache entry expired', 'Add single-flight so concurrent misses collapse into one query, and jitter TTLs so hot keys do not expire together.'],
  ['Users report the old price for minutes after an update ships', 'Delete or version the cache key on the write path; keep the TTL as the bound on how long a failed delete can lie.'],
  ['Hit rate fell from 97% to 3% during the nightly reporting job', 'One cold scan washed the hot head out of the small LRU; pin the hot keys or give the batch job its own cache.'],
  ['The CDN keeps serving last week\'s banner after a publish', 'Purge the edge copies on publish, or shorten max-age to a staleness you can actually tolerate.'],
  ['One user\'s account page rendered for another user', 'The personal page was cached on a shared edge; mark it private/no-store and bypass the edge for it.'],
  ['The column-major matrix multiply is 5x slower than the row-major one', 'Reorder the loops so the inner walk is sequential over memory, and confirm with perf stat cache-misses.'],
];

/* ── glossary ──────────────────────────────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Cache', 'A fast local copy of data that would be expensive to fetch again'],
  ['Hit / miss', 'Hit: the copy answers. Miss: the origin must do the work'],
  ['Hit rate', 'The share of requests served by copies; the miss rate equals origin load'],
  ['Origin', 'The source of truth that caches fall through to on a miss'],
  ['Cache line', 'The 64-byte unit CPU caches move; a read\'s neighbours ride along free'],
  ['Locality', 'Temporal (read it again soon) and spatial (read its neighbours) access patterns'],
  ['CDN edge', 'A cache POP placed near users so the round trip shrinks'],
  ['Cache-Control', 'Origin headers (max-age, private, no-store) that govern what caches may keep'],
  ['TTL', 'Time to live: how long an entry may be served before it expires'],
  ['Stampede', 'Many concurrent misses for one key racing the origin at the same instant'],
  ['Single-flight', 'Coalescing concurrent loads for a key onto one in-flight promise'],
  ['Invalidation', 'Retiring a copy on write: delete the key, or supersede it with a version'],
];

/* ── project / builder / stretch ───────────────────────────────────────── */

export const project: string[] = [
  'Add a Redis-backed cache to one expensive endpoint, with the miss path designed as deliberately as the hit path',
  'Measure first: log the query\'s cost and per-key request counts for a day, and pick the two hottest keys',
  'Implement get-or-load with single-flight: concurrent misses for the same key must produce exactly one origin query',
  'Set a jittered TTL chosen from how stale the product can tolerate, and expose hit-rate and origin-load metrics',
  'Add delete-on-write invalidation plus a read-your-own-writes bypass. Done when hit rate stays above 90%, the origin sees fewer than one query per key per TTL, and a test proves a write followed by a read returns the new value',
];

export const builder: string[] = [
  'Serve stale-while-revalidate: the old copy answers while one worker refreshes',
  'Move the hottest keys to versioned keys so a lost delete cannot serve stale data',
  'Replicate the celebrity key across N cache nodes to spread its 80% share',
  'Split TTL classes per key: cheap data 600 s, critical data 30 s',
  'Alert on miss-rate spikes — they are your stampede early-warning system',
];

export const stretch: string[] = [
  'Write a load test that reproduces the stampede, then prove the fix holds at 10x traffic',
  'Cache at two layers (edge and app) with one coherent purge path on publish',
  'Replace one memoization with read-through LFU to survive long-tail scans',
  'Track stale-serve windows in production and publish a freshness SLO per key',
  'Use perf counters to prove your hot loop went from column-major to line-friendly',
];

/* ── current ───────────────────────────────────────────────────────────── */

export const current: [string, string, string, string][] = [
  [
    'Cache-Control is the contract between the origin and every cache layer',
    'MDN\'s HTTP caching guide consolidates freshness lifetime, Cache-Control directives and validation as one vocabulary — the same contract your browser, CDN and app-cache policies all have to speak.',
    'MDN: HTTP caching',
    'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching',
  ],
  [
    'Redis ships the TTL clock, the eviction policy and the event clock',
    'The Redis developer docs cover key expiry, eviction policies and keyspace notifications — the exact primitives behind both clocks from the TTL-vs-events lesson and the LRU eviction from the Pareto lesson.',
    'Redis docs: Develop with Redis',
    'https://redis.io/docs/latest/develop/',
  ],
  [
    'Caching is layered by distance, not by product',
    'Cloudflare\'s explainer frames caching as keeping copies closer to the user — browser, edge, application — which is exactly the layer cake this course walks from the L1 line to the edge POP.',
    'Cloudflare: What is caching?',
    'https://www.cloudflare.com/learning/cdn/what-is-caching/',
  ],
];

/* ── labs ──────────────────────────────────────────────────────────────── */

export const labs: Lab[] = [
  {
    title: 'Hit rate economics',
    inputs: [
      ['Hit rate %', 0, 100, 90, 5],
      ['Origin latency (ms)', 20, 500, 140, 10],
      ['Cache latency (ms)', 1, 50, 5, 1],
    ],
    run: ([h = 90, o = 140, c = 5]) => {
      // The cache is not automatically faster: hits must earn the copy's
      // own latency. Below a critical hit rate, adding the cache is a loss.
      const avg = +((h / 100) * c + (1 - h / 100) * o).toFixed(1);
      const gain = Math.round((1 - avg / o) * 100);
      const note = avg > o
        ? 'Below the line: the cache is slower than skipping it. Hits must earn the copy\'s latency — raise the hit rate or shrink the cache.'
        : gain >= 95
          ? 'Near-perfect: origin trips are now rare enough that the origin latency barely shows in the average.'
          : 'Positive but honest: misses still shape the tail, not just the average. Watch p95, not only the mean.';
      return {
        rows: [
          ['Average read', avg, 'ms'],
          ['Baseline without cache', o, 'ms'],
          ['Origin traffic', 100 - h, '%'],
          ['Improvement', gain, '%'],
        ],
        note,
      };
    },
  },
  {
    title: 'TTL vs staleness',
    inputs: [
      ['TTL (s)', 5, 3600, 300, 5],
      ['Reads per second', 10, 5000, 500, 10],
      ['Changes per minute', 0, 60, 2, 1],
    ],
    run: ([ttl = 300, reads = 500, changes = 2]) => {
      // The TTL is a dial between freshness and origin load; events buy
      // freshness on top. The tipping point: when invalidations fire
      // faster than the countdown would expire entries, you are paying
      // for both clocks on a key whose churn defeats caching anyway.
      const refills = Math.round((reads * 3600) / ttl);
      const events = changes * 60;
      const note = ttl <= 10
        ? 'A TTL this short is barely a cache: the origin sees most reads anyway. This is the floor of the dial.'
        : events > refills * 2 && changes > 0
          ? 'Churn beats the countdown: invalidations fire far more often than the TTL would expire. You pay for both clocks — consider TTL-only for this key.'
          : 'Events carry freshness; the TTL is the floor. Worst case bounded by the countdown, expected staleness about half of it.';
      return {
        rows: [
          ['Worst-case staleness', ttl, 's'],
          ['Expected staleness', Math.round(ttl / 2), 's'],
          ['TTL refills/hour', refills],
          ['Invalidations/hour', events],
        ],
        note,
      };
    },
  },
];

/* ── missions (keyed by lab title) ─────────────────────────────────────── */

export const missions: Record<string, Mission[]> = {
  'Hit rate economics': [
    ['Make the cache slower than doing nothing', (_v, r) => r[3]! < 0],
    ['Cut origin traffic to 5% or less while staying faster', (v, r) => v[0]! >= 95 && r[3]! > 0],
  ],
  'TTL vs staleness': [
    ['Keep worst-case staleness under a minute with under 60,000 refills an hour', (v, r) => v[0]! <= 60 && r[2]! < 60000],
    ['Drive refills past a million an hour — the TTL is now useless', (_v, r) => r[2]! >= 1000000],
  ],
};

/* ── exercises (in-browser katas, difficulty ascending) ────────────────── */

export const exercises: Exercise[] = [
  {
    task: 'Compute a cache\'s hit rate: return the percentage of requests that were hits, rounded (0 when there were no requests).',
    starter: 'function hitRate(hits, misses) {\n  // your code here\n}',
    solution:
      'function hitRate(hits, misses) {\n' +
      '  const total = hits + misses;\n' +
      '  return total === 0 ? 0 : Math.round((100 * hits) / total);\n' +
      '}',
    tests: [
      [`hitRate(3, 1)`, 75],
      [`hitRate(97, 3)`, 97],
      [`hitRate(0, 0)`, 0],
    ],
  },
  {
    task: 'Is a cached entry still fresh? Return true only when now is strictly before storedAt + ttlMs.',
    starter: 'function isFresh(storedAt, now, ttlMs) {\n  // your code here\n}',
    solution:
      'function isFresh(storedAt, now, ttlMs) {\n' +
      '  return now - storedAt < ttlMs;\n' +
      '}',
    tests: [
      [`isFresh(100, 150, 100)`, true],
      [`isFresh(100, 200, 100)`, false],
      [`isFresh(100, 100, 0)`, false],
    ],
  },
  {
    task: 'Simulate an LRU cache: process the access sequence with the given capacity and return the number of hits. On a miss with a full cache, evict the least recently used key.',
    starter: 'function lruHits(keys, cap) {\n  // your code here\n}',
    solution:
      'function lruHits(keys, cap) {\n' +
      '  const list = [];\n' +
      '  let hits = 0;\n' +
      '  for (const k of keys) {\n' +
      '    const i = list.indexOf(k);\n' +
      '    if (i >= 0) { hits++; list.splice(i, 1); }\n' +
      '    else if (list.length >= cap) list.shift();\n' +
      '    list.push(k);\n' +
      '  }\n' +
      '  return hits;\n' +
      '}',
    tests: [
      [`lruHits(["a", "b", "a", "c"], 2)`, 1],
      [`lruHits(["a", "a", "a"], 1)`, 2],
      [`lruHits([], 2)`, 0],
      [`lruHits(["a", "b", "c", "b", "a"], 2)`, 1],
    ],
  },
];
