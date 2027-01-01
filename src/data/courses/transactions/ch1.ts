/**
 * Course: Transactions & Isolation (bespoke build, systems track).
 * Chapter 1 - One Writer at a Time: the ACID contract, locks and
 * deadlocks, the isolation ladder, and the anomalies you can reproduce.
 *
 * Running example: two concurrent requests A and B. Tokens stay colored
 * apart for the whole course: A rides the accent state, B rides success.
 */
import { edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { ElementState, Chapter, Lesson } from '../../types';

const TRANSFER_SQL = `-- transfer.sql - the two-account transfer, all or nothing
BEGIN;

UPDATE accounts SET balance = balance - 100
  WHERE owner = 'alice';               -- 500 -> 400

UPDATE accounts SET balance = balance + 100
  WHERE owner = 'bob';                 -- 300 -> 400

COMMIT;  -- returns only after the log record is on disk

-- crash before COMMIT? every statement above is undone:
BEGIN;
UPDATE accounts SET balance = balance - 100
  WHERE owner = 'alice';
-- the session dies here (Ctrl-C, or the app process is killed)
ROLLBACK;
SELECT owner, balance FROM accounts ORDER BY owner;
--  alice | 500
--  bob   | 300
`;

const DEADLOCK_SQL = `-- deadlock.sql - two sessions, opposite order, one victim
-- session A                             | session B
BEGIN;                                    | BEGIN;
UPDATE accounts SET balance = balance - 10
  WHERE id = 1;         -- A locks row 1 |
                                          | UPDATE accounts SET balance = balance - 10
                                          |   WHERE id = 2;      -- B locks row 2
UPDATE accounts SET balance = balance + 10
  WHERE id = 2;         -- A waits on B  |
                                          | UPDATE accounts SET balance = balance + 10
                                          |   WHERE id = 1;      -- B waits on A: cycle
-- the lock manager wakes (deadlock_timeout, 1s default) and breaks the loop:
-- ERROR:  deadlock detected
-- DETAIL:  Process A waits for ShareLock on transaction B;
--          process B waits for ShareLock on transaction A.
-- session B is the victim: rolled back, its locks released.
-- session A proceeds; session B retries the whole transaction.
`;

const WAITFOR_PY = `# waitfor.py - detect the wait-for cycle, then pick a victim

WAITING = {          # tx -> the tx it waits for
    "A": "B",        # A holds row 1, wants row 2 (held by B)
    "B": "A",        # B holds row 2, wants row 1 (held by A)
}
WORK_DONE = {"A": 3, "B": 1}   # statements run = cost to undo

def in_cycle(waiting, start):
    seen, node = set(), start
    while node is not None and node not in seen:
        seen.add(node)
        node = waiting.get(node)
    return node is not None   # hit an already-seen tx: cycle

def victims(waiting):
    # PostgreSQL aborts whichever tx detects the cycle; the toy
    # picks the cheapest undo instead.
    return [tx for tx in waiting if in_cycle(waiting, tx)]

cycle = victims(WAITING)
if cycle:
    victim = min(cycle, key=lambda tx: WORK_DONE[tx])
    print(f"deadlock: {' -> '.join(cycle + [cycle[0]])}")
    print(f"victim: {victim} (least work to roll back)")
else:
    print("no cycle: every wait ends in someone who can finish")
`;

const LADDER_SQL = `-- ladder.sql - three floors, one query, different promises
SHOW transaction_isolation;    -- read committed (the default)

-- floor 1: read committed - a fresh snapshot per statement
BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;
SELECT count(*) FROM orders;   -- 41
-- another session inserts an order and commits right here
SELECT count(*) FROM orders;   -- 42 (legal: statement = new snapshot)
COMMIT;

-- floor 2: repeatable read - one snapshot for the whole transaction
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM orders;   -- 41
-- the same concurrent insert commits right here
SELECT count(*) FROM orders;   -- 41 (frozen: your snapshot is fixed)
COMMIT;

-- floor 3: serializable - the same snapshot, plus proof of order
-- BEGIN TRANSACTION ISOLATION LEVEL SERIALIZABLE;
-- two transactions that only make sense run one-at-a-time?
-- the loser is told cleanly:
-- ERROR: could not serialize access due to read/write dependencies
`;

const ANOMALIES_SQL = `-- anomalies.sql - reproduce each anomaly in two psql sessions
-- session A (writer)                | session B (reader)

-- 1) dirty read: only possible below read committed
--    (PostgreSQL promotes READ UNCOMMITTED to READ COMMITTED,
--     so dirty reads famously cannot happen in Postgres at all)
BEGIN;                                | BEGIN;
UPDATE accounts SET balance = 400
  WHERE owner = 'alice';              |
                                      | SELECT balance FROM accounts
                                      |   WHERE owner = 'alice';  -- sees 500
ROLLBACK;                             | COMMIT;

-- 2) non-repeatable read: happens on READ COMMITTED
                                      | BEGIN;
                                      | SELECT balance FROM accounts
                                      |   WHERE owner = 'alice';  -- 500
UPDATE accounts SET balance = 400
  WHERE owner = 'alice';              |
COMMIT;                               |
                                      | SELECT balance FROM accounts
                                      |   WHERE owner = 'alice';  -- 400 (!)
                                      | COMMIT;

-- 3) phantom rows: happens on READ COMMITTED
                                      | SELECT count(*) FROM orders
                                      |   WHERE status = 'open';  -- 7
INSERT INTO orders (status) VALUES ('open');
COMMIT;                               |
                                      | SELECT count(*) FROM orders
                                      |   WHERE status = 'open';  -- 8 (!)

-- rerun 2) and 3) with the reader at REPEATABLE READ:
-- the second SELECT and the recount both freeze at the
-- first read's snapshot. dirty reads: never, at any level.
`;

/* ── l-tx-1: The ACID contract ─────────────────────────────────────────── */

const l1app = (state?: ElementState) =>
  node('user', 'app', 28, 185, 'app', { sublabel: 'request A', state });
const l1debit = (state?: ElementState) =>
  node('pill', 'debit', 195, 88, 'debit alice 100', { w: 140, h: 40, state });
const l1credit = (state?: ElementState) =>
  node('pill', 'credit', 195, 278, 'credit bob 100', { w: 140, h: 40, state });
const l1gate = (state?: ElementState) =>
  node('diamond', 'gate', 398, 172, 'commit?', { w: 124, h: 92, state });
const l1db = (a: number, b: number, state?: ElementState) =>
  node('db', 'db', 598, 178, 'accounts', { sublabel: `alice ${a} · bob ${b}`, w: 140, state });
const l1wal = (state?: ElementState) =>
  node('doc', 'wal', 596, 48, 'wal log', { sublabel: 'append + fsync', w: 130, state });

const l1eD = edge('e-d', 'app', 'debit', { label: 'op 1' });
const l1eC = edge('e-c', 'app', 'credit', { label: 'op 2' });
const l1eDG = edge('e-dg', 'debit', 'gate');
const l1eCG = edge('e-cg', 'credit', 'gate');
const l1eG = edge('e-g', 'gate', 'db', { label: 'apply' });
const l1eW = edge('e-w', 'gate', 'wal', { label: 'fsync' });

const acidLesson: Lesson = {
  id: 'l-tx-1',
  title: 'The ACID contract',
  minutes: 6,
  summary:
    'A transaction is all or nothing: BEGIN groups the writes, COMMIT is the gate, and the write-ahead log makes the committed state survive any crash.',
  code: [{ file: 'transfer.sql', lang: 'sql', source: TRANSFER_SQL }],
  sources: [
    { title: 'PostgreSQL: Transactions tutorial', url: 'https://www.postgresql.org/docs/current/tutorial-transactions.html' },
    { title: 'PostgreSQL: Concurrency Control (MVCC)', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Promise', cost: 'Lost' },
  steps: [
    {
      id: 'tx1-1',
      beat: 'problem',
      label: 'Two accounts, one transfer',
      description:
        'Request A moves 100 from alice to bob. Two updates on two rows, and both must stand or fall together - that is the whole contract.',
      metrics: { context: 'A: atomicity', cost: '$0 at risk' },
      scene: withStates(
        scene(
          l1app('active'), l1debit('dim'), l1credit('dim'), l1db(500, 300), l1eD, l1eC,
          token('t-a', 'A', { on: 'e-d', t: 0.35 }, { state: 'accent' }),
          note('n1', 110, 352, 'Two updates, one logical action: a transfer.', { w: 225, title: 'The job' }),
        ),
        { 'e-d': 'active' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [2, 4, 7] },
    },
    {
      id: 'tx1-2',
      beat: 'problem',
      label: 'Half a transfer',
      description:
        'The debit lands: alice drops to 400. The process is halfway through the work and everything looks fine so far.',
      metrics: { context: 'A: atomicity', cost: '$100 in flight' },
      scene: withStates(
        scene(
          l1app('active'), l1debit('success'), l1credit('dim'), l1db(400, 300, 'active'), l1eD, l1eC,
          token('t-a', 'A', { on: 'e-d', t: 0.9 }, { state: 'accent' }),
          note('n1', 110, 352, 'Debit applied. The credit has not run yet.', { w: 225, title: 'Halfway' }),
        ),
        { 'e-d': 'active' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [4, 5] },
    },
    {
      id: 'tx1-3',
      beat: 'problem',
      label: 'The process dies',
      description:
        'The process is killed between the two updates. Alice is down 100 and bob never got it: the money is simply gone.',
      metrics: { context: 'A: atomicity', cost: '$100 lost' },
      scene: withStates(
        scene(
          l1app('error'), l1debit('dim'), l1credit('dim'), l1db(400, 300, 'error'), l1eD, l1eC,
          token('t-crash', 'crash', { at: 'app' }, { state: 'error' }),
          note('n2', 420, 352, 'A crash mid-sequence strands 100 dollars. Nothing in the app can fix it.', { w: 235, state: 'error', title: 'The gap' }),
        ),
        { 'e-d': 'dim' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [12, 16] },
    },
    {
      id: 'tx1-4',
      beat: 'technique',
      label: 'Wrap it in a transaction',
      description:
        'BEGIN marks both updates as one unit of work. From now on the database tracks everything this transaction touches.',
      metrics: { context: 'A: atomicity', cost: '$100 in flight' },
      scene: withStates(
        scene(
          l1app('accent'), l1debit('accent'), l1credit('accent'), l1gate('accent'), l1db(400, 300),
          l1eD, l1eC, l1eDG, l1eCG,
          token('t-a', 'A', { on: 'e-dg', t: 0.4 }, { state: 'accent' }),
          note('n1', 110, 352, 'BEGIN groups the two updates into one unit.', { w: 225, title: 'BEGIN' }),
        ),
        { 'e-d': 'active' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [2] },
    },
    {
      id: 'tx1-5',
      beat: 'technique',
      label: 'Commit is a gate',
      description:
        'Writes pile up behind the commit gate. Other transactions must never see the debit until the gate actually passes.',
      metrics: { context: 'I: isolation', cost: '$100 in flight' },
      scene: withStates(
        scene(
          l1app('accent'), l1debit('accent'), l1credit('accent'), l1gate('active'), l1db(400, 300),
          l1eD, l1eC, l1eDG, l1eCG,
          token('t-a', 'A', { at: 'gate' }, { state: 'accent' }),
          note('n2', 420, 352, 'Until COMMIT, the debit is invisible to everyone else.', { w: 225, title: 'Isolation' }),
        ),
        { 'e-dg': 'active', 'e-cg': 'active' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [10] },
    },
    {
      id: 'tx1-6',
      beat: 'technique',
      label: 'Crash again, roll back',
      description:
        'The process dies again, before COMMIT. This time the database replays the undo: alice returns to 500 as if nothing happened.',
      metrics: { context: 'A: atomicity', cost: '$0 lost' },
      scene: withStates(
        scene(
          l1app('error'), l1debit('dim'), l1credit('dim'), l1gate('dim'), l1db(500, 300, 'accent'),
          l1eD, l1eC, l1eDG, l1eCG,
          token('t-undo', 'rollback', { on: 'e-dg', t: 0.55 }, { state: 'accent' }),
          note('n1', 110, 352, 'No COMMIT, no effect: the database undoes the half-work itself.', { w: 230, title: 'Rollback' }),
        ),
        { 'e-dg': 'accent' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [17, 18] },
    },
    {
      id: 'tx1-7',
      beat: 'technique',
      label: 'All or nothing',
      description:
        'Atomicity means the half-state never existed for anyone else. There is no partial transfer left to clean up later.',
      metrics: { context: 'A: atomicity', cost: '$0 lost' },
      scene: withStates(
        scene(
          l1app('dim'), l1debit('dim'), l1credit('dim'), l1gate('dim'), l1db(500, 300, 'success'),
          l1eD, l1eC, l1eDG, l1eCG,
          note('n2', 420, 352, 'Either both updates happen, or neither does.', { w: 225, title: 'Atomic' }),
        ),
        {},
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [2, 10] },
    },
    {
      id: 'tx1-8',
      beat: 'technique',
      label: 'The log hits disk first',
      description:
        'Durability is a promise about crashes: every change is written to the write-ahead log and flushed before COMMIT is allowed to return.',
      metrics: { context: 'D: durability', cost: '$0 at risk' },
      scene: withStates(
        scene(
          l1app('accent'), l1debit('accent'), l1credit('accent'), l1gate('active'), l1db(400, 300), l1wal('accent'),
          l1eD, l1eC, l1eDG, l1eCG, l1eW,
          token('t-log', 'log', { on: 'e-w', t: 0.6 }, { state: 'accent' }),
          note('n3', 110, 352, 'COMMIT waits for the log record, not the data pages.', { w: 230, title: 'WAL' }),
        ),
        { 'e-w': 'active' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [10] },
    },
    {
      id: 'tx1-9',
      beat: 'technique',
      label: 'Commit passes',
      description:
        'The gate opens: both balances apply and the client gets its ack. Alice 400, bob 400, and no crash can take it back.',
      metrics: { context: 'D: durability', cost: '$0 lost' },
      scene: withStates(
        scene(
          l1app('success'), l1debit('success'), l1credit('success'), l1gate('success'), l1db(400, 400, 'success'), l1wal('success'),
          l1eD, l1eC, l1eDG, l1eCG, l1eG, l1eW,
          token('t-a', 'A', { at: 'db' }, { state: 'success' }),
          note('n2', 420, 352, 'COMMIT returns only after the log is on disk.', { w: 225, title: 'Durable' }),
        ),
        { 'e-g': 'active' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [10, 18] },
    },
    {
      id: 'tx1-10',
      beat: 'insight',
      label: 'The other two letters',
      description:
        'Consistency: constraints never observe the broken middle. Isolation: concurrent requests see before or after, never during.',
      metrics: { context: 'C + I', cost: '$0 lost' },
      scene: withStates(
        scene(
          l1app('success'), l1debit('dim'), l1credit('dim'), l1gate('success'), l1db(400, 400, 'success'), l1wal('success'),
          l1eD, l1eC, l1eDG, l1eCG, l1eG, l1eW,
          note('n1', 110, 352, 'C and I ride on the same machinery: atomic apply plus snapshots.', { w: 235, title: 'C + I' }),
        ),
        {},
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [2, 10] },
    },
    {
      id: 'tx1-11',
      beat: 'case',
      label: 'Durability has knobs',
      description:
        'Turn synchronous_commit off and COMMIT stops waiting for the disk flush. Faster, but a crash can lose transactions it already acknowledged.',
      metrics: { context: 'D: durability', cost: 'rare losses' },
      scene: withStates(
        scene(
          l1app('success'), l1debit('dim'), l1credit('dim'), l1gate('dim'), l1db(400, 400), l1wal('dim'),
          l1eD, l1eC, l1eDG, l1eCG, l1eW,
          token('t-f', 'fsync off?', { at: 'wal' }, { state: 'error' }),
          note('n2', 420, 352, 'Every durability knob trades a crash window for speed. Know which one you bought.', { w: 235, state: 'error', title: 'The knob' }),
        ),
        { 'e-w': 'dim' },
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [10] },
    },
    {
      id: 'tx1-12',
      beat: 'recap',
      label: 'The contract in one picture',
      description:
        'Wrap related writes in one transaction, commit behind a gate, log to disk first. Crash, roll back, or commit: never anything in between.',
      metrics: { context: 'ACID', cost: '$0 lost' },
      scene: withStates(
        scene(
          l1app('success'), l1debit('success'), l1credit('success'), l1gate('success'), l1db(400, 400, 'success'), l1wal('success'),
          l1eD, l1eC, l1eDG, l1eCG, l1eG, l1eW,
          note('r1', 110, 352, 'BEGIN..COMMIT makes N writes one event.', { w: 215, title: '1 · Atomic' }),
          note('r2', 350, 365, 'The WAL makes commit survive crashes.', { w: 215, title: '2 · Durable' }),
        ),
        {},
      ),
      codeRef: { file: 'transfer.sql', highlightLines: [2, 10, 17] },
    },
  ],
};

/* ── l-tx-2: Locks and deadlocks ───────────────────────────────────────── */

const l2ua = (state?: ElementState) => node('user', 'ua', 28, 70, 'request A', { state });
const l2ub = (state?: ElementState) => node('user', 'ub', 28, 300, 'request B', { state });
const l2row1 = (badgeText?: string, state?: ElementState) =>
  node('db', 'row1', 340, 52, 'row 1', { sublabel: 'alice', w: 120, badge: badgeText, state });
const l2row2 = (badgeText?: string, state?: ElementState) =>
  node('db', 'row2', 340, 288, 'row 2', { sublabel: 'bob', w: 120, badge: badgeText, state });
const l2lm = (badgeText?: string, state?: ElementState) =>
  node('rect', 'lm', 585, 155, 'lock manager', { sublabel: 'grants + watches', w: 155, h: 76, badge: badgeText, state });

const l2eA1 = edge('e-a1', 'ua', 'row1', { label: 'UPDATE 1' });
const l2eA2 = edge('e-a2', 'ua', 'row2', { label: 'UPDATE 2' });
const l2eB2 = edge('e-b2', 'ub', 'row2', { label: 'UPDATE 2' });
const l2eB1 = edge('e-b1', 'ub', 'row1', { label: 'UPDATE 1' });
const l2eW1 = edge('e-w1', 'row1', 'lm', { label: 'held', dashed: true });
const l2eW2 = edge('e-w2', 'row2', 'lm', { label: 'held', dashed: true });
const l2wfAB = edge('wf-ab', 'ua', 'ub', { label: 'A waits on B', curve: 0.3, dashed: true });
const l2wfBA = edge('wf-ba', 'ub', 'ua', { label: 'B waits on A', curve: 0.3, dashed: true });

const locksLesson: Lesson = {
  id: 'l-tx-2',
  title: 'Locks and deadlocks',
  minutes: 7,
  summary:
    'Row locks are exclusive for the life of a transaction; two transactions that lock the same rows in opposite orders can wait on each other forever, so the database detects the cycle and aborts a victim you must retry.',
  code: [
    { file: 'deadlock.sql', lang: 'sql', source: DEADLOCK_SQL },
    { file: 'waitfor.py', lang: 'python', source: WAITFOR_PY },
  ],
  sources: [
    { title: 'PostgreSQL: Explicit Locking', url: 'https://www.postgresql.org/docs/current/explicit-locking.html' },
    { title: 'PostgreSQL: Concurrency Control (MVCC)', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Locks held', cost: 'Deadlocks' },
  steps: [
    {
      id: 'tx2-1',
      beat: 'problem',
      label: 'Both will touch both rows',
      description:
        'Request A and request B will each update rows 1 and 2. Which rows they lock first decides whether this ends in a deadlock.',
      metrics: { context: 'locks: 0', cost: 'deadlocks: 0' },
      scene: withStates(
        scene(
          l2ua('accent'), l2ub('success'), l2row1(undefined, 'dim'), l2row2(undefined, 'dim'), l2lm(undefined, 'dim'),
          l2eA1, l2eB2,
          token('t-a', 'A', { at: 'ua' }, { state: 'accent' }),
          token('t-b', 'B', { at: 'ub' }, { state: 'success' }),
          note('n1', 170, 378, 'Each request needs locks on both rows. The order is everything.', { w: 235, title: 'The setup' }),
        ),
        {},
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [2, 4] },
    },
    {
      id: 'tx2-2',
      beat: 'technique',
      label: 'A locks row 1',
      description:
        "A's first UPDATE takes the lock on row 1 and keeps it until commit. The badge on the row shows who owns it.",
      metrics: { context: 'locks: 1 (A on row 1)', cost: 'deadlocks: 0' },
      scene: withStates(
        scene(
          l2ua('active'), l2row1('locked by A', 'active'), l2lm(undefined, 'dim'),
          l2eA1,
          token('t-a', 'A', { on: 'e-a1', t: 0.6 }, { state: 'accent' }),
          note('n2', 555, 40, 'Row locks are exclusive until COMMIT.', { w: 180, title: 'Row 1' }),
        ),
        { 'e-a1': 'active' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [4, 5] },
    },
    {
      id: 'tx2-3',
      beat: 'technique',
      label: 'B locks row 2',
      description:
        'B does the same on the other row. Two transactions, two locks, no conflict yet - the ingredients are in place.',
      metrics: { context: 'locks: 2 (A r1, B r2)', cost: 'deadlocks: 0' },
      scene: withStates(
        scene(
          l2ua('dim'), l2ub('active'), l2row1('locked by A'), l2row2('locked by B', 'active'), l2lm(undefined, 'dim'),
          l2eA1, l2eB2,
          token('t-b', 'B', { on: 'e-b2', t: 0.6 }, { state: 'success' }),
          note('n2', 555, 40, 'Different rows, so both locks were granted.', { w: 180, title: 'Row 2' }),
        ),
        { 'e-b2': 'active' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [6, 7] },
    },
    {
      id: 'tx2-4',
      beat: 'technique',
      label: 'A wants row 2, waits',
      description:
        "A's second UPDATE targets row 2, which B holds. A parks: row locks are exclusive, so waiting is the only legal move.",
      metrics: { context: 'A waits on B', cost: 'waits: 1' },
      scene: withStates(
        scene(
          l2ua('active'), l2ub('dim'), l2row1('locked by A'), l2row2('locked by B', 'active'), l2lm(undefined, 'dim'),
          l2eA1, l2eB2, l2eA2, l2wfAB,
          token('t-a', 'A', { on: 'e-a2', t: 0.75 }, { state: 'accent' }),
          note('n3', 555, 40, 'Exclusive lock: A parks and waits.', { w: 180, title: 'Waiting' }),
        ),
        { 'e-a2': 'dim', 'wf-ab': 'accent' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [8, 9] },
    },
    {
      id: 'tx2-5',
      beat: 'technique',
      label: 'B wants row 1: cycle',
      description:
        'B now wants row 1, which A holds. Both dashed wait-for edges exist at once: that loop is a deadlock.',
      metrics: { context: 'wait-for: cycle', cost: 'waits: 2' },
      scene: withStates(
        scene(
          l2ua('dim'), l2ub('dim'), l2row1('locked by A', 'active'), l2row2('locked by B', 'active'), l2lm(undefined, 'dim'),
          l2eA2, l2eB1, l2wfAB, l2wfBA,
          token('t-a', 'A', { on: 'e-a2', t: 0.75 }, { state: 'accent' }),
          token('t-b', 'B', { on: 'e-b1', t: 0.75 }, { state: 'success' }),
          note('n3', 555, 40, 'B waits too. The wait-for graph now loops.', { w: 180, title: 'Cycle' }),
        ),
        { 'e-b1': 'dim', 'wf-ab': 'accent', 'wf-ba': 'accent' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [10, 11] },
    },
    {
      id: 'tx2-6',
      beat: 'technique',
      label: 'The manager draws the graph',
      description:
        'The lock manager keeps a who-waits-on-whom graph and checks it for loops. Cycle detection is machinery, not luck.',
      metrics: { context: 'detector: on', cost: 'waits: 2' },
      scene: withStates(
        scene(
          l2ua('dim'), l2ub('dim'), l2row1('locked by A'), l2row2('locked by B'), l2lm('cycle found', 'accent'),
          l2eA2, l2eB1, l2eW1, l2eW2, l2wfAB, l2wfBA,
          token('t-a', 'A', { on: 'e-a2', t: 0.75 }, { state: 'dim' }),
          token('t-b', 'B', { on: 'e-b1', t: 0.75 }, { state: 'dim' }),
          note('n4', 555, 40, 'The manager checks the wait-for graph for loops.', { w: 185, title: 'Detection' }),
        ),
        { 'e-w1': 'accent', 'e-w2': 'accent' },
      ),
      codeRef: { file: 'waitfor.py', highlightLines: [9, 14] },
    },
    {
      id: 'tx2-7',
      beat: 'insight',
      label: 'A cycle means nobody moves',
      description:
        'Deadlock is structural: no timeout on a single wait helps, because both waits feed each other. Something must be aborted.',
      metrics: { context: 'deadlock', cost: 'stalled: 2' },
      scene: withStates(
        scene(
          l2ua('dim'), l2ub('dim'), l2row1('locked by A'), l2row2('locked by B'), l2lm('cycle found', 'active'),
          l2eW1, l2eW2, l2wfAB, l2wfBA,
          note('n5', 250, 374, 'No timeout fixes a cycle: both waits feed each other.', { w: 230, title: 'Deadlock' }),
        ),
        { 'wf-ab': 'error', 'wf-ba': 'error' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [13, 14, 15] },
    },
    {
      id: 'tx2-8',
      beat: 'case',
      label: 'The victim is chosen',
      description:
        'The database breaks the cycle by aborting one transaction - here B - with a deadlock error. Its locks release and A proceeds.',
      metrics: { context: 'victim: B', cost: 'aborted: 1' },
      scene: withStates(
        scene(
          l2ua('active'), l2ub('error'), l2row1('locked by A', 'active'), l2row2(), l2lm('victim: B', 'accent'),
          l2eA1,
          token('t-a', 'A', { at: 'row1' }, { state: 'accent' }),
          token('t-b', '40P01', { at: 'ub' }, { state: 'error' }),
          note('n6', 250, 374, 'B is aborted with a deadlock error; its locks release.', { w: 230, title: 'Victim' }),
        ),
        {},
      ),
      codeRef: { file: 'waitfor.py', highlightLines: [21, 23, 25] },
    },
    {
      id: 'tx2-9',
      beat: 'case',
      label: 'B retries in the same order',
      description:
        'B starts the whole transaction over and locks row 1 first, the same order A used. It waits politely instead of racing, so no cycle can form.',
      metrics: { context: 'retry: full tx', cost: 'deadlocks: 0' },
      scene: withStates(
        scene(
          l2ua('success'), l2ub('accent'), l2row1('committed', 'success'), l2row2(),
          l2eB1,
          token('t-b', 'B', { on: 'e-b1', t: 0.5 }, { state: 'success' }),
          note('n7', 250, 374, "B retries in A's order: it waits, then finishes.", { w: 230, title: 'Retry' }),
        ),
        { 'e-b1': 'dim' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [17] },
    },
    {
      id: 'tx2-10',
      beat: 'case',
      label: 'Rare until the traffic arrives',
      description:
        'With two requests you can hunt this for weeks. With two hundred, opposite lock orders collide all day: deadlocks scale with concurrency, not with bugs.',
      metrics: { context: 'concurrency: 200', cost: 'deadlocks: 40/hr' },
      scene: withStates(
        scene(
          l2ua('dim'), l2ub('dim'), l2row1('committed', 'dim'), l2row2('committed', 'dim'), l2lm('deadlocks/hr: 40', 'error'),
          l2eA1, l2eB2,
          note('n8', 250, 374, 'Concurrency, not bugs, sets the deadlock rate.', { w: 230, state: 'error', title: 'At scale' }),
        ),
        { lm: 'error' },
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [12] },
    },
    {
      id: 'tx2-11',
      beat: 'recap',
      label: 'Order your locks; retry',
      description:
        'Lock rows in one consistent order everywhere, and treat the deadlock error as a retry signal. The victim is not a failure - it is the design working.',
      metrics: { context: 'pattern', cost: 'deadlocks: 0' },
      scene: withStates(
        scene(
          l2ua('success'), l2ub('success'), l2row1('committed', 'success'), l2row2('committed', 'success'), l2lm('order: stable', 'success'),
          l2eA1, l2eB2,
          note('r1', 170, 378, '1 · One lock order everywhere', { w: 210, title: 'Prevent' }),
          note('r2', 430, 378, '2 · 40P01 means retry the tx', { w: 200, title: 'Recover' }),
        ),
        {},
      ),
      codeRef: { file: 'deadlock.sql', highlightLines: [17] },
    },
  ],
};

/* ── l-tx-3: The isolation ladder ──────────────────────────────────────── */

const l3a = (state?: ElementState) => node('user', 'txa', 28, 200, 'tx A', { sublabel: 'your session', state });
const l3f1 = (badgeText?: string, state?: ElementState) =>
  node('rect', 'f1', 250, 328, 'read committed', { w: 190, h: 54, sublabel: 'per-statement view', badge: badgeText, state });
const l3f2 = (badgeText?: string, state?: ElementState) =>
  node('rect', 'f2', 250, 204, 'repeatable read', { w: 190, h: 54, sublabel: 'one frozen view', badge: badgeText, state });
const l3f3 = (badgeText?: string, state?: ElementState) =>
  node('rect', 'f3', 250, 80, 'serializable', { w: 190, h: 54, sublabel: 'proof of order', badge: badgeText, state });
const l3cnt = (n: number, state?: ElementState) =>
  node('db', 'cnt', 520, 190, 'orders', { sublabel: 'rows in table', badge: String(n), state });
const l3b = (state?: ElementState) => node('user', 'txb', 520, 315, 'tx B', { sublabel: 'concurrent', state });
const l3res = (v: number, state?: ElementState) =>
  node('doc', 'res', 620, 70, `count: ${v}`, { w: 110, state });

const l3z = zone('z-ladder', 235, 55, 225, 345, 'THE LADDER');
const l3eA1 = edge('e-a1', 'txa', 'f1', { label: 'BEGIN' });
const l3e12 = edge('e-12', 'f1', 'f2', { label: 'SET level' });
const l3e23 = edge('e-23', 'f2', 'f3', { label: 'SET level' });
const l3eIn = edge('e-in', 'txb', 'cnt', { label: 'INSERT + commit' });

const ladderLesson: Lesson = {
  id: 'l-tx-3',
  title: 'The isolation ladder',
  minutes: 7,
  summary:
    'Isolation levels are floors, not flags: read committed rereads per statement, repeatable read freezes one snapshot for the whole transaction, and serializable additionally refuses histories that could not have run one at a time.',
  code: [{ file: 'ladder.sql', lang: 'sql', source: LADDER_SQL }],
  sources: [
    { title: 'PostgreSQL: Transaction Isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' },
    { title: 'Jepsen: consistency models', url: 'https://jepsen.io/consistency' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Floor', cost: 'Anomalies' },
  steps: [
    {
      id: 'tx3-1',
      beat: 'problem',
      label: 'The answer moves under you',
      description:
        'tx A counts the rows in orders and gets 41. Before it commits it will ask again - and the answer can legally change.',
      metrics: { context: 'floor: none yet', cost: 'answers: 41' },
      scene: withStates(
        scene(
          l3a('accent'), l3f1(undefined, 'dim'), l3f2(undefined, 'dim'), l3f3(undefined, 'dim'), l3z,
          l3cnt(41, 'active'), l3res(41),
          l3eA1,
          token('t-q', 'count', { on: 'e-a1', t: 0.5 }, { state: 'accent' }),
          note('n1', 28, 40, 'The level is set per transaction, not per server.', { w: 200, title: 'The ladder' }),
        ),
        { 'e-a1': 'active' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [2, 6] },
    },
    {
      id: 'tx3-2',
      beat: 'technique',
      label: 'Floor 1: read committed',
      description:
        'The default floor: every statement takes a fresh snapshot of committed data. You will never see half-applied work.',
      metrics: { context: 'floor: read committed', cost: 'forbids: dirty reads' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1('forbids: dirty read', 'accent'), l3f2(undefined, 'dim'), l3f3(undefined, 'dim'), l3z,
          l3cnt(41), l3res(41),
          token('t-tx', 'tx', { at: 'f1' }, { state: 'accent' }),
          note('n2', 470, 340, 'Each statement gets its own view of committed data.', { w: 200, title: 'Floor 1' }),
        ),
        {},
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [4, 5] },
    },
    {
      id: 'tx3-3',
      beat: 'technique',
      label: 'A concurrent commit lands',
      description:
        'While A is still open, tx B inserts an order and commits. Nothing blocks - read committed never waits on readers.',
      metrics: { context: 'floor: read committed', cost: 'rows: 42' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1('forbids: dirty read'), l3f2(undefined, 'dim'), l3f3(undefined, 'dim'), l3z,
          l3cnt(42, 'accent'), l3b('active'),
          l3eIn,
          token('t-b', 'B', { at: 'txb' }, { state: 'success' }),
          note('n3', 615, 260, "B's commit takes effect immediately.", { w: 125, title: 'Concurrent' }),
        ),
        { 'e-in': 'active' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [7] },
    },
    {
      id: 'tx3-4',
      beat: 'technique',
      label: 'Ask again: the answer changes',
      description:
        'A repeats the count and gets 42. Both answers were true; the floor just refuses to promise which one you will see.',
      metrics: { context: 'floor: read committed', cost: 'answers: 41 then 42' },
      scene: withStates(
        scene(
          l3a('accent'), l3f1('forbids: dirty read', 'active'), l3f2(undefined, 'dim'), l3f3(undefined, 'dim'), l3z,
          l3cnt(42, 'active'), l3b('success'), l3res(42, 'accent'),
          l3eA1, l3eIn,
          token('t-q2', 'count', { on: 'e-a1', t: 0.9 }, { state: 'accent' }),
          note('n4', 28, 40, 'Same transaction, two different answers: legal here.', { w: 200, state: 'error', title: 'Drift' }),
        ),
        { 'e-a1': 'active' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [8] },
    },
    {
      id: 'tx3-5',
      beat: 'technique',
      label: 'Floor 2: repeatable read',
      description:
        'Climb one floor: the snapshot is taken once, at the first read, and kept for the whole transaction.',
      metrics: { context: 'floor: repeatable read', cost: 'forbids: drifting reads' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1(undefined, 'dim'), l3f2('one snapshot per tx', 'accent'), l3f3(undefined, 'dim'), l3z,
          l3cnt(42), l3res(42),
          l3e12,
          token('t-tx', 'tx', { at: 'f2' }, { state: 'accent' }),
          note('n5', 470, 340, 'One view, taken at the first read, kept until commit.', { w: 200, title: 'Floor 2' }),
        ),
        { 'e-12': 'accent' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [11, 12] },
    },
    {
      id: 'tx3-6',
      beat: 'technique',
      label: 'Same question, same answer',
      description:
        "The recount still says 41, even though 42 rows exist. B's commit happened after the snapshot, so it does not exist for A yet.",
      metrics: { context: 'floor: repeatable read', cost: 'answers: 41, 41' },
      scene: withStates(
        scene(
          l3a('accent'), l3f1(undefined, 'dim'), l3f2('one snapshot per tx', 'active'), l3f3(undefined, 'dim'), l3z,
          l3cnt(42, 'dim'), l3b('success'), l3res(41, 'success'),
          l3eA1,
          token('t-q3', 'count', { on: 'e-a1', t: 0.9 }, { state: 'success' }),
          note('n6', 470, 340, 'Frozen view: the recount cannot see the new row.', { w: 200, title: 'Stable' }),
        ),
        { 'e-a1': 'active' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [15] },
    },
    {
      id: 'tx3-7',
      beat: 'technique',
      label: 'Floor 3: serializable',
      description:
        'The top floor keeps the frozen snapshot and adds dependency tracking: the database checks that some one-at-a-time order explains what happened.',
      metrics: { context: 'floor: serializable', cost: 'forbids: skew + phantoms' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1(undefined, 'dim'), l3f2(undefined, 'dim'), l3f3('proves an order exists', 'accent'), l3z,
          l3cnt(42), l3res(41),
          l3e23,
          token('t-tx', 'tx', { at: 'f3' }, { state: 'accent' }),
          note('n7', 470, 340, 'Same snapshot, plus proof the runs could be ordered.', { w: 200, title: 'Floor 3' }),
        ),
        { 'e-23': 'accent' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [18, 19] },
    },
    {
      id: 'tx3-8',
      beat: 'technique',
      label: 'When the order is impossible',
      description:
        'Two transactions that only made sense run one after the other cannot both commit: the loser gets a serialization failure, not a wrong answer.',
      metrics: { context: 'floor: serializable', cost: '40001: 1' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1(undefined, 'dim'), l3f2(undefined, 'dim'), l3f3('proves an order exists', 'active'), l3z,
          l3cnt(42, 'dim'), l3b('error'), l3res(41, 'success'),
          l3eIn,
          token('t-err', '40001', { at: 'f3' }, { state: 'error' }),
          note('n8', 470, 340, 'Unorderable runs are refused: 40001, then retry.', { w: 200, state: 'error', title: 'Abort' }),
        ),
        { 'e-in': 'error' },
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [21, 22] },
    },
    {
      id: 'tx3-9',
      beat: 'insight',
      label: 'Freedom buys guarantees',
      description:
        'Each floor trades concurrency for predictability. The trick is buying only the guarantee your correctness actually needs.',
      metrics: { context: '3 floors', cost: 'anomalies: fewer' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1(undefined, 'dim'), l3f2(undefined, 'dim'), l3f3(undefined, 'dim'), l3z,
          l3cnt(42, 'dim'), l3res(41, 'dim'),
          note('n9', 470, 200, 'Higher floor: fewer surprises, more 40001s to retry.', { w: 200, title: 'The trade' }),
        ),
        {},
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [2] },
    },
    {
      id: 'tx3-10',
      beat: 'case',
      label: 'Most money bugs are floor bugs',
      description:
        'Balances and invariants want serializable or explicit locks. Dashboards are fine on read committed. Reports want repeatable read. Know what each endpoint stands on.',
      metrics: { context: 'floor per endpoint', cost: 'anomalies: priced' },
      scene: withStates(
        scene(
          l3a('dim'), l3f1('dashboards', 'accent'), l3f2('reports', 'accent'), l3f3('money', 'accent'), l3z,
          l3cnt(42, 'dim'),
          note('n10', 470, 200, 'Set the floor per transaction, per endpoint.', { w: 200, title: 'Choose' }),
        ),
        {},
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [5, 12, 19] },
    },
    {
      id: 'tx3-11',
      beat: 'recap',
      label: 'The ladder in one picture',
      description:
        'Set the level per transaction: read committed to move fast, repeatable read to freeze a view, serializable when a rule spans rows.',
      metrics: { context: 'floor: chosen', cost: 'anomalies: priced' },
      scene: withStates(
        scene(
          l3a('success'), l3f1('fresh per statement', 'success'), l3f2('frozen per tx', 'success'), l3f3('ordered or aborted', 'success'), l3z,
          l3cnt(42, 'success'), l3res(41, 'success'),
          note('r1', 470, 120, '1 · The floor is per transaction', { w: 190, title: 'Recall' }),
          note('r2', 470, 260, '2 · Higher floor, more 40001s', { w: 190, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'ladder.sql', highlightLines: [2, 5, 19] },
    },
  ],
};

/* ── l-tx-4: Anomalies you can reproduce ───────────────────────────────── */

const l4a = (state?: ElementState) => node('user', 'ua', 28, 80, 'tx A', { sublabel: 'writer', state });
const l4b = (state?: ElementState) => node('user', 'ub', 28, 300, 'tx B', { sublabel: 'reader', state });
const l4db = (sub: string, state?: ElementState, badgeText?: string) =>
  node('db', 'db', 320, 175, 'accounts', { sublabel: sub, w: 150, badge: badgeText, state });
const l4res = (text: string, state?: ElementState) =>
  node('doc', 'res', 560, 175, text, { w: 160, state });

const l4eAU = edge('e-au', 'ua', 'db', { label: 'UPDATE' });
const l4eBU = edge('e-bu', 'ub', 'db', { label: 'SELECT' });
const l4eR = edge('e-r', 'db', 'res', { label: 'answer' });

const anomaliesLesson: Lesson = {
  id: 'l-tx-4',
  title: 'Anomalies you can reproduce',
  minutes: 7,
  summary:
    'Dirty reads, non-repeatable reads and phantoms are the same disease - your transaction reading a world that changes under it - and each isolation floor exists to forbid a specific one.',
  code: [{ file: 'anomalies.sql', lang: 'sql', source: ANOMALIES_SQL }],
  sources: [
    { title: 'PostgreSQL: Transaction Isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Anomaly', cost: 'Wrong reads' },
  steps: [
    {
      id: 'tx4-1',
      beat: 'problem',
      label: 'Three anomalies, one stage',
      description:
        'Three classic ways two correct sessions produce a wrong answer. Each is two transactions and one bad read - and all are reproducible at a psql prompt.',
      metrics: { context: 'anomaly: tour', cost: 'wrong reads: 0' },
      scene: withStates(
        scene(
          l4a('accent'), l4b('success'), l4db('alice 500'),
          l4eAU, l4eBU,
          note('n1', 430, 340, 'Same stage, three different failures.', { w: 220, title: 'The tour' }),
        ),
        {},
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [1, 2] },
    },
    {
      id: 'tx4-2',
      beat: 'technique',
      label: 'Dirty read: B reads uncommitted',
      description:
        'A debits 100 but has not committed. In a database without snapshots, B would read 400 and act on money that may never have moved.',
      metrics: { context: 'anomaly: dirty read', cost: 'wrong reads: 1' },
      scene: withStates(
        scene(
          l4a('active'), l4b('success'), l4db('alice 400?', 'active', 'uncommitted'),
          l4eAU, l4eBU, l4eR,
          token('t-a', 'A', { on: 'e-au', t: 0.5 }, { state: 'accent' }),
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('B reads: 400', 'success'),
          note('n2', 430, 340, 'B "succeeded" - with a value that may never exist.', { w: 235, title: 'Dirty read' }),
        ),
        { 'e-au': 'active', 'e-bu': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [7, 8, 11] },
    },
    {
      id: 'tx4-3',
      beat: 'technique',
      label: 'PostgreSQL refuses the lie',
      description:
        'PostgreSQL has no dirty reads at any level: READ UNCOMMITTED is quietly promoted to read committed, so B sees 500 and waits for the truth.',
      metrics: { context: 'anomaly: dirty read', cost: 'wrong reads: 0' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('accent'), l4db('alice 500'),
          l4eBU, l4eR,
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('B reads: 500', 'accent'),
          note('n3', 430, 340, 'No PostgreSQL level allows a dirty read.', { w: 220, title: 'Refused' }),
        ),
        { 'e-bu': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [4, 5, 6] },
    },
    {
      id: 'tx4-4',
      beat: 'technique',
      label: 'Same query, twice',
      description:
        "New scenario, one transaction: B on read committed reads alice's balance - 500 - and keeps working.",
      metrics: { context: 'anomaly: non-repeatable', cost: 'read 1: 500' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('accent'), l4db('alice 500'),
          l4eBU, l4eR,
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('read 1: 500'),
          note('n4', 430, 340, 'B opens a transaction and reads once.', { w: 220, title: 'Read 1' }),
        ),
        { 'e-bu': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [15, 16, 17] },
    },
    {
      id: 'tx4-5',
      beat: 'technique',
      label: 'A commits in between',
      description:
        "Between B's two reads, A debits 100 and commits. Nobody did anything illegal.",
      metrics: { context: 'anomaly: non-repeatable', cost: 'committed: 1' },
      scene: withStates(
        scene(
          l4a('active'), l4b('dim'), l4db('alice 400', 'accent', 'A committed'),
          l4eAU,
          token('t-a', 'A', { on: 'e-au', t: 0.7 }, { state: 'accent' }),
          note('n5', 430, 340, 'A plain concurrent commit, mid-transaction.', { w: 220, title: 'Interleave' }),
        ),
        { 'e-au': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [18, 19, 20] },
    },
    {
      id: 'tx4-6',
      beat: 'technique',
      label: 'The second read: 400',
      description:
        'B reads the same row again inside the same transaction and gets 400. A report built on these two answers disagrees with itself.',
      metrics: { context: 'anomaly: non-repeatable', cost: 'read 2: 400' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('accent'), l4db('alice 400', 'active'),
          l4eBU, l4eR,
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('read 2: 400', 'error'),
          note('n6', 430, 340, 'One transaction, two truths: the report is broken.', { w: 235, state: 'error', title: 'Drift' }),
        ),
        { 'e-bu': 'active', 'e-r': 'error' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [21, 22] },
    },
    {
      id: 'tx4-7',
      beat: 'technique',
      label: 'Repeatable read freezes it',
      description:
        "Move B up one floor: the second read also returns 500, because the snapshot was frozen at B's first read.",
      metrics: { context: 'fix: repeatable read', cost: 'read 2: 500' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('accent'), l4db('alice 400', 'dim'),
          l4eBU, l4eR,
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('read 2: 500', 'success'),
          note('n7', 430, 340, 'One snapshot per transaction: the answer holds.', { w: 225, title: 'Frozen' }),
        ),
        { 'e-bu': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [33, 34] },
    },
    {
      id: 'tx4-8',
      beat: 'technique',
      label: 'Phantom: count the open orders',
      description:
        'Last scenario: B counts open orders and gets 7. The answer is about a set of rows, not one row.',
      metrics: { context: 'anomaly: phantom', cost: 'count: 7' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('accent'), l4db('7 open orders', 'active'),
          l4eBU, l4eR,
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('count: 7'),
          note('n8', 430, 340, 'A range query, measured once.', { w: 220, title: 'Read 1' }),
        ),
        { 'e-bu': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [26, 27] },
    },
    {
      id: 'tx4-9',
      beat: 'technique',
      label: 'A row joins the range',
      description:
        'A inserts a new open order and commits. B counts again: 8. That row is a phantom - it joined a range B had already measured.',
      metrics: { context: 'anomaly: phantom', cost: 'count: 8' },
      scene: withStates(
        scene(
          l4a('active'), l4b('dim'), l4db('8 open orders', 'accent'),
          l4eAU, l4eBU, l4eR,
          token('t-a', 'A', { on: 'e-au', t: 0.7 }, { state: 'accent' }),
          l4res('count: 8', 'error'),
          note('n9', 430, 340, 'The new row joined a range B already read.', { w: 235, state: 'error', title: 'Phantom' }),
        ),
        { 'e-au': 'active', 'e-r': 'error' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [28, 29, 31] },
    },
    {
      id: 'tx4-10',
      beat: 'technique',
      label: 'Phantoms die on repeatable read',
      description:
        'In PostgreSQL, repeatable read forbids phantoms too: the range B measured stays frozen, so the recount still says 7.',
      metrics: { context: 'fix: repeatable read', cost: 'count: 7' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('accent'), l4db('8 open orders', 'dim'),
          l4eBU, l4eR,
          token('t-b', 'B', { on: 'e-bu', t: 0.5 }, { state: 'success' }),
          l4res('count: 7', 'success'),
          note('n10', 430, 340, 'The measured range cannot grow mid-transaction.', { w: 225, title: 'Frozen' }),
        ),
        { 'e-bu': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [35] },
    },
    {
      id: 'tx4-11',
      beat: 'insight',
      label: 'One disease, three symptoms',
      description:
        'Dirty read, non-repeatable read, phantom: all three are your transaction reading a world that changed under it. Snapshots are the vaccine.',
      metrics: { context: 'insight', cost: 'wrong reads: priced' },
      scene: withStates(
        scene(
          l4a('dim'), l4b('dim'), l4db('world moving', 'dim'),
          l4res('frozen view', 'accent'),
          note('n11', 430, 340, 'Name the symptom, then pick the floor that forbids it.', { w: 235, title: 'One disease' }),
        ),
        {},
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [34, 35] },
    },
    {
      id: 'tx4-12',
      beat: 'case',
      label: 'Reproduce, do not trust',
      description:
        'Do not take the table in the docs on faith: open two psql windows, run the interleaving, and watch each anomaly happen or fail to happen.',
      metrics: { context: 'anomaly: verified', cost: 'sessions: 2' },
      scene: withStates(
        scene(
          l4a('accent'), l4b('accent'), l4db('your table', 'active'),
          l4eAU, l4eBU,
          note('n12', 430, 340, 'Two terminals beat any amount of documentation.', { w: 235, title: 'Hands on' }),
        ),
        { 'e-au': 'accent', 'e-bu': 'accent' },
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [14, 25] },
    },
    {
      id: 'tx4-13',
      beat: 'recap',
      label: 'Name it, then pick the floor',
      description:
        'When data looks wrong, name the anomaly first: it tells you the isolation floor you need. Freeze the view, or serialize the rule.',
      metrics: { context: 'pattern', cost: 'wrong reads: 0' },
      scene: withStates(
        scene(
          l4a('success'), l4b('success'), l4db('alice 500', 'success'),
          l4eBU, l4eR,
          l4res('stable', 'success'),
          note('r1', 150, 340, '1 · Dirty reads: impossible in PostgreSQL', { w: 225, title: 'Recall' }),
          note('r2', 400, 355, '2 · The rest: higher floor or locks', { w: 215, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'anomalies.sql', highlightLines: [33, 35] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-tx-basics',
  title: 'One Writer at a Time',
  blurb: 'What "all or nothing" really promises — and the anomalies between the levels.',
  lessons: [acidLesson, locksLesson, ladderLesson, anomaliesLesson],
};
