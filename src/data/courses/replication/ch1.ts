/**
 * Course: Replication & Consistency (bespoke build, systems track).
 * Chapter 1 - Copies: why one database is a single point of failure, how
 * streaming replication turns it into several lagging copies, and where the
 * commit ack earns the word "durable".
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const REPL_CONF = `# primary postgresql.conf: serve replicas, keep their WAL
wal_level = replica
max_wal_senders = 3
max_replication_slots = 3
synchronous_commit = on         # the default: commit waits for the local WAL

# one slot per replica: WAL is kept until each replica has it
SELECT pg_create_replication_slot('replica_a');
SELECT pg_create_replication_slot('replica_b');

# on each replica: where to follow, and serve reads while replaying
# primary_conninfo = 'host=10.0.0.11 application_name=replica_a'
# hot_standby = on

# how far a replica may fall behind before it stops being useful
SELECT application_name, state, sent_lsn, replay_lsn, replay_lag
FROM pg_stat_replication;
`;

const WRITE_PATH = `# write_path.py - where the client's ack comes from decides what can be lost
import time

REPLICAS = {"replica_a": 0, "replica_b": 0}   # last WAL position flushed
PRIMARY = {"position": 0, "value": None}


def write(value, sync=False):
    PRIMARY["position"] += 1
    wal_pos = PRIMARY["position"]
    if sync:
        # synchronous_commit = remote_apply: ack only after a replica has it
        while all(pos < wal_pos for pos in REPLICAS.values()):
            time.sleep(0.005)          # standbys report back continuously
        return "acked: durable on primary and replica"
    # asynchronous: ack first, copy later - fast, with a loss window
    return "acked: primary only"


def failover():
    """Promote the furthest-ahead replica; the rest was never theirs."""
    furthest = max(REPLICAS.values())
    lost = PRIMARY["position"] - furthest
    PRIMARY["position"] = furthest
    return f"promoted at {furthest}: {lost} acked write(s) gone"
`;

/* ── s-rp-1: Why replicate ─────────────────────────────────────────────── */

const r1u = node('user', 'u', 28, 185, 'client');
const r1router = node('diamond', 'router', 165, 150, 'router', { w: 120, h: 95, sublabel: 'reads / writes' });
const r1db = node('db', 'db', 330, 165, 'primary db', { w: 150, sublabel: 'accepts writes', badge: 'LSN 8400' });
const r1repA = node('db', 'r1', 555, 35, 'replica a', { w: 145 });
const r1repAUp = node('db', 'r1', 555, 35, 'replica a', { w: 145, sublabel: 'promoted to primary' });
const r1repB = node('db', 'r2', 555, 300, 'replica b', { w: 145 });
const r1eUR = edge('e-ur', 'u', 'router');
const r1eRD = edge('e-rd', 'router', 'db', { label: 'writes' });
const r1eC1 = edge('e-c1', 'db', 'r1', { label: 'WAL' });
const r1eC2 = edge('e-c2', 'db', 'r2', { label: 'WAL' });
const r1eW1 = edge('e-w1', 'router', 'r1', { label: 'writes', curve: 0.3 });
const r1eC3 = edge('e-c3', 'r1', 'r2', { label: 'WAL' });
const r1zRep = zone('z-rep', 535, 15, 215, 400, 'REPLICAS');

const whyLesson: Lesson = {
  id: 's-rp-1',
  title: 'Why replicate',
  minutes: 5,
  summary:
    'Copies of one database turn a single point of failure into a lagging-copies problem: replication buys availability, not correctness or history.',
  code: [{ file: 'repl-config.conf', lang: 'bash', source: REPL_CONF }],
  sources: [
    { title: 'PostgreSQL: High Availability, Load Balancing, and Replication', url: 'https://www.postgresql.org/docs/current/high-availability.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Copies', cost: 'Risk' },
  steps: [
    {
      id: 'rp1-1',
      beat: 'problem',
      label: 'One box holds everything',
      description:
        'Every row the service owns lives in one database. The client writes, the database answers, and there is no second copy anywhere.',
      metrics: { context: 'copies: 1', cost: 'risk: total' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1eUR, r1eRD,
          token('t-w', 'write', { on: 'e-rd', t: 0.5 }, { state: 'accent' }),
          note('n1', 90, 352, 'One database, one copy of every row: the simplest thing that can work.', { w: 250, title: 'The setup' }),
        ),
        { u: 'active', router: 'active', 'e-rd': 'active' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [2, 3] },
    },
    {
      id: 'rp1-2',
      beat: 'problem',
      label: 'The single copy dies',
      description:
        'The disk on the primary fails. Every write the client tries fails too, and the data is only as durable as that one broken machine.',
      metrics: { context: 'copies: 0', cost: 'outage' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1eUR, r1eRD,
          token('t-err', '503', { on: 'e-ur', t: 0.5 }, { state: 'error' }),
          note('n2', 380, 352, 'The disk dies and the only copy dies with it.', { w: 230, state: 'error', title: 'Gone' }),
        ),
        { db: 'error', router: 'dim', 'e-rd': 'dim' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [1] },
    },
    {
      id: 'rp1-3',
      beat: 'technique',
      label: 'Give the data a twin',
      description:
        'A second server streams the primary\'s write-ahead log and applies every change: replica a now holds the same rows.',
      metrics: { context: 'copies: 2', cost: 'risk: shared' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1repA, r1eUR, r1eRD, r1eC1, r1zRep,
          token('t-c1', 'copy', { on: 'e-c1', t: 0.4 }, { state: 'accent' }),
          note('n1', 60, 352, 'Streaming replication: the replica applies the primary\'s WAL.', { w: 250, title: 'The copy' }),
        ),
        { db: 'accent', r1: 'accent', 'e-c1': 'accent' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [7, 8] },
    },
    {
      id: 'rp1-4',
      beat: 'technique',
      label: 'Copy, byte by byte',
      description:
        'Changes flow as WAL records, in order, continuously. The replica stays a few milliseconds behind while it replays.',
      metrics: { context: 'copies: 2', cost: 'lag: ms' },
      scene: badge(
        withStates(
          scene(
            r1u, r1router, r1db, r1repA, r1eUR, r1eRD, r1eC1, r1zRep,
            token('t-c1', 'copy', { on: 'e-c1', t: 0.8 }),
            note('n2', 380, 352, 'Changes flow as WAL records, in order, continuously.', { w: 240, title: 'The stream' }),
          ),
          { db: 'active', 'e-c1': 'active' },
        ),
        'r1', '8399',
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [16, 17] },
    },
    {
      id: 'rp1-5',
      beat: 'technique',
      label: 'A third copy for a decision',
      description:
        'A second replica means one copy can fail during the next incident and a healthy copy still exists to take over.',
      metrics: { context: 'copies: 3', cost: 'risk: shared' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1repA, r1repB, r1eUR, r1eRD, r1eC1, r1eC2, r1zRep,
          token('t-c1', 'copy', { at: 'r1' }, { state: 'success' }),
          token('t-c2', 'copy', { on: 'e-c2', t: 0.4 }, { state: 'accent' }),
          note('n3', 60, 352, 'A third copy: one can fail while another still has everything.', { w: 245, title: 'Why three' }),
        ),
        { r2: 'accent', 'e-c2': 'accent' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [9] },
    },
    {
      id: 'rp1-6',
      beat: 'technique',
      label: 'Three of three, in step',
      description:
        'In steady state every replica has replayed the same position. Any one of them could answer reads or win a promotion.',
      metrics: { context: 'copies: 3', cost: 'in step' },
      scene: badge(
        badge(
          withStates(
            scene(
              r1u, r1router, r1db, r1repA, r1repB, r1eUR, r1eRD, r1eC1, r1eC2, r1zRep,
              token('t-c2', 'copy', { at: 'r2' }, { state: 'success' }),
              note('n3', 350, 352, 'Any replica can answer reads or win a promotion.', { w: 240, title: 'Steady state' }),
            ),
            { db: 'success', r1: 'success', r2: 'success' },
          ),
          'r1', '8400',
        ),
        'r2', '8400',
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [16, 17] },
    },
    {
      id: 'rp1-7',
      beat: 'technique',
      label: 'Failover: promote a replica',
      description:
        'The primary dies again. A router or operator promotes replica a, which stops following and starts accepting writes.',
      metrics: { context: 'copies: 3', cost: 'failover' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1repAUp, r1repB, r1eUR, r1eRD, r1eW1, r1zRep,
          token('t-w2', 'write', { on: 'e-w1', t: 0.5 }, { state: 'accent' }),
          note('n4', 150, 352, 'Promotion is a decision: who makes it, and safely? Chapter 3.', { w: 250, title: 'Promote' }),
        ),
        { db: 'error', 'e-rd': 'dim', r1: 'accent', 'e-w1': 'active' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [11, 13] },
    },
    {
      id: 'rp1-8',
      beat: 'technique',
      label: 'Writes land on the new primary',
      description:
        'The client keeps working: the router sends writes to the promoted replica. Downtime was minutes, not hours.',
      metrics: { context: 'copies: 3', cost: 'recovered' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1repAUp, r1repB, r1eUR, r1eRD, r1eW1, r1zRep,
          token('t-w2', 'write', { on: 'e-w1', t: 0.8 }),
          note('n4', 380, 352, 'Writes land on the new primary; the outage ends.', { w: 235, title: 'Recovered' }),
        ),
        { db: 'error', r1: 'success', 'e-w1': 'active', u: 'active', router: 'active' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [12, 13] },
    },
    {
      id: 'rp1-9',
      beat: 'insight',
      label: 'Copies are not backups',
      description:
        'All three databases hold the same rows, including the mistake: a bad UPDATE replicates everywhere in milliseconds. Replication buys availability, not history.',
      metrics: { context: 'copies: 3', cost: 'same mistake' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1repAUp, r1repB, r1eUR, r1eRD, r1eW1, r1zRep,
          note('n5', 60, 352, 'A bad DELETE replicates everywhere in milliseconds.', { w: 250, state: 'error', title: 'Not backups' }),
        ),
        { db: 'dim', r1: 'success', r2: 'success' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [1, 4] },
    },
    {
      id: 'rp1-10',
      beat: 'case',
      label: 'The copy is behind',
      description:
        'Right after the failover, replica b is still replaying the last writes: a read from it can return yesterday\'s answer.',
      metrics: { context: 'copies: 3', cost: 'stale risk' },
      scene: badge(
        withStates(
          scene(
            r1u, r1router, r1db, r1repAUp, r1repB, r1eUR, r1eRD, r1eC3, r1zRep,
            token('t-c2', 'copy', { on: 'e-c3', t: 0.6 }, { state: 'accent' }),
            note('n6', 380, 352, 'Reads from replica b can return yesterday until it catches up.', { w: 245, state: 'error', title: 'Lag' }),
          ),
          { db: 'dim', r1: 'success', r2: 'active', 'e-c3': 'active' },
        ),
        'r2', '8390',
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [15, 17] },
    },
    {
      id: 'rp1-11',
      beat: 'recap',
      label: 'Redundancy, then the fine print',
      description:
        'Copies protect against a dead machine, not against a wrong write or a lagging read. The next lesson prices the copy window.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          r1u, r1router, r1db, r1repAUp, r1repB, r1eUR, r1eRD, r1eC3, r1zRep,
          note('rec1', 60, 352, '1 · Copies beat single points of failure', { w: 240, title: 'Recall' }),
          note('rec2', 350, 352, '2 · Lag and wrong writes replicate too', { w: 245, title: 'Recall' }),
        ),
        { u: 'success', router: 'success', r1: 'success', r2: 'success', db: 'dim' },
      ),
      codeRef: { file: 'repl-config.conf', highlightLines: [7, 11] },
    },
  ],
};

/* ── s-rp-2: Sync vs async ─────────────────────────────────────────────── */

const r2u = node('user', 'u', 28, 185, 'client');
const r2pri = node('db', 'pri', 300, 165, 'primary', { w: 150, sublabel: 'commits', badge: 'LSN 8400' });
const r2rep = node('db', 'rep', 555, 165, 'replica', { w: 150, sublabel: 'follows' });
const r2repUp = node('db', 'rep', 555, 165, 'replica', { w: 150, sublabel: 'promoted', badge: '8395' });
const r2repSync = node('db', 'rep', 555, 165, 'replica', { w: 150, sublabel: 'sync target', badge: '8400' });
const r2repDown = node('db', 'rep', 555, 165, 'replica', { w: 150, sublabel: 'unreachable' });
const r2eWP = edge('e-wp', 'u', 'pri', { label: 'write' });
const r2eAK = edge('e-ak', 'pri', 'u', { label: 'ack', curve: 0.3 });
const r2ePR = edge('e-pr', 'pri', 'rep', { label: 'copy' });

const syncLesson: Lesson = {
  id: 's-rp-2',
  title: 'Sync vs async',
  minutes: 6,
  summary:
    'The commit ack is the whole durability contract: async acks before the copy (fast, with a loss window); sync copies before the ack (durable, with latency).',
  code: [{ file: 'write_path.py', lang: 'python', source: WRITE_PATH }],
  sources: [
    { title: 'PostgreSQL: High Availability, Load Balancing, and Replication', url: 'https://www.postgresql.org/docs/current/high-availability.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Commit mode', cost: 'Lost writes' },
  steps: [
    {
      id: 'rp2-1',
      beat: 'problem',
      label: 'What does OK promise?',
      description:
        'The client sends a write and waits for the ack. Everything replication decides hangs on one question: what must be true before that ack is sent?',
      metrics: { context: 'async', cost: 'lost: 0' },
      scene: withStates(
        scene(
          r2u, r2pri, r2rep, r2eWP, r2eAK, r2ePR,
          token('t-w', 'write', { on: 'e-wp', t: 0.5 }, { state: 'accent' }),
          note('n1', 90, 352, 'One question decides the durability story: what must be true before the ack?', { w: 260, title: 'The ack' }),
        ),
        { u: 'active', 'e-wp': 'active' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [8, 10] },
    },
    {
      id: 'rp2-2',
      beat: 'technique',
      label: 'Async: ack before copy',
      description:
        'The default: commit locally, ack the client, and let the WAL reach the replica whenever it gets there. Fast, and honest about nothing.',
      metrics: { context: 'async', cost: 'window opens' },
      scene: withStates(
        scene(
          r2u, r2pri, r2rep, r2eWP, r2eAK, r2ePR,
          token('t-ak', 'ack', { on: 'e-ak', t: 0.6 }, { state: 'accent' }),
          token('t-c', 'copy', { on: 'e-pr', t: 0.15 }),
          note('n2', 350, 352, 'The replica has not received the write yet.', { w: 235, state: 'accent', title: 'The gap' }),
        ),
        { 'e-ak': 'active', 'e-pr': 'dim' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [16, 17] },
    },
    {
      id: 'rp2-3',
      beat: 'technique',
      label: 'A small gap, all the time',
      description:
        'In steady state the replica trails the primary by a slice of a second: invisible until the primary disappears inside that slice.',
      metrics: { context: 'async', cost: 'gap ~100ms' },
      scene: badge(
        withStates(
          scene(
            r2u, r2pri, r2rep, r2eWP, r2eAK, r2ePR,
            token('t-c', 'copy', { on: 'e-pr', t: 0.85 }),
            note('n3', 90, 352, 'In steady state the replica trails by a slice of a second.', { w: 250, title: 'Steady lag' }),
          ),
          { rep: 'accent', 'e-pr': 'active' },
        ),
        'rep', '8395',
      ),
      codeRef: { file: 'write_path.py', highlightLines: [4] },
    },
    {
      id: 'rp2-4',
      beat: 'case',
      label: 'The primary dies mid-copy',
      description:
        'Power loss during the gap. The last write is committed on the primary and nowhere else - it now exists only in a dead machine.',
      metrics: { context: 'async', cost: 'write stranded' },
      scene: withStates(
        scene(
          r2u, r2pri, r2rep, r2eWP, r2eAK, r2ePR,
          token('t-c', 'copy', { on: 'e-pr', t: 0.5 }, { state: 'error' }),
          note('n4', 350, 352, 'The last write exists only on a machine that just stopped.', { w: 240, state: 'error', title: 'Stranded' }),
        ),
        { pri: 'error', 'e-pr': 'error' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [20, 22] },
    },
    {
      id: 'rp2-5',
      beat: 'case',
      label: 'Failover loses an acked write',
      description:
        'The replica is promoted at position 8395. Position 8400 - the write the client was told succeeded - is gone.',
      metrics: { context: 'async', cost: 'lost: 1' },
      scene: withStates(
        scene(
          r2u, r2pri, r2repUp, r2eWP, r2eAK,
          token('t-lost', 'lost', { at: 'rep' }, { state: 'error' }),
          note('n5', 90, 352, 'The client was told OK for a write that no longer exists.', { w: 255, state: 'error', title: 'Lost write' }),
        ),
        { pri: 'error', rep: 'error', 'e-wp': 'dim' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [23, 25] },
    },
    {
      id: 'rp2-6',
      beat: 'technique',
      label: 'Sync: the copy goes first',
      description:
        'synchronous_commit waits for the replica to flush the commit record before the client hears anything. The ack now means more.',
      metrics: { context: 'sync', cost: 'lost: 0' },
      scene: withStates(
        scene(
          r2u, r2pri, r2rep, r2eWP, r2eAK, r2ePR,
          token('t-c', 'copy', { on: 'e-pr', t: 0.5 }, { state: 'accent' }),
          token('t-ak', 'ack', { on: 'e-ak', t: 0.05 }, { state: 'dim' }),
          note('n6', 350, 352, 'synchronous_commit waits for the replica to flush first.', { w: 240, title: 'Hold the ack' }),
        ),
        { rep: 'active', 'e-pr': 'active' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [11, 14] },
    },
    {
      id: 'rp2-7',
      beat: 'technique',
      label: 'Then the ack may speak',
      description:
        'Only after the replica reports position 8400 does the primary release the ack. The promise and the copies now agree.',
      metrics: { context: 'sync', cost: 'RTT added' },
      scene: badge(
        withStates(
          scene(
            r2u, r2pri, r2rep, r2eWP, r2eAK, r2ePR,
            token('t-c', 'copy', { at: 'rep' }, { state: 'success' }),
            token('t-ak', 'ack', { on: 'e-ak', t: 0.5 }, { state: 'accent' }),
            note('n7', 90, 352, 'The promise and the copies now agree.', { w: 220, title: 'Honest' }),
          ),
          { rep: 'success', 'e-ak': 'active' },
        ),
        'rep', '8400',
      ),
      codeRef: { file: 'write_path.py', highlightLines: [13, 15] },
    },
    {
      id: 'rp2-8',
      beat: 'technique',
      label: 'Same failure, no loss',
      description:
        'The primary dies again. The promoted replica holds every write the client ever heard about: the failure costs downtime, not data.',
      metrics: { context: 'sync', cost: 'lost: 0' },
      scene: withStates(
        scene(
          r2u, r2pri, r2repSync, r2eWP, r2eAK,
          token('t-c', 'copy', { at: 'rep' }, { state: 'success' }),
          note('n8', 350, 352, 'The promoted replica holds every acked write.', { w: 235, state: 'success', title: 'Survives' }),
        ),
        { pri: 'error', rep: 'success' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [21, 24] },
    },
    {
      id: 'rp2-9',
      beat: 'insight',
      label: 'You bought durability with latency',
      description:
        'Every commit now waits at least one replica round trip: distance moved into your p99. That is the entire trade, priced honestly.',
      metrics: { context: 'sync', cost: 'RTT in p99' },
      scene: withStates(
        scene(
          r2u, r2pri, r2repSync, r2eWP, r2eAK, r2ePR,
          token('t-ak', 'ack', { on: 'e-ak', t: 0.8 }, { state: 'success' }),
          note('n9', 90, 352, 'Every commit now waits one replica round trip: distance moved into the p99.', { w: 255, state: 'accent', title: 'The price' }),
        ),
        { 'e-ak': 'accent' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [11, 16] },
    },
    {
      id: 'rp2-10',
      beat: 'case',
      label: 'When the sync replica is down',
      description:
        'With the only sync replica unreachable, PostgreSQL must choose: stall commits, or degrade and lose the guarantee. Either answer should be a decision, not a surprise.',
      metrics: { context: 'sync', cost: 'commits stall' },
      scene: withStates(
        scene(
          r2u, r2pri, r2repDown, r2eWP, r2eAK, r2ePR,
          token('t-wait', 'wait...', { at: 'pri' }, { state: 'error' }),
          note('n10', 350, 352, 'No sync replica, no commits: stall or degrade, but decide on purpose.', { w: 245, state: 'error', title: 'The wall' }),
        ),
        { rep: 'error', 'e-pr': 'error', pri: 'active' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [13] },
    },
    {
      id: 'rp2-11',
      beat: 'recap',
      label: 'Where the ack is earned',
      description:
        'Async: ack before copy, fast with a loss window. Sync: copy before ack, durable with latency. Pick per workload, and write the choice down.',
      metrics: { context: 'chosen', cost: 'priced' },
      scene: withStates(
        scene(
          r2u, r2pri, r2repSync, r2eWP, r2eAK, r2ePR,
          note('rec1', 60, 352, '1 · Async: fast, with a loss window', { w: 230, title: 'Recall' }),
          note('rec2', 350, 352, '2 · Sync: durable, with latency', { w: 230, title: 'Recall' }),
        ),
        { u: 'success', pri: 'success', rep: 'success' },
      ),
      codeRef: { file: 'write_path.py', highlightLines: [15, 17] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-copies',
  title: 'Copies',
  blurb: 'Two answers to a dead primary: a second copy, and the question of when the ack counts.',
  lessons: [whyLesson, syncLesson],
};
