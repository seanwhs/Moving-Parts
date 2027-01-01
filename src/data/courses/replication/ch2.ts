/**
 * Course: Replication & Consistency (bespoke build, systems track).
 * Chapter 2 - Lag & Stale Reads: the promise a user is owed after a write,
 * and the positions, drift and traps you watch to keep copies honest.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const SESSION_PY = `# session.py - read-your-writes without pinning every read
import time

WRITES = {}                       # user -> (monotonic time, LSN)
STICKY_WINDOW = 2.0               # seconds to distrust replicas for

def after_write(user, lsn):
    WRITES[user] = (time.monotonic(), lsn)

def route(user):
    last = WRITES.get(user)
    if last and time.monotonic() - last[0] < STICKY_WINDOW:
        return "primary"          # fix 1: sticky window after a write
    return "any replica"

def read(user, lsn_needed, replica_lsn):
    # fix 2: wait until this replica has replayed past the write's LSN
    if replica_lsn >= lsn_needed:
        return replica_read(user)
    time.sleep(0.01)              # bounded catch-up wait, then fall back
    return primary_read(user)
`;

const LAG_MON = `# lag_mon.py - alert on replay lag, not on "is the process up"
import time

WARN_BYTES = 16 * 1024 * 1024        # 16MB behind: still fine
PAGE_SECS = 30                       # replay stalled 30s: page

def lag(primary_lsn, replica_lsn):
    return primary_lsn - replica_lsn

def check(name, sent, flushed, replayed, stalled_for):
    behind = lag(sent, replayed)      # replay lag, not send lag
    if stalled_for > PAGE_SECS:
        return f"{name}: replay stalled {stalled_for:.0f}s - PAGE"
    if behind > WARN_BYTES:
        return f"{name}: {behind} bytes behind - warn"
    return f"{name}: healthy ({behind} bytes)"

# two traps this check avoids:
# - replay_lag goes NULL when the sender is idle: NULL is not zero
# - a dead replication slot keeps WAL forever: the disk fills
`;

/* ── s-rp-3: Read-your-writes ──────────────────────────────────────────── */

const r3u = node('user', 'u', 28, 190, 'user 42');
const r3router = node('diamond', 'router', 185, 170, 'reads?', { w: 120, h: 95, sublabel: 'load balancer' });
const r3pri = node('db', 'pri', 430, 40, 'primary', { w: 150, sublabel: 'all writes', badge: 'LSN 8400' });
const r3rep = node('db', 'rep', 430, 290, 'replica', { w: 150, sublabel: 'hot standby', badge: 'LSN 8310' });
const r3repFresh = node('db', 'rep', 430, 290, 'replica', { w: 150, sublabel: 'caught up', badge: 'LSN 8400' });
const r3res = node('doc', 'res', 620, 165, 'name: old', { w: 120 });
const r3resNew = node('doc', 'res', 620, 165, 'name: new', { w: 120 });
const r3eUR = edge('e-ur', 'u', 'router');
const r3eRP = edge('e-rp', 'router', 'pri', { label: 'writes', curve: -0.2 });
const r3eRR = edge('e-rr', 'router', 'rep', { label: 'reads', dashed: true });
const r3ePR = edge('e-pr', 'pri', 'rep', { label: 'WAL' });

const rywLesson: Lesson = {
  id: 's-rp-3',
  title: 'Read-your-writes',
  minutes: 6,
  summary:
    'Read-your-writes is a per-user promise you honor with a sticky window after writes or by waiting for the write\'s LSN before trusting a replica.',
  code: [{ file: 'session.py', lang: 'python', source: SESSION_PY }],
  sources: [
    { title: 'PostgreSQL: High Availability, Load Balancing, and Replication', url: 'https://www.postgresql.org/docs/current/high-availability.html' },
    { title: 'Jepsen: consistency models', url: 'https://jepsen.io/consistency' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Consistency', cost: 'Stale reads' },
  steps: [
    {
      id: 'rp3-1',
      beat: 'problem',
      label: 'Saved, then not there',
      description:
        'The user edits their display name, the write commits on the primary, and the profile page is about to reload - from a replica.',
      metrics: { context: 'RYW', cost: 'stale: 0' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3eUR, r3eRP,
          token('t-w', 'name', { on: 'e-rp', t: 0.6 }, { state: 'accent' }),
          note('n1', 60, 352, 'The edit commits on the primary and returns success.', { w: 235, title: 'The write' }),
        ),
        { u: 'active', 'e-rp': 'active' },
      ),
      codeRef: { file: 'session.py', highlightLines: [7, 8] },
    },
    {
      id: 'rp3-2',
      beat: 'problem',
      label: 'The old name returns',
      description:
        'The reload is a read, and reads go to replicas. The replica is still at position 8310: the page shows the old name.',
      metrics: { context: 'RYW', cost: 'stale: 1' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3rep, r3res, r3eUR, r3eRR,
          token('t-r', 'reload', { on: 'e-rr', t: 0.6 }, { state: 'accent' }),
          note('n2', 240, 352, 'The reload reads a replica still at position 8310: the old name.', { w: 250, state: 'error', title: 'Stale read' }),
        ),
        { rep: 'active', 'e-rr': 'active', res: 'error' },
      ),
      codeRef: { file: 'session.py', highlightLines: [10, 14] },
    },
    {
      id: 'rp3-3',
      beat: 'technique',
      label: 'Writes never scale out',
      description:
        'Every write goes to the primary, whatever the topology. The lag between primary and replicas is the price of serving reads from copies.',
      metrics: { context: 'RYW', cost: 'stale: 1' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3eUR, r3eRP,
          token('t-w', 'name', { at: 'pri' }, { state: 'accent' }),
          note('n3', 240, 352, 'Every write goes to the primary, whatever the topology.', { w: 240, title: 'Rule 1' }),
        ),
        { pri: 'accent', 'e-rp': 'accent' },
      ),
      codeRef: { file: 'session.py', highlightLines: [1] },
    },
    {
      id: 'rp3-4',
      beat: 'technique',
      label: 'Replicas absorb the reads',
      description:
        'Hot standby replicas take the read traffic so the primary can keep writing. Routing reads anywhere is the whole win - and the whole risk.',
      metrics: { context: 'RYW', cost: 'stale: 1' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3rep, r3eUR, r3eRP, r3eRR,
          note('n4', 240, 352, 'hot_standby replicas take reads so the primary can write.', { w: 245, title: 'Rule 2' }),
        ),
        { rep: 'accent', 'e-rr': 'accent' },
      ),
      codeRef: { file: 'session.py', highlightLines: [14] },
    },
    {
      id: 'rp3-5',
      beat: 'technique',
      label: 'The gap is measurable',
      description:
        'The write landed at LSN 8400; the replica has replayed 8310. Between those numbers sits the user\'s own edit, not yet visible.',
      metrics: { context: 'RYW', cost: 'gap: 90 LSN' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3rep, r3eUR, r3eRP, r3eRR, r3ePR,
          token('t-wal', 'wal', { on: 'e-pr', t: 0.3 }, { state: 'accent' }),
          note('n5', 240, 352, 'Between 8310 and 8400 sits the user\'s own edit, not yet visible.', { w: 250, title: 'The gap' }),
        ),
        { 'e-pr': 'active' },
      ),
      codeRef: { file: 'session.py', highlightLines: [16, 18] },
    },
    {
      id: 'rp3-6',
      beat: 'technique',
      label: 'Fix 1: a sticky window',
      description:
        'After a write, this user\'s reads route to the primary for a couple of seconds. Cheap, per-user, and wrong only at the edges.',
      metrics: { context: 'sticky', cost: 'stale: 0' },
      scene: badge(
        withStates(
          scene(
            r3u, r3router, r3pri, r3eUR, r3eRP,
            token('t-r2', 'read', { on: 'e-rp', t: 0.5 }, { state: 'accent' }),
            note('n6', 240, 352, 'After a write, this user\'s reads route to the primary for two seconds.', { w: 250, title: 'Sticky' }),
          ),
          { u: 'accent', router: 'accent', 'e-rp': 'active' },
        ),
        'u', 'sticky: on',
      ),
      codeRef: { file: 'session.py', highlightLines: [12, 13] },
    },
    {
      id: 'rp3-7',
      beat: 'technique',
      label: 'Fix 2: wait for the LSN',
      description:
        'The write returns its log position; the read waits until the chosen replica has replayed past it, then serves from the replica.',
      metrics: { context: 'LSN wait', cost: 'stale: 0' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3repFresh, r3eUR, r3eRP, r3eRR, r3ePR,
          token('t-wal', 'wal', { on: 'e-pr', t: 0.75 }, { state: 'accent' }),
          note('n7', 240, 352, 'The read waits until the replica has replayed past the write\'s LSN.', { w: 250, title: 'LSN wait' }),
        ),
        { rep: 'accent', 'e-pr': 'active' },
      ),
      codeRef: { file: 'session.py', highlightLines: [17, 19] },
    },
    {
      id: 'rp3-8',
      beat: 'technique',
      label: 'The read returns fresh',
      description:
        'The replica is past 8400, so the reload shows the new name. Both fixes kept reads scalable while honoring this one promise.',
      metrics: { context: 'RYW', cost: 'stale: 0' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3repFresh, r3resNew, r3eUR, r3eRR,
          token('t-r3', 'reload', { on: 'e-rr', t: 0.8 }, { state: 'success' }),
          note('n8', 240, 352, 'Both fixes kept reads scalable and the promise intact.', { w: 235, title: 'Kept' }),
        ),
        { res: 'success', rep: 'success' },
      ),
      codeRef: { file: 'session.py', highlightLines: [19] },
    },
    {
      id: 'rp3-9',
      beat: 'insight',
      label: 'Per user, not per world',
      description:
        'Read-your-writes covers this user\'s writes. Other people\'s edits may still lag seconds behind - that is a different, weaker guarantee.',
      metrics: { context: 'RYW', cost: 'stale: 0' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3repFresh, r3resNew, r3eUR, r3eRP, r3eRR,
          note('n9', 240, 352, 'Other users\' writes may still lag seconds behind: a different, weaker promise.', { w: 255, title: 'Scope' }),
        ),
        { u: 'accent' },
      ),
      codeRef: { file: 'session.py', highlightLines: [4, 5] },
    },
    {
      id: 'rp3-10',
      beat: 'case',
      label: 'Sticky has seams',
      description:
        'A second device, a new load balancer, or a lost session drops the sticky state - and the stale read returns exactly when the user least expects it.',
      metrics: { context: 'sticky', cost: 'seam: 1' },
      scene: badge(
        withStates(
          scene(
            r3u, r3router, r3pri, r3rep, r3res, r3eUR, r3eRR,
            token('t-r4', 'device 2', { on: 'e-rr', t: 0.5 }, { state: 'error' }),
            note('n10', 240, 352, 'A new device loses the sticky state and the stale read returns.', { w: 245, state: 'error', title: 'The seam' }),
          ),
          { 'e-rr': 'error', res: 'error' },
        ),
        'u', 'device 2',
      ),
      codeRef: { file: 'session.py', highlightLines: [12, 14] },
    },
    {
      id: 'rp3-11',
      beat: 'case',
      label: 'The burst lands on the primary',
      description:
        'Every write drags a few seconds of reads back to the primary. Busy users recreate the write hotspot the replicas were built to remove.',
      metrics: { context: 'sticky', cost: 'primary load' },
      scene: badge(
        withStates(
          scene(
            r3u, r3router, r3pri, r3eUR, r3eRP,
            token('t-r5', 'read', { on: 'e-rp', t: 0.3 }, { state: 'accent' }),
            token('t-r6', 'read', { on: 'e-rp', t: 0.7 }, { state: 'accent' }),
            note('n11', 240, 352, 'Every write drags seconds of reads back to the primary.', { w: 235, state: 'error', title: 'The bill' }),
          ),
          { pri: 'active', 'e-rp': 'active' },
        ),
        'pri', 'reads: burst',
      ),
      codeRef: { file: 'session.py', highlightLines: [13, 20] },
    },
    {
      id: 'rp3-12',
      beat: 'recap',
      label: 'Honor the promise cheaply',
      description:
        'Route reads freely, but after a write either pin the session or wait for the LSN. The promise is small; the mechanisms are local.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          r3u, r3router, r3pri, r3repFresh, r3resNew, r3eUR, r3eRP, r3eRR,
          note('rec1', 60, 340, '1 · Sticky window after writes', { w: 220, title: 'Recall' }),
          note('rec2', 330, 352, '2 · Or wait for the write\'s LSN', { w: 225, title: 'Recall' }),
        ),
        { u: 'success', router: 'success', pri: 'success', rep: 'success', res: 'success' },
      ),
      codeRef: { file: 'session.py', highlightLines: [12, 17] },
    },
  ],
};

/* ── s-rp-4: Monitoring lag ────────────────────────────────────────────── */

const r4pri = node('db', 'pri', 110, 170, 'primary', { w: 150, sublabel: 'sender', badge: 'LSN 8400' });
const r4priHot = node('db', 'pri', 110, 170, 'primary', { w: 150, sublabel: 'batch landing', badge: 'LSN 12400' });
const r4priFull = node('db', 'pri', 110, 170, 'primary', { w: 150, sublabel: 'disk filling', badge: 'disk 96%' });
const r4r1 = node('db', 'r1', 400, 45, 'replica a', { w: 145, badge: '8395' });
const r4r2 = node('db', 'r2', 400, 295, 'replica b', { w: 145, badge: '8310' });
const r4mon = node('rect', 'mon', 630, 160, 'lag watch', { w: 115, h: 70, sublabel: 'alerts' });
const r4e1 = edge('e1', 'pri', 'r1', { label: 'WAL' });
const r4e2 = edge('e2', 'pri', 'r2', { label: 'WAL' });
const r4em1 = edge('em1', 'r1', 'mon', { label: 'stats', dashed: true });
const r4em2 = edge('em2', 'r2', 'mon', { label: 'stats', dashed: true });

const lagLesson: Lesson = {
  id: 's-rp-4',
  title: 'Monitoring lag',
  minutes: 5,
  summary:
    'Replication health is the distance between two log positions, so alert on replay lag in seconds and watch the traps: NULLs, stalls, and dead slots.',
  code: [{ file: 'lag_mon.py', lang: 'python', source: LAG_MON }],
  sources: [
    { title: 'PostgreSQL: High Availability, Load Balancing, and Replication', url: 'https://www.postgresql.org/docs/current/high-availability.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'LSN lag', cost: 'Alerts' },
  steps: [
    {
      id: 'rp4-1',
      beat: 'problem',
      label: 'Green dashboard, old answers',
      description:
        'Every process is up and every health check passes, yet the mobile app shows data from forty seconds ago. Health checks watch processes; users feel the gap.',
      metrics: { context: 'LSN lag', cost: 'stale 40s' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          note('n1', 60, 352, 'Health checks watch processes; users feel the gap between copies.', { w: 260, title: 'The gap' }),
        ),
        { mon: 'accent', pri: 'success', r1: 'success', r2: 'success' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [4, 5] },
    },
    {
      id: 'rp4-2',
      beat: 'technique',
      label: 'Every byte has an address',
      description:
        'The write-ahead log is a sequence of bytes; a log sequence number names a position in it. Replication is just two positions moving.',
      metrics: { context: 'LSN', cost: 'stale 40s' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          token('t-w', 'wal', { at: 'pri' }, { state: 'accent' }),
          note('n2', 240, 120, 'An LSN names a byte position in the write-ahead log.', { w: 235, title: 'LSN' }),
        ),
        { pri: 'accent' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [7, 8] },
    },
    {
      id: 'rp4-3',
      beat: 'technique',
      label: 'Three positions per replica',
      description:
        'The primary tracks what it sent; the replica reports what it flushed and what it replayed. The badge on each replica is its replay position.',
      metrics: { context: 'LSN', cost: 'stale 40s' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          token('t-w', 'wal', { on: 'e1', t: 0.5 }, { state: 'accent' }),
          note('n3', 240, 352, 'The replica reports what it flushed and what it replayed.', { w: 240, title: 'Positions' }),
        ),
        { r1: 'active', 'e1': 'active' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [10, 11] },
    },
    {
      id: 'rp4-4',
      beat: 'technique',
      label: 'Lag is a subtraction',
      description:
        '8400 minus 8395: replica a is five positions behind - nothing. 8400 minus 8310: replica b is ninety behind - that is the user complaint.',
      metrics: { context: 'LSN', cost: 'b: 90 behind' },
      scene: badge(
        badge(
          withStates(
            scene(
              r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
              token('t-w', 'wal', { on: 'e1', t: 0.9 }, { state: 'success' }),
              token('t-w2', 'wal', { on: 'e2', t: 0.4 }, { state: 'accent' }),
              note('n4', 60, 352, '8400 minus 8310: replica b is ninety positions behind.', { w: 245, title: 'Subtract' }),
            ),
            { r2: 'active', 'e2': 'active' },
          ),
          'r1', '8395',
        ),
        'r2', '90 behind',
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [11] },
    },
    {
      id: 'rp4-5',
      beat: 'technique',
      label: 'Bytes lie; seconds decide',
      description:
        'Ninety positions during a quiet hour mean nothing; ninety megabytes behind during the morning batch means users are reading yesterday. Convert to seconds before you alert.',
      metrics: { context: 'staleness', cost: 'seconds' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          note('n5', 240, 352, 'Ninety positions in a quiet hour: nothing. In the morning batch: an outage. Alert in seconds.', { w: 250, title: 'Convert' }),
        ),
        { mon: 'accent' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [4, 5] },
    },
    {
      id: 'rp4-6',
      beat: 'case',
      label: 'The batch job lands',
      description:
        'A bulk import pushes the primary to position 12400 in one minute. Replica b stalls at 8310: four thousand positions, forty megabytes, an alert.',
      metrics: { context: 'LSN', cost: 'alert: warn' },
      scene: withStates(
        scene(
          r4priHot, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          token('t-big', '40 MB', { on: 'e2', t: 0.5 }, { state: 'accent' }),
          token('t-alert', 'warn', { on: 'em2', t: 0.6 }, { state: 'error' }),
          note('n6', 240, 352, 'A bulk import jumps the primary to 12400; replica b stalls at 8310.', { w: 250, state: 'error', title: 'Bulk write' }),
        ),
        { pri: 'accent', r2: 'active', 'e2': 'active', em2: 'error' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [14, 15] },
    },
    {
      id: 'rp4-7',
      beat: 'case',
      label: 'Replay stalls on a long query',
      description:
        'One analyst query conflicts with recovery: the replica pauses replay until the query finishes or the delay budget expires. Lag climbs while every process stays green.',
      metrics: { context: 'LSN', cost: 'stalled' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          token('t-q', 'query', { at: 'r2' }, { state: 'active' }),
          note('n7', 60, 352, 'One long query blocks recovery: lag climbs while everything stays green.', { w: 250, state: 'error', title: 'Stalled' }),
        ),
        { r2: 'error', em2: 'active' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [12, 13] },
    },
    {
      id: 'rp4-8',
      beat: 'case',
      label: 'The dead slot ate the disk',
      description:
        'Replica b was decommissioned but its slot stayed: the primary keeps every WAL byte forever, and the disk fills. The safest database becomes the outage.',
      metrics: { context: 'LSN', cost: 'disk 96%' },
      scene: withStates(
        scene(
          r4priFull, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          token('t-disk', 'keep', { at: 'pri' }, { state: 'error' }),
          note('n8', 240, 352, 'The slot for a dead replica keeps WAL forever; the disk fills.', { w: 250, state: 'error', title: 'Slot trap' }),
        ),
        { pri: 'error', r2: 'dim', e2: 'dim', em2: 'dim' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [20] },
    },
    {
      id: 'rp4-9',
      beat: 'insight',
      label: 'Staleness is an SLO',
      description:
        'Lag monitoring turns replication into a promise you can alert on: reads are never more than thirty seconds old. Up or down was never the question.',
      metrics: { context: 'SLO', cost: 'stale < 30s' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          note('n9', 240, 352, 'Promise "reads are never more than thirty seconds old" - then alert on it.', { w: 250, state: 'accent', title: 'The SLO' }),
        ),
        { mon: 'success', em1: 'success', em2: 'success' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [16] },
    },
    {
      id: 'rp4-10',
      beat: 'case',
      label: 'NULL is not zero',
      description:
        'When the sender is idle, replay_lag reads NULL - and a naive monitor graphs it as healthy forever. Alert on missing samples, not just on big numbers.',
      metrics: { context: 'LSN', cost: 'false healthy' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          note('n10', 240, 352, 'replay_lag reads NULL when the sender is idle; a naive monitor graphs "healthy forever".', { w: 260, state: 'error', title: 'NULL trap' }),
        ),
        { r1: 'dim', em1: 'dim', mon: 'error' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [19] },
    },
    {
      id: 'rp4-11',
      beat: 'recap',
      label: 'Watch the gap',
      description:
        'Track replay position per replica, alert in seconds, and remember the traps: NULL when idle, slots that never let go, queries that stall recovery.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          r4pri, r4r1, r4r2, r4mon, r4e1, r4e2, r4em1, r4em2,
          note('rec1', 60, 352, '1 · Alert on replay lag in seconds', { w: 235, title: 'Recall' }),
          note('rec2', 350, 352, '2 · Watch NULLs and dead slots', { w: 235, title: 'Recall' }),
        ),
        { pri: 'success', r1: 'success', r2: 'success', mon: 'success' },
      ),
      codeRef: { file: 'lag_mon.py', highlightLines: [18, 19] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-lag',
  title: 'Lag & Stale Reads',
  blurb: 'Copies drift. What a user is owed after a write, and how to watch the gap.',
  lessons: [rywLesson, lagLesson],
};
