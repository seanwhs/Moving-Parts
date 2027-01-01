/**
 * Course: How a Database Finds One Row (fully built, systems track).
 * 4 chapters · 6 lessons · checked against postgresql.org documentation.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../scene-kit';
import type { CourseFull, Lesson } from '../types';

const QUERY_TS = `-- one honest query
SELECT * FROM users
WHERE email = 'ada@example.com';

-- and how it looks when the planner explains itself:
-- EXPLAIN SELECT * FROM users WHERE email = 'ada@example.com';
-- Limit (cost=0.43..8.45 rows=1)
--   -> Index Scan using users_email_idx on users
--        Index Cond: (email = 'ada@example.com'::text)
`;

const SEQ_TS = `-- no index on email? the planner falls back:
-- EXPLAIN SELECT * FROM users WHERE email = 'ada@example.com';
-- Gather (cost=1000.00..21718.00 rows=1)
--   -> Seq Scan on users  (cost=0.00..21718.00 rows=1)
--        Filter: (email = 'ada@example.com'::text)
--        Rows Removed by Filter: 999_999

CREATE INDEX users_email_idx ON users (email);
-- 8.9ms at 1M rows → 0.12ms
`;

const TREE_TS = `-- what CREATE INDEX actually builds: a B-tree
-- every node is one 8kB page, filled ~90%, kept sorted

-- root page:            [100] [550]
--                        /       \\
-- internal:        [250]         [700]
--                   /   \\           \\
-- leaves:   [100..249] [250..549]  [550..699] [700..]

-- leaves are a doubly-linked list, so range scans
-- walk right instead of re-descending
`;

const DESCEND_TS = `-- find email = 'ada@example.com' → 3 page reads, O(log n)
-- 1. read root       → 'ada' < 100? no, < 550 → left+1
-- 2. read internal   → 'ada' ≤ 250 → leftmost child
-- 3. read leaf       → binary search 90 entries → tid (4,7)
-- 4. read heap page 4 → row 7 = the row itself
-- a 1M-row table is 3 levels deep; a 1B-row table is 4
-- but the shortcut lies: stale stats, or a filter matching most rows,
-- sends the planner back to a full scan. Run ANALYZE after bulk loads.
`;

const COMPOSITE_TS = `-- one index, many powers
CREATE INDEX users_org_created_idx
  ON users (org_id, created_at DESC);

-- serves: WHERE org_id = 42 ORDER BY created_at DESC
-- (single descending walk, no sort step)

-- but NOT: WHERE created_at > now() - '1 day'::interval
-- (no leading-column filter; PG18+ may skip scan)

-- covering index: index-only scans skip the heap entirely
CREATE INDEX users_org_covering ON users (org_id) INCLUDE (email, name);
`;

/* ── d-parse: From SQL to a plan ───────────────────────────────────────── */

const pu = node('user', 'user', 28, 130, 'app', { sublabel: 'psycopg / psql' });
const pParser = node('rect', 'parser', 150, 55, 'parser', { sublabel: 'SQL → tree' });
const pPlanner = node('diamond', 'planner', 380, 45, 'planner', { w: 118, h: 84, sublabel: 'picks paths' });
const pPlan = node('doc', 'plan', 380, 190, 'plan', { sublabel: 'scan + join order' });
const pExec = node('rect', 'exec', 600, 190, 'executor', { sublabel: 'walks the plan' });
const pStats = node('db', 'stats', 590, 45, 'statistics', { sublabel: 'table sizes, histograms' });
const peUP = edge('e-up', 'user', 'parser', { label: 'SQL' });
const pePR = edge('e-pr', 'parser', 'planner', { label: 'query tree' });
const peRSt = edge('e-rst', 'planner', 'stats', { label: 'how big?' });
const peStR = edge('e-str', 'stats', 'planner', { label: 'estimates', curve: 0.3, dashed: true });
const peRP = edge('e-rp', 'planner', 'plan', { label: 'cheapest path' });
const pePE = edge('e-pe', 'plan', 'exec', { label: 'walk me' });
const pz = zone('z-eng', 90, 20, 620, 280, 'THE DATABASE ENGINE');

const parseLesson: Lesson = {
  id: 'd-parse',
  title: 'From SQL to a plan',
  minutes: 6,
  summary:
    'Your SQL is a wish. The parser turns it into a tree, the planner consults statistics and prices hundreds of paths, and the executor walks the cheapest one. The planner’s choice is the story of this course.',
  code: [{ file: 'query.sql', lang: 'sql', source: QUERY_TS }],
  sources: [
    { title: 'PostgreSQL Docs — 51.5. Planner/Optimizer', url: 'https://www.postgresql.org/docs/current/planner-optimizer.html' },
    { title: 'PostgreSQL Docs — Chapter 14. Performance Tips', url: 'https://www.postgresql.org/docs/current/performance-tips.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Path', cost: 'Latency' },
  steps: [
    {
      id: 'dp-1',
      beat: 'problem',
      label: 'A wish, not a program',
      description:
        'SQL is declarative: you say what you want, never how. Finding the row is the database’s problem now.',
      metrics: { turn: 1, toolCalls: 0, context: '1 query', cost: '8.9ms' },
      scene: withStates(scene(pu, pParser, pPlanner, pPlan, pExec, pStats, peUP, pePR, peRP, pePE, pz), {
        pu: 'active',
        'e-up': 'active',
        pParser: 'active',
      }),
      codeRef: { file: 'query.sql', highlightLines: [1, 2, 3] },
    },
    {
      id: 'dp-2',
      beat: 'technique',
      label: 'The parser builds a tree',
      description:
        'Your text becomes a query tree: relations, predicates, projections. No tables were touched — this is pure syntax made structured.',
      metrics: { turn: 1, toolCalls: 0, context: '1 query', cost: '9.0ms' },
      scene: withStates(
        scene(
          pu,
          pParser,
          pPlanner,
          pPlan,
          pExec,
          pStats,
          peUP,
          pePR,
          peRP,
          pePE,
          pz,
          token('t-tree', 'tree', { on: 'e-pr', t: 0.5 }, { state: 'accent' }),
        ),
        { pParser: 'accent', 'e-pr': 'active', pPlanner: 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [1, 2] },
    },
    {
      id: 'dp-3',
      beat: 'technique',
      label: 'The planner goes shopping',
      description:
        'For each table it prices every access path: sequential scan, index scan, index-only scan. Join order multiplies the options.',
      metrics: { turn: 1, toolCalls: 0, context: '1 query', cost: '9.1ms' },
      scene: withStates(
        scene(
          pu,
          pParser,
          pPlanner,
          pPlan,
          pExec,
          badge(pStats, 'stats', '?'),
          peUP,
          pePR,
          peRSt,
          peStR,
          peRP,
          pePE,
          pz,
        ),
        { pPlanner: 'active', 'e-rst': 'active', 'e-str': 'active', pStats: 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [5, 6, 7, 8] },
    },
    {
      id: 'dp-4',
      beat: 'technique',
      label: 'Statistics decide the winner',
      description:
        'Row counts and column histograms feed the cost model. “1 row out of 1M via index” beats “read everything” — usually. Garbage stats, garbage plan.',
      metrics: { turn: 1, toolCalls: 0, context: '1 query', cost: '9.1ms' },
      scene: withStates(
        scene(
          pu,
          pParser,
          pPlanner,
          pPlan,
          pExec,
          badge(pStats, 'stats', '1M'),
          peUP,
          pePR,
          peRSt,
          peStR,
          peRP,
          pePE,
          pz,
          token('t-cheap', 'cost 8.45', { on: 'e-rp', t: 0.5 }, { state: 'success' }),
        ),
        { pStats: 'success', pPlanner: 'accent', 'e-rp': 'active', pPlan: 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [5, 6] },
    },
    {
      id: 'dp-5',
      beat: 'insight',
      label: 'EXPLAIN shows the decision',
      description:
        'The plan document is the planner’s receipt: chosen scans, estimated rows, estimated cost. Reading it is the single highest-leverage debugging skill for databases.',
      metrics: { turn: 1, toolCalls: 0, context: '1 query', cost: '0.12ms' },
      scene: withStates(
        scene(
          pu,
          pParser,
          pPlanner,
          pPlan,
          pExec,
          pStats,
          peUP,
          pePR,
          peRP,
          pePE,
          pz,
          note('n1', 110, 305, 'EXPLAIN before EXPLAIN ANALYZE: estimate first, truth second.', {
            w: 235,
            state: 'accent',
            title: 'Habit',
          }),
        ),
        { pPlan: 'accent', pPlanner: 'dim', 'e-pe': 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'dp-6',
      beat: 'recap',
      label: 'The pipeline in one picture',
      description:
        'SQL → tree → priced paths → plan → executor. Every performance question in this course is really a question about one decision the planner made.',
      metrics: { turn: 1, toolCalls: 0, context: '1 query', cost: '0.12ms' },
      scene: withStates(
        scene(
          pu,
          pParser,
          pPlanner,
          pPlan,
          pExec,
          pStats,
          peUP,
          pePR,
          peRP,
          pePE,
          pz,
          note('r1', 110, 305, 'Declarative in, imperative plan out.', { w: 215, title: '1 · Translation' }),
          note('r2', 340, 320, 'Statistics are the planner’s eyes.', { w: 210, title: '2 · Estimates' }),
        ),
        { pPlan: 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [1, 5] },
    },
  ],
};

/* ── d-exec: The executor walks the plan ───────────────────────────────── */

const xu = node('user', 'user', 28, 180, 'executor', { sublabel: 'the volcano loop' });
const xScan = node('rect', 'scan', 180, 175, 'Index Scan', { sublabel: 'tuples, one by one' });
const xFilter = node('diamond', 'filter', 400, 165, 'predicate?', { w: 116, h: 80 });
const xClient = node('pill', 'rows', 610, 180, 'to client', { sublabel: 'as they match' });
const xe1 = edge('e1', 'user', 'scan', { label: 'next()' });
const xe2 = edge('e2', 'scan', 'filter', { label: 'tuple' });
const xe3 = edge('e3', 'filter', 'scan', { label: 'next()', curve: 0.4 });
const xe4 = edge('e4', 'filter', 'rows', { label: 'emit' });
const xheap = node('db', 'heap', 180, 40, 'heap pages', { sublabel: 'the actual rows' });
const xeH = edge('e-h', 'scan', 'heap', { label: 'fetch row', curve: -0.2 });

const execLesson: Lesson = {
  id: 'd-exec',
  title: 'The executor walks the plan',
  minutes: 6,
  summary:
    'The executor is a loop of next() calls, not a batch machine: each operator asks its child for one tuple at a time. Rows stream out as soon as they match — which is why LIMIT can stop early.',
  code: [{ file: 'query.sql', lang: 'sql', source: QUERY_TS }],
  sources: [
    { title: 'PostgreSQL Docs — 51.5. Planner/Optimizer (plan trees)', url: 'https://www.postgresql.org/docs/current/planner-optimizer.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: null, cost: 'Cost' },
  steps: [
    {
      id: 'dx-1',
      beat: 'problem',
      label: 'How does a plan actually run?',
      description:
        'The plan is a tree of operators. Top node pulls one tuple at a time from below — a pipeline of iterators, no intermediate materialization.',
      metrics: { turn: 1, toolCalls: 0, context: 'plan', cost: '—' },
      scene: withStates(scene(xu, xScan, xFilter, xClient, xheap, xe1, xe2, xe3, xe4), {
        xu: 'accent',
      }),
      codeRef: { file: 'query.sql', highlightLines: [6, 7, 8] },
    },
    {
      id: 'dx-2',
      beat: 'technique',
      label: 'next() all the way down',
      description:
        'The executor calls next() on the scan; the scan reads a row from the heap and hands it up; the filter tests it and asks for another.',
      metrics: { turn: 1, toolCalls: 0, context: 'plan', cost: '—' },
      scene: withStates(
        scene(
          xu,
          xScan,
          xFilter,
          xClient,
          badge(xheap, 'heap', 'pg 4'),
          xe1,
          xe2,
          xe3,
          xe4,
          xeH,
          token('t-tup', 'tuple', { on: 'e2', t: 0.5 }, { state: 'accent' }),
        ),
        { xScan: 'active', 'e2': 'active', xFilter: 'active' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [7, 8] },
    },
    {
      id: 'dx-3',
      beat: 'technique',
      label: 'Rows stream out as they match',
      description:
        'The first matching tuple can be emitted before the scan finishes. Your client renders row 1 while the executor is still scanning.',
      metrics: { turn: 1, toolCalls: 0, context: 'plan', cost: '—' },
      scene: withStates(
        scene(
          xu,
          xScan,
          xFilter,
          badge(xClient, 'rows', '1'),
          badge(xheap, 'heap', 'pg 4'),
          xe1,
          xe2,
          xe3,
          xe4,
          xeH,
          token('t-emit', 'row 1', { on: 'e4', t: 0.5 }, { state: 'success' }),
        ),
        { 'e4': 'active', xFilter: 'success', xClient: 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [6, 9] },
    },
    {
      id: 'dx-4',
      beat: 'insight',
      label: 'Pipelines make LIMIT cheap',
      description:
        'Because nothing is materialized, LIMIT 1 tells the executor to stop pulling after the first match. The cost model already predicted this: cost=0.43..8.45.',
      metrics: { turn: 1, toolCalls: 0, context: 'plan', cost: '0.12ms' },
      scene: withStates(
        scene(
          xu,
          xScan,
          xFilter,
          badge(xClient, 'rows', '1'),
          xheap,
          xe1,
          xe2,
          xe3,
          xe4,
          xeH,
          note('n1', 430, 40, 'LIMIT stops the pull chain. No “process everything then trim”.', {
            w: 235,
            state: 'accent',
            title: 'Streaming',
          }),
        ),
        { xClient: 'success', xu: 'accent', xScan: 'dim' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [6] },
    },
    {
      id: 'dx-5',
      beat: 'case',
      label: 'The same loop, a million times',
      description:
        'Change one thing — no index — and the identical executor loop now pulls all 1M tuples through the filter. The executor didn’t get slower; the plan did.',
      metrics: { turn: 1, toolCalls: 0, context: 'plan', cost: '21718.00' },
      scene: withStates(
        scene(
          xu,
          node('rect', 'scan', 180, 175, 'Seq Scan', { sublabel: 'every page, every row' }),
          xFilter,
          badge(xClient, 'rows', '1'),
          badge(xheap, 'heap', 'all'),
          xe1,
          xe2,
          xe3,
          xe4,
          edge('e-h', 'scan', 'heap', { label: 'read page ×12k', curve: -0.2 }),
          note('n2', 420, 40, 'Cost=21718: the planner priced the disaster before running it.', {
            w: 230,
            state: 'error',
            title: 'The clue',
          }),
        ),
        { xScan: 'error', 'e2': 'error', xFilter: 'error' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [5, 6, 7, 8] },
    },
    {
      id: 'dx-6',
      beat: 'recap',
      label: 'Tuples, streams, estimates',
      description:
        'Executors stream tuples through a tree; plans predict the cost of that streaming; and the difference between fast and slow lives in the plan, not the loop.',
      metrics: { turn: 1, toolCalls: 0, context: 'plan', cost: '—' },
      scene: withStates(
        scene(
          xu,
          xScan,
          xFilter,
          xClient,
          xheap,
          xe1,
          xe2,
          xe3,
          xe4,
          xeH,
          note('r1', 90, 320, 'Operators pull one tuple at a time.', { w: 210, title: '1 · Volcano' }),
          note('r2', 320, 335, 'Plans price the pull chain.', { w: 200, title: '2 · Estimates' }),
        ),
        { xu: 'accent' },
      ),
      codeRef: { file: 'query.sql', highlightLines: [5, 6] },
    },
  ],
};

/* ── d-seqscan: Reading every page ─────────────────────────────────────── */

const su = node('user', 'user', 28, 180, 'query', { sublabel: '1 matching row' });
const sTable = node('db', 'table', 200, 130, 'users', { sublabel: '1M rows · 12,200 pages' });
const se1 = edge('e1', 'user', 'table', { label: 'no index → seq scan' });
const sPage1 = node('rect', 'pg1', 430, 40, 'page 1', { w: 92, h: 40 });
const sPage2 = node('rect', 'pg2', 430, 105, 'page 2', { w: 92, h: 40 });
const sPage3 = node('rect', 'pg3', 430, 170, 'page 3', { w: 92, h: 40 });
const sPageN = node('rect', 'pgn', 430, 235, '… page 12,200', { w: 128, h: 40, state: 'dim' });
const sFilter = node('pill', 'filter', 620, 130, 'email = ada?', { w: 120 });
const se2 = edge('e2', 'table', 'pg1', { label: 'read' });
const se3 = edge('e3', 'pg1', 'filter', { label: '82 rows', curve: -0.15 });
const se4 = edge('e4', 'filter', 'table', { label: '×0 match, next page', curve: 0.25, dashed: true });

const seqscanLesson: Lesson = {
  id: 'd-seqscan',
  title: 'Reading every page',
  minutes: 6,
  summary:
    'Without a usable index the planner orders a full sequential scan: every page read once, every row filtered. It is not stupid — it is the cheapest path when you ask for a needle without a magnet.',
  code: [{ file: 'seqscan.sql', lang: 'sql', source: SEQ_TS }],
  sources: [
    { title: 'PostgreSQL Docs — Chapter 14. Performance Tips', url: 'https://www.postgresql.org/docs/current/performance-tips.html' },
    { title: 'PostgreSQL Docs — Chapter 11. Indexes', url: 'https://www.postgresql.org/docs/current/indexes.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Path', cost: 'Cost' },
  steps: [
    {
      id: 'ds-1',
      beat: 'problem',
      label: 'One row, hidden in a million',
      description:
        'The query wants exactly one user. With no index on email, the planner has no way to jump there — the data layout knows nothing about email.',
      metrics: { turn: 1, toolCalls: 0, context: 'seq scan', cost: '21718.00' },
      scene: withStates(scene(su, sTable, sPage1, sPage2, sPage3, sPageN, sFilter, se1, se2, se3, se4), {
        su: 'accent',
        sTable: 'accent',
      }),
      codeRef: { file: 'seqscan.sql', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'ds-2',
      beat: 'technique',
      label: 'Sequential scan: pages in order',
      description:
        'The executor walks the table’s pages front to back — each page once, big sequential reads that disks and OS caches love.',
      metrics: { turn: 1, toolCalls: 0, context: 'seq scan', cost: '21718.00' },
      scene: withStates(
        scene(
          su,
          sTable,
          sPage1,
          sPage2,
          sPage3,
          sPageN,
          sFilter,
          se1,
          se2,
          se3,
          se4,
          token('t-r1', 'read', { on: 'e2', t: 0.5 }, { state: 'accent' }),
        ),
        { sPage1: 'active', 'e2': 'active' },
      ),
      codeRef: { file: 'seqscan.sql', highlightLines: [5, 6] },
    },
    {
      id: 'ds-3',
      beat: 'technique',
      label: 'Filter, count, continue',
      description:
        'Each page’s rows pass the predicate. 82 rows checked, zero matches, next page. The counter “Rows Removed by Filter” is how EXPLAIN shows the waste.',
      metrics: { turn: 1, toolCalls: 0, context: 'seq scan', cost: '21718.00' },
      scene: withStates(
        scene(
          su,
          sTable,
          sPage1,
          sPage2,
          sPage3,
          sPageN,
          sFilter,
          se1,
          se2,
          se3,
          se4,
        ),
        { sPage1: 'dim', sPage2: 'active', sFilter: 'active', 'e4': 'active' },
      ),
      codeRef: { file: 'seqscan.sql', highlightLines: [5, 6] },
    },
    {
      id: 'ds-4',
      beat: 'case',
      label: '12,200 pages later',
      description:
        'Every page read, one row found: ~8.9ms for a 1M-row table. Fine for analytics; unforgivable for a login endpoint at 2,000 QPS.',
      metrics: { turn: 1, toolCalls: 0, context: 'seq scan', cost: '21718.00' },
      scene: withStates(
        scene(
          su,
          badge(sTable, 'table', '×12.2k'),
          sPage1,
          sPage2,
          sPage3,
          sPageN,
          sFilter,
          se1,
          se2,
          se3,
          se4,
          note('n1', 590, 40, 'At 2k QPS this is 17 full-table scans per second. It will not survive.', {
            w: 150,
            state: 'error',
            title: 'Production',
          }),
        ),
        { sPageN: 'error', sFilter: 'error', sTable: 'error' },
      ),
      codeRef: { file: 'seqscan.sql', highlightLines: [6, 8, 9] },
    },
    {
      id: 'ds-5',
      beat: 'insight',
      label: 'The planner was right, actually',
      description:
        'Sequential I/O is efficient per page; the problem is selectivity. Asking for 1 row in 1M via seq scan reads 1M rows to keep 1 — the plan, not the scan, is the bug.',
      metrics: { turn: 1, toolCalls: 0, context: 'seq scan', cost: '21718.00' },
      scene: withStates(
        scene(
          su,
          sTable,
          sPage1,
          sPage2,
          sPage3,
          sPageN,
          sFilter,
          se1,
          se2,
          se3,
          se4,
          note('n2', 90, 300, 'Seq scans are the right answer for “most rows”. Wrong answer for “one row”.', {
            w: 235,
            state: 'accent',
            title: 'No villain',
          }),
        ),
        { sTable: 'accent', sFilter: 'accent' },
      ),
      codeRef: { file: 'seqscan.sql', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'ds-6',
      beat: 'recap',
      label: 'Give the planner a shortcut',
      description:
        'One statement fixes it: CREATE INDEX on email. Next lesson: what that index physically is, and why it turns 12,200 reads into 3.',
      metrics: { turn: 1, toolCalls: 0, context: 'index', cost: '0.12ms' },
      scene: withStates(
        scene(
          su,
          sTable,
          sPage1,
          sPage2,
          sPage3,
          sPageN,
          sFilter,
          se1,
          se2,
          se3,
          se4,
          note('r1', 90, 300, 'Seq scan = read all pages once.', { w: 205, title: '1 · The default' }),
          note('r2', 305, 315, 'CREATE INDEX changes the menu.', { w: 215, title: '2 · The fix' }),
        ),
        { sTable: 'accent' },
      ),
      codeRef: { file: 'seqscan.sql', highlightLines: [8, 9] },
    },
  ],
};

/* ── d-tree: A tree that stays balanced ────────────────────────────────── */

const tu = node('user', 'user', 28, 150, 'CREATE INDEX', { sublabel: 'on users (email)' });
const tRoot = node('rect', 'root', 330, 40, 'root page', { sublabel: '[100] [550]', w: 130, h: 50 });
const tInt1 = node('rect', 'int1', 240, 150, 'internal', { sublabel: '[250]', w: 100, h: 44 });
const tInt2 = node('rect', 'int2', 430, 150, 'internal', { sublabel: '[700]', w: 100, h: 44 });
const tL1 = node('rect', 'lf1', 130, 260, 'leaf', { sublabel: '…ada…', w: 86, h: 40 });
const tL2 = node('rect', 'lf2', 250, 260, 'leaf', { w: 86, h: 40 });
const tL3 = node('rect', 'lf3', 370, 260, 'leaf', { w: 86, h: 40 });
const tL4 = node('rect', 'lf4', 490, 260, 'leaf', { w: 86, h: 40 });
const teU = edge('e-u', 'user', 'root', { label: 'build' });
const te1 = edge('e-t1', 'root', 'int1', { label: '< 550' });
const te2 = edge('e-t2', 'root', 'int2', { label: '≥ 550' });
const te3 = edge('e-t3', 'int1', 'lf1', { label: '' });
const te4 = edge('e-t4', 'int1', 'lf2', { label: '' });
const te5 = edge('e-t5', 'int2', 'lf3', { label: '' });
const te6 = edge('e-t6', 'int2', 'lf4', { label: '' });
const teChain = edge('e-chain', 'lf1', 'lf4', { label: 'linked leaves → range scans', curve: 0.25, dashed: true });
const tz = zone('z-tree', 90, 20, 560, 310, 'THE B-TREE (8kB pages)');

const treeLesson: Lesson = {
  id: 'd-tree',
  title: 'A tree that stays balanced',
  minutes: 7,
  summary:
    'A B-tree index is pages in a hierarchy: a root, sparse internal pages, and dense sorted leaves that form a linked list. Balance is structural — every leaf is the same depth, so every search costs the same.',
  code: [{ file: 'btree.sql', lang: 'sql', source: TREE_TS }],
  sources: [
    { title: 'PostgreSQL Docs — 65.1. B-Tree Indexes', url: 'https://www.postgresql.org/docs/current/btree.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Object', cost: null },
  steps: [
    {
      id: 'dt-1',
      beat: 'problem',
      label: 'Sorted data needs a structure',
      description:
        'A sorted array is fast to search but catastrophic to insert into. The database needs sorted order and cheap writes at once.',
      metrics: { turn: 1, toolCalls: 0, context: 'DDL', cost: '—' },
      scene: withStates(scene(tu, tRoot, tz, teU), { tu: 'active', tz: 'accent' }),
      codeRef: { file: 'btree.sql', highlightLines: [1, 2, 3] },
    },
    {
      id: 'dt-2',
      beat: 'technique',
      label: 'Everything is an 8kB page',
      description:
        'The index is not rows in memory — it is pages on disk, ~90% full, each holding dozens of sorted entries. The unit of I/O is the page.',
      metrics: { turn: 1, toolCalls: 0, context: 'DDL', cost: '—' },
      scene: withStates(
        scene(
          tu,
          tRoot,
          tInt1,
          tInt2,
          tL1,
          tL2,
          tL3,
          tL4,
          teU,
          te1,
          te2,
          te3,
          te4,
          te5,
          te6,
          tz,
          note('n1', 660, 40, 'Root → internal → leaf: every level is one page read.', {
            w: 90,
            state: 'accent',
            title: 'Height = I/O',
          }),
        ),
        { tz: 'accent', tRoot: 'accent', tInt1: 'accent', tInt2: 'accent' },
      ),
      codeRef: { file: 'btree.sql', highlightLines: [4, 5] },
    },
    {
      id: 'dt-3',
      beat: 'technique',
      label: 'Leaves are dense and sorted',
      description:
        'All actual entries live in the leaves, in key order. Internal pages only store separator keys — the signposts for routing down.',
      metrics: { turn: 1, toolCalls: 0, context: 'DDL', cost: '—' },
      scene: withStates(
        scene(
          tu,
          tRoot,
          tInt1,
          tInt2,
          tL1,
          tL2,
          tL3,
          tL4,
          teU,
          te1,
          te2,
          te3,
          te4,
          te5,
          te6,
          tz,
          note('n2', 655, 40, 'Millions of rows, a handful of levels.', { w: 100, state: 'accent', title: 'Fan-out' }),
        ),
        { tL1: 'accent', tL2: 'accent', tL3: 'accent', tL4: 'accent', tRoot: 'dim', tInt1: 'dim', tInt2: 'dim' },
      ),
      codeRef: { file: 'btree.sql', highlightLines: [6, 7, 8] },
    },
    {
      id: 'dt-4',
      beat: 'technique',
      label: 'Inserts split instead of rebalancing',
      description:
        'Insert into a full leaf and it splits into two ~55% pages; the parent gets one new separator. Splits ripple up rarely — that is the whole balancing act.',
      metrics: { turn: 1, toolCalls: 0, context: 'DDL', cost: '—' },
      scene: withStates(
        scene(
          tu,
          tRoot,
          tInt1,
          tInt2,
          tL1,
          tL2,
          tL3,
          tL4,
          teU,
          te1,
          te2,
          te3,
          te4,
          te5,
          te6,
          tz,
          token('t-split', 'split', { at: 'lf2', state: 'accent' }),
          note('n3', 655, 40, 'No rotations like a red-black tree. Pages split, parents grow.', {
            w: 100,
            state: 'accent',
            title: 'The trick',
          }),
        ),
        { tL2: 'active' },
      ),
      codeRef: { file: 'btree.sql', highlightLines: [10, 11, 12] },
    },
    {
      id: 'dt-5',
      beat: 'insight',
      label: 'Balance by construction',
      description:
        'Because all leaves grow splits at the same rate, every path from root to leaf has identical length. That is why “1M rows” and “3 page reads” always agree.',
      metrics: { turn: 1, toolCalls: 0, context: 'DDL', cost: '—' },
      scene: withStates(
        scene(
          tu,
          tRoot,
          tInt1,
          tInt2,
          tL1,
          tL2,
          tL3,
          tL4,
          teU,
          te1,
          te2,
          te3,
          te4,
          te5,
          te6,
          tz,
          note('n4', 655, 40, 'O(log n) with a huge constant base: ~100–300 per level.', {
            w: 100,
            state: 'accent',
            title: 'Why fast',
          }),
        ),
        { tRoot: 'accent', tL1: 'accent', tL4: 'accent' },
      ),
      codeRef: { file: 'btree.sql', highlightLines: [1, 2, 3, 4, 5] },
    },
    {
      id: 'dt-6',
      beat: 'case',
      label: 'Leaves link sideways',
      description:
        'The leaf level is a doubly-linked list — so WHERE email BETWEEN a AND z descends once, then walks right. Index maintenance (vacuum, dedup) is the price.',
      metrics: { turn: 1, toolCalls: 0, context: 'DDL', cost: '—' },
      scene: withStates(
        scene(
          tu,
          tRoot,
          tInt1,
          tInt2,
          tL1,
          tL2,
          tL3,
          tL4,
          teU,
          te1,
          te2,
          te3,
          te4,
          te5,
          te6,
          teChain,
          tz,
          token('t-walk', 'walk →', { at: 'lf2', state: 'accent' }),
        ),
        { teChain: 'accent', tL2: 'active', tL3: 'accent', tL4: 'accent' },
      ),
      codeRef: { file: 'btree.sql', highlightLines: [10, 11] },
    },
  ],
};

/* ── d-descend: Descending to one row ──────────────────────────────────── */

const du = node('user', 'user', 28, 150, 'query', { sublabel: "email = 'ada'" });
const dRoot = node('rect', 'droot', 180, 40, 'read 1: root', { sublabel: '[100] [550]', w: 130, h: 50 });
const dInt = node('rect', 'dint', 180, 150, 'read 2: internal', { sublabel: '[250]', w: 130, h: 50 });
const dLeaf = node('rect', 'dleaf', 180, 260, 'read 3: leaf', { sublabel: '90 entries', w: 130, h: 50 });
const dHeap = node('db', 'dheap', 450, 250, 'heap pg 4', { sublabel: 'row 7 = ada' });
const deU = edge('d-e-u', 'user', 'droot', { label: 'start' });
const de1 = edge('d-e-1', 'droot', 'dint', { label: 'go left' });
const de2 = edge('d-e-2', 'dint', 'dleaf', { label: 'go left' });
const de3 = edge('d-e-3', 'dleaf', 'dheap', { label: 'tid (4,7)' });
const dCache = node('pill', 'cache', 470, 60, 'shared buffers', { sublabel: 'root is hot', w: 140 });
const deC = edge('d-e-c', 'cache', 'droot', { label: 'already in RAM', dashed: true });

const descendLesson: Lesson = {
  id: 'd-descend',
  title: 'Descending to one row',
  minutes: 7,
  summary:
    'The full index scan, step by step: three page reads down the tree, one binary search inside the leaf, one heap fetch for the row. Four I/Os, a fraction of a millisecond.',
  code: [{ file: 'descend.sql', lang: 'sql', source: DESCEND_TS }],
  sources: [
    { title: 'PostgreSQL Docs — 65.1. B-Tree Indexes', url: 'https://www.postgresql.org/docs/current/btree.html' },
    { title: 'PostgreSQL Docs — Chapter 11. Indexes', url: 'https://www.postgresql.org/docs/current/indexes.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Path', cost: 'Reading' },
  steps: [
    {
      id: 'dd-1',
      beat: 'technique',
      label: 'Step 1: the root',
      description:
        'Compare "ada@example.com" against the root separators: ≥ 100, < 550 → follow the left-middle pointer. One page read.',
      metrics: { turn: 1, toolCalls: 0, context: 'index scan', cost: 'page 1' },
      scene: withStates(scene(du, dRoot, dInt, dLeaf, dHeap, dCache, deU, deC), {
        du: 'active',
        dRoot: 'active',
        dCache: 'success',
      }),
      codeRef: { file: 'descend.sql', highlightLines: [1, 2] },
    },
    {
      id: 'dd-2',
      beat: 'technique',
      label: 'Step 2: one more level down',
      description:
        'The internal page routes again: ≤ 250 → leftmost child. The tree is shallow by design; each step costs exactly one page.',
      metrics: { turn: 1, toolCalls: 0, context: 'index scan', cost: 'page 2' },
      scene: withStates(
        scene(
          du,
          dRoot,
          dInt,
          dLeaf,
          dHeap,
          dCache,
          deU,
          de1,
          de2,
          deC,
          token('t-d1', 'descend', { on: 'd-e-1', t: 0.5 }, { state: 'accent' }),
        ),
        { dRoot: 'success', dInt: 'active', 'd-e-1': 'active' },
      ),
      codeRef: { file: 'descend.sql', highlightLines: [2, 3] },
    },
    {
      id: 'dd-3',
      beat: 'technique',
      label: 'Step 3: binary search the leaf',
      description:
        'The leaf holds ~90 sorted entries. Binary search lands on "ada@example.com" → the payload is not the row, it is a pointer: tid (page 4, item 7).',
      metrics: { turn: 1, toolCalls: 0, context: 'index scan', cost: 'page 3' },
      scene: withStates(
        scene(
          du,
          dRoot,
          dInt,
          dLeaf,
          dHeap,
          dCache,
          deU,
          de1,
          de2,
          deC,
          token('t-d2', 'tid (4,7)', { at: 'dleaf', state: 'accent' }),
        ),
        { dInt: 'success', dLeaf: 'accent', 'd-e-2': 'active' },
      ),
      codeRef: { file: 'descend.sql', highlightLines: [3, 4] },
    },
    {
      id: 'dd-4',
      beat: 'technique',
      label: 'Step 4: fetch the row itself',
      description:
        'The tid points into the heap: page 4, item 7. One more read and the actual row is in your client. 0.12ms total.',
      metrics: { turn: 1, toolCalls: 0, context: 'index scan', cost: '0.12ms' },
      scene: withStates(
        scene(
          du,
          dRoot,
          dInt,
          dLeaf,
          dHeap,
          dCache,
          deU,
          de1,
          de2,
          de3,
          deC,
          token('t-d3', 'row!', { on: 'd-e-3', t: 0.55 }, { state: 'success' }),
        ),
        { dLeaf: 'success', dHeap: 'success', 'd-e-3': 'active', du: 'success' },
      ),
      codeRef: { file: 'descend.sql', highlightLines: [4, 5, 6] },
    },
    {
      id: 'dd-5',
      beat: 'insight',
      label: 'Why it barely grows',
      description:
        'Fan-out is ~100–300 per page, so height grows once per order of magnitude: 1M rows → 3 levels, 1B rows → 4. One extra I/O for a thousand times the data.',
      metrics: { turn: 1, toolCalls: 0, context: 'index scan', cost: '0.12ms' },
      scene: withStates(
        scene(
          du,
          dRoot,
          dInt,
          dLeaf,
          dHeap,
          dCache,
          deU,
          de1,
          de2,
          de3,
          deC,
          note('n1', 560, 130, '1k → 2 levels · 1M → 3 · 1B → 4. Log base ≈ 200.', {
            w: 160,
            state: 'accent',
            title: 'Scale',
          }),
        ),
        { dRoot: 'success', dInt: 'success', dLeaf: 'success', dHeap: 'success' },
      ),
      codeRef: { file: 'descend.sql', highlightLines: [6] },
    },
    {
      id: 'dd-6',
      beat: 'case',
      label: 'When the shortcut lies',
      description:
        'Two indexes can exist; the planner picks one. Unique-first, selectivity-second: a bad statistics estimate makes it re-read the heap row by row. EXPLAIN ANALYZE is how you catch it.',
      metrics: { turn: 1, toolCalls: 0, context: 'index scan', cost: '0.12ms' },
      scene: withStates(
        scene(
          du,
          dRoot,
          dInt,
          dLeaf,
          dHeap,
          dCache,
          deU,
          de1,
          de2,
          de3,
          deC,
          note('n2', 560, 130, 'Run ANALYZE after bulk loads. Estimates drive everything.', {
            w: 160,
            state: 'error',
            title: 'Stale stats',
          }),
        ),
        { dCache: 'error', dHeap: 'error' },
      ),
      codeRef: { file: 'descend.sql', highlightLines: [7, 8, 9] },
    },
  ],
};

/* ── d-composite: Composite & covering indexes ─────────────────────────── */

const cu = node('user', 'user', 28, 150, 'query', { sublabel: 'org + date + sort' });
const cTree = node('rect', 'ctree', 200, 130, 'single index', { sublabel: '(org_id, created_at)', w: 160, h: 54 });
const ce1 = edge('c-e-1', 'user', 'ctree', { label: 'uses both' });
const cSort = node('diamond', 'sort', 470, 40, 'sort needed?', { w: 130, h: 80 });
const ce2 = edge('c-e-2', 'ctree', 'sort', { label: 'already ordered', curve: -0.3 });
const ce3 = edge('c-e-3', 'sort', 'ctree', { label: 'skip the sort step', curve: -0.5, dashed: true });
const cHeap = node('db', 'cheap', 500, 220, 'heap', { sublabel: 'email, name…' });
const ce4 = edge('c-e-4', 'ctree', 'cheap', { label: 'fetch wide columns' });

const compositeLesson: Lesson = {
  id: 'd-composite',
  title: 'Composite & covering indexes',
  minutes: 6,
  summary:
    'One index on (org_id, created_at) serves filters, sorts, and — when it INCLUDEs the wide columns — index-only scans. Skip the leading column and it helps far less, though PostgreSQL 18 can sometimes skip-scan.',
  code: [{ file: 'composite.sql', lang: 'sql', source: COMPOSITE_TS }],
  sources: [
    { title: 'PostgreSQL Docs — Chapter 11. Indexes (multicolumn, covering)', url: 'https://www.postgresql.org/docs/current/indexes.html' },
    { title: 'PostgreSQL Docs — 65.1. B-Tree Indexes', url: 'https://www.postgresql.org/docs/current/btree.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Setup', cost: 'Effect' },
  steps: [
    {
      id: 'dc-1',
      beat: 'problem',
      label: 'Two predicates, one query',
      description:
        'WHERE org_id = 42 ORDER BY created_at DESC needs filtering and sorted output. Two separate indexes force the planner to combine and re-sort.',
      metrics: { turn: 1, toolCalls: 0, context: '2 indexes', cost: 'sort step' },
      scene: withStates(scene(cu, cTree, cSort, cHeap, ce1, ce2, ce3, ce4), { cu: 'accent', cTree: 'accent' }),
      codeRef: { file: 'composite.sql', highlightLines: [1, 2, 3] },
    },
    {
      id: 'dc-2',
      beat: 'technique',
      label: 'The composite key sorts twice',
      description:
        'Entries are keyed (org_id, created_at): within one org, dates are already in order. The sort operator disappears from the plan.',
      metrics: { turn: 1, toolCalls: 0, context: '1 index', cost: 'no sort' },
      scene: withStates(
        scene(
          cu,
          cTree,
          cSort,
          cHeap,
          ce1,
          ce2,
          ce3,
          ce4,
          note('n1', 640, 40, 'Order within order: the second column sorts inside the first.', {
            w: 110,
            state: 'accent',
            title: 'Phone book',
          }),
        ),
        { cSort: 'success', cTree: 'accent', 'c-e-2': 'accent' },
      ),
      codeRef: { file: 'composite.sql', highlightLines: [6, 7] },
    },
    {
      id: 'dc-3',
      beat: 'case',
      label: 'Skipping the leading column costs you',
      description:
        'Without a filter on org_id, matching rows are spread across the index. Older PostgreSQL often scans far more; version 18 can skip between groups when the leading column has few distinct values.',
      metrics: { turn: 1, toolCalls: 0, context: 'seq scan', cost: '21718.00' },
      scene: withStates(
        scene(
          cu,
          cTree,
          cSort,
          cHeap,
          edge('c-e-1', 'user', 'ctree', { label: 'ignores it', state: 'error' }),
          ce2,
          ce3,
          ce4,
          note('n2', 640, 40, 'Column order in the index is load-bearing.', { w: 110, state: 'error', title: 'Rule' }),
        ),
        { cTree: 'error', 'c-e-1': 'error' },
      ),
      codeRef: { file: 'composite.sql', highlightLines: [10, 11, 12] },
    },
    {
      id: 'dc-4',
      beat: 'technique',
      label: 'Covering: INCLUDE the wide columns',
      description:
        'INCLUDE (email, name) lets the index answer everything: an index-only scan never touches the heap — if the visibility map says pages are all-visible.',
      metrics: { turn: 1, toolCalls: 0, context: 'index-only', cost: '0.04ms' },
      scene: withStates(
        scene(
          cu,
          cTree,
          cSort,
          cHeap,
          ce1,
          ce2,
          ce3,
          edge('c-e-4', 'ctree', 'cheap', { label: 'skip!', dashed: true, state: 'success' }),
          note('n3', 640, 220, 'Index-only scans trade write amplification for read speed.', {
            w: 110,
            state: 'success',
            title: 'Covering',
          }),
        ),
        { cTree: 'success', cHeap: 'dim', 'c-e-4': 'success' },
      ),
      codeRef: { file: 'composite.sql', highlightLines: [11, 12] },
    },
    {
      id: 'dc-5',
      beat: 'insight',
      label: 'Every index is a bet',
      description:
        'Indexes speed reads and tax every write: each INSERT updates every index. Cover the queries you run a million times; skip the ones you run at midnight.',
      metrics: { turn: 1, toolCalls: 0, context: '3 indexes', cost: '+write amp' },
      scene: withStates(
        scene(
          cu,
          cTree,
          cSort,
          cHeap,
          ce1,
          ce2,
          ce3,
          ce4,
          note('n4', 640, 40, 'Read speed on the left side of the ledger, write cost on the right.', {
            w: 110,
            state: 'accent',
            title: 'The trade',
          }),
        ),
        { cTree: 'accent', cHeap: 'accent' },
      ),
      codeRef: { file: 'composite.sql', highlightLines: [1, 2, 3, 8, 9] },
    },
    {
      id: 'dc-6',
      beat: 'recap',
      label: 'The course in one breath',
      description:
        'Query → plan → (seq scan or B-tree) → 3 pages → 1 row. Index the columns you filter, order them to match your sort, cover them to skip the heap — and EXPLAIN everything.',
      metrics: { turn: 1, toolCalls: 0, context: 'done', cost: '0.12ms' },
      scene: withStates(
        scene(
          cu,
          cTree,
          cSort,
          cHeap,
          ce1,
          ce2,
          ce3,
          ce4,
          note('r1', 90, 300, 'Planner decides; stats steer it.', { w: 200, title: '1 · Plan' }),
          note('r2', 300, 315, 'B-tree = 3 reads, any size.', { w: 200, title: '2 · Tree' }),
          note('r3', 510, 300, 'Composite + covering = no sort, no heap.', { w: 210, title: '3 · Tune' }),
        ),
        { cTree: 'success', cSort: 'success', cHeap: 'success' },
      ),
      codeRef: { file: 'composite.sql', highlightLines: [1] },
    },
  ],
};

export const course: CourseFull = {
  id: 'db-row',
  chapters: [
    {
      id: 'ch-journey',
      title: "The Query's Journey",
      blurb: 'SQL in, execution plan out — and who made every decision along the way.',
      lessons: [parseLesson, execLesson],
    },
    {
      id: 'ch-scan',
      title: 'The Full-Scan Problem',
      blurb: 'What "just check every row" costs when the table is big.',
      lessons: [seqscanLesson],
    },
    {
      id: 'ch-btree',
      title: 'The B-Tree',
      blurb: 'The page-based tree that turns a million-row search into three reads.',
      lessons: [treeLesson, descendLesson],
    },
    {
      id: 'ch-beyond',
      title: 'Beyond One Index',
      blurb: 'Composite keys, covering indexes, and the write-side bill.',
      lessons: [compositeLesson],
    },
  ],
};
