/**
 * Practice data for "Replication & Consistency": use cases, quiz, incident
 * drills, glossary, projects, current notes, two slider labs, three
 * in-browser exercises, and missions for the labs. Every answer is
 * verifiable from the lessons in this folder (ch1.ts, ch2.ts, ch3.ts).
 */
import type { Lab } from '../../labs';
import type { Exercise, Mission } from '../../exercises';

export const uses: string[] = [
  'E-commerce team: keep taking orders while the primary database reboots for maintenance',
  'Analytics crew: run heavy reports against a replica so checkout never waits on them',
  'Mobile backend: guarantee users see their own new post the instant they refresh',
  'SRE on-call: alert when a replica falls more than thirty seconds behind, before users notice',
  'Platform team: promote a standby to primary in a scheduled drill, without losing data',
  'Multi-region service: keep a warm copy on another continent for the day the region fails',
  'Billing job: never lose an acked payment even when the primary dies mid-write',
  'Game backend: spread reads across replicas while a player still sees their own inventory exactly',
  'DBA: size replication slots and watch disk so a dead replica cannot fill the primary',
  'Feature team: choose sync versus async replication per endpoint, with numbers to defend it',
  'Search indexer: follow the replication stream and keep the index within seconds of truth',
  'Compliance auditor: prove which writes were durable at failover and which were lost',
];

export const quiz: string[] = [
  'Streaming replication copies what from primary to replica?|The write-ahead log, byte by byte|Nightly table exports|Only rows marked hot',
  'With async replication, the client\'s ack arrives…|Before the replica has the write|Only after the replica has the write|Never, for writes',
  'After failing over from a lagging primary, the promoted replica…|Misses writes acked after its last replayed position|Has every write ever acked|Refuses all writes',
  'What does synchronous replication buy?|No acked write is lost at failover|Lower write latency|Fewer replication slots',
  'The price of synchronous replication is…|Replica round-trip latency on every commit|Higher CPU on the client|Losing the WAL',
  'Read-your-writes means…|This user sees their own writes immediately|Everyone sees all writes immediately|Replicas never lag',
  'A sticky window after a write routes this user\'s reads to…|The primary, for a short time|The nearest replica|A random copy forever',
  'Waiting for an LSN means the read…|Serves only from a replica that replayed past the write|Serves from any copy|Blocks all writes',
  'An LSN is…|A position in the write-ahead log|A node\'s IP address|A query identifier',
  'Replay lag is best alerted in…|Seconds of staleness|Process uptime|Number of tables',
  'A dead replication slot causes…|The primary to keep WAL until the disk fills|The replica to speed up|Nothing, slots are free',
  'A quorum write with W=2 on N=3 acks after…|Two copies confirm|All three confirm|One copy confirms',
  'Reads are guaranteed to see the newest write when…|W + R > N|W = 1 and R = 1|N = W + R - 2',
  'Read repair is…|Fixing a stale copy discovered during a read|Rewriting the whole store|A nightly vacuum',
  'A majority among 5 election nodes is…|3 votes|2 votes|5 votes',
  'A fencing token protects by…|Refusing writes carrying an older term than the store\'s|Encrypting the WAL|Restarting the old leader',
];

export const challenges: [string, string][] = [
  ['A failover drill "succeeded" but three orders vanished that clients saw as confirmed', 'Async replication with a lag window: measure the gap, move the payment path to synchronous replication, and keep clicks async'],
  ['Support tickets say "my edit disappeared" a few times a day', 'Read-your-writes is broken by the load balancer: add a sticky window after writes, or wait for the write\'s LSN before reading a replica'],
  ['The replica dashboards are green but the mobile app shows hour-old data', 'Alerts watch process health, not replay lag: alert on replay_lag seconds, and on NULL samples when the sender goes idle'],
  ['The primary\'s disk filled overnight and writes started failing', 'A decommissioned replica left its slot behind: drop dead slots, cap max_slot_wal_keep_size, and alert on retained WAL'],
  ['During a network partition both data center nodes accepted writes', 'No fencing: route all writes through the store that refuses stale terms, and require a majority before any node promotes'],
  ['Write latency doubled in the new region after enabling synchronous replication', 'The sync replica is an ocean away: pick a sync replica in-region for durability and keep the far region async for reads'],
];

export const glossary: [string, string][] = [
  ['Replica', 'A second database that applies the primary\'s WAL continuously and serves reads'],
  ['WAL', 'Write-ahead log: the append-only record of every change; replication ships it byte by byte'],
  ['LSN', 'Log sequence number: a byte position in the WAL, the unit of replication progress'],
  ['Hot standby', 'A replica that serves reads while it keeps replaying the WAL'],
  ['Synchronous replication', 'Commits wait for a replica to confirm before the client gets its ack'],
  ['Loss window', 'The lag during which acked writes exist only on the primary and die with it'],
  ['Failover', 'Promoting a replica to primary after the old one fails; costs downtime, and with async, data'],
  ['Replay lag', 'How far a replica\'s replayed position is behind the primary, in bytes or seconds'],
  ['Replication slot', 'A primary-side marker that keeps WAL until a replica has consumed it; dead ones fill disks'],
  ['Quorum', 'The rule that a write needs W confirmations and a read R responses, with W + R > N'],
  ['Read repair', 'Correcting a stale copy with the newer value discovered during a quorum read'],
  ['Fencing token', 'A term number the store checks, refusing writes from a leader that has lost its lease'],
];

export const project: string[] = [
  'Stand up a three-node streaming replication cluster you can break on purpose',
  'Configure one primary and two hot standbys with replication slots, and confirm pg_stat_replication shows both replaying',
  'Kill the primary during a write burst and record exactly which acked writes the promoted standby lost, first async, then sync',
  'Add a read-your-writes layer: sticky window plus LSN wait, verified by a test that reads immediately after every write',
  'Done when a partition drill shows which side refused to serve and why, and your lag alert fires in seconds before users notice',
];

export const builder: string[] = [
  'Measure your loss window: load the primary, fail it over, and diff the acked-write log against what the promoted replica holds',
  'Reproduce a replay stall: hold a long conflicting query on a standby and watch replay_lag climb while health checks stay green',
  'Drop a dead replication slot on purpose and chart how much WAL the primary retained before you noticed',
  'Break a quorum store: take nodes down until writes refuse, then bring them back and watch read repair converge the versions',
  'Done when you can predict, before each drill, how many acked writes each failure mode will lose',
];

export const stretch: string[] = [
  'Run a Jepsen-style nemesis against your cluster: partitions, clock skew, and process pauses during writes',
  'Prove the fence: pause the primary mid-write, promote the replica, resume the old one, and show the store refusing its term',
  'Instrument staleness as an SLO per endpoint and find the one user flow that silently violates read-your-writes today',
  'Compare W + R trade-offs on real hardware: measure write latency and stale-read rates for W=1/R=1 versus W=2/R=2',
  'Done when your runbook prices each consistency choice in milliseconds and lost writes, with your own measurements',
];

export const current: [string, string, string, string][] = [
  [
    'The replication contract is one documentation page',
    'PostgreSQL\'s high-availability page lays out streaming replication, slots, and the synchronous levels (remote_write versus remote_apply) in one place: the vocabulary you need before any failover design.',
    'PostgreSQL: High Availability, Load Balancing, and Replication',
    'https://www.postgresql.org/docs/current/high-availability.html',
  ],
  [
    'Consistency is a zoo; read-your-writes is one animal',
    'Jepsen\'s consistency page separates stale-replica reads from linearizability and shows why "eventually consistent" promises almost nothing about what a single user sees next. Name the guarantee per endpoint instead of buying the strongest one by default.',
    'Jepsen: consistency models',
    'https://jepsen.io/consistency',
  ],
  [
    'Slots are the sharpest tool in the drawer',
    'The same PostgreSQL page warns that slots keep WAL until every consumer has it - the mechanism that prevents lost replicas and causes full disks when one is forgotten. Monitor retained WAL, or the slot will invoice you.',
    'PostgreSQL: High Availability, Load Balancing, and Replication',
    'https://www.postgresql.org/docs/current/high-availability.html',
  ],
];

export const labs: Lab[] = [
  {
    title: 'Failover window',
    inputs: [
      ['Writes per second', 1, 1000, 200, 10],
      ['Replication lag (ms)', 0, 5000, 300, 50],
      ['Failure detection (s)', 1, 60, 10, 1],
    ],
    run: ([rate = 200, lag = 300, detect = 10]) => {
      const lost = Math.round((rate * lag) / 1000);
      const failed = Math.round(rate * detect);
      const downtime = +(detect + lag / 1000 + 5).toFixed(1);
      return {
        rows: [
          ['Writes lost on failover', lost],
          ['Writes failed during the gap', failed],
          ['Downtime window', downtime, 's'],
        ],
        note:
          lag === 0
            ? 'Synchronous replication: nothing acked can be lost - the cost moved into every commit\'s latency.'
            : lost > 100
              ? 'At this rate the lag window is a data-loss incident on every failover: shorten the lag or pay for synchronous commit.'
              : 'Lag sets the loss and detection sets the outage; they are different knobs and this is the difference.',
      };
    },
  },
  {
    title: 'Election timing',
    inputs: [
      ['Nodes', 3, 9, 5, 2],
      ['Heartbeat interval (ms)', 50, 1000, 200, 50],
      ['Election timeout (ms)', 100, 3000, 250, 50],
    ],
    run: ([n = 5, hb = 200, timeout = 250]) => {
      const votes = Math.floor(n / 2) + 1;
      const outage = Math.round(timeout + 2 * hb);
      // A follower falsely calls an election when jitter pushes a heartbeat
      // past the timeout; model jitter at up to 1.5x the interval.
      const late = Math.max(0, 1 - timeout / (1.5 * hb));
      const spurious = +((60000 / hb) * late).toFixed(1);
      return {
        rows: [
          ['Votes needed to win', votes],
          ['Outage per election', outage, 'ms'],
          ['Spurious elections per minute', spurious],
        ],
        note:
          spurious > 10
            ? 'Followers are timing out healthy leaders: push the timeout past about 1.5 heartbeats and the flapping stops.'
            : spurious === 0 && outage > 3000
              ? 'Calm elections, expensive failures: every real leader death now costs the full timeout. The dial has two bad ends.'
              : 'Between one and two heartbeat intervals: elections stay rare and outages stay short.',
      };
    },
  },
];

export const exercises: Exercise[] = [
  {
    task: 'Return the votes a candidate needs to win among n nodes (a majority).',
    starter: 'function quorumSize(n) {\n  // your code here\n}',
    solution: 'function quorumSize(n) {\n  return Math.floor(n / 2) + 1;\n}',
    tests: [
      ['quorumSize(3)', 2],
      ['quorumSize(5)', 3],
      ['quorumSize(4)', 3],
    ],
  },
  {
    task: 'Return how far the most-behind replica trails the primary, given the primary LSN and an array of replica LSNs.',
    starter: 'function worstLag(primary, replicas) {\n  // your code here\n}',
    solution: 'function worstLag(primary, replicas) {\n  return primary - Math.min(...replicas);\n}',
    tests: [
      ['worstLag(1200, [1190, 1150])', 50],
      ['worstLag(500, [500])', 0],
    ],
  },
  {
    task: 'Given quorum read replies [{node, version}], return the nodes holding a stale copy (version below the newest), sorted alphabetically.',
    starter: 'function staleNodes(replies) {\n  // your code here\n}',
    solution:
      'function staleNodes(replies) {\n' +
      '  const newest = Math.max(...replies.map((r) => r.version));\n' +
      '  return replies.filter((r) => r.version < newest).map((r) => r.node).sort();\n' +
      '}',
    tests: [
      ['staleNodes([{node:"b",version:6},{node:"a",version:7},{node:"c",version:6}])', ['b', 'c']],
      ['staleNodes([{node:"a",version:7}])', []],
    ],
  },
];

export const missions: Record<string, Mission[]> = {
  'Failover window': [
    ['Keep lost writes under 20 at 500 or more writes per second', (v, r) => v[0]! >= 500 && r[0]! < 20],
    ['Cut the downtime window to 10 seconds or less', (_, r) => r[2]! <= 10],
  ],
  'Election timing': [
    ['Drive spurious elections to zero', (_, r) => r[2] === 0],
    ['Zero spurious elections with outage under 1 s', (_, r) => r[2] === 0 && r[1]! < 1000],
  ],
};
