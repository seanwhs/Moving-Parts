/**
 * Practice data module for queues: use cases, quiz, incident drills,
 * glossary, projects, current notes — plus two slider labs (burst vs
 * drain, ack timing risk) and three in-browser katas on bounded offers,
 * backlogs and delivery outcomes.
 */
import type { Exercise, Mission } from '../../exercises';
import type { Lab } from '../../labs';

/* ── uses ──────────────────────────────────────────────────────────────── */

export const uses: string[] = [
  'Shops: enqueue receipts and invoices after checkout instead of inside it',
  'Media platforms: transcode uploads in a worker pool sized to the drain rate',
  'Billing: deliver webhooks with retries, dedupe keys and a dead-letter exit',
  'Email products: send campaigns through a bounded queue that sheds on overload',
  'Orders: decouple the checkout API from fulfillment, packing and notifications',
  'Search: index product changes asynchronously so saves never wait on the indexer',
  'On-call: watch queue depth and oldest-job age to catch a falling-behind consumer',
  'API teams: absorb launch-day bursts with a buffer instead of auto-scaling panic',
  'Data pipelines: stream events into Kafka where downstream workers consume at will',
  'Payments: make card charges idempotent with unique keys before the gateway call',
  'DevOps: cap broker queues with max-length so a stuck consumer cannot OOM the node',
  'Mobile backends: push notifications through a fan-out queue with per-user fairness',
];

/* ── quiz ──────────────────────────────────────────────────────────────── */

export const quiz: string[] = [
  'Why does a sync call chain break at scale?|Every request waits on the slowest inline dependency, holding threads|DNS stops resolving|Disks get slower',
  'What does a queue do to a burst?|Converts it into backlog that workers drain at their own rate|Drops it|Speeds up the workers',
  'What does queue depth tell you?|Whether arrivals are outrunning the drain rate|The message size|The number of topics',
  'Can a queue fix sustained overload?|No — only capacity or pushback can|Yes, if the cap is big|Yes, with more producers',
  'Why bound a queue?|So it can refuse work and turn overload into a visible signal|To save disk labels|To make the UI faster',
  'How should a cap be sized?|Drain rate times the seconds of stall you must survive|One job|The maximum integer',
  'What is backpressure?|Slowing or refusing producers when the queue is full|Deleting consumers|Encrypting messages',
  'What does ack-first delivery risk?|Losing a job if the worker crashes after the ack|Duplicate charges|Slower consumers',
  'What does ack-last delivery guarantee?|Every message is delivered at least once|Exactly once|Nothing at all',
  'What makes redeliveries harmless?|An idempotent handler with a dedupe key|Bigger messages|No acknowledgments',
  'How do you arbitrate two workers claiming the same id?|A unique index or primary key on the dedupe store|A hand-written lock|First come, first served by luck',
  'Where do messages that never succeed go?|A dead-letter queue after N attempts|Back to the producers|Into the main queue forever',
  'What should alert on a dead-letter queue?|Its depth — it is a queue of your bugs|Nothing, ever|Its TTL',
  'Which failures belong in a DLQ?|Work that cannot possibly succeed, like malformed payloads|Transient network blips|Successful jobs',
  'What does prefetch limit?|How many unacked messages one worker holds at once|Queue depth|Producer rate',
  'Why watch oldest-message age?|It shows how long real work is actually waiting|It counts workers|It measures broker disk',
];

/* ── challenges ────────────────────────────────────────────────────────── */

export const challenges: [string, string][] = [
  ['Checkout p95 jumped from 200 ms to 8 s and the thread pool is exhausted', 'Find the inline await on the slow dependency, move it behind a queue, and answer the request at your own speed.'],
  ['Queue depth climbs 5 jobs every second and never comes down', 'Arrivals exceed the drain rate: add workers up to the downstream limit, then add capacity or push back with a 429.'],
  ['Receipt emails arrived 40 minutes late and nobody noticed for a day', 'Alert on queue depth and oldest-message age; a queue that hides delays is worse than one that refuses them.'],
  ['The broker node ran out of memory during a consumer outage', 'Cap the queue (max-length with reject-publish) so producers learn it is full instead of the node dying silently.'],
  ['A gateway redelivery charged the same card twice', 'Claim a message id in a unique-indexed dedupe store before the charge; skip the run when the INSERT conflicts.'],
  ['One malformed payload has been requeued thousands of times', 'Count attempts and route the message to a dead-letter queue after N tries, then alert on the DLQ depth.'],
];

/* ── glossary ──────────────────────────────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Producer / consumer', 'The side that enqueues work and the side that claims and runs it'],
  ['Queue depth', 'Jobs waiting in the buffer; growing depth means arrivals beat the drain'],
  ['Drain rate', 'Jobs per second the worker pool can finish'],
  ['Backpressure', 'Slowing or refusing producers when the buffer is full'],
  ['Bounded queue', 'A queue with a cap that can reject: overload becomes a visible signal'],
  ['Overflow behavior', 'What a full broker queue does: drop-head, reject-publish, or block'],
  ['Ack', 'The worker\'s "done" to the broker; its timing decides what a crash costs'],
  ['At-least-once', 'Delivery where redelivery after a crash is guaranteed — duplicates happen'],
  ['At-most-once', 'Delivery where a crash can lose work — no duplicates, no safety'],
  ['Idempotency', 'Running the same message twice has the same effect as running it once'],
  ['Dedupe key', 'The message id recorded atomically so duplicate runs are filtered'],
  ['Dead-letter queue', 'A side queue parking messages that failed N times, with evidence attached'],
];

/* ── project / builder / stretch ───────────────────────────────────────── */

export const project: string[] = [
  'Take one slow inline step out of a request path and run it through a worker pool with delivery guarantees',
  'Move the step behind a queue: producers enqueue and return, a fixed pool of workers drains at its own rate',
  'Expose depth, oldest-job age, drain rate and reject count as metrics, and put a dashboard on them',
  'Bound the queue with a cap sized as drain rate times survive-seconds, and reject at the door with 429 + Retry-After',
  'Make the worker acknowledge after the work and claim a message id in a unique-indexed dedupe store before any side effect. Done when a simulated consumer outage drains without loss, duplicates are filtered, and a poison message lands in the DLQ after 3 attempts with an alert on its depth',
];

export const builder: string[] = [
  'Add per-job-class policies: metrics drop freely, receipts wait, orders never drop',
  'Add publisher confirms end-to-end so producers know the message actually landed',
  'Tune prefetch and redelivery delay from measured job times, not defaults',
  'Add a DLQ replay tool: inspect payload, fix, replay, with the attempt history attached',
  'Load-test a burst at 10x arrival rate and prove depth recovers to zero',
];

export const stretch: string[] = [
  'Run a chaos drill: kill workers mid-job and prove zero lost and zero duplicate effects',
  'Implement backpressure propagation: producer concurrency adapts to consumer lag automatically',
  'Shard a hot queue by key so one celebrity job stream cannot starve the others',
  'Build exactly-once semantics end to end: transactional outbox, dedupe store and replay in one design doc',
  'Compare Kafka retention vs RabbitMQ caps for your workload and write down when each loses',
];

/* ── current ───────────────────────────────────────────────────────────── */

export const current: [string, string, string, string][] = [
  [
    'RabbitMQ pins reliability to acks, confirms and dead-lettering',
    'The reliability guide frames delivery guarantees around publisher confirms, consumer acknowledgments and dead-letter exchanges — the exact ack-timing and DLQ machinery this course teaches.',
    'RabbitMQ: Reliability guide',
    'https://www.rabbitmq.com/docs/reliability',
  ],
  [
    'Kafka names the three delivery semantics explicitly',
    'Kafka\'s documentation lays out at-most-once, at-least-once and exactly-once delivery, and is upfront that exactly-once semantics apply to the broker-to-broker path — your side effects still need idempotency.',
    'Apache Kafka: Delivery semantics',
    'https://kafka.apache.org/documentation/',
  ],
  [
    'SQS formalizes the poison-message exit',
    'AWS\'s dead-letter queue guide documents the redrive policy: after maxReceiveCount receive attempts, a message moves to a DLQ where it can be inspected and replayed — the broker-side version of counting attempts.',
    'AWS SQS: Dead-letter queues',
    'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
  ],
];

/* ── labs ──────────────────────────────────────────────────────────────── */

export const labs: Lab[] = [
  {
    title: 'Burst vs drain',
    inputs: [
      ['Arrival rate (jobs/s)', 1, 200, 50, 5],
      ['Workers', 1, 20, 4],
      ['Jobs per worker/s', 1, 20, 10],
      ['Burst length (s)', 1, 60, 10, 1],
    ],
    run: ([a = 50, w = 4, r = 10, len = 10]) => {
      // During the burst the backlog grows by (arrivals - drain) per second;
      // after it ends, the pool keeps draining at its steady rate. When
      // arrivals equal capacity exactly, the backlog never recovers —
      // the tipping point is not headroom, it is equality.
      const cap = w * r;
      const backlog = Math.max(0, (a - cap) * len);
      const drainTime = +(backlog / cap).toFixed(1);
      const note = a > cap
        ? 'Overloaded for the whole burst: the backlog grows every second and takes this long to drain after the burst ends — if arrivals stop.'
        : a === cap
          ? 'The tipping point: arrivals exactly equal capacity, so any hiccup becomes permanent backlog. Leave headroom.'
          : 'Headroom: the pool absorbs the burst and catches up. Watch depth during the spike, then watch it return to zero.';
      return {
        rows: [
          ['Drain capacity', cap, 'jobs/s'],
          ['Backlog after burst', backlog, 'jobs'],
          ['Time to drain backlog', drainTime, 's'],
          ['Headroom', Math.max(0, cap - a), 'jobs/s'],
        ],
        note,
      };
    },
  },
  {
    title: 'Ack timing risk',
    inputs: [
      ['Job time (s)', 0.1, 10, 2, 0.1],
      ['Crashes per hour', 0, 10, 1, 0.5],
      ['Prefetch', 1, 50, 4, 1],
    ],
    run: ([job = 2, crashes = 1, prefetch = 4]) => {
      // Ack-first loses every in-flight job at each crash; ack-last
      // redelivers them. Either way the crash costs you the prefetch
      // window — the only variable you control is how big it is.
      const lostPerDay = Math.round(crashes * 24 * (prefetch / 2) * (job / 10));
      const redeliveries = Math.round(crashes * 24 * (prefetch / 2));
      const note = prefetch > 20
        ? 'Big prefetch, big blast radius: every crash redoes dozens of jobs. Great for throughput, painful without idempotency.'
        : redeliveries === 0
          ? 'No crashes in the model: timing does not matter. It will at 3 a.m.'
          : 'Small prefetch: a crash costs a handful of redeliveries. Make the handler idempotent and this is free.';
      return {
        rows: [
          ['Jobs lost/day (ack-first)', lostPerDay],
          ['Redeliveries/day (ack-last)', redeliveries],
          ['In-flight at risk', prefetch],
          ['Duplicate effects/day (no idempotency)', redeliveries],
        ],
        note,
      };
    },
  },
];

/* ── missions (keyed by lab title) ─────────────────────────────────────── */

export const missions: Record<string, Mission[]> = {
  'Burst vs drain': [
    ['Build a backlog of 5,000 jobs during the burst', (_v, r) => r[1]! >= 5000],
    ['Make a 10-second burst take a minute to drain', (v, r) => v[3]! <= 10 && r[2]! >= 60],
  ],
  'Ack timing risk': [
    ['Lose more than 50 jobs a day by acking first', (_v, r) => r[0]! > 50],
    ['With at least 1 crash an hour, keep redeliveries under 25 a day', (v, r) => v[1]! >= 1 && r[1]! < 25],
  ],
};

/* ── exercises (in-browser katas, difficulty ascending) ────────────────── */

export const exercises: Exercise[] = [
  {
    task: 'Bounded offer: return true and keep the job when the queue has room, return false without touching it when it is full.',
    starter: 'function offer(queue, job, cap) {\n  // your code here\n}',
    solution:
      'function offer(queue, job, cap) {\n' +
      '  if (queue.length >= cap) return false;\n' +
      '  queue.push(job);\n' +
      '  return true;\n' +
      '}',
    tests: [
      [`offer([], "a", 2)`, true],
      [`offer(["x"], "a", 2)`, true],
      [`offer(["x", "y"], "a", 2)`, false],
    ],
  },
  {
    task: 'After a burst, how long does the backlog take to drain? Given backlog jobs and a drain rate per second, return the seconds (0 when there is no backlog).',
    starter: 'function drainSeconds(backlog, drainPerSec) {\n  // your code here\n}',
    solution:
      'function drainSeconds(backlog, drainPerSec) {\n' +
      '  if (backlog <= 0) return 0;\n' +
      '  return backlog / drainPerSec;\n' +
      '}',
    tests: [
      [`drainSeconds(0, 10)`, 0],
      [`drainSeconds(40, 10)`, 4],
      [`drainSeconds(90, 20)`, 4.5],
    ],
  },
  {
    task: 'Delivery outcome: given ackFirst (boolean), crashedAfterAck (boolean) and crashedBeforeAck (boolean), return "ok", "lost" or "duplicate". Ack-first loses jobs that crash after the ack; ack-last duplicates jobs that crash before the ack.',
    starter: 'function outcome(ackFirst, crashedAfterAck, crashedBeforeAck) {\n  // your code here\n}',
    solution:
      'function outcome(ackFirst, crashedAfterAck, crashedBeforeAck) {\n' +
      '  if (ackFirst && crashedAfterAck) return "lost";\n' +
      '  if (!ackFirst && crashedBeforeAck) return "duplicate";\n' +
      '  return "ok";\n' +
      '}',
    tests: [
      [`outcome(true, true, false)`, 'lost'],
      [`outcome(false, false, true)`, 'duplicate'],
      [`outcome(false, true, false)`, 'ok'],
      [`outcome(true, false, false)`, 'ok'],
    ],
  },
];

