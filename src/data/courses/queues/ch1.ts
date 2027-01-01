/**
 * Chapter 1 — Why Queues. A synchronous call chain inherits the latency and
 * failure modes of its slowest dependency; a queue in the middle converts
 * that coupling into a buffer that absorbs bursts and finishes work later.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const CHECKOUT_SYNC = `// checkout.ts -- every await in the request path is latency the user pays.
interface EmailSvc { sendReceipt(orderId: string): Promise<void>; }
interface Ledger { charge(orderId: string, cents: number): Promise<void>; }

export async function checkout(
  orderId: string,
  deps: { email: EmailSvc; ledger: Ledger },
): Promise<{ status: number }> {
  // must stay inline: the user needs to know the card worked
  await deps.ledger.charge(orderId, 4200);

  // does NOT need to be inline: nobody is watching the SMTP server,
  // yet this await puts the email service's 8 s p95 into every
  // checkout's p95 -- and holds a server thread the whole time.
  await deps.email.sendReceipt(orderId);

  return { status: 200 };
}

// when email is down, checkout does not degrade, it dies: the error
// turns a receipt problem into a 503 for a purchase that succeeded.
// Enqueue the receipt instead and answer at your own speed.
export function checkoutQueued(
  orderId: string,
  deps: { ledger: Ledger; enqueue: (job: unknown) => void },
): { status: number } {
  void deps.ledger.charge(orderId, 4200);      // still inline: the card is the answer
  deps.enqueue({ type: "receipt", orderId });  // ~2 ms, returns immediately
  return { status: 200 };
}
`;

const JOBQUEUE = `// jobqueue.ts -- a buffer between producers and a fixed worker pool.
export interface Job { id: string; run: () => Promise<void>; }

export class JobQueue {
  private q: Job[] = [];
  depth = 0;               // the scoreboard to watch
  processed = 0;

  constructor(workers: number, drainPerSec: number) {
    for (let i = 0; i < workers; i++) void this.loop(drainPerSec);
  }

  enqueue(job: Job): void {
    this.q.push(job);      // microseconds: the caller is already done
    this.depth = this.q.length;
  }

  private async loop(drainMs: number): Promise<void> {
    for (;;) {
      const job = this.q.shift();
      if (!job) { await sleep(drainMs); continue; }
      this.depth = this.q.length;
      await job.run();     // the only part that takes real time
      this.processed++;
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// a burst of 500 enqueues lands in ~2 ms for every caller; two
// workers draining 10 jobs/s each finish the last one ~25 s later.
// The queue turned overload into delay -- on purpose.
`;

/* ── s-qu-1: Sync breaks at scale ───────────────────────────────────────── */

const bu = node('user', 'u', 30, 180, 'customers', { sublabel: 'checkout' });
const bapi = node('rect', 'api', 230, 165, 'checkout api', { sublabel: '24 threads' });
const bapiFull = node('rect', 'api', 230, 165, 'checkout api', { sublabel: 'pool exhausted', state: 'error' });
const bapiFast = node('rect', 'api', 230, 165, 'checkout api', { sublabel: 'answers in 180 ms', state: 'success' });
const bemail = node('cloud', 'email', 520, 50, 'email service', { sublabel: 'p95: 8 s' });
const bpg = node('db', 'pg', 520, 270, 'ledger', { sublabel: 'p95: 20 ms' });
const bEua = edge('e-ua', 'u', 'api', { label: 'checkout' });
const bEae = edge('e-ae', 'api', 'email', { label: 'send receipt' });
const bEaeQ = edge('e-ae', 'api', 'email', { label: 'send receipt', dashed: true });
const bEap = edge('e-ap', 'api', 'pg', { label: 'charge card' });

const syncLesson: Lesson = {
  id: 's-qu-1',
  title: 'Sync breaks at scale',
  minutes: 5,
  summary:
    'A synchronous call chain inherits the latency and the failure modes of its slowest dependency — and under load it converts one slow dependency into timeouts, thread exhaustion and 503s everywhere.',
  code: [{ file: 'checkout_sync.ts', lang: 'ts', source: CHECKOUT_SYNC }],
  sources: [
    { title: 'RabbitMQ docs', url: 'https://www.rabbitmq.com/docs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'p95 checkout', cost: '503s/min' },
  steps: [
    {
      id: 'qu1-1',
      beat: 'problem',
      label: 'One request, three hops',
      description:
        'Checkout charges the card and sends the receipt while the customer waits. Every hop is inline, so the response can only be as fast as the slowest hop.',
      metrics: { context: 'p95: 190 ms', cost: '503s: 0' },
      scene: withStates(
        scene(
          bu, bapi, bpg, bEua, bEap,
          token('t1', 'checkout', { on: 'e-ua', t: 0.5 }, { state: 'accent' }),
          token('t2', 'charge', { on: 'e-ap', t: 0.5 }, { state: 'success' }),
          note('n1', 240, 340, 'The response waits for every inline dependency, however slow they are.', { w: 240, title: 'Inline' }),
        ),
        { u: 'active', api: 'active', pg: 'active' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [5, 10, 15] },
    },
    {
      id: 'qu1-2',
      beat: 'problem',
      label: 'The slow dependency',
      description:
        'The email provider is having a day: eight-second p95. The card charge takes twenty milliseconds, but the receipt call decides how long checkout feels.',
      metrics: { context: 'email p95: 8 s', cost: '503s: 0' },
      scene: withStates(
        scene(bu, bapi, bemail, bpg, bEua, bEae, bEap),
        { email: 'accent' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [12, 13, 14] },
    },
    {
      id: 'qu1-3',
      beat: 'technique',
      label: 'The token hangs mid-edge',
      description:
        'The request is now parked halfway to the email service, holding a thread and doing nothing. The user is staring at a spinner for a dependency they do not care about.',
      metrics: { context: 'waiting: 4 s', cost: '503s: 0' },
      scene: withStates(
        scene(
          bu, bapi, bemail, bpg, bEua, bEae, bEap,
          token('t3', 'wait...', { on: 'e-ae', t: 0.45 }, { state: 'active' }),
        ),
        { api: 'active', email: 'active', 'e-ae': 'active' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [15] },
    },
    {
      id: 'qu1-4',
      beat: 'case',
      label: 'Threads pile up',
      description:
        'New checkouts keep arriving and every one of them parks a thread the same way. The server has twenty-four threads; they are all waiting on SMTP.',
      metrics: { context: 'waiting: 6 s', cost: 'threads: 12/24' },
      scene: badge(
        withStates(
          scene(
            bu, bapi, bemail, bpg, bEua, bEae, bEap,
            token('r1', 'req', { at: 'api' }, { state: 'dim' }),
            token('r2', 'req', { at: 'api' }, { state: 'dim' }),
            token('t3', 'wait...', { on: 'e-ae', t: 0.45 }, { state: 'active' }),
          ),
          { api: 'active' },
        ),
        'api', '12 waiting',
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [13, 14] },
    },
    {
      id: 'qu1-5',
      beat: 'case',
      label: 'Pool exhausted: 503',
      description:
        'The last thread is now waiting on email too, so the next customer gets an instant 503 — for a checkout that would have taken twenty milliseconds.',
      metrics: { context: 'pool: full', cost: '503s: 41/min' },
      scene: badge(
        withStates(
          scene(
            bu, bapiFull, bemail, bpg, bEua, bEae, bEap,
            token('t4', '503', { on: 'e-ua', t: 0.3 }, { state: 'error' }),
            note('n2', 240, 340, 'One slow dependency now answers for the whole endpoint.', { w: 230, state: 'error', title: 'Exhausted' }),
          ),
          { api: 'error', email: 'active', 'e-ua': 'error' },
        ),
        'api', '0 free',
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [20, 21] },
    },
    {
      id: 'qu1-6',
      beat: 'case',
      label: 'Retries double the crowd',
      description:
        'Clients retry the 503s, so twice as many requests compete for the same exhausted pool. The slow dependency is now a retry storm generator.',
      metrics: { context: 'retry storm', cost: '503s: 88/min' },
      scene: badge(
        withStates(
          scene(
            bu, bapiFull, bemail, bpg, bEua, bEae, bEap,
            token('t5', 'retry', { on: 'e-ua', t: 0.5 }, { state: 'error' }),
            token('t6', 'retry', { on: 'e-ua', t: 0.7 }, { state: 'error' }),
            token('t4', '503', { on: 'e-ua', t: 0.3 }, { state: 'error' }),
          ),
          { api: 'error', 'e-ua': 'error' },
        ),
        'api', '24 waiting',
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [21, 22] },
    },
    {
      id: 'qu1-7',
      beat: 'technique',
      label: 'Ask what must be inline',
      description:
        'Separate the two hops by what the customer actually needs: the card result must be in the response; the receipt can arrive whenever. Only the charge earns its place in the path.',
      metrics: { context: 'inline: 20 ms', cost: '503s: 88/min' },
      scene: withStates(
        scene(
          bu, bapi, bemail, bpg, bEua, bEae, bEap,
          token('t7', 'charge', { on: 'e-ap', t: 0.5 }, { state: 'success' }),
          note('n3', 240, 340, 'The user needs the card result. Nobody waits for SMTP.', { w: 230, state: 'accent', title: 'The split' }),
        ),
        { api: 'accent', pg: 'success', email: 'dim' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [9, 10] },
    },
    {
      id: 'qu1-8',
      beat: 'technique',
      label: 'Cut the receipt out of the path',
      description:
        'The receipt becomes a message: two milliseconds to enqueue, answered immediately. The email service can now fail without taking checkout down with it.',
      metrics: { context: 'p95: 180 ms', cost: '503s: 0' },
      scene: withStates(
        scene(
          bu, bapiFast, bemail, bpg, bEua, bEaeQ, bEap,
          token('t8', 'enqueue', { on: 'e-ae', t: 0.5 }, { state: 'accent' }),
          token('t9', '200 OK', { on: 'e-ua', t: 0.4 }, { state: 'success' }),
        ),
        { api: 'success', 'e-ae': 'accent' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [27, 28] },
    },
    {
      id: 'qu1-9',
      beat: 'insight',
      label: 'Latency is what you insist on',
      description:
        'The latency of a chain is the sum of the parts you insist on waiting for. Cut the parts nobody is watching, and the endpoint gets faster without getting stronger.',
      metrics: { context: 'p95: 180 ms', cost: '503s: 0' },
      scene: withStates(
        scene(bu, bapiFast, bemail, bpg, bEua, bEaeQ, bEap),
        { api: 'accent', email: 'dim' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [1] },
    },
    {
      id: 'qu1-10',
      beat: 'case',
      label: 'When sync is right',
      description:
        'Some hops belong inline: anything whose answer changes what you tell the user. Auth, card authorization, availability checks — the queue is for the work, not for the answer.',
      metrics: { context: 'inline: 20 ms', cost: '503s: 0' },
      scene: withStates(
        scene(
          bu, bapiFast, bemail, bpg, bEua, bEaeQ, bEap,
          token('t10', 'charge', { on: 'e-ap', t: 0.5 }, { state: 'success' }),
          note('n4', 240, 340, 'Inline is for answers; queues are for work. Classify every hop.', { w: 235, state: 'accent', title: 'The rule' }),
        ),
        { pg: 'accent', api: 'success' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [9, 10] },
    },
    {
      id: 'qu1-11',
      beat: 'recap',
      label: 'Cut the path, keep the work',
      description:
        'Audit your request path for awaits nobody is waiting on. Each one you move into a queue removes a dependency from your p95 and a failure mode from your status page.',
      metrics: { context: 'p95: 180 ms', cost: '503s: 0' },
      scene: withStates(
        scene(
          bu, bapiFast, bemail, bpg, bEua, bEaeQ, bEap,
          note('r1', 60, 340, '1 · Inline means the user waits for it.', { w: 215, title: 'Takeaway' }),
          note('r2', 300, 350, '2 · One slow dependency poisons the whole pool.', { w: 230, title: 'Takeaway' }),
          note('r3', 540, 340, '3 · Queue the work, answer at your speed.', { w: 220, title: 'Takeaway' }),
        ),
        { api: 'success', pg: 'success', email: 'dim' },
      ),
      codeRef: { file: 'checkout_sync.ts', highlightLines: [27, 28, 29] },
    },
  ],
};

/* ── s-qu-2: The buffer absorbs bursts ──────────────────────────────────── */

const aProd = node('rect', 'prod', 50, 60, 'api handlers', { w: 160, sublabel: 'producers' });
const aQ = node('list', 'q', 300, 45, 'queue', { w: 190, h: 150 });
const aW1 = node('rect', 'w1', 590, 40, 'worker 1', { w: 120 });
const aW2 = node('rect', 'w2', 590, 150, 'worker 2', { w: 120 });
const aZone = zone('z-pool', 570, 20, 180, 205, 'WORKER POOL');
const aPg = node('db', 'pg', 590, 300, 'postgres', { sublabel: 'shared' });
const aEpw1 = edge('e-pw1', 'prod', 'w1', { label: 'direct call' });
const aEpw2 = edge('e-pw2', 'prod', 'w2', { label: 'direct call' });
const aEpq = edge('e-pq', 'prod', 'q', { label: 'enqueue' });
const aEq1 = edge('e-q1', 'q', 'w1', { label: 'claim' });
const aEq2 = edge('e-q2', 'q', 'w2', { label: 'claim' });
const aEwp1 = edge('e-wp1', 'w1', 'pg', { label: 'write', dashed: true });
const aEwp2 = edge('e-wp2', 'w2', 'pg', { label: 'write', dashed: true });

const bufferLesson: Lesson = {
  id: 's-qu-2',
  title: 'The buffer absorbs bursts',
  minutes: 6,
  summary:
    'A queue between producers and a fixed worker pool converts bursts into backlog: callers return immediately, workers drain at their own rate, and the depth gauge tells you whether the system is keeping up.',
  code: [{ file: 'jobqueue.ts', lang: 'ts', source: JOBQUEUE }],
  sources: [
    { title: 'RabbitMQ docs', url: 'https://www.rabbitmq.com/docs' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Queue depth', cost: 'p95 wait' },
  steps: [
    {
      id: 'qu2-1',
      beat: 'problem',
      label: 'A burst hits two workers',
      description:
        'Eight requests land in one second and both workers are already busy. Without a buffer, the extra calls queue inside the callers\' own threads.',
      metrics: { context: 'no buffer', cost: 'p95 wait: 3 s' },
      scene: withStates(
        scene(
          aProd, aW1, aW2, aZone, aEpw1, aEpw2,
          token('t1', 'req', { on: 'e-pw1', t: 0.4 }, { state: 'accent' }),
          token('t2', 'req', { on: 'e-pw1', t: 0.6 }, { state: 'active' }),
          token('t3', 'req', { on: 'e-pw2', t: 0.5 }, { state: 'active' }),
          note('n1', 240, 260, 'Burst: 8 requests in 1 s. Two workers drain 10 jobs/s in total.', { w: 240, title: 'The burst' }),
        ),
        { prod: 'active', w1: 'active', w2: 'active' },
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [1, 2] },
    },
    {
      id: 'qu2-2',
      beat: 'problem',
      label: 'Callers eat the wait',
      description:
        'The waiting has to happen somewhere, and right now it happens inside the api handlers: threads park, memory fills, and the caller\'s own latency absorbs the spike.',
      metrics: { context: 'no buffer', cost: 'p95 wait: 6 s' },
      scene: badge(
        badge(
          withStates(
            scene(
              aProd, aW1, aW2, aZone, aEpw1, aEpw2,
              token('t1', 'wait', { at: 'w1' }, { state: 'error' }),
              token('t2', 'wait', { at: 'w1' }, { state: 'error' }),
              token('t3', 'wait', { at: 'w2' }, { state: 'error' }),
            ),
            { w1: 'error', w2: 'error' },
          ),
          'w1', '3 waiting',
        ),
        'w2', '3 waiting',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [1, 2] },
    },
    {
      id: 'qu2-3',
      beat: 'technique',
      label: 'Put a buffer in between',
      description:
        'Insert a queue between producers and workers. Producers append to it and return; workers claim from it at their own pace. The two sides decouple.',
      metrics: { context: 'buffered', cost: 'p95 wait: 2 ms' },
      scene: withStates(
        scene(aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2),
        { q: 'accent' },
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [4, 5, 9, 10] },
    },
    {
      id: 'qu2-4',
      beat: 'technique',
      label: 'Enqueue is cheap',
      description:
        'A burst of arrivals becomes a rising depth: six jobs waiting. Every caller has already returned — the wait now belongs to the job, not the customer.',
      metrics: { context: 'depth 6', cost: 'p95 wait: 2 ms' },
      scene: badge(
        withStates(
          scene(
            aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2,
            token('t1', 'job', { at: 'q' }, { state: 'accent' }),
            token('t2', 'job', { at: 'q' }, { state: 'accent' }),
            token('t3', 'job', { at: 'q' }, { state: 'accent' }),
          ),
          { prod: 'active' },
        ),
        'q', 'depth 6',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [13, 14, 15] },
    },
    {
      id: 'qu2-5',
      beat: 'technique',
      label: 'Workers drain at their rate',
      description:
        'Each worker claims the next job when it finishes the last one. Ten jobs per second per worker, regardless of how fast the jobs arrived.',
      metrics: { context: 'depth 4', cost: 'drain: 20/s' },
      scene: badge(
        badge(
          withStates(
            scene(
              aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2,
              token('t4', 'job', { on: 'e-q1', t: 0.5 }, { state: 'accent' }),
              token('t5', 'job', { on: 'e-q2', t: 0.5 }, { state: 'accent' }),
            ),
            { w1: 'active', w2: 'active' },
          ),
          'w1', '10/s',
        ),
        'w2', '10/s',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [19, 20, 21] },
    },
    {
      id: 'qu2-6',
      beat: 'technique',
      label: 'The spike flattens',
      description:
        'Depth climbed, workers caught up, and the depth returns to zero. The burst happened entirely inside the buffer; the callers never noticed.',
      metrics: { context: 'depth 0', cost: 'drain: 20/s' },
      scene: badge(
        withStates(
          scene(aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2),
          { q: 'success', w1: 'success', w2: 'success' },
        ),
        'q', 'depth 0',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [23, 24] },
    },
    {
      id: 'qu2-7',
      beat: 'technique',
      label: 'Depth is the scoreboard',
      description:
        'One gauge now summarizes the system: if the arrival rate stays below the drain rate, depth hovers near zero. If it does not, depth tells you before users do.',
      metrics: { context: 'depth gauge', cost: 'drain: 20/s' },
      scene: withStates(
        scene(aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2),
        { q: 'accent' },
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [6] },
    },
    {
      id: 'qu2-8',
      beat: 'case',
      label: 'Arrival exceeds drain',
      description:
        'Fifteen jobs arrive every second and only ten drain. When arrivals exceed the drain rate, depth grows without limit — no buffer size fixes arithmetic.',
      metrics: { context: 'depth 18 ↑', cost: 'backlog +5/s' },
      scene: badge(
        withStates(
          scene(
            aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2,
            token('t6', 'job', { on: 'e-pq', t: 0.5 }, { state: 'error' }),
            token('t7', 'job', { on: 'e-pq', t: 0.7 }, { state: 'error' }),
            note('n2', 240, 260, '15/s in, 10/s out: the backlog grows 5 jobs every second, forever.', { w: 245, state: 'error', title: 'Overloaded' }),
          ),
          { q: 'error', 'e-pq': 'error' },
        ),
        'q', 'depth 18',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [33, 34] },
    },
    {
      id: 'qu2-9',
      beat: 'case',
      label: 'Oldest job age',
      description:
        'Depth alone can mislead during bursts, so watch the age of the oldest job too: it is the honest measure of how long real work is actually waiting.',
      metrics: { context: 'depth 45', cost: 'age 90 s' },
      scene: badge(
        withStates(
          scene(aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2),
          { q: 'active' },
        ),
        'q', 'age 90 s',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [6, 33] },
    },
    {
      id: 'qu2-10',
      beat: 'case',
      label: 'More workers saturate downstream',
      description:
        'Doubling the workers doubles the drain — until the database behind them saturates instead. The bottleneck never disappears; it moves to the next slowest shared resource.',
      metrics: { context: '4 workers', cost: 'pg: saturated' },
      scene: badge(
        withStates(
          scene(aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2, aPg, aEwp1, aEwp2),
          { pg: 'error', w1: 'active', w2: 'active' },
        ),
        'pg', 'max conns',
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [23] },
    },
    {
      id: 'qu2-11',
      beat: 'insight',
      label: 'Overload becomes delay',
      description:
        'A queue cannot make capacity appear; it converts overload into delay, on purpose. That trade is a bargain for receipts and thumbnails — and worthless if the work must be done now.',
      metrics: { context: 'trade made', cost: 'delay: chosen' },
      scene: withStates(
        scene(
          aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2,
          note('n3', 240, 260, 'The queue trades caller latency for job latency. Choose which work may wait.', { w: 245, state: 'accent', title: 'The trade' }),
        ),
        { q: 'accent' },
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [35] },
    },
    {
      id: 'qu2-12',
      beat: 'recap',
      label: 'Buffer, drain, watch the gauge',
      description:
        'Put the buffer where the burst is, size the worker pool to the drain rate, and alarm on depth and oldest-job age. That is the whole daily practice of running a queue.',
      metrics: { context: 'depth 0', cost: 'drain: 20/s' },
      scene: withStates(
        scene(
          aProd, aQ, aW1, aW2, aZone, aEpq, aEq1, aEq2,
          note('r1', 60, 260, '1 · Buffer the burst; return the caller fast.', { w: 225, title: 'Takeaway' }),
          note('r2', 60, 340, '2 · Workers drain at their rate, not yours.', { w: 220, title: 'Takeaway' }),
          note('r3', 320, 300, '3 · Depth and age tell you before users do.', { w: 230, title: 'Takeaway' }),
        ),
        { q: 'success', w1: 'success', w2: 'success' },
      ),
      codeRef: { file: 'jobqueue.ts', highlightLines: [13, 19] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-why',
  title: 'Why Queues',
  blurb: 'Sync chains inherit their slowest dependency; buffers turn bursts into backlog.',
  lessons: [syncLesson, bufferLesson],
};
