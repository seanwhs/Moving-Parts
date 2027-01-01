/**
 * Chapter 2 — Backpressure. An unbounded queue is a bet that consumers never
 * stall. This chapter is what happens when you stop betting: a cap that
 * refuses work, the policies that decide what refusal means, and the
 * information a bounded queue sends back to its producers.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const BOUNDED_QUEUE = `// bounded.ts -- a queue that can say no: the cap is the whole point.
export interface Job { id: string; run: () => Promise<void>; }

export class BoundedQueue {
  private q: Job[] = [];
  rejected = 0;

  constructor(
    private cap: number,                        // depth limit, in jobs
    private onReject: (job: Job) => void,       // shed NOW, at the door
  ) {}

  /** returns false instead of throwing: the caller owns the policy */
  offer(job: Job): boolean {
    if (this.q.length >= this.cap) {
      this.rejected++;
      this.onReject(job);
      return false;
    }
    this.q.push(job);
    return true;
  }

  poll(): Job | undefined { return this.q.shift(); }

  /** cap / drain rate = seconds of burst the buffer can absorb */
  surviveSeconds(drainPerSec: number): number {
    return +(this.cap / drainPerSec).toFixed(1);
  }
}

// cap 50, drained at 5 jobs/s: 10 seconds of outage protection.
// cap 5000: nothing rejects, memory climbs, and the 40-minute-old
// job you finally run is worse than the 503 you would have returned.
`;

const RABBIT_CAP = `# rabbit_cap.sh -- the broker needs the same instruction as your code

# cap the queue at 10,000 messages. drop-head evicts the OLDEST;
# reject-publish instead tells the PRODUCER the queue is full.
rabbitmqctl set_policy cap "orders" \\
  '{"max-length":10000,
    "overflow-behavior":"reject-publish",
    "queue-mode":"lazy"}' \\
  --apply-to queues

# reject-publish pairs with publisher confirms: the client learns
# the message did not land and can retry or shed immediately.

# lazy mode keeps the backlog on disk instead of in RAM, so a
# capped queue costs disk space, not an OOM kill.

# with no cap at all, a stuck consumer is a memory leak you cannot
# see on any dashboard until the node falls over.
`;

const POLICY_TS = `// policy.ts -- the queue is full. What happens next is a product decision.
export type Policy = "reject" | "block" | "drop-oldest" | "drop-new";

export class PolicyQueue<T> {
  private q: T[] = [];

  constructor(
    private cap: number,
    private policy: Policy,
    private onDrop: (item: T, why: string) => void = () => {},
  ) {}

  offer(item: T): "accepted" | "rejected" | "wait" {
    if (this.q.length < this.cap) {
      this.q.push(item);
      return "accepted";
    }
    switch (this.policy) {
      case "reject":                    // fail fast: caller returns 503
        this.onDrop(item, "queue full");
        return "rejected";
      case "drop-oldest":               // newest wins: metrics, not money
        this.onDrop(this.q.shift()!, "evicted");
        this.q.push(item);
        return "accepted";
      case "drop-new":                  // keep the old work moving
        this.onDrop(item, "shed");
        return "rejected";
      case "block":                     // caller awaits room: backpressure
        return "wait";                  // the caller polls or awaits space
    }
  }

  poll(): T | undefined { return this.q.shift(); }
}
`;

/* ── s-qu-3: Bounded queues ─────────────────────────────────────────────── */

const bu = node('user', 'u', 30, 180, 'clients', { sublabel: 'callers' });
const bprod = node('rect', 'prod', 200, 165, 'api', { w: 120, sublabel: 'producers' });
const bprodAlarm = node('rect', 'prod', 200, 165, 'api', { w: 120, sublabel: 'producers', state: 'error' });
const bqCap = node('list', 'q', 420, 55, 'queue', { w: 190, h: 170 });
const bq6 = node('list', 'q', 420, 55, 'queue', { w: 190, h: 170, badge: '6/10' });
const bqFull = node('list', 'q', 420, 55, 'queue', { w: 190, h: 170, badge: '10/10', state: 'error' });
const bqCap2 = node('list', 'q', 420, 55, 'queue', { w: 190, h: 170, badge: 'cap 2' });
const bqCapBig = node('list', 'q', 420, 55, 'queue', { w: 190, h: 170, badge: 'cap 10000', state: 'error' });
const bqBroker = node('list', 'q', 420, 55, 'queue', { w: 190, h: 170, badge: 'max-len 10k' });
const bw1 = node('rect', 'w1', 630, 80, 'worker 1', { w: 110 });
const bw2 = node('rect', 'w2', 630, 190, 'worker 2', { w: 110 });
const bEup = edge('e-up', 'u', 'prod', { label: 'request' });
const bEpq = edge('e-pq', 'prod', 'q', { label: 'offer' });
const bEq1 = edge('e-q1', 'q', 'w1', { label: 'claim' });
const bEq2 = edge('e-q2', 'q', 'w2', { label: 'claim' });

const boundedLesson: Lesson = {
  id: 's-qu-3',
  title: 'Bounded queues',
  minutes: 6,
  summary:
    'A cap turns a bottomless buffer into a system that can say no: size it as drain-rate times survive-time, reject at the door with an honest error, and treat the reject rate as your alarm.',
  code: [
    { file: 'bounded_queue.ts', lang: 'ts', source: BOUNDED_QUEUE },
    { file: 'rabbit_cap.sh', lang: 'bash', source: RABBIT_CAP },
  ],
  sources: [
    { title: 'RabbitMQ docs', url: 'https://www.rabbitmq.com/docs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Queue depth', cost: 'Rejects/s' },
  steps: [
    {
      id: 'qu3-1',
      beat: 'problem',
      label: 'Memory is finite',
      description:
        'An unbounded queue is a bet that consumers never stall for long. The cap is where the bet ends: a limit on jobs in flight, chosen before the outage, not during it.',
      metrics: { context: 'cap 10', cost: 'rejects: 0' },
      scene: withStates(
        scene(bu, bprod, bqCap, bw1, bw2, bEup, bEpq, bEq1, bEq2),
        { q: 'accent' },
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [8, 9] },
    },
    {
      id: 'qu3-2',
      beat: 'technique',
      label: 'Depth climbs toward the cap',
      description:
        'A slow consumer lets arrivals outrun the drain, and the depth gauge climbs: six of ten slots used. Every job in the queue is memory you have committed and latency you have promised.',
      metrics: { context: '6/10', cost: 'rejects: 0' },
      scene: badge(
        withStates(
          scene(
            bu, bprod, bq6, bw1, bw2, bEup, bEpq, bEq1, bEq2,
            token('t1', 'job', { at: 'q' }, { state: 'accent' }),
            token('t2', 'job', { at: 'q' }, { state: 'accent' }),
          ),
          { q: 'active' },
        ),
        'q', '6/10',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [14, 20] },
    },
    {
      id: 'qu3-3',
      beat: 'technique',
      label: 'The cap bites',
      description:
        'Ten of ten: the next offer is refused. The queue does not throw, it answers false — and the producer, not the queue, now owns the decision about this job.',
      metrics: { context: '10/10', cost: 'rejects: 1' },
      scene: badge(
        withStates(
          scene(
            bu, bprod, bqFull, bw1, bw2, bEup, bEpq, bEq1, bEq2,
            token('t3', 'rejected', { on: 'e-pq', t: 0.3 }, { state: 'error' }),
          ),
          { q: 'error', 'e-pq': 'error' },
        ),
        'q', '10/10',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [15, 16, 17, 18] },
    },
    {
      id: 'qu3-4',
      beat: 'case',
      label: 'The producer decides',
      description:
        'The api turns the rejection into an honest answer: 429 Too Many Requests with a Retry-After. The caller learns the system is full instead of waiting forever.',
      metrics: { context: '10/10', cost: '429s: 1' },
      scene: badge(
        withStates(
          scene(
            bu, bprodAlarm, bqFull, bw1, bw2, bEup, bEpq, bEq1, bEq2,
            token('t4', '429', { on: 'e-up', t: 0.6 }, { state: 'error' }),
            note('n1', 40, 300, 'offer() said no; the handler says 429 with Retry-After. Fail visibly.', { w: 240, state: 'error', title: 'Honest no' }),
          ),
          { prod: 'error', 'e-up': 'error' },
        ),
        'prod', 'shed',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [17, 18] },
    },
    {
      id: 'qu3-5',
      beat: 'technique',
      label: 'Size the cap for survive time',
      description:
        'The cap is not arbitrary: cap divided by drain rate is the number of seconds of stall the buffer can absorb. Ten slots at five jobs per second is two seconds of protection.',
      metrics: { context: 'survive: 2 s', cost: 'rejects: 0' },
      scene: withStates(
        scene(
          bu, bprod, bq6, bw1, bw2, bEup, bEpq, bEq1, bEq2,
          note('n2', 40, 300, 'cap 10 at 5 jobs/s drained = 2 seconds of stall the buffer can ride out.', { w: 245, state: 'accent', title: 'The formula' }),
        ),
        { q: 'accent' },
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [26, 27, 28] },
    },
    {
      id: 'qu3-6',
      beat: 'case',
      label: 'Cap too small',
      description:
        'A cap of two rejects during ordinary jitter: healthy traffic sees failures because the buffer cannot absorb the smallest burst. Small caps lie about your system\'s health.',
      metrics: { context: 'cap 2', cost: 'rejects: jitter' },
      scene: badge(
        withStates(
          scene(
            bu, bprod, bqCap2, bw1, bw2, bEup, bEpq, bEq1, bEq2,
            token('t5', 'rejected', { on: 'e-pq', t: 0.4 }, { state: 'error' }),
            note('n3', 40, 300, 'Cap 2 rejects on normal jitter: users see failures on a healthy system.', { w: 240, state: 'error', title: 'Too small' }),
          ),
          { q: 'error', 'e-pq': 'error' },
        ),
        'q', 'cap 2',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [9] },
    },
    {
      id: 'qu3-7',
      beat: 'case',
      label: 'Cap too large',
      description:
        'A cap of ten thousand rejects nothing for hours while jobs age in the dark. The queue hides the outage instead of reporting it, then delivers forty-minute-old work.',
      metrics: { context: 'cap 10000', cost: 'age: 40 min' },
      scene: badge(
        withStates(
          scene(
            bu, bprod, bqCapBig, bw1, bw2, bEup, bEpq, bEq1, bEq2,
            note('n4', 40, 300, 'Cap 10000: nothing rejects, jobs age 40 minutes. A delay disguised as durability.', { w: 245, state: 'error', title: 'Too large' }),
          ),
          { q: 'error' },
        ),
        'q', 'cap 10000',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [32, 33, 34] },
    },
    {
      id: 'qu3-8',
      beat: 'technique',
      label: 'Shed at the door',
      description:
        'The cheapest place to refuse is the entrance: reject early, name the retry time, and keep the cost of overload off the workers and the downstream services.',
      metrics: { context: 'shed early', cost: '429s: honest' },
      scene: badge(
        withStates(
          scene(
            bu, bprod, bq6, bw1, bw2, bEup, bEpq, bEq1, bEq2,
            token('t6', '429 + retry', { on: 'e-up', t: 0.5 }, { state: 'accent' }),
          ),
          { prod: 'accent' },
        ),
        'prod', '429',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [17, 18] },
    },
    {
      id: 'qu3-9',
      beat: 'technique',
      label: 'Brokers cap too',
      description:
        'The same instruction exists in brokers: RabbitMQ max-length with drop-head or reject-publish overflow behavior. Pick reject-publish so the producer learns, not the oldest job.',
      metrics: { context: 'max-length', cost: 'rejects: 0' },
      scene: badge(
        withStates(
          scene(bu, bprod, bqBroker, bw1, bw2, bEup, bEpq, bEq1, bEq2),
          { q: 'accent' },
        ),
        'q', 'max-len 10k',
      ),
      codeRef: { file: 'rabbit_cap.sh', highlightLines: [5, 6, 7, 8, 9] },
    },
    {
      id: 'qu3-10',
      beat: 'insight',
      label: 'Backpressure is information',
      description:
        'An unbounded queue absorbs the signal along with the work. A bounded one sends it upstream: overload becomes a visible, actionable no instead of silent aging.',
      metrics: { context: 'signal: on', cost: 'rejects: visible' },
      scene: withStates(
        scene(
          bu, bprod, bqCap, bw1, bw2, bEup, bEpq, bEq1, bEq2,
          note('n5', 40, 300, 'A bounded queue turns overload into a signal you can act on. Unbounded turns it into silence.', { w: 245, state: 'accent', title: 'The signal' }),
        ),
        { q: 'accent' },
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [13] },
    },
    {
      id: 'qu3-11',
      beat: 'case',
      label: 'Reject rate is the alarm',
      description:
        'Depth can sit safely below the cap while rejects climb — the queue is full and emptying at the same time. Alert on rejects per second; it is the earliest honest signal.',
      metrics: { context: 'cap 10', cost: 'rejects: 41/s' },
      scene: badge(
        withStates(
          scene(bu, bprodAlarm, bqCap, bw1, bw2, bEup, bEpq, bEq1, bEq2),
          { prod: 'error' },
        ),
        'prod', '41 rej/s',
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [16] },
    },
    {
      id: 'qu3-12',
      beat: 'recap',
      label: 'Cap, size, shed, alarm',
      description:
        'Cap the queue, size it as drain-rate times survive-seconds, shed at the door with a retry hint, and alarm on the reject rate. Then the queue protects the system instead of hiding from it.',
      metrics: { context: 'cap 10', cost: 'rejects: visible' },
      scene: withStates(
        scene(
          bu, bprod, bqCap, bw1, bw2, bEup, bEpq, bEq1, bEq2,
          note('r1', 40, 290, '1 · cap = drain rate x survive seconds.', { w: 220, title: 'Takeaway' }),
          note('r2', 40, 370, '2 · Reject with 429 + Retry-After at the door.', { w: 225, title: 'Takeaway' }),
          note('r3', 300, 330, '3 · Reject rate is your earliest alarm.', { w: 225, title: 'Takeaway' }),
        ),
        { q: 'success', prod: 'success', w1: 'success', w2: 'success' },
      ),
      codeRef: { file: 'bounded_queue.ts', highlightLines: [9, 27] },
    },
  ],
};

/* ── s-qu-4: Dropping vs blocking ───────────────────────────────────────── */

const du = node('rect', 'prod', 40, 170, 'producer', { w: 130 });
const dDia = node('diamond', 'dia', 230, 155, 'queue full?', { w: 140, h: 95 });
const dQ = node('list', 'q', 230, 290, 'queue', { w: 170, h: 110 });
const dDrop = node('pill', 'drop', 480, 60, 'drop', { w: 110 });
const dBlock = node('pill', 'block', 480, 170, 'block', { w: 110 });
const dEvict = node('pill', 'evict', 480, 280, 'drop oldest', { w: 110 });
const dWorkers = node('rect', 'workers', 480, 370, 'workers', { w: 150 });
const dEpdd = edge('e-pd', 'prod', 'dia', { label: 'offer' });
const dEdq = edge('e-dq', 'dia', 'q', { label: 'room: enqueue' });
const dEdd = edge('e-dd', 'dia', 'drop', { label: 'yes: refuse' });
const dEdB = edge('e-dbl', 'dia', 'block', { label: 'yes: wait' });
const dEde = edge('e-de', 'dia', 'evict', { label: 'yes: evict' });
const dEqw = edge('e-qw', 'q', 'workers', { label: 'claim' });

const policyLesson: Lesson = {
  id: 's-qu-4',
  title: 'Dropping vs blocking',
  minutes: 5,
  summary:
    'When the cap is reached the producer holds a job and no room: drop fails fast, block pushes the wait upstream, and which one you pick is a product decision about which jobs may be lost.',
  code: [{ file: 'policy.ts', lang: 'ts', source: POLICY_TS }],
  sources: [
    { title: 'RabbitMQ docs', url: 'https://www.rabbitmq.com/docs' },
    { title: 'Apache Kafka: Delivery semantics', url: 'https://kafka.apache.org/documentation/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Policy', cost: 'Lost jobs' },
  steps: [
    {
      id: 'qu4-1',
      beat: 'problem',
      label: 'The cap is reached. Now what?',
      description:
        'The producer holds a job and the queue has no room. The mechanism has spoken; what happens next is a decision about the business, not about data structures.',
      metrics: { context: 'cap reached', cost: 'lost jobs: 0' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEqw,
          token('t1', 'job', { at: 'dia' }, { state: 'accent' }),
        ),
        { dia: 'accent' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [14, 18] },
    },
    {
      id: 'qu4-2',
      beat: 'technique',
      label: 'Drop: fail fast',
      description:
        'Refuse immediately and let the caller retry when the system calms down. Load shedding: the failure is loud, cheap, and lands on whoever can back off.',
      metrics: { context: 'reject', cost: 'lost jobs: 1 (caller\'s)' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdd, dEqw,
          token('t2', '503', { on: 'e-dd', t: 0.5 }, { state: 'error' }),
          note('n1', 40, 40, 'Fail fast: the caller retries when calm. The cost stays at the door.', { w: 230, state: 'accent', title: 'Shed' }),
        ),
        { drop: 'accent', 'e-dd': 'error' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [19, 20, 21] },
    },
    {
      id: 'qu4-3',
      beat: 'technique',
      label: 'Block: wait for room',
      description:
        'The caller parks until space appears: backpressure flows upstream, latency grows, and nothing is lost. The wait is real — someone\'s thread is holding it.',
      metrics: { context: 'block', cost: 'latency: unbounded' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdB, dEqw,
          token('t3', 'wait', { on: 'e-dbl', t: 0.5 }, { state: 'active' }),
          note('n2', 40, 40, 'Block: nothing is lost, and the caller\'s thread holds the wait.', { w: 235, state: 'accent', title: 'Backpressure' }),
        ),
        { block: 'accent', prod: 'dim', 'e-dbl': 'active' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [29, 30] },
    },
    {
      id: 'qu4-4',
      beat: 'technique',
      label: 'Drop-oldest: newest wins',
      description:
        'Make room by evicting the head of the queue. Useful for streams where only freshness matters, and quietly catastrophic anywhere order or completeness matters.',
      metrics: { context: 'evict head', cost: 'lost jobs: 1 (queued)' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEde, dEqw,
          token('t4', 'old job', { on: 'e-de', t: 0.5 }, { state: 'error' }),
        ),
        { evict: 'accent', q: 'error', 'e-de': 'error' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [22, 23, 24, 25] },
    },
    {
      id: 'qu4-5',
      beat: 'case',
      label: 'Drops you can afford',
      description:
        'Telemetry and metrics are sampling problems: dropping nine out of ten barely changes what a dashboard can tell you. Drop freely, and sample instead when calm.',
      metrics: { context: 'metrics', cost: 'lost jobs: 90% (fine)' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdd, dEqw,
          note('n3', 40, 40, 'Telemetry: dropping 90% changes nothing that matters.', { w: 230, state: 'success', title: 'Cheap' }),
        ),
        { drop: 'success', q: 'success' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [2] },
    },
    {
      id: 'qu4-6',
      beat: 'case',
      label: 'Drops you cannot afford',
      description:
        'An order dropped is revenue gone and a customer wronged. Payments and orders block, persist, or both — they never accept a silent refuse.',
      metrics: { context: 'orders', cost: 'lost jobs: revenue' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdd, dEqw,
          token('t5', 'order?', { on: 'e-dd', t: 0.5 }, { state: 'error' }),
          note('n4', 40, 40, 'An order dropped is revenue gone: payments block or persist, never drop.', { w: 240, state: 'error', title: 'Revenue' }),
        ),
        { drop: 'error', 'e-dd': 'error' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [19, 20] },
    },
    {
      id: 'qu4-7',
      beat: 'case',
      label: 'Blocking hazards',
      description:
        'Blocked callers hold threads, and parked threads pile into the same exhaustion you saw in the synchronous chain. A slow consumer can freeze the entire front end through patience alone.',
      metrics: { context: 'cascade', cost: 'threads: exhausted' },
      scene: badge(
        withStates(
          scene(
            du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdB, dEqw,
            note('n5', 40, 40, 'Blocking has a failure mode too: every parked caller holds a thread.', { w: 240, state: 'error', title: 'Cascade' }),
          ),
          { prod: 'error', block: 'error' },
        ),
        'prod', 'threads parked',
      ),
      codeRef: { file: 'policy.ts', highlightLines: [29, 30] },
    },
    {
      id: 'qu4-8',
      beat: 'technique',
      label: 'Block, with a deadline',
      description:
        'The middle path: wait briefly for room, then fall back to reject. Bounded blocking keeps most bursts lossless while capping the worst-case latency the caller pays.',
      metrics: { context: 'bounded block', cost: 'latency: 200 ms max' },
      scene: badge(
        withStates(
          scene(
            du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdB, dEqw,
          ),
          { block: 'accent' },
        ),
        'block', 'timeout 200ms',
      ),
      codeRef: { file: 'policy.ts', highlightLines: [29, 30] },
    },
    {
      id: 'qu4-9',
      beat: 'technique',
      label: 'Brokers choose differently',
      description:
        'Kafka retains everything on disk and never refuses a producer; RabbitMQ queues can drop-head or reject-publish when max-length bites. Know which behavior your broker picked for you.',
      metrics: { context: 'broker policy', cost: 'lost jobs: depends' },
      scene: withStates(
        scene(du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEqw),
        { q: 'accent' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [2] },
    },
    {
      id: 'qu4-10',
      beat: 'insight',
      label: 'Droppable is a business question',
      description:
        'The engineer can implement reject, block, and evict in an afternoon. Deciding which jobs belong in each bucket is the part that needs the product owner in the room.',
      metrics: { context: 'policy set', cost: 'lost jobs: chosen' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdd, dEdB, dEde, dEqw,
          note('n6', 40, 40, 'Classify each job: shed, wait, or never lose. That list is a product artifact.', { w: 245, state: 'accent', title: 'The list' }),
        ),
        { dia: 'accent', drop: 'accent', block: 'accent', evict: 'accent' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [1] },
    },
    {
      id: 'qu4-11',
      beat: 'recap',
      label: 'Pick the policy per job class',
      description:
        'Fail fast for what can retry, bounded blocking for what must not be lost, eviction only where freshness beats completeness. Write the classification down; it outlives the code.',
      metrics: { context: 'policy set', cost: 'lost jobs: chosen' },
      scene: withStates(
        scene(
          du, dDia, dQ, dDrop, dBlock, dEvict, dWorkers, dEpdd, dEdq, dEdd, dEdB, dEde, dEqw,
          note('r1', 40, 290, '1 · Drop: loud, cheap, for the retryable.', { w: 220, title: 'Takeaway' }),
          note('r2', 40, 370, '2 · Block: lossless, but threads hold the wait.', { w: 225, title: 'Takeaway' }),
          note('r3', 290, 330, '3 · The classification is a product decision.', { w: 230, title: 'Takeaway' }),
        ),
        { q: 'success', dia: 'success', workers: 'success' },
      ),
      codeRef: { file: 'policy.ts', highlightLines: [2, 19] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-pressure',
  title: 'Backpressure',
  blurb: 'Caps that refuse work, and the policies that decide what refusal means.',
  lessons: [boundedLesson, policyLesson],
};
