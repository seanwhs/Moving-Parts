/**
 * Course: Transactions & Isolation (bespoke build, systems track).
 * Chapter 2 - Snapshots & MVCC: readers that never block writers,
 * version chains and vacuum, write skew, and serialization retries.
 *
 * Same convention as chapter 1: transaction A rides the accent state,
 * transaction B rides success; tokens keep their A/B labels throughout.
 */
import { edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { ElementState, Chapter, Lesson } from '../../types';

const MVCC_SQL = `-- mvcc.sql - the reader never waits, the writer never blocks the read

-- session B (reader): freeze the world
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ;
SELECT txid_current() AS snapshot_txid;      -- e.g. 100
SELECT balance FROM accounts WHERE id = 1;   -- 500

-- session A (writer): commits right in the middle
BEGIN;
UPDATE accounts SET balance = 400 WHERE id = 1;
COMMIT;   -- txid 101: no waiting, no blocking, no locks on readers

-- session B (reader): still in its old snapshot
SELECT balance FROM accounts WHERE id = 1;   -- 500 (frozen)
COMMIT;

-- a reader that starts NOW sees 400 immediately.
-- nobody queued for anything: the price is storage, not latency
-- (the old 500 version lives until every old snapshot is gone).
`;

const VACUUM_PY = `# vacuum.py - a dead version is reclaimable only past the horizon

versions = []   # one row's chain: dicts with xmin and xmax
versions.append({"name": "v1: 500", "xmin": 100, "xmax": None})
versions.append({"name": "v2: 400", "xmin": 101, "xmax": None})
versions[0]["xmax"] = 101   # v1 was superseded when v2 committed
versions.append({"name": "v3: 380", "xmin": 102, "xmax": None})
versions[1]["xmax"] = 102   # v2 superseded when v3 committed

live_snapshots = [100]      # one old report transaction, still open

def visible(v, snap):
    return v["xmin"] <= snap and (v["xmax"] is None or v["xmax"] > snap)

def dead(v, snapshots):
    # the alive head (xmax None) is never garbage
    return v["xmax"] is not None and all(
        not visible(v, s) for s in snapshots)

def vacuum(versions, snapshots):
    doomed = [v for v in versions if dead(v, snapshots)]
    for v in doomed:
        versions.remove(v)
    return [v["name"] for v in doomed]

print(vacuum(versions, live_snapshots))   # ['v2: 400'] - v1 is pinned
live_snapshots.clear()                    # the old report finally commits
print(vacuum(versions, live_snapshots))   # ['v1: 500'] - horizon advances
`;

const SKEW_SQL = `-- skew.sql - snapshot isolation passes a rule that is now false
CREATE TABLE doctors (name text PRIMARY KEY, on_call boolean);
INSERT INTO doctors VALUES ('alice', true), ('bob', true);

-- session A                            | session B
BEGIN ISOLATION LEVEL REPEATABLE READ;
                                         | BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors
  WHERE on_call;     -- sees 2           |
                                         | SELECT count(*) FROM doctors
                                         |   WHERE on_call;     -- sees 2
UPDATE doctors SET on_call = false
  WHERE name = 'alice';                  |
                                         | UPDATE doctors SET on_call = false
                                         |   WHERE name = 'bob';
COMMIT;                                  | COMMIT;
-- both committed: no row collided. on-call count is now ZERO.

-- the same story at SERIALIZABLE: one commit lands, the other gets
-- ERROR: could not serialize access due to read/write dependencies

-- fix 1: lock the rows the decision was based on
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM doctors WHERE on_call FOR UPDATE;
UPDATE doctors SET on_call = false WHERE name = 'alice';
COMMIT;
-- the second doctor now blocks (or fails to serialize): rule safe

-- fix 2: make the invariant a row every writer must update
-- an on_call_count row (or an exclusion constraint) turns
-- "read then decide" into a real row conflict the db can police.
`;

const RETRY_PY = `# retry.py - a serialization failure is an invitation, not an error
import random
import time

MAX_ATTEMPTS = 4

def is_serialization_failure(err):
    # SQLSTATE 40001: the db aborted us to protect an invariant
    return getattr(err, "sqlstate", None) == "40001"

def run_tx(begin, commit, rollback, work, max_attempts=MAX_ATTEMPTS):
    """Run one transaction, retrying 40001 from scratch.
    work() must be idempotent: an aborted tx left nothing behind,
    but a lost commit ack can make the retry run it again."""
    for attempt in range(1, max_attempts + 1):
        begin()
        try:
            result = work()
        except Exception as err:
            rollback()
            if not is_serialization_failure(err) or attempt == max_attempts:
                raise
            time.sleep(0.05 * 2 ** attempt * random.random())  # jitter
            continue
        commit()
        return result
`;

/* ── l-tx-5: Readers don't block writers ───────────────────────────────── */

const l5snap = (badgeText?: string, state?: ElementState) =>
  node('doc', 'snap', 190, 40, 'snapshot', { sublabel: 'frozen at first read', w: 160, badge: badgeText, state });
const l5a = (state?: ElementState) => node('user', 'ua', 28, 150, 'writer A', { state });
const l5b = (state?: ElementState) => node('user', 'ub', 28, 320, 'reader B', { state });
const l5db = (sub: string, state?: ElementState, badgeText?: string) =>
  node('db', 'db', 430, 180, 'accounts', { sublabel: sub, w: 150, badge: badgeText, state });
const l5v2 = (state?: ElementState) =>
  node('doc', 'v2', 430, 60, 'v2: 400', { sublabel: 'written by A', w: 110, state });
const l5res = (text: string, state?: ElementState) =>
  node('doc', 'res', 620, 320, text, { w: 120, state });

const l5z = zone('z-frozen', 175, 20, 190, 110, 'FROZEN VIEW');
const l5eSnap = edge('e-snap', 'ub', 'snap', { label: 'take snapshot' });
const l5eA = edge('e-a', 'ua', 'db', { label: 'UPDATE' });
const l5eA2 = edge('e-a2', 'db', 'v2', { label: 'append' });
const l5eB = edge('e-b', 'ub', 'db', { label: 'SELECT' });
const l5eR = edge('e-r', 'db', 'res', { label: 'answer' });

const mvccLesson: Lesson = {
  id: 'l-tx-5',
  title: "Readers don't block writers",
  minutes: 7,
  summary:
    'MVCC gives every transaction a frozen snapshot of row versions, so readers never block writers and writers never block readers - the cost moves from latency to storage.',
  code: [{ file: 'mvcc.sql', lang: 'sql', source: MVCC_SQL }],
  sources: [
    { title: 'PostgreSQL: Concurrency Control (MVCC)', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Snapshot', cost: 'Waits' },
  steps: [
    {
      id: 'tx5-1',
      beat: 'problem',
      label: 'A long reader, a hot writer',
      description:
        'B runs a 30-second report. A wants to update the same table right now. Under lock-based databases one of them waits; MVCC says neither does.',
      metrics: { context: 'snapshot: none', cost: 'waits: ?' },
      scene: withStates(
        scene(
          l5a('accent'), l5b('success'), l5db('v1: alice 500', 'active'),
          l5eA, l5eB,
          note('n1', 560, 40, 'Who waits for whom? Answer: nobody.', { w: 175, title: 'The clash' }),
        ),
        { 'e-a': 'active', 'e-b': 'active' },
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [1, 4] },
    },
    {
      id: 'tx5-2',
      beat: 'technique',
      label: 'B takes a snapshot',
      description:
        "At B's first read, the database freezes a view: which versions of which rows exist and are visible. The badge is the txid that names it.",
      metrics: { context: 'snapshot: txid 100', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'accent'), l5a('dim'), l5b('success'), l5db('v1: alice 500'),
          l5eSnap,
          token('t-b', 'B', { on: 'e-snap', t: 0.5 }, { state: 'success' }),
          note('n2', 560, 40, 'One snapshot per transaction, named by its txid.', { w: 175, title: 'Frozen' }),
        ),
        { 'e-snap': 'active' },
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [4, 5] },
    },
    {
      id: 'tx5-3',
      beat: 'technique',
      label: 'The snapshot is a list',
      description:
        'Concretely, the snapshot is a list of transaction ids: every commit before 100 is visible, every one after is invisible. Nothing about A is in it yet.',
      metrics: { context: 'snapshot: txid 100', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'accent'), l5a('dim'), l5b('dim'), l5db('v1: alice 500'),
          note('n3', 560, 40, 'Visible: everything committed before 100.', { w: 175, title: 'The list' }),
        ),
        {},
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [5] },
    },
    {
      id: 'tx5-4',
      beat: 'technique',
      label: 'A writes without waiting',
      description:
        "A's UPDATE takes its row lock and does its work. It never asks B: readers hold no locks worth waiting on.",
      metrics: { context: 'snapshot: txid 100', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'dim'), l5a('active'), l5b('dim'), l5db('v1: alice 500', 'active'),
          l5eA,
          token('t-a', 'A', { on: 'e-a', t: 0.5 }, { state: 'accent' }),
          note('n4', 560, 40, 'The writer never checks with the reader.', { w: 175, title: 'No wait' }),
        ),
        { 'e-a': 'active' },
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [9, 10] },
    },
    {
      id: 'tx5-5',
      beat: 'technique',
      label: 'The update appends a version',
      description:
        'Instead of overwriting the row, A adds version 2. The old 500 stays exactly where it is, for snapshots like B.',
      metrics: { context: 'versions: 2', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'dim'), l5a('success'), l5b('dim'), l5db('v1: 500 (kept)', 'dim'), l5v2('accent'),
          l5eA2,
          token('t-v2', 'v2', { on: 'e-a2', t: 0.5 }, { state: 'accent' }),
          note('n5', 560, 40, 'New version written; old version untouched.', { w: 175, title: 'Append' }),
        ),
        { 'e-a2': 'active' },
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [10] },
    },
    {
      id: 'tx5-6',
      beat: 'technique',
      label: 'B reads: still 500',
      description:
        "B's report reads the row and gets 500. Its snapshot predates A's write, so version 2 is simply not in B's world.",
      metrics: { context: 'versions: 2', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'dim'), l5a('dim'), l5b('success'), l5db('v1: 500 (kept)', 'dim'), l5v2('dim'), l5res('B sees: 500', 'success'),
          l5eB, l5eR,
          token('t-b', 'B', { on: 'e-b', t: 0.6 }, { state: 'success' }),
          note('n6', 620, 260, "Version 2 is invisible to B's snapshot.", { w: 125, title: 'Old world' }),
        ),
        { 'e-b': 'active', 'e-r': 'active' },
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [6, 14] },
    },
    {
      id: 'tx5-7',
      beat: 'technique',
      label: 'A commits; new readers switch',
      description:
        'A commits as txid 101. Snapshots opened from now on list 101 as committed, so they see 400. The old snapshot keeps seeing 500.',
      metrics: { context: 'committed: txid 101', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'dim'), l5a('success'), l5b('dim'), l5db('v2: 400 (new)', 'accent', 'txid 101'), l5v2('success'),
          note('n7', 560, 40, 'New snapshots see 400; old ones keep 500.', { w: 175, title: 'Switch' }),
        ),
        {},
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [11] },
    },
    {
      id: 'tx5-8',
      beat: 'insight',
      label: 'Versioning replaces locking',
      description:
        'Readers read versions, writers write versions, and nobody queues. That is the entire trick behind readers that never block writers.',
      metrics: { context: 'MVCC', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'dim'), l5a('dim'), l5b('dim'), l5db('v1 + v2', 'dim'), l5v2('dim'),
          note('n8', 560, 40, 'Two histories of one row, both true.', { w: 175, title: 'MVCC' }),
        ),
        { 'z-frozen': 'dim' },
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [1] },
    },
    {
      id: 'tx5-9',
      beat: 'case',
      label: 'Old versions pile up',
      description:
        'The 500 version cannot be reclaimed while B lives. Multiply by thousands of updates during one long report, and storage starts to bloat.',
      metrics: { context: 'dead versions: 1', cost: 'bloat: growing' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'active'), l5a('dim'), l5b('dim'), l5db('v1 + v2', 'dim', 'dead: 1'), l5v2('dim'), l5res('B sees: 500', 'dim'),
          note('n9', 560, 40, 'Every open snapshot holds versions alive.', { w: 175, state: 'error', title: 'The bill' }),
        ),
        {},
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [19] },
    },
    {
      id: 'tx5-10',
      beat: 'case',
      label: 'Writers still block writers',
      description:
        'MVCC removes reader-writer waits only. Two writers updating the same row still queue on its row lock, and can still deadlock.',
      metrics: { context: 'MVCC', cost: 'writer waits: 1' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'dim'), l5a('error'), l5b('dim'), l5db('v2: 400', 'active'),
          token('t-a2', 'A again', { at: 'db' }, { state: 'error' }),
          note('n10', 560, 40, 'Two writers, one row: they queue as always.', { w: 175, state: 'error', title: 'Still serial' }),
        ),
        {},
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [9, 10, 11] },
    },
    {
      id: 'tx5-11',
      beat: 'recap',
      label: 'Snapshots, not locks',
      description:
        'Give every transaction a frozen view by version, not by lock: readers never wait, writers never wait on readers, and the bill arrives as storage pressure.',
      metrics: { context: 'pattern', cost: 'waits: 0' },
      scene: withStates(
        scene(
          l5z, l5snap('txid 100', 'success'), l5a('success'), l5b('success'), l5db('v1 + v2', 'success'), l5v2('success'), l5res('both true', 'success'),
          note('r1', 160, 360, '1 · One snapshot per transaction', { w: 215, title: 'Recall' }),
          note('r2', 400, 350, '2 · The bill is storage, not latency', { w: 200, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'mvcc.sql', highlightLines: [4, 11, 19] },
    },
  ],
};

/* ── l-tx-6: Version chains and vacuum ─────────────────────────────────── */

const l6v1 = (badgeText?: string, state?: ElementState) =>
  node('doc', 'v1', 78, 170, 'v1: 500', { w: 118, badge: badgeText, state });
const l6v2 = (badgeText?: string, state?: ElementState) =>
  node('doc', 'v2', 286, 170, 'v2: 400', { w: 118, badge: badgeText, state });
const l6v3 = (badgeText?: string, state?: ElementState) =>
  node('doc', 'v3', 494, 170, 'v3: 380', { w: 118, badge: badgeText, state });
const l6old = (state?: ElementState) =>
  node('user', 'oldr', 78, 320, 'old reader', { sublabel: 'snapshot 100', state });
const l6new = (state?: ElementState) =>
  node('user', 'newr', 494, 320, 'new reader', { sublabel: 'snapshot 102', state });
const l6vac = (state?: ElementState) =>
  node('pill', 'vac', 286, 320, 'VACUUM', { w: 118, h: 42, state });
const l6db = (badgeText?: string, state?: ElementState) =>
  node('db', 'db', 640, 170, 'heap', { sublabel: 'one row', w: 100, badge: badgeText, state });
const l6wri = (state?: ElementState) => node('user', 'wri', 640, 60, 'writer A', { state });

const l6e12 = edge('e-12', 'v1', 'v2', { label: 'superseded' });
const l6e23 = edge('e-23', 'v2', 'v3', { label: 'superseded' });
const l6eOld = edge('e-old', 'oldr', 'v1', { label: 'sees v1', dashed: true });
const l6eNew = edge('e-new', 'newr', 'v3', { label: 'sees v3', dashed: true });
const l6eW = edge('e-w', 'wri', 'db', { label: 'UPDATE' });

const vacuumLesson: Lesson = {
  id: 'l-tx-6',
  title: 'Version chains and vacuum',
  minutes: 6,
  summary:
    'An UPDATE appends a new row version tagged with xmin and xmax; dead versions live until no snapshot can see them, and vacuum reclaims anything past the oldest live snapshot.',
  code: [{ file: 'vacuum.py', lang: 'python', source: VACUUM_PY }],
  sources: [
    { title: 'PostgreSQL: Concurrency Control (MVCC)', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Versions', cost: 'Dead tuples' },
  steps: [
    {
      id: 'tx6-1',
      beat: 'problem',
      label: 'Where does the old row go?',
      description:
        "A sets alice's balance from 500 to 400. MVCC never erases the old value - so something on disk must still hold it.",
      metrics: { context: 'versions: 1', cost: 'dead tuples: 0' },
      scene: withStates(
        scene(
          l6wri('accent'), l6v1('xmin 100', 'accent'), l6db(undefined, 'active'),
          l6eW,
          note('n1', 250, 55, 'No overwrite: a new version is born.', { w: 190, title: 'The question' }),
        ),
        { 'e-w': 'active' },
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [1, 4] },
    },
    {
      id: 'tx6-2',
      beat: 'technique',
      label: 'A version carries xmin',
      description:
        'Every version is tagged with xmin, the transaction id that created it. Visibility is always xmin compared against a snapshot.',
      metrics: { context: 'versions: 1', cost: 'dead tuples: 0' },
      scene: withStates(
        scene(
          l6wri('dim'), l6v1('xmin 100', 'accent'), l6db(undefined),
          note('n2', 250, 55, 'xmin: the txid that wrote this version.', { w: 190, title: 'The tag' }),
        ),
        {},
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [4] },
    },
    {
      id: 'tx6-3',
      beat: 'technique',
      label: 'UPDATE appends',
      description:
        "A's update creates version 2 with xmin 101 and marks v1 superseded. The chain, not the row, is the truth.",
      metrics: { context: 'versions: 2', cost: 'dead tuples: 1' },
      scene: withStates(
        scene(
          l6v1('xmin 100 · xmax 101', 'dim'), l6v2('xmin 101', 'accent'), l6db(undefined, 'dim'),
          l6e12,
          note('n3', 40, 55, 'The new version links forward from the old.', { w: 190, title: 'Append' }),
        ),
        { 'e-12': 'active' },
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [5, 6] },
    },
    {
      id: 'tx6-4',
      beat: 'technique',
      label: 'The chain grows again',
      description:
        "One more update: v3 at xmin 102. Three versions now tell one row's history, oldest to newest.",
      metrics: { context: 'versions: 3', cost: 'dead tuples: 2' },
      scene: withStates(
        scene(
          l6v1('xmin 100 · xmax 101', 'dim'), l6v2('xmin 101 · xmax 102', 'dim'), l6v3('xmin 102', 'accent'), l6db('versions: 3'),
          l6e12, l6e23,
          note('n4', 40, 55, "Three versions, one logical row.", { w: 190, title: 'The chain' }),
        ),
        { 'e-23': 'active' },
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [7, 8] },
    },
    {
      id: 'tx6-5',
      beat: 'technique',
      label: 'Each reader follows its link',
      description:
        "A reader's snapshot picks which link it may see: the old report still gets v1, a new reader gets the head, v3.",
      metrics: { context: 'versions: 3', cost: 'readers: 2' },
      scene: withStates(
        scene(
          l6v1('xmin 100', 'active'), l6v2('xmin 101', 'dim'), l6v3('xmin 102', 'success'), l6db('versions: 3'),
          l6old('accent'), l6new('success'), l6eOld, l6eNew,
          token('t-o', 'v1', { at: 'v1' }, { state: 'accent' }),
          token('t-n', 'v3', { at: 'v3' }, { state: 'success' }),
          note('n5', 250, 55, 'Snapshots pick their own version of the row.', { w: 190, title: 'Two worlds' }),
        ),
        { 'e-old': 'accent', 'e-new': 'accent' },
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [12, 13] },
    },
    {
      id: 'tx6-6',
      beat: 'technique',
      label: 'Versions die when superseded',
      description:
        'v2 is dead: no snapshot can see it anymore. v1 is dead for the future too, but the old report still reads it - pinned.',
      metrics: { context: 'versions: 3', cost: 'dead: 2 (1 pinned)' },
      scene: withStates(
        scene(
          l6v1('pinned', 'dim'), l6v2('dead', 'error'), l6v3('alive', 'success'), l6db('dead: 2'),
          l6old('accent'), l6new('success'), l6eOld, l6eNew, l6e12, l6e23,
          note('n6', 250, 55, 'Dead is not gone: the space stays occupied.', { w: 190, title: 'Garbage' }),
        ),
        {},
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [16, 17, 18] },
    },
    {
      id: 'tx6-7',
      beat: 'technique',
      label: 'VACUUM sweeps the dead',
      description:
        "VACUUM walks the table and reclaims versions nobody can see: v2's space returns to the table. v1 is untouchable for now.",
      metrics: { context: 'vacuum: ran', cost: 'dead tuples: 1' },
      scene: withStates(
        scene(
          l6v1('pinned', 'dim'), l6v3('alive', 'success'), l6db('dead: 1'),
          l6old('accent'), l6new('success'), l6eOld, l6eNew, l6vac('accent'),
          token('t-v', 'sweep', { at: 'vac' }, { state: 'accent' }),
          note('n7', 40, 55, 'VACUUM reclaims what no live snapshot can see.', { w: 195, title: 'Reclaim' }),
        ),
        {},
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [20, 21, 26] },
    },
    {
      id: 'tx6-8',
      beat: 'case',
      label: 'Vacuum stops at the horizon',
      description:
        'The oldest live snapshot, 100, is the horizon: v1 stays on disk until that report commits. One long transaction freezes bloat in place.',
      metrics: { context: 'horizon: 100', cost: 'dead: 1 (pinned)' },
      scene: withStates(
        scene(
          l6v1('pinned', 'error'), l6v3('alive', 'success'), l6db('dead: 1', 'error'),
          l6old('active'), l6new('success'), l6eOld, l6vac('dim'),
          note('n8', 250, 55, 'The oldest open snapshot sets the horizon.', { w: 190, state: 'error', title: 'Pinned' }),
        ),
        { 'e-old': 'error' },
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [10, 26] },
    },
    {
      id: 'tx6-9',
      beat: 'case',
      label: 'The report commits; vacuum finishes',
      description:
        'The old report finally commits, the horizon advances, and the next vacuum pass reclaims v1. One logical row, one version again.',
      metrics: { context: 'horizon: 102', cost: 'dead tuples: 0' },
      scene: withStates(
        scene(
          l6v3('alive', 'success'), l6db('versions: 1', 'success'),
          l6old('success'), l6new('success'), l6eNew, l6vac('success'),
          note('n9', 250, 55, 'Horizon advanced, v1 reclaimed, chain trimmed.', { w: 190, title: 'Caught up' }),
        ),
        {},
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [27, 28] },
    },
    {
      id: 'tx6-10',
      beat: 'insight',
      label: 'Bloat is a liveness tax',
      description:
        'MVCC makes reads free and defers their cost: dead tuples. Autovacuum is the janitor your long-running queries quietly hire.',
      metrics: { context: 'autovacuum', cost: 'bloat: bounded' },
      scene: withStates(
        scene(
          l6v3('alive', 'success'), l6db('versions: 1'), l6vac('accent'),
          note('n10', 250, 55, 'Autovacuum patrols so you do not have to.', { w: 190, title: 'The janitor' }),
        ),
        {},
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [1] },
    },
    {
      id: 'tx6-11',
      beat: 'recap',
      label: 'Chains, horizons, sweeps',
      description:
        'Updates append xmin-tagged versions, snapshots pick their link, vacuum reclaims everything past the oldest live snapshot. Keep transactions short and the chain stays short.',
      metrics: { context: 'pattern', cost: 'bloat: bounded' },
      scene: withStates(
        scene(
          l6v3('alive', 'success'), l6db('versions: 1', 'success'), l6vac('success'),
          l6old('success'), l6new('success'), l6eNew,
          note('r1', 250, 374, '1 · UPDATEs append versions', { w: 200, title: 'Recall' }),
          note('r2', 250, 55, '2 · The horizon is the oldest snapshot', { w: 205, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'vacuum.py', highlightLines: [20, 27, 28] },
    },
  ],
};

/* ── l-tx-7: Write skew, the sneaky anomaly ────────────────────────────── */

const l7a = (state?: ElementState) => node('user', 'ua', 28, 85, 'tx A', { sublabel: 'alice off duty', state });
const l7b = (state?: ElementState) => node('user', 'ub', 28, 285, 'tx B', { sublabel: 'bob off duty', state });
const l7da = (sub: string, state?: ElementState) =>
  node('doc', 'd-a', 300, 75, 'alice', { sublabel: sub, w: 130, state });
const l7db = (sub: string, state?: ElementState) =>
  node('doc', 'd-b', 300, 285, 'bob', { sublabel: sub, w: 130, state });
const l7rule = (state?: ElementState) =>
  node('diamond', 'rule', 545, 160, '1+ on call?', { w: 155, h: 100, state });
const l7cons = (state?: ElementState) =>
  node('db', 'cons', 545, 320, 'on_call_count', { sublabel: 'one row, all writers', w: 155, state });

const l7eA = edge('e-a', 'ua', 'd-a', { label: 'UPDATE' });
const l7eB = edge('e-b', 'ub', 'd-b', { label: 'UPDATE' });
const l7eRA = edge('e-ra', 'ua', 'd-b', { label: 'reads bob: true', dashed: true });
const l7eRB = edge('e-rb', 'ub', 'd-a', { label: 'reads alice: true', dashed: true });
const l7eC1 = edge('e-c1', 'd-a', 'rule', { label: 'check' });
const l7eC2 = edge('e-c2', 'd-b', 'rule', { label: 'check' });
const l7eCA = edge('e-ca', 'ua', 'cons', { label: 'UPDATE', dashed: true });
const l7eCB = edge('e-cb', 'ub', 'cons', { label: 'UPDATE', dashed: true });

const skewLesson: Lesson = {
  id: 'l-tx-7',
  title: 'Write skew, the sneaky anomaly',
  minutes: 7,
  summary:
    'Write skew slips past snapshot isolation because each transaction only writes rows the other one read - serializable detection, explicit locks or a shared constraint row are the fixes.',
  code: [{ file: 'skew.sql', lang: 'sql', source: SKEW_SQL }],
  sources: [
    { title: 'PostgreSQL: Transaction Isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' },
    { title: 'Jepsen: consistency models', url: 'https://jepsen.io/consistency' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Level', cost: 'Skew' },
  steps: [
    {
      id: 'tx7-1',
      beat: 'problem',
      label: 'The rule spans two rows',
      description:
        'The rota promises at least one doctor is always on call. That promise is not one row - it is a fact about two rows at once.',
      metrics: { context: 'level: repeatable read', cost: 'on call: 2' },
      scene: withStates(
        scene(
          l7da('on call: true', 'accent'), l7db('on call: true', 'accent'), l7rule('accent'),
          l7eC1, l7eC2,
          note('n1', 30, 30, 'The invariant lives across both rows.', { w: 220, title: 'The rule' }),
        ),
        { 'e-c1': 'accent', 'e-c2': 'accent' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [2, 3] },
    },
    {
      id: 'tx7-2',
      beat: 'technique',
      label: 'A checks, then goes off duty',
      description:
        "tx A reads the doctors table: bob is on call, so alice going off duty still leaves one doctor. A updates only alice's row.",
      metrics: { context: 'level: repeatable read', cost: 'on call: 2 seen' },
      scene: withStates(
        scene(
          l7a('active'), l7da('on call: true', 'dim'), l7db('on call: true', 'active'), l7rule('dim'),
          l7eA, l7eRA,
          note('n2', 30, 30, 'A reads bob, writes alice. No overlap yet.', { w: 220, title: 'tx A' }),
        ),
        { 'e-ra': 'accent', 'e-a': 'active' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [8, 9] },
    },
    {
      id: 'tx7-3',
      beat: 'technique',
      label: 'B checks, then goes off duty',
      description:
        'tx B runs the same check at the same time, in its own snapshot: alice is on call, so bob can go off duty. It updates only the bob row.',
      metrics: { context: 'level: repeatable read', cost: 'on call: 2 seen' },
      scene: withStates(
        scene(
          l7a('dim'), l7b('active'), l7da('on call: true', 'active'), l7db('on call: true', 'dim'), l7rule('dim'),
          l7eB, l7eRB,
          note('n3', 30, 30, 'B reads alice, writes bob. Still no overlap.', { w: 220, title: 'tx B' }),
        ),
        { 'e-rb': 'accent', 'e-b': 'active' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [10, 11] },
    },
    {
      id: 'tx7-4',
      beat: 'technique',
      label: 'No row conflict, both commit',
      description:
        'A wrote alice, B wrote bob: no locked row collided, so snapshot isolation lets both transactions commit without a whisper.',
      metrics: { context: 'level: repeatable read', cost: 'commits: 2' },
      scene: withStates(
        scene(
          l7a('success'), l7b('success'), l7da('off duty', 'success'), l7db('off duty', 'success'), l7rule('dim'),
          l7eA, l7eB,
          note('n4', 30, 30, 'Different rows: no conflict, no complaint.', { w: 220, title: 'Two commits' }),
        ),
        { 'e-a': 'success', 'e-b': 'success' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [12, 14, 16] },
    },
    {
      id: 'tx7-5',
      beat: 'case',
      label: 'Zero doctors on call',
      description:
        'Both commits succeeded and the rule is now false: nobody is on call. Two correct-looking transactions, one broken invariant.',
      metrics: { context: 'level: repeatable read', cost: 'on call: 0' },
      scene: withStates(
        scene(
          l7a('success'), l7b('success'), l7da('off duty', 'error'), l7db('off duty', 'error'), l7rule('error'),
          l7eC1, l7eC2,
          note('n5', 30, 30, 'Zero on call. No error was ever shown.', { w: 220, state: 'error', title: 'Broken' }),
        ),
        { 'e-c1': 'error', 'e-c2': 'error' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [16, 17] },
    },
    {
      id: 'tx7-6',
      beat: 'insight',
      label: 'Each wrote what the other read',
      description:
        "A decided based on a row B was about to change, and vice versa. Snapshot isolation never checks reads against the other transaction's writes.",
      metrics: { context: 'why it slipped', cost: 'rw deps: 2' },
      scene: withStates(
        scene(
          l7a('dim'), l7b('dim'), l7da('off duty', 'dim'), l7db('off duty', 'dim'), l7rule('dim'),
          l7eRA, l7eRB,
          note('n6', 30, 30, 'The reads crossed the writes in both directions.', { w: 220, title: 'The tangle' }),
        ),
        { 'e-ra': 'accent', 'e-rb': 'accent' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [17] },
    },
    {
      id: 'tx7-7',
      beat: 'technique',
      label: 'Serializable tracks the tangle',
      description:
        'At serializable, the database tracks those read-write dependencies and refuses histories that cannot be ordered: one transaction gets 40001 and the rule holds.',
      metrics: { context: 'level: serializable', cost: '40001: 1' },
      scene: withStates(
        scene(
          l7a('dim'), l7b('error'), l7da('off duty', 'dim'), l7db('on call: true', 'success'), l7rule('success'),
          l7eRB,
          token('t-err', '40001', { at: 'ub' }, { state: 'error' }),
          note('n7', 30, 30, 'One commit lands; the other is refused.', { w: 220, title: 'SSI' }),
        ),
        { 'e-rb': 'error' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [19, 20] },
    },
    {
      id: 'tx7-8',
      beat: 'technique',
      label: 'Fix 1: lock the set you read',
      description:
        'SELECT FOR UPDATE takes real locks on the rows your decision used. The second doctor now waits, or fails to serialize, instead of agreeing with a stale answer.',
      metrics: { context: 'fix: for update', cost: 'on call: 1' },
      scene: withStates(
        scene(
          l7a('accent'), l7b('dim'), l7da('on call: true'), l7db('on call: true', 'active'), l7rule('dim'),
          edge('e-ra', 'ua', 'd-b', { label: 'FOR UPDATE' }),
          note('n8', 30, 30, 'Lock what you read: decisions stop racing.', { w: 220, title: 'Fix 1' }),
        ),
        { 'e-ra': 'accent' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [23, 24] },
    },
    {
      id: 'tx7-9',
      beat: 'technique',
      label: 'Fix 2: make it a constraint',
      description:
        'Or move the invariant into one row both writers must update, like an on_call_count. Write skew becomes an ordinary row conflict the database polices forever.',
      metrics: { context: 'fix: constraint row', cost: 'on call: 1' },
      scene: withStates(
        scene(
          l7a('accent'), l7b('accent'), l7da('on call: true', 'dim'), l7db('on call: true', 'dim'), l7cons('accent'),
          l7eCA, l7eCB,
          note('n9', 30, 30, 'One counter row: every writer touches it, serially.', { w: 225, title: 'Fix 2' }),
        ),
        { 'e-ca': 'accent', 'e-cb': 'accent' },
      ),
      codeRef: { file: 'skew.sql', highlightLines: [29, 30] },
    },
    {
      id: 'tx7-10',
      beat: 'case',
      label: 'Sequential tests never see it',
      description:
        'Run the two requests one after another and every test passes. Write skew exists only in the interleaving - it takes concurrent tests, or an incident, to find it.',
      metrics: { context: 'test gap', cost: 'repro: concurrency' },
      scene: withStates(
        scene(
          l7a('dim'), l7b('dim'), l7da('on call: true', 'dim'), l7db('on call: true', 'dim'), l7rule('dim'),
          note('n10', 30, 30, 'Same code, run serially: green. Run together: broken.', { w: 225, state: 'error', title: 'The trap' }),
        ),
        {},
      ),
      codeRef: { file: 'skew.sql', highlightLines: [8, 10] },
    },
    {
      id: 'tx7-11',
      beat: 'recap',
      label: 'Rules spanning rows',
      description:
        'Snapshot isolation is not serializable. When a rule spans rows, lock the set you read, add a constraint row, or run serializable and retry.',
      metrics: { context: 'pattern', cost: 'on call: 1' },
      scene: withStates(
        scene(
          l7a('success'), l7b('dim'), l7da('on call: true', 'success'), l7db('on call: true', 'success'), l7rule('success'), l7cons('success'),
          l7eCA,
          note('r1', 250, 374, '1 · Snapshots do not check reads', { w: 210, title: 'Recall' }),
          note('r2', 30, 30, '2 · Lock it, constrain it, or serialize', { w: 220, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'skew.sql', highlightLines: [19, 22] },
    },
  ],
};

/* ── l-tx-8: Serialization failures are friends ────────────────────────── */

const l8cli = (state?: ElementState) => node('user', 'cli', 28, 80, 'client', { sublabel: 'your app', state });
const l8tx = (sub: string, state?: ElementState) =>
  node('rect', 'tx', 205, 75, 'transfer tx', { sublabel: sub, w: 150, h: 70, state });
const l8err = (state?: ElementState) => node('diamond', 'err', 430, 70, '40001?', { w: 112, h: 88, state });
const l8rtry = (badgeText?: string, state?: ElementState) =>
  node('pill', 'rtry', 430, 215, 'retry loop', { w: 130, h: 44, badge: badgeText, state });
const l8db = (sub?: string, state?: ElementState) =>
  node('db', 'db', 635, 70, 'accounts', { sublabel: sub ?? 'serializable', state });
const l8keys = (state?: ElementState) => node('doc', 'keys', 205, 300, 'applied keys', { sublabel: 'idempotency', w: 130, state });

const l8eC = edge('e-c', 'cli', 'tx', { label: 'run' });
const l8eTE = edge('e-te', 'tx', 'err', { label: 'conflict?' });
const l8eTR = edge('e-tr', 'err', 'rtry', { label: 'yes: abort', dashed: true });
const l8eRT = edge('e-rt', 'rtry', 'tx', { label: 'retry from BEGIN', dashed: true, curve: 0.3 });
const l8eW = edge('e-w', 'tx', 'db', { label: 'writes' });
const l8eK = edge('e-k', 'tx', 'keys', { label: 'record key', dashed: true });

const retryLesson: Lesson = {
  id: 'l-tx-8',
  title: 'Serialization failures are friends',
  minutes: 5,
  summary:
    'A serialization failure means the database protected your invariants: retry the whole transaction from BEGIN, with a bounded budget, jittered backoff and idempotency for anything outside the database.',
  code: [{ file: 'retry.py', lang: 'python', source: RETRY_PY }],
  sources: [
    { title: 'PostgreSQL: Transaction Isolation', url: 'https://www.postgresql.org/docs/current/transaction-iso.html' },
    { title: 'PostgreSQL: Concurrency Control (MVCC)', url: 'https://www.postgresql.org/docs/current/mvcc.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Retries', cost: 'Failures' },
  steps: [
    {
      id: 'tx8-1',
      beat: 'problem',
      label: '40001, mid-launch',
      description:
        'Launch morning: a serializable transfer dies with could not serialize access. Nothing was written - and that is the good news.',
      metrics: { context: 'failures: 1', cost: 'attempts: 1' },
      scene: withStates(
        scene(
          l8cli('accent'), l8tx('BEGIN..COMMIT', 'error'), l8err('active'), l8db(undefined, 'dim'), l8keys('dim'),
          l8eC, l8eTE,
          token('t-err', '40001', { at: 'err' }, { state: 'error' }),
          note('n1', 585, 180, 'Nothing was written. Now what?', { w: 150, state: 'error', title: 'Launch' }),
        ),
        { 'e-te': 'error' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [1, 8] },
    },
    {
      id: 'tx8-2',
      beat: 'technique',
      label: 'Read the sqlstate',
      description:
        'Different errors deserve different reflexes. SQLSTATE 40001 means serialization failure - retry. 40P01 means deadlock - also retry. Anything else: stop and look.',
      metrics: { context: 'sqlstate 40001', cost: 'attempts: 1' },
      scene: withStates(
        scene(
          l8cli('dim'), l8tx('BEGIN..COMMIT', 'dim'), l8err('accent'), l8rtry('max 4', 'dim'), l8db(undefined, 'dim'), l8keys('dim'),
          l8eTE, l8eTR,
          note('n2', 585, 180, '40001 and 40P01: retry. Others: investigate.', { w: 150, title: 'Triage' }),
        ),
        { 'e-tr': 'dim' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [7, 9] },
    },
    {
      id: 'tx8-3',
      beat: 'technique',
      label: 'Nothing was written',
      description:
        'An aborted transaction left no rows, no locks, and no side effects inside the database. Starting over is always safe.',
      metrics: { context: 'aborted cleanly', cost: 'writes: 0' },
      scene: withStates(
        scene(
          l8cli('dim'), l8tx('aborted', 'dim'), l8err('dim'), l8db('unchanged', 'dim'), l8keys('dim'),
          l8eW,
          note('n3', 585, 180, 'Rollback erased every trace of the attempt.', { w: 150, title: 'Clean' }),
        ),
        { 'e-w': 'dim' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [13] },
    },
    {
      id: 'tx8-4',
      beat: 'technique',
      label: 'Retry the whole transaction',
      description:
        'The retry restarts from BEGIN with a fresh snapshot - the whole transaction, never just the last statement. Partial retries quietly recreate the anomaly.',
      metrics: { context: 'retry: full tx', cost: 'attempts: 2' },
      scene: withStates(
        scene(
          l8cli('accent'), l8tx('attempt 2', 'accent'), l8err('dim'), l8rtry('max 4', 'accent'), l8db(undefined, 'active'), l8keys('dim'),
          l8eC, l8eTR, l8eRT, l8eW,
          token('t-rt', 'retry', { on: 'e-rt', t: 0.5 }, { state: 'accent' }),
          note('n4', 585, 180, 'Fresh BEGIN, fresh snapshot, full re-run.', { w: 150, title: 'Retry' }),
        ),
        { 'e-tr': 'accent', 'e-rt': 'accent', 'e-w': 'active' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [11, 15, 16] },
    },
    {
      id: 'tx8-5',
      beat: 'technique',
      label: 'Keep outside effects idempotent',
      description:
        'Rows roll back; an email or a charge does not. Anything the transaction triggers outside the database needs an idempotency key so a retry cannot double it.',
      metrics: { context: 'idempotency', cost: 'side effects: 0' },
      scene: withStates(
        scene(
          l8cli('dim'), l8tx('attempt 2', 'accent'), l8err('dim'), l8rtry('max 4', 'dim'), l8db(undefined, 'dim'), l8keys('accent'),
          l8eK,
          token('t-k', 'key', { at: 'keys' }, { state: 'accent' }),
          note('n5', 430, 372, 'The key row rides in the same transaction.', { w: 220, title: 'Idempotent' }),
        ),
        { 'e-k': 'accent' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [13, 14] },
    },
    {
      id: 'tx8-6',
      beat: 'technique',
      label: 'Bound the retries, add jitter',
      description:
        'Cap the attempts and randomize the delays. Without jitter, a thousand clients fail together and retry together - a storm of your own making.',
      metrics: { context: 'retry: bounded', cost: 'budget: 4' },
      scene: withStates(
        scene(
          l8cli('dim'), l8tx('attempt 2', 'dim'), l8err('dim'), l8rtry('max 4 · jitter', 'accent'), l8db(undefined, 'dim'), l8keys('dim'),
          l8eTR, l8eRT,
          note('n6', 585, 180, 'Random delays break the sync of retries.', { w: 150, title: 'Jitter' }),
        ),
        { 'e-tr': 'dim', 'e-rt': 'dim' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [21, 23] },
    },
    {
      id: 'tx8-7',
      beat: 'insight',
      label: 'The failure rate settles',
      description:
        'Under steady load the conflict rate settles low: failures drain, retries succeed, and the badge reads nearly zero. The errors were the database keeping its promise.',
      metrics: { context: 'settled', cost: 'failures: 0.2%' },
      scene: withStates(
        scene(
          l8cli('success'), l8tx('committed', 'success'), l8err('success'), l8rtry('failures: 0.2%', 'success'), l8db('committed', 'success'), l8keys('success'),
          l8eC, l8eW,
          note('n7', 585, 180, 'Conflicts drained; throughput held.', { w: 150, title: 'Settled' }),
        ),
        { 'e-c': 'success', 'e-w': 'success' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [15, 26] },
    },
    {
      id: 'tx8-8',
      beat: 'case',
      label: 'Your retry can be the storm',
      description:
        'One hot row plus eager retries and the failure rate climbs instead: every retry collides with another retry. Shrink the transaction, back off harder, or queue the writers.',
      metrics: { context: 'hot row', cost: 'failures: 30%' },
      scene: withStates(
        scene(
          l8cli('accent'), l8tx('attempt 9', 'error'), l8err('error'), l8rtry('failures: 30%', 'error'), l8db('contended', 'error'), l8keys('dim'),
          l8eC, l8eTE, l8eTR, l8eRT,
          token('t-storm', 'retry xN', { on: 'e-rt', t: 0.5 }, { state: 'error' }),
          note('n8', 585, 180, 'Retries colliding with retries: a self-inflicted storm.', { w: 150, state: 'error', title: 'Storm' }),
        ),
        { 'e-te': 'error', 'e-tr': 'error', 'e-rt': 'error' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [23] },
    },
    {
      id: 'tx8-9',
      beat: 'case',
      label: 'When to give up',
      description:
        'After the budget is spent, fail loudly and hand the problem to a human or a queue. Silent infinite retries are how outages hide inside success rates.',
      metrics: { context: 'budget spent', cost: 'give up: loud' },
      scene: withStates(
        scene(
          l8cli('error'), l8tx('exhausted', 'error'), l8err('dim'), l8rtry('budget: 0', 'error'), l8db(undefined, 'dim'), l8keys('dim'),
          l8eC,
          token('t-up', 'escalate', { at: 'cli' }, { state: 'error' }),
          note('n9', 430, 372, 'Loud failure beats silent corruption.', { w: 220, title: 'Exhausted' }),
        ),
        { 'e-c': 'error' },
      ),
      codeRef: { file: 'retry.py', highlightLines: [22] },
    },
    {
      id: 'tx8-10',
      beat: 'recap',
      label: 'Wrap every serializable tx',
      description:
        'Serializable plus a bounded, jittered, whole-transaction retry with idempotent side effects: the pattern that makes the strictest floor usable in production.',
      metrics: { context: 'pattern', cost: 'failures: ~0' },
      scene: withStates(
        scene(
          l8cli('success'), l8tx('committed', 'success'), l8err('success'), l8rtry('max 4 · jitter', 'success'), l8db('committed', 'success'), l8keys('success'),
          l8eC, l8eW, l8eK,
          note('r1', 30, 372, '1 · 40001 and 40P01: retry', { w: 200, title: 'Recall' }),
          note('r2', 360, 370, '2 · Budget, jitter, idempotency', { w: 205, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'retry.py', highlightLines: [11, 26] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-tx-mvcc',
  title: 'Snapshots & MVCC',
  blurb: 'Readers that never block writers, and the sneaky failure they permit.',
  lessons: [mvccLesson, vacuumLesson, skewLesson, retryLesson],
};
