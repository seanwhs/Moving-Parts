/**
 * Practice data for "Transactions & Isolation": use cases, quiz,
 * incident drills, glossary, projects, current notes, two slider labs,
 * three in-browser exercises, and missions for the labs. Every answer is
 * verifiable from the lessons in this folder (ch1.ts, ch2.ts).
 */
import type { Lab } from '../../labs';
import type { Exercise, Mission } from '../../exercises';

export const uses: string[] = [
  'Payments team: move money between ledgers without ever losing a debit-credit pair',
  'Inventory service: decrement stock in two warehouses while orders race in',
  'Reporting job: read a consistent snapshot while the OLTP side keeps writing',
  'On-call engineer: explain why two "successful" writes produced an impossible state',
  'SRE: size lock waits and watch deadlocks before they page you',
  'Backend developer: wrap every serializable transaction in a bounded, jittered retry',
  'DBA: tune autovacuum for a table that serves long-running analytical readers',
  'Fintech auditor: prove from the WAL that a transfer was atomic',
  'Marketplace team: keep "at least one fulfilment slot open" true under concurrency',
  'Platform team: stop long report queries from pinning dead tuples and bloating disk',
  'API designer: choose the lowest isolation level that keeps each endpoint correct',
  'Migration tooling: bulk-update rows in batches that never deadlock with live traffic',
];

export const quiz: string[] = [
  'A crash between the debit and the credit of a plain two-statement transfer leaves…|Both updates rolled back by the database|Alice debited, bob never credited|Both updates applied',
  'What does COMMIT actually wait for?|The transaction\'s log record reaching disk|All other transactions to finish|A nightly backup to run',
  'Two transactions each hold one row lock and each wants the other\'s row. This is…|A deadlock: the database aborts a victim|A normal wait that resolves itself|A dirty read',
  'Who becomes the deadlock victim?|Whichever transaction the detector aborts to break the cycle|Always the oldest transaction|The one holding the most locks',
  'The cheapest structural fix for most deadlocks is…|Touching rows in the same order everywhere|Adding more RAM|Raising the lock timeout',
  'What does read committed guarantee?|Never reading uncommitted data|The same answer for repeated reads|That no two transactions run at once',
  'Repeatable read gives you…|One snapshot for the whole transaction|A fresh snapshot per statement|Automatic retries on conflict',
  'In PostgreSQL, serializable means…|Unorderable transactions abort with 40001|Transactions queue behind each other|Everything runs on a private copy',
  'A non-repeatable read is…|The same query returning different committed values in one transaction|Reading a row that was never committed|A row that appears in a range you already read',
  'A phantom is…|A new row joining a range you already measured|A lost update|An uncommitted insert nobody can see',
  'In MVCC, an UPDATE…|Appends a new version and marks the old one dead|Overwrites the row in place|Locks the entire table',
  'Why can a reader and a writer never block each other in PostgreSQL?|Each works on its own snapshot of row versions|Readers run on replicas|Writers hold no locks at all',
  'Vacuum reclaims a dead tuple when…|No live snapshot can still see it|The table has no indexes|It is 24 hours old',
  'One long-open transaction causes…|Dead versions to accumulate as bloat|Immediate deadlocks everywhere|Faster vacuum runs',
  'Write skew happens when…|Two transactions each read what the other writes and both commit|A write lands on a skewed partition|A vacuum pass misses a dead tuple',
  'The right reflex to SQLSTATE 40001 is…|Retry the whole transaction from BEGIN|Downgrade the isolation level|Restart the database',
];

export const challenges: [string, string][] = [
  ['Two transfer requests "succeeded" but the audit shows one debit without its credit', 'A transaction boundary is missing: wrap debit and credit in one BEGIN/COMMIT and prove it with a crash test that rollback restores both balances'],
  ['The payments queue deadlocks a few times an hour at peak', 'Find the opposite lock order in the two code paths, make every transaction touch rows in the same order, and add a bounded retry for the stragglers'],
  ['A report shows a total that changes between pages of the same report', 'The report session runs read committed: move it to repeatable read so the whole report reads one frozen snapshot'],
  ['After a deploy, "at least one doctor on call" became false with zero errors in the logs', 'Write skew: both transactions committed under snapshot isolation; add SELECT FOR UPDATE on the on-call set, a constraint row, or serializable with a retry'],
  ['Disk usage on the hot table climbs all day and autovacuum cannot keep up', 'A day-long reporting transaction pins old versions: shorten the snapshot horizon, then tune autovacuum to run more aggressively on that table'],
  ['Serializable endpoints occasionally return 40001 and the team wants to downgrade the level', 'Keep the level and wrap the transaction in a bounded, jittered retry - the failures are the database defending your invariants'],
];

export const glossary: [string, string][] = [
  ['ACID', 'Atomicity, Consistency, Isolation, Durability - the four promises a transaction makes'],
  ['WAL', 'Write-ahead log: append-only records that make a commit durable before data pages are written'],
  ['Row lock', 'Exclusive ownership of one row for the life of a transaction; everyone else waits'],
  ['Wait-for graph', 'Who waits on whom; a cycle in it is a deadlock'],
  ['Deadlock victim', 'The transaction a database aborts to break a wait-for cycle; it is retried, not lost'],
  ['Isolation level', 'Which anomalies a transaction is protected against: read committed, repeatable read, serializable'],
  ['Snapshot', 'The frozen view of the database one transaction reads from, identified by its txid'],
  ['MVCC', 'Multi-version concurrency control: updates append versions so readers and writers never block each other'],
  ['xmin and xmax', 'The txid that created a row version, and the txid that obsoleted it'],
  ['Dead tuple', 'A row version no live snapshot can see anymore; vacuum reclaims its space'],
  ['Write skew', 'Two transactions each read what the other writes and both commit, breaking a rule neither touched alone'],
  ['Serialization failure', 'SQLSTATE 40001: the database aborted a transaction to preserve one-at-a-time behavior; retry it whole'],
];

export const project: string[] = [
  'Build a transfer service that survives crashes, deadlocks and serializable retries',
  'Create accounts and reproduce the half-transfer: kill the session between the two UPDATEs, then prove rollback restored both balances',
  'Run the two-session deadlock drill until you catch ERROR: deadlock detected, then reorder the UPDATEs so the cycle cannot form',
  'Move a report reader to repeatable read and verify its total stays frozen while a concurrent transfer commits',
  'Wrap the transfer in a serializable transaction with a bounded, jittered retry and an idempotency key',
  'Done when a kill -9 mid-transfer, a forced deadlock, and an injected 40001 all leave the books balanced and the client unaware',
];

export const builder: string[] = [
  'Update one row three times and log xmin and xmax with pageinspect as the chain grows',
  'Break a deadlock on purpose and read the DETAIL lines to identify the victim',
  'Open a repeatable-read snapshot, commit 100 updates elsewhere, and watch dead tuples climb while the snapshot lives',
  'Reproduce write skew on the doctors table, then fix it twice: with FOR UPDATE and with SERIALIZABLE',
  'Done when you can predict, before running it, which anomalies each isolation level still allows',
];

export const stretch: string[] = [
  'Model a wait-for graph for your real workload and count cycles under load',
  'Compare pg_locks output for a blocked UPDATE before and after adding the missing index',
  'Measure bloat growth with and without a pinned snapshot, then VACUUM and record the reclaim',
  'Break your own write-skew fix: find the code path that still bypasses the lock or the retry',
  'Done when your retry wrapper survives 40001, connection loss, and a lost commit ack without double-applying',
];

export const current: [string, string, string, string][] = [
  [
    'The isolation table is the spec - read it before picking a level',
    'PostgreSQL documents exactly which anomalies each level forbids, and quietly notes its repeatable read is stricter than the SQL standard requires (it also blocks phantoms). That table is the honest contract for the floor you ship.',
    'PostgreSQL: Transaction Isolation',
    'https://www.postgresql.org/docs/current/transaction-iso.html',
  ],
  [
    'Serializable means SSI: aborts, not global locks',
    'PostgreSQL implements serializable as serializable snapshot isolation: it tracks read/write dependencies and aborts transactions that could not have run one-at-a-time (SQLSTATE 40001). The retry loop from lesson 8 is the intended usage, not a workaround.',
    'PostgreSQL: Concurrency Control (MVCC)',
    'https://www.postgresql.org/docs/current/mvcc.html',
  ],
  [
    'Isolation levels are not consistency levels',
    'Jepsen\'s consistency page separates transactional isolation (what one database guarantees between its own transactions) from the broader consistency zoo (linearizability, staleness across replicas). The words overlap and the guarantees do not - worth a read before any multi-region design.',
    'Jepsen: consistency models',
    'https://jepsen.io/consistency',
  ],
];

export const labs: Lab[] = [
  {
    title: 'Deadlock probability',
    inputs: [
      ['Concurrent transactions', 2, 64, 16, 1],
      ['Rows each tx updates', 1, 10, 2],
      ['Rows in the hot table', 100, 10000, 1000, 100],
    ],
    run: ([n = 16, k = 2, total = 1000]) => {
      const pairs = (n * (n - 1)) / 2;
      const rowPairs = (k * (k - 1)) / 2;
      const tablePairs = (total * (total - 1)) / 2;
      // Two txs can deadlock only if their row sets overlap in opposite
      // orders; model that as tx pairs sharing 2+ rows, out of all row pairs.
      const expected = (pairs * rowPairs) / tablePairs;
      const perMinute = expected * 600; // 10 tx/s per slot, one collision per overlap
      return {
        rows: [
          ['Concurrent tx pairs', pairs],
          ['Deadlock-capable pairs now', +expected.toFixed(2)],
          ['Deadlocks per minute (10 tx/s each)', +perMinute.toFixed(1)],
        ],
        note:
          k === 1
            ? 'A transaction that touches one row can never deadlock: the cycle needs two rows taken in opposite orders. The cheapest fix of all.'
            : expected > 5
              ? 'The hot table is saturated: opposite lock orders collide constantly. Same-order locking everywhere beats any amount of retrying.'
              : 'Watch the counts explode: doubling the rows a tx touches roughly quadruples the pairs, and concurrency grows quadratically too.',
      };
    },
  },
  {
    title: 'Retry storm',
    inputs: [
      ['Failure rate per attempt (%)', 1, 90, 40, 1],
      ['Max retries', 0, 6, 3],
      ['Workers (tx started per second each)', 1, 64, 8, 1],
    ],
    run: ([f = 40, retries = 3, workers = 8]) => {
      const p = f / 100;
      const attempts = retries + 1;
      const success = 1 - Math.pow(p, attempts);
      const expected = (1 - Math.pow(p, attempts)) / (1 - p);
      const load = workers * expected;
      return {
        rows: [
          ['Success within budget', +(success * 100).toFixed(1), '%'],
          ['Expected attempts per tx', +expected.toFixed(2)],
          ['Attempts hitting the db per second', +load.toFixed(1)],
        ],
        note:
          load > workers * 3
            ? 'Retry work now dwarfs real work: most attempts are doomed redos. Back off harder, jitter, or shrink the transaction.'
            : success < 90
              ? 'Even the full budget leaves a large failure tail: no retry count fixes a conflict rate this high. Serialize the hot path yourself.'
              : 'Bounded, jittered retries absorb conflicts cheaply: success climbs fast with the first extra retry, then flattens.',
      };
    },
  },
];

export const exercises: Exercise[] = [
  {
    task: 'Given a wait-for graph as an object mapping each transaction to the single transaction it waits for, return true if any cycle exists (a deadlock).',
    starter: 'function hasCycle(waiting) {\n  // your code here\n}',
    solution:
      'function hasCycle(waiting) {\n' +
      '  for (const start of Object.keys(waiting)) {\n' +
      '    const seen = new Set();\n' +
      '    let cur = start;\n' +
      '    while (cur && waiting[cur] && !seen.has(cur)) {\n' +
      '      seen.add(cur);\n' +
      '      cur = waiting[cur];\n' +
      '    }\n' +
      '    if (cur && seen.has(cur)) return true;\n' +
      '  }\n' +
      '  return false;\n' +
      '}',
    tests: [
      ['hasCycle({ A: "B", B: "A" })', true],
      ['hasCycle({ A: "B", B: "C" })', false],
      ['hasCycle({ A: "B", B: "C", C: "B" })', true],
      ['hasCycle({})', false],
    ],
  },
  {
    task: 'Apply transaction ops to balances ({ alice, bob }). Ops: ["begin"], ["debit", who, amount], ["credit", who, amount], ["commit"], ["rollback"]. Ops between begin and commit are undone by rollback; ops outside a transaction apply immediately. Return the final balances.',
    starter: 'function applyOps(balances, ops) {\n  // your code here\n}',
    solution:
      'function applyOps(balances, ops) {\n' +
      '  const out = { ...balances };\n' +
      '  let saved = null; // null = no transaction open\n' +
      '  for (const [kind, who, amt] of ops) {\n' +
      '    if (kind === "begin") saved = {};\n' +
      '    else if (kind === "commit") saved = null;\n' +
      '    else if (kind === "rollback") {\n' +
      '      for (const k of Object.keys(saved || {})) out[k] = saved[k];\n' +
      '      saved = null;\n' +
      '    } else {\n' +
      '      if (saved && !(who in saved)) saved[who] = out[who];\n' +
      '      out[who] += kind === "debit" ? -amt : amt;\n' +
      '    }\n' +
      '  }\n' +
      '  return out;\n' +
      '}',
    tests: [
      ['applyOps({ alice: 500, bob: 300 }, [["debit","alice",100],["credit","bob",100],["commit"]])', { alice: 400, bob: 400 }],
      ['applyOps({ alice: 500, bob: 300 }, [["begin"],["debit","alice",100],["rollback"]])', { alice: 500, bob: 300 }],
      ['applyOps({ alice: 500, bob: 300 }, [["credit","bob",100],["commit"],["begin"],["debit","alice",100],["rollback"]])', { alice: 500, bob: 400 }],
      ['applyOps({ alice: 500, bob: 300 }, [["begin"],["debit","alice",100],["rollback"],["debit","alice",50],["commit"]])', { alice: 450, bob: 300 }],
    ],
  },
  {
    task: 'Write retry(fn, maxAttempts): it returns a function that calls fn and, whenever fn throws a SerializationError, tries again - up to maxAttempts total calls. Non-serialization errors propagate immediately. When the budget is exhausted, rethrow the last error.',
    starter: 'class SerializationError extends Error {}\nfunction retry(fn, maxAttempts) {\n  // your code here\n}',
    solution:
      'class SerializationError extends Error {}\n' +
      'function retry(fn, maxAttempts) {\n' +
      '  return (...args) => {\n' +
      '    let last;\n' +
      '    for (let i = 0; i < maxAttempts; i++) {\n' +
      '      try { return fn(...args); }\n' +
      '      catch (e) {\n' +
      '        last = e;\n' +
      '        if (!(e instanceof SerializationError)) throw e;\n' +
      '      }\n' +
      '    }\n' +
      '    throw last;\n' +
      '  };\n' +
      '}',
    tests: [
      ['(function(){ let n = 0; const f = retry(() => { n++; if (n < 3) throw new SerializationError("40001"); return "ok:" + n; }, 5); return f(); })()', 'ok:3'],
      ['(function(){ let n = 0; const f = retry(() => { n++; throw new SerializationError("40001"); }, 3); try { f(); return "no"; } catch (e) { return e instanceof SerializationError ? "ser:" + n : "?"; } })()', 'ser:3'],
      ['(function(){ let n = 0; const f = retry(() => { n++; throw new Error("boom"); }, 5); try { f(); return "no"; } catch (e) { return e.message + ":" + n; } })()', 'boom:1'],
    ],
  },
];

export const missions: Record<string, Mission[]> = {
  'Deadlock probability': [
    ['Keep expected deadlock pairs below 1 with 32+ txs in flight', (v, r) => v[0]! >= 32 && r[1]! < 1],
    ['Prove single-row transactions never deadlock', (v, r) => v[1] === 1 && r[1]! === 0],
  ],
  'Retry storm': [
    ['Get success within budget to 99% or more', (_, r) => r[0]! >= 99],
    ['Make retry attempts 5x the real work', (v, r) => r[2]! >= 5 * v[2]!],
  ],
};
