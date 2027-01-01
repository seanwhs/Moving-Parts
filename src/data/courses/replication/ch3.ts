/**
 * Course: Replication & Consistency (bespoke build, systems track).
 * Chapter 3 - Consensus: who is allowed to decide. Leaderless quorum
 * arithmetic, majority elections, terms, and the fence that makes two
 * leaders harmless.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const QUORUM_PY = `# quorum.py - the arithmetic that keeps reads ahead of writes
N, W, R = 3, 2, 2                 # copies, write quorum, read quorum

def overlap_ok():
    return W + R > N              # every read set meets every write set

def write(key, value, version):
    acked = 0
    for node in replicas(key):
        if store(node, key, value, version):
            acked += 1
        if acked >= W:
            return "acked"        # W copies confirmed; stop early
    raise quorum_failed()         # fewer than W alive: refuse the write

def read(key):
    replies = [fetch(node, key) for node in sample(key, R)]
    newest = max(replies, key=lambda reply: reply.version)
    for stale in (r for r in replies if r.version < newest.version):
        repair(stale.node, newest)     # read repair: fix it on the way out
    return newest.value
`;

const ELECTION_PY = `# election.py - majority votes, term numbers, and the fence

def majority(n):
    return n // 2 + 1          # 3 nodes -> 2 votes, 5 nodes -> 3

TOTAL = 3
current_term = 8

def election(votes_for_me, my_term):
    if votes_for_me >= majority(TOTAL) and my_term > current_term:
        current_term = my_term      # won: this leader owns term 9
        return f"leader for term {my_term}"
    return "stay follower"

class FencedStore:
    """Refuses writes that carry an outdated term - the fence."""
    def __init__(self):
        self.term = current_term
    def accept(self, term, op):
        if term < self.term:
            return f"refused '{op}': term {term} is behind"
        self.term = term
        return f"applied '{op}' (term {term})"
`;

/* ── s-rp-5: Quorums ───────────────────────────────────────────────────── */

const q5u = node('user', 'u', 28, 190, 'client');
const q5coord = node('diamond', 'coord', 180, 175, 'coordinator', { w: 120, h: 95, sublabel: 'collects votes' });
const q5n1 = node('circle', 'n1', 420, 30, 'n1', { w: 105, h: 85 });
const q5n2 = node('circle', 'n2', 420, 180, 'n2', { w: 105, h: 85 });
const q5n3 = node('circle', 'n3', 420, 330, 'n3', { w: 105, h: 85 });
const q5eUC = edge('e-uc', 'u', 'coord');
const q5e1 = edge('e1', 'coord', 'n1');
const q5e2 = edge('e2', 'coord', 'n2');
const q5e3 = edge('e3', 'coord', 'n3');

const quorumLesson: Lesson = {
  id: 's-rp-5',
  title: 'Quorums',
  minutes: 6,
  summary:
    'With no leader, W + R > N is the entire correctness argument: overlapping read and write sets guarantee the newest version, and read repair cleans up.',
  code: [{ file: 'quorum.py', lang: 'python', source: QUORUM_PY }],
  sources: [
    { title: 'Jepsen: consistency models', url: 'https://jepsen.io/consistency' },
    { title: 'PostgreSQL: High Availability, Load Balancing, and Replication', url: 'https://www.postgresql.org/docs/current/high-availability.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'N/W/R', cost: 'Conflicts' },
  steps: [
    {
      id: 'rp5-1',
      beat: 'problem',
      label: 'No leader to ask',
      description:
        'Some stores skip the primary entirely: every replica can accept a write. Flexibility up, and now nobody is obviously in charge of the answer.',
      metrics: { context: 'N3 W? R?', cost: 'conflicts: 0' },
      scene: withStates(
        scene(
          q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
          note('qn1', 60, 352, 'Every replica can accept a write; nobody is obviously in charge.', { w: 250, title: 'Leaderless' }),
        ),
        { coord: 'accent', n1: 'accent', n2: 'accent', n3: 'accent' },
      ),
      codeRef: { file: 'quorum.py', highlightLines: [2] },
    },
    {
      id: 'rp5-2',
      beat: 'technique',
      label: 'N copies of every value',
      description:
        'Each of the three copies holds a version number with the value. Today they agree: version 6 everywhere.',
      metrics: { context: 'N=3', cost: 'conflicts: 0' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
                note('qn2', 150, 352, 'Version numbers ride with every value: today all three hold v6.', { w: 250, title: 'Versions' }),
              ),
              {},
            ),
            'n1', 'v6',
          ),
          'n2', 'v6',
        ),
        'n3', 'v6',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [2] },
    },
    {
      id: 'rp5-3',
      beat: 'technique',
      label: 'The write acks at W=2',
      description:
        'The coordinator sends the write to all three but stops waiting at two acknowledgments: W=2. Two copies now hold version 7.',
      metrics: { context: 'W=2', cost: 'conflicts: 0' },
      scene: withStates(
        scene(
          q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
          token('t-w1', 'v7', { on: 'e1', t: 0.5 }, { state: 'accent' }),
          token('t-w2', 'v7', { on: 'e2', t: 0.5 }, { state: 'accent' }),
          note('qn3', 150, 352, 'Stop waiting at two acknowledgments: W=2 of N=3.', { w: 240, title: 'W=2' }),
        ),
        { coord: 'active', n1: 'active', n2: 'active', n3: 'dim', e1: 'active', e2: 'active' },
      ),
      codeRef: { file: 'quorum.py', highlightLines: [12, 13] },
    },
    {
      id: 'rp5-4',
      beat: 'technique',
      label: 'Versions, not truth',
      description:
        'n3 never heard the write; it still holds v6. There is no leader to fix it - just a copy that is behind, carrying its own version.',
      metrics: { context: 'W=2', cost: '1 behind' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
                token('t-w2', 'v7', { at: 'n2' }, { state: 'success' }),
                note('n4', 150, 352, 'n3 never heard the write; it still holds v6, honestly versioned.', { w: 250, title: 'Behind' }),
              ),
              { n1: 'success', n2: 'success', n3: 'accent' },
            ),
            'n1', 'v7',
          ),
          'n2', 'v7',
        ),
        'n3', 'v6',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [10, 12] },
    },
    {
      id: 'rp5-5',
      beat: 'technique',
      label: 'A read asks R=2',
      description:
        'The read also refuses to trust one copy: it queries R=2 and takes the highest version. Sampling one copy is how stale answers sneak in.',
      metrics: { context: 'R=2', cost: '1 behind' },
      scene: withStates(
        scene(
          q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
          token('t-r1', 'read', { on: 'e1', t: 0.6 }, { state: 'accent' }),
          token('t-r3', 'read', { on: 'e3', t: 0.6 }, { state: 'accent' }),
          note('n5', 150, 352, 'The read also refuses to trust one copy: R=2 responses, highest version wins.', { w: 260, title: 'R=2' }),
        ),
        { n1: 'active', n3: 'active', n2: 'dim', e1: 'active', e3: 'active' },
      ),
      codeRef: { file: 'quorum.py', highlightLines: [17, 18] },
    },
    {
      id: 'rp5-6',
      beat: 'technique',
      label: 'The overlap is the guarantee',
      description:
        'Write set {n1, n2}, read set {n1, n3}: they share n1. With W + R > N, every read set must meet every write set - the newest version is always found.',
      metrics: { context: 'W+R>N', cost: 'conflicts: 0' },
      scene: badge(
        withStates(
          scene(
            q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
            note('n6', 150, 352, 'Write set {n1,n2} meets read set {n1,n3}: W + R > N forces an intersection.', { w: 260, title: 'Overlap' }),
          ),
          { n1: 'success', n3: 'accent', n2: 'dim' },
        ),
        'n1', 'v7 · W',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [4, 5] },
    },
    {
      id: 'rp5-7',
      beat: 'technique',
      label: 'Read repair on the way out',
      description:
        'The read found v7 on n1 and v6 on n3, so it hands v7 to n3 before answering. Reads heal the lag they discover.',
      metrics: { context: 'R=2', cost: 'repaired: 1' },
      scene: badge(
        withStates(
          scene(
            q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
            token('t-fix', 'v7', { at: 'n3' }, { state: 'success' }),
            token('t-r1', 'read', { at: 'n1' }, { state: 'success' }),
            note('n7', 150, 352, 'The read found v7 and v6, handed v7 to n3, then answered: reads heal lag.', { w: 260, title: 'Repair' }),
          ),
          { n1: 'success', n3: 'success' },
        ),
        'n3', 'v7',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [19, 20] },
    },
    {
      id: 'rp5-8',
      beat: 'insight',
      label: 'Arithmetic instead of a leader',
      description:
        'No election, no lease, no single point: the guarantee is two small numbers whose sum beats N. That is why quorum systems survive partitions at all.',
      metrics: { context: 'W+R>N', cost: 'conflicts: 0' },
      scene: withStates(
        scene(
          q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
          note('n8', 150, 352, 'No election, no lease: two small numbers whose sum beats N.', { w: 240, title: 'The trick' }),
        ),
        { coord: 'accent', n1: 'success', n2: 'success', n3: 'success' },
      ),
      codeRef: { file: 'quorum.py', highlightLines: [4, 5] },
    },
    {
      id: 'rp5-9',
      beat: 'case',
      label: 'W=1, R=1: no overlap',
      description:
        'Fast, but 1 + 1 is not greater than 3: the read can sample exactly the copy the write missed. Stale answers return, and no alarm fires.',
      metrics: { context: 'W1 R1', cost: 'stale again' },
      scene: badge(
        withStates(
          scene(
            q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
            token('t-r', 'read', { on: 'e3', t: 0.6 }, { state: 'error' }),
            note('n9', 150, 352, '1 + 1 is not greater than 3: the read samples exactly the copy the write missed.', { w: 260, state: 'error', title: 'Broken' }),
          ),
          { n3: 'error', e3: 'error', n1: 'dim' },
        ),
        'n1', 'v7',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [4, 5] },
    },
    {
      id: 'rp5-10',
      beat: 'case',
      label: 'Two of three down: writes stop',
      description:
        'A write needs W=2 live copies; with one survivor there is no quorum, so the store refuses writes rather than risk divergence. Availability is the price of the overlap.',
      metrics: { context: 'W=2', cost: 'unavailable' },
      scene: withStates(
        scene(
          q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
          token('t-w', 'v8', { on: 'e1', t: 0.5 }, { state: 'error' }),
          note('n10', 150, 352, 'A write needs W=2 live copies; the store refuses rather than risk divergence.', { w: 255, state: 'error', title: 'Refused' }),
        ),
        { n2: 'error', n3: 'error', e1: 'error' },
      ),
      codeRef: { file: 'quorum.py', highlightLines: [14] },
    },
    {
      id: 'rp5-11',
      beat: 'case',
      label: 'Two writers, both quorums',
      description:
        'Two coordinators can each collect W=2 for different values at the same time. The quorum guarantees detection via versions, not peace: someone must merge or lose.',
      metrics: { context: 'W=2', cost: 'conflict: 1' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
                token('t-c1', 'v7', { at: 'n1' }, { state: 'success' }),
                token('t-c2', 'v8', { at: 'n2' }, { state: 'error' }),
                note('n11', 150, 352, 'Two coordinators each collected W=2: versions detect it; merging is your job.', { w: 260, state: 'error', title: 'Conflict' }),
              ),
              { n1: 'success', n2: 'error', n3: 'accent' },
            ),
            'n1', 'v7',
          ),
          'n2', 'v8',
        ),
        'n3', 'v8',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [18] },
    },
    {
      id: 'rp5-12',
      beat: 'recap',
      label: 'Three numbers to remember',
      description:
        'N copies, W to write, R to read - and W + R > N is the whole contract. Tune the trio per table: money wants overlap, clicks can slide.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                q5u, q5coord, q5n1, q5n2, q5n3, q5eUC, q5e1, q5e2, q5e3,
                note('r1', 40, 290, '1 · W + R > N is the contract', { w: 200, title: 'Recall' }),
                note('r2', 40, 350, '2 · Tune per table: money over clicks', { w: 230, title: 'Recall' }),
              ),
              { u: 'success', coord: 'success', n1: 'success', n2: 'success', n3: 'success' },
            ),
            'n1', 'v8',
          ),
          'n2', 'v8',
        ),
        'n3', 'v8',
      ),
      codeRef: { file: 'quorum.py', highlightLines: [2, 5] },
    },
  ],
};

/* ── s-rp-6: Leader election ───────────────────────────────────────────── */

const e6u = node('user', 'u', 28, 190, 'client');
const e6n1 = node('circle', 'n1', 190, 45, 'node 1', { w: 110, h: 85, sublabel: 'leader', badge: 'term 8' });
const e6n1Paused = node('circle', 'n1', 190, 45, 'node 1', { w: 110, h: 85, sublabel: 'paused' });
const e6n1Old = node('circle', 'n1', 190, 45, 'node 1', { w: 110, h: 85, sublabel: 'still term 8', badge: 'term 8' });
const e6n2 = node('circle', 'n2', 190, 180, 'node 2', { w: 110, h: 85 });
const e6n2Lead = node('circle', 'n2', 190, 180, 'node 2', { w: 110, h: 85, sublabel: 'leader', badge: 'term 9' });
const e6n3 = node('circle', 'n3', 190, 315, 'node 3', { w: 110, h: 85 });
const e6store = node('db', 'store', 480, 180, 'data store', { w: 150, sublabel: 'applies writes', badge: 'term 8' });
const e6store9 = node('db', 'store', 480, 180, 'data store', { w: 150, sublabel: 'applies writes', badge: 'term 9' });
const e6storeRefused = node('db', 'store', 480, 180, 'data store', { w: 150, sublabel: 'fenced', badge: 'refused' });
const e6e12 = edge('e12', 'n1', 'n2', { label: 'hb', dashed: true });
const e6e23 = edge('e23', 'n2', 'n3', { label: 'hb', dashed: true });
const e6e13 = edge('e13', 'n1', 'n3', { label: 'hb', dashed: true, curve: -0.35 });
const e6eV1 = edge('e-v1', 'n1', 'n2', { label: 'vote', dashed: true, curve: 0.2 });
const e6eV3 = edge('e-v3', 'n3', 'n2', { label: 'vote', dashed: true });
const e6eWN = edge('e-wn', 'n2', 'store', { label: 'writes' });
const e6eW1 = edge('e-w1', 'n1', 'store', { label: 'writes', dashed: true, curve: -0.25 });

const electionLesson: Lesson = {
  id: 's-rp-6',
  title: 'Leader election',
  minutes: 6,
  summary:
    'Majority votes pick one leader, terms order the leadership history, and a fenced store refuses writes from any leader whose term has passed.',
  code: [{ file: 'election.py', lang: 'python', source: ELECTION_PY }],
  sources: [
    { title: 'Jepsen: consistency models', url: 'https://jepsen.io/consistency' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Term', cost: 'Split brains' },
  steps: [
    {
      id: 'rp6-1',
      beat: 'problem',
      label: 'The primary stops answering',
      description:
        'Node 1 holds term 8 and the write path. Its heartbeats stop: the other two must decide who leads - and each can see a different world.',
      metrics: { context: 'term 8', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1Paused, e6n2, e6n3, e6store, e6e12, e6e23, e6e13,
          note('qn1', 560, 60, 'Heartbeats stopped: the other two must decide who leads.', { w: 180, title: 'Vacancy' }),
        ),
        { n1: 'error', e12: 'dim', e13: 'dim' },
      ),
      codeRef: { file: 'election.py', highlightLines: [3, 4] },
    },
    {
      id: 'rp6-2',
      beat: 'technique',
      label: 'Terms number the leadership',
      description:
        'Every leadership epoch gets a number, stamped on every decision. Two conflicting leaders can then be told apart by arithmetic alone.',
      metrics: { context: 'term 8', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1Paused, e6n2, e6n3, e6store, e6e12, e6e23, e6e13,
          note('qn2', 560, 60, 'Every leadership epoch carries a number stamped on its decisions.', { w: 185, title: 'Terms' }),
        ),
        { n1: 'dim' },
      ),
      codeRef: { file: 'election.py', highlightLines: [7, 10] },
    },
    {
      id: 'rp6-3',
      beat: 'technique',
      label: 'Followers vote for one candidate',
      description:
        'Node 2 asks for votes; the paused node 1 and node 3 both grant theirs. Votes carry the term they are for.',
      metrics: { context: 'term 9?', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1Paused, e6n2, e6n3, e6store, e6e12, e6e23, e6e13, e6eV1, e6eV3,
          token('t-v1', 'vote', { on: 'e-v1', t: 0.5 }, { state: 'accent' }),
          token('t-v3', 'vote', { on: 'e-v3', t: 0.5 }, { state: 'accent' }),
          note('qn3', 560, 60, 'One candidate: paused node 1 and node 3 both grant their votes.', { w: 190, title: 'Votes' }),
        ),
        { n2: 'accent', 'e-v1': 'active', 'e-v3': 'active' },
      ),
      codeRef: { file: 'election.py', highlightLines: [9, 10] },
    },
    {
      id: 'rp6-4',
      beat: 'technique',
      label: 'Majority grants the lease',
      description:
        'Two of three votes at term 9: node 2 wins. A majority is the point - two different nodes can never both collect one.',
      metrics: { context: 'term 9', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1Paused, e6n2Lead, e6n3, e6store, e6e12, e6e23, e6e13, e6eV1, e6eV3,
          token('t-v1', 'vote', { at: 'n2' }, { state: 'success' }),
          token('t-v3', 'vote', { at: 'n2' }, { state: 'success' }),
          note('n4', 560, 60, 'Two of three votes at term 9: two nodes can never both collect a majority.', { w: 190, title: 'Majority' }),
        ),
        { n2: 'success' },
      ),
      codeRef: { file: 'election.py', highlightLines: [10, 11] },
    },
    {
      id: 'rp6-5',
      beat: 'technique',
      label: 'The store trusts the new term',
      description:
        'Node 2 writes to the store carrying term 9; the store records it as its current term and applies the write.',
      metrics: { context: 'term 9', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1Paused, e6n2Lead, e6n3, e6store9, e6e12, e6e23, e6e13, e6eWN,
          token('t-w', 'term 9', { on: 'e-wn', t: 0.6 }, { state: 'accent' }),
          note('n5', 560, 60, 'Writes carry term 9; the store records it as its own.', { w: 185, title: 'Handover' }),
        ),
        { n1: 'dim', 'e-wn': 'active', store: 'active' },
      ),
      codeRef: { file: 'election.py', highlightLines: [22, 23] },
    },
    {
      id: 'rp6-6',
      beat: 'case',
      label: 'The old leader wakes up',
      description:
        'Node 1 finishes its pause still convinced it leads term 8. For a moment there are two leaders - and the store is the referee.',
      metrics: { context: 'term 8 vs 9', cost: 'split: 1' },
      scene: withStates(
        scene(
          e6u, e6n1Old, e6n2Lead, e6n3, e6store9, e6e12, e6e23, e6e13, e6eWN, e6eW1,
          token('t-old', 'term 8', { on: 'e-w1', t: 0.5 }, { state: 'error' }),
          note('n6', 560, 60, 'For a moment there are two leaders. The store is the referee.', { w: 185, state: 'error', title: 'Split brain' }),
        ),
        { n1: 'active', 'e-w1': 'error' },
      ),
      codeRef: { file: 'election.py', highlightLines: [19, 21] },
    },
    {
      id: 'rp6-7',
      beat: 'technique',
      label: 'The fence refuses the past',
      description:
        'The store compares terms: 8 is below its current 9, so the old leader\'s write is refused. The fencing token turns a race into arithmetic.',
      metrics: { context: 'term 9', cost: 'refused: 1' },
      scene: withStates(
        scene(
          e6u, e6n1Old, e6n2Lead, e6n3, e6storeRefused, e6e12, e6e23, e6e13, e6eWN, e6eW1,
          token('t-old', 'term 8', { at: 'store' }, { state: 'error' }),
          note('n7', 560, 60, '8 is below the store\'s 9: the write is refused by arithmetic.', { w: 190, title: 'Fence' }),
        ),
        { store: 'error', 'e-w1': 'error' },
      ),
      codeRef: { file: 'election.py', highlightLines: [20, 21] },
    },
    {
      id: 'rp6-8',
      beat: 'insight',
      label: 'Safety lives in the store',
      description:
        'Votes make one leader likely; the fence makes two leaders harmless. The durable media is where the guarantee is actually enforced.',
      metrics: { context: 'fencing', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1Old, e6n2Lead, e6n3, e6store9, e6e12, e6e23, e6e13, e6eWN,
          note('n8', 560, 60, 'Votes make one leader likely; the fence makes two leaders harmless.', { w: 190, state: 'accent', title: 'Where safety lives' }),
        ),
        { store: 'accent', n1: 'dim' },
      ),
      codeRef: { file: 'election.py', highlightLines: [15, 17] },
    },
    {
      id: 'rp6-9',
      beat: 'case',
      label: 'Timeouts set the pain dial',
      description:
        'A timeout barely above the heartbeat flaps elections on any hiccup; a huge timeout turns every leader death into a long outage. Both ends of the dial hurt.',
      metrics: { context: 'term 9', cost: 'timeout 1s' },
      scene: badge(
        withStates(
          scene(
            e6u, e6n1, e6n2Lead, e6n3, e6store9, e6e12, e6e23, e6e13,
            note('n9', 560, 60, 'Too eager flaps on hiccups; too lax turns failure into outage. Both ends hurt.', { w: 190, state: 'error', title: 'The dial' }),
          ),
          { n2: 'active' },
        ),
        'n2', 'timeout 1s',
      ),
      codeRef: { file: 'election.py', highlightLines: [3, 4] },
    },
    {
      id: 'rp6-10',
      beat: 'case',
      label: 'No majority, no progress',
      description:
        'Two of three nodes fail and the survivor holds one vote: nobody promotes, and the system stays down rather than split. That refusal is the feature.',
      metrics: { context: 'term 9', cost: 'unavailable' },
      scene: withStates(
        scene(
          e6u, e6n1Paused, e6n2, e6n3, e6store, e6e12, e6e23, e6e13,
          note('n10', 560, 60, 'One live node, one vote: nobody promotes, and the system stays down rather than split.', { w: 190, title: 'Fail-stop' }),
        ),
        { n1: 'error', n3: 'error', n2: 'dim' },
      ),
      codeRef: { file: 'election.py', highlightLines: [10, 13] },
    },
    {
      id: 'rp6-11',
      beat: 'recap',
      label: 'Votes, terms, fences',
      description:
        'Majority votes pick one leader; terms order the leadership; the store fences the losers. Consensus is three small mechanisms stacked on honesty about failure.',
      metrics: { context: 'pattern', cost: 'splits: 0' },
      scene: withStates(
        scene(
          e6u, e6n1, e6n2Lead, e6n3, e6store9, e6e12, e6e23, e6e13,
          note('r1', 560, 40, '1 · Majority picks one leader', { w: 180, title: 'Recall' }),
          note('r2', 560, 120, '2 · The fence refuses the past', { w: 180, title: 'Recall' }),
        ),
        { u: 'success', n1: 'success', n2: 'success', n3: 'success', store: 'success' },
      ),
      codeRef: { file: 'election.py', highlightLines: [10, 21] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-consensus',
  title: 'Consensus',
  blurb: 'Who is allowed to decide: counting copies, counting votes, and fencing the losers.',
  lessons: [quorumLesson, electionLesson],
};
