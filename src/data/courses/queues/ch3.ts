/**
 * Chapter 3 — Delivery Guarantees. Acknowledgment timing decides what a
 * crash costs: lost work, redelivered work, or both. At-least-once delivery
 * plus an idempotent handler is the pairing that survives it, and the
 * dead-letter queue is the exit for messages that will never succeed.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const CONSUMER_ACK = `// ack.ts -- the ack is the contract: it means "done", not "taken".
import { connect } from "amqplib";

export async function startWorker(url: string): Promise<void> {
  const conn = await connect(url);
  const ch = await conn.createChannel();
  await ch.assertQueue("orders", { durable: true });
  await ch.prefetch(4);                     // at most 4 unacked at a time

  await ch.consume("orders", async (msg) => {
    if (!msg) return;
    try {
      await handle(msg.content.toString()); // 1. do the work
      ch.ack(msg);                          // 2. THEN say done
    } catch {
      ch.nack(msg, false, true);            // requeue: someone will retry
    }
  });
}

async function handle(payload: string): Promise<void> {
  // side effects live here -- and they must survive a second call
  // with the same payload, because a crash before the ack means the
  // broker redelivers. At-least-once is a promise about the broker,
  // not about your handler: duplicates are your problem.
  void payload;
}
`;

const IDEMPOTENCY_SQL = `-- dedupe.sql -- the arbiter: one row per operation, enforced by a key
CREATE TABLE processed_jobs (
    message_id   text PRIMARY KEY,     -- the dedupe key from the producer
    result       jsonb,                -- what the first attempt returned
    processed_at timestamptz DEFAULT now()
);

-- the worker's whole safety story is one statement:
INSERT INTO processed_jobs (message_id, result)
VALUES ('msg-42', '{"charged": 4200}')
ON CONFLICT (message_id) DO NOTHING;

-- two workers, same message, same millisecond: the PRIMARY KEY makes
-- one insert win and the other a no-op. No hand-written locks, no
-- check-then-act race -- the unique index IS the lock.
`;

const IDEMPOTENT_WORKER = `// idempotent_worker.ts -- same message twice? Same effect once.
import { Pool } from "pg";

const pool = new Pool();

export async function handleMessage(msg: { id: string; orderId: string; cents: number }) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // claim the id first: the unique index decides the winner
    const claim = await client.query(
      "INSERT INTO processed_jobs (message_id) VALUES ($1) ON CONFLICT DO NOTHING",
      [msg.id],
    );
    if (claim.rowCount === 0) {
      await client.query("COMMIT");
      return { duplicate: true, charged: 0 };     // already done once
    }
    await chargeCard(msg.orderId, msg.cents);     // the effect, exactly once
    await client.query(
      "UPDATE processed_jobs SET result = $2 WHERE message_id = $1",
      [msg.id, JSON.stringify({ charged: msg.cents })],
    );
    await client.query("COMMIT");
    return { duplicate: false, charged: msg.cents };
  } catch (err) {
    await client.query("ROLLBACK");   // the claim rolls back too; redelivery retries
    throw err;
  } finally {
    client.release();
  }
}

async function chargeCard(orderId: string, cents: number): Promise<void> {
  void orderId; void cents;          // real gateway call goes here
}
`;

const DLQ_WORKER = `// dlq.ts -- some messages will never succeed. Give them somewhere to go.
import type { Channel, ConsumeMessage } from "amqplib";

const MAX_ATTEMPTS = 3;
const DLQ = "orders.dead";

export function handle(
  ch: Channel,
  msg: ConsumeMessage,
  run: (payload: string) => Promise<void>,
): void {
  const attempts = deliveryCount(msg);        // x-death header, or your own

  run(msg.content.toString())
    .then(() => ch.ack(msg))                  // success: done
    .catch(() => {
      if (attempts < MAX_ATTEMPTS) {
        ch.nack(msg, false, true);            // retry: back into the queue
      } else {
        ch.ack(msg);                          // stop retrying...
        ch.sendToQueue(DLQ, msg.content, {
          headers: { attempts, origin: "orders" },
          persistent: true,
        });                                   // ...and park the evidence
      }
    });
}

function deliveryCount(msg: ConsumeMessage): number {
  const death = msg.properties.headers?.["x-death"] as
    | Array<{ count: number }>
    | undefined;
  return death?.[0]?.count ?? 1;
}

// a dead-letter queue is not a trash can: it is a queue of your bugs,
// with payload and attempt history attached. Alert on its depth and
// replay it after the fix.
`;

/* ── s-qu-5: At-least-once ──────────────────────────────────────────────── */

const aq = node('list', 'q', 60, 60, 'orders', { w: 180, h: 140 });
const aworker = node('rect', 'worker', 360, 160, 'worker', { w: 140 });
const apg = node('db', 'pg', 620, 60, 'ledger', { sublabel: 'the effect' });
const aEqw = edge('e-qw', 'q', 'worker', { label: 'claim' });
const aEwp = edge('e-wp', 'worker', 'pg', { label: 'effect' });
const aErq = edge('e-rq', 'worker', 'q', { label: 'redeliver', dashed: true, curve: 0.3 });
const aEack = edge('e-ack', 'worker', 'worker', { label: 'ack', curve: 1 });

const aloLesson: Lesson = {
  id: 's-qu-5',
  title: 'At-least-once',
  minutes: 6,
  summary:
    'Acknowledging after the work makes redelivery certain after crashes — at-least-once — and that certainty means duplicates will happen, so the handler must be built to survive them.',
  code: [{ file: 'consumer_ack.ts', lang: 'ts', source: CONSUMER_ACK }],
  sources: [
    { title: 'RabbitMQ: Reliability guide', url: 'https://www.rabbitmq.com/docs/reliability' },
    { title: 'Apache Kafka: Delivery semantics', url: 'https://kafka.apache.org/documentation/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Deliveries', cost: 'Duplicates' },
  steps: [
    {
      id: 'qu5-1',
      beat: 'problem',
      label: 'The worker dies mid-job',
      description:
        'A worker claims a message, starts the charge, and the process is killed. The message was taken, the effect may or may not have happened, and nobody said done.',
      metrics: { context: 'unacked: 1', cost: 'duplicates: 0' },
      scene: withStates(
        scene(
          aq, aworker, apg, aEqw, aEwp,
          token('m1', 'msg 42', { at: 'worker' }, { state: 'accent' }),
          note('n1', 60, 280, 'Claimed, half-done, unacknowledged: the broker has no idea what happened.', { w: 240, state: 'error', title: 'Crash' }),
        ),
        { worker: 'error', q: 'active' },
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [13, 14] },
    },
    {
      id: 'qu5-2',
      beat: 'technique',
      label: 'The ack is the contract',
      description:
        'The acknowledgment is the worker telling the broker the message is fully handled. Only after that word can the broker forget the message — it means done, not taken.',
      metrics: { context: 'ack last', cost: 'duplicates: 0' },
      scene: withStates(
        scene(
          aq, aworker, apg, aEqw, aEwp, aEack,
          token('m1', 'msg 42', { at: 'worker' }, { state: 'success' }),
          token('e1', 'charge', { on: 'e-wp', t: 0.5 }, { state: 'success' }),
        ),
        { worker: 'success', 'e-ack': 'accent', pg: 'success' },
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [13, 14] },
    },
    {
      id: 'qu5-3',
      beat: 'technique',
      label: 'Crash before ack: redelivery',
      description:
        'A crash between effect and ack leaves the message unacknowledged, so the broker hands it to another worker. The job will run again — the system chose that over losing it.',
      metrics: { context: 'redelivery', cost: 'duplicates: pending' },
      scene: badge(
        withStates(
          scene(
            aq, aworker, apg, aEqw, aEwp, aErq,
            token('m2', 'msg 42', { on: 'e-rq', t: 0.5 }, { state: 'error' }),
          ),
          { worker: 'error', 'e-rq': 'error' },
        ),
        'q', 'redelivered',
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [15, 16] },
    },
    {
      id: 'qu5-4',
      beat: 'technique',
      label: 'At-least-once',
      description:
        'This is the broker\'s actual promise: every message is delivered at least once. Never fewer — and sometimes more, whenever a crash lands between effect and acknowledgment.',
      metrics: { context: 'at-least-once', cost: 'duplicates: possible' },
      scene: badge(
        withStates(
          scene(
            aq, aworker, apg, aEqw, aEwp, aErq,
            token('m2', 'msg 42', { at: 'worker' }, { state: 'active' }),
            note('n2', 60, 280, 'The broker promises at least once; the duplicate is yours to survive.', { w: 240, state: 'accent', title: 'The promise' }),
          ),
          { worker: 'active' },
        ),
        'worker', 'delivered 2x',
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [24, 25, 26] },
    },
    {
      id: 'qu5-5',
      beat: 'case',
      label: 'The duplicate executes',
      description:
        'The first attempt already charged the card; the redelivery charges it again. At-least-once delivery plus a naive handler equals double effects.',
      metrics: { context: 'duplicate ran', cost: 'charges: 2' },
      scene: badge(
        withStates(
          scene(
            aq, aworker, apg, aEqw, aEwp, aErq,
            token('m2', 'msg 42', { on: 'e-wp', t: 0.5 }, { state: 'error' }),
            note('n3', 60, 280, 'Same message, second run: the card is charged twice unless the handler knows.', { w: 245, state: 'error', title: 'Double charge' }),
          ),
          { pg: 'error', 'e-wp': 'error' },
        ),
        'pg', '2 charges',
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [22, 23] },
    },
    {
      id: 'qu5-6',
      beat: 'technique',
      label: 'Ack-first: at-most-once',
      description:
        'Flip the order — acknowledge before the work — and a crash between ack and work loses the message forever. At-most-once trades duplicates for holes; most systems regret it.',
      metrics: { context: 'at-most-once', cost: 'lost: 1 job' },
      scene: withStates(
        scene(
          aq, aworker, apg, aEqw, aEwp, aEack,
          token('m3', 'msg 43', { at: 'worker' }, { state: 'error' }),
          note('n4', 60, 280, 'Ack first: the broker forgot, the worker died, the job is gone.', { w: 240, state: 'error', title: 'Lost' }),
        ),
        { worker: 'error', q: 'dim' },
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [13, 14] },
    },
    {
      id: 'qu5-7',
      beat: 'case',
      label: 'Exactly-once is not free',
      description:
        'Kafka\'s transactional ids and deduped fetches constrain what the broker delivers, but no broker can un-charge a card. Exactly-once effects are built in the handler, not granted by the queue.',
      metrics: { context: 'broker: no', cost: '—' },
      scene: withStates(
        scene(aq, aworker, apg, aEqw, aEwp, aErq),
        { worker: 'accent' },
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [24, 25, 26] },
    },
    {
      id: 'qu5-8',
      beat: 'technique',
      label: 'Prefetch bounds the risk',
      description:
        'Prefetch limits how many unacknowledged messages one worker holds: at most four in flight means at most four jobs to redo after a crash, and a quick recovery.',
      metrics: { context: 'prefetch 4', cost: 'at risk: 4' },
      scene: badge(
        badge(
          withStates(scene(aq, aworker, apg, aEqw, aEwp), { worker: 'accent' }),
          'worker', 'prefetch 4',
        ),
        'q', 'unacked 4',
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [8] },
    },
    {
      id: 'qu5-9',
      beat: 'technique',
      label: 'Redelivery needs a delay',
      description:
        'Redelivery waits for a visibility timeout: long enough that honest work finishes, short enough that a real crash recovers quickly. The timeout is tuned, not defaulted.',
      metrics: { context: 'timeout: 30 s', cost: 'redelivery: after 30 s' },
      scene: badge(
        withStates(scene(aq, aworker, apg, aEqw, aEwp, aErq), { q: 'accent' }),
        'q', 'wait 30 s',
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [8, 16] },
    },
    {
      id: 'qu5-10',
      beat: 'insight',
      label: 'Duplicates are certain',
      description:
        'Over enough time and enough crashes, every message eventually arrives twice. The broker handles delivery; making the effect happen once is entirely the handler\'s job — next lesson.',
      metrics: { context: 'duplicates: yes', cost: 'plan for it' },
      scene: withStates(
        scene(
          aq, aworker, apg, aEqw, aEwp, aErq,
          note('n5', 60, 280, 'Delivery is the broker\'s half. The effect is yours. Design the handler for two runs.', { w: 245, state: 'accent', title: 'The split' }),
        ),
        { worker: 'accent', q: 'accent' },
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [22, 23, 24, 25, 26] },
    },
    {
      id: 'qu5-11',
      beat: 'recap',
      label: 'Work, then ack, then plan',
      description:
        'Acknowledge after the work, cap the blast radius with prefetch, tune the redelivery delay — and accept that duplicates will arrive, because the next lesson is about making them harmless.',
      metrics: { context: 'at-least-once', cost: 'duplicates: planned' },
      scene: withStates(
        scene(
          aq, aworker, apg, aEqw, aEwp, aErq, aEack,
          note('r1', 60, 280, '1 · Ack means done — send it after the work.', { w: 225, title: 'Takeaway' }),
          note('r2', 340, 280, '2 · Prefetch caps how much a crash can lose.', { w: 225, title: 'Takeaway' }),
          note('r3', 540, 290, '3 · Redelivery guarantees duplicates eventually.', { w: 215, title: 'Takeaway' }),
        ),
        { q: 'success', worker: 'success', pg: 'success' },
      ),
      codeRef: { file: 'consumer_ack.ts', highlightLines: [8, 13, 14] },
    },
  ],
};

/* ── s-qu-6: Idempotency ────────────────────────────────────────────────── */

const iq = node('list', 'q', 50, 170, 'queue', { w: 170, h: 140 });
const iworker = node('rect', 'worker', 300, 165, 'worker', { w: 130 });
const iworker2 = node('rect', 'worker2', 300, 300, 'worker 2', { w: 130 });
const idia = node('diamond', 'dia', 480, 155, 'seen?', { w: 110, h: 85 });
const idedupe = node('db', 'dedupe', 620, 40, 'processed_ids', { w: 120, sublabel: 'PRIMARY KEY' });
const idedupeRow = node('db', 'dedupe', 620, 40, 'processed_ids', { w: 120, sublabel: 'PRIMARY KEY', badge: '1 row' });
const idedupeTtl = node('db', 'dedupe', 620, 40, 'processed_ids', { w: 120, sublabel: 'PRIMARY KEY', badge: 'TTL 7 d' });
const ieffect = node('pill', 'effect', 620, 280, 'charge card', { w: 120 });
const iEqw = edge('e-qw', 'q', 'worker', { label: 'claim' });
const iEwd = edge('e-wd', 'worker', 'dia', { label: 'msg id' });
const iEdy = edge('e-dy', 'dia', 'dedupe', { label: 'INSERT id' });
const iEdn = edge('e-dn', 'dia', 'effect', { label: 'new: act' });
const iEdup = edge('e-dup', 'dia', 'worker', { label: 'seen: skip', dashed: true, curve: -0.3 });
const iEw2d = edge('e-w2d', 'worker2', 'dia', { label: 'msg id' });

const idemLesson: Lesson = {
  id: 's-qu-6',
  title: 'Idempotency',
  minutes: 6,
  summary:
    'At-least-once delivery plus an idempotent handler adds up to exactly-once effects: record the message id atomically with the work, let a unique index arbitrate races, and expire the dedupe store on a clock.',
  code: [
    { file: 'idempotency.sql', lang: 'sql', source: IDEMPOTENCY_SQL },
    { file: 'idempotent_worker.ts', lang: 'ts', source: IDEMPOTENT_WORKER },
  ],
  sources: [
    { title: 'Apache Kafka: Delivery semantics', url: 'https://kafka.apache.org/documentation/' },
    { title: 'RabbitMQ: Reliability guide', url: 'https://www.rabbitmq.com/docs/reliability' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Deliveries', cost: 'Duplicate effects' },
  steps: [
    {
      id: 'qu6-1',
      beat: 'problem',
      label: 'Redelivery charges twice',
      description:
        'The redelivered message from last lesson runs its handler again, and the card is charged a second time. The delivery was honest; the effect was naive.',
      metrics: { context: 'deliveries: 2', cost: 'charges: 2' },
      scene: badge(
        withStates(
          scene(
            iq, iworker, ieffect, iEqw,
            token('m1', 'msg 42', { at: 'effect' }, { state: 'error' }),
            token('m2', 'msg 42', { at: 'effect' }, { state: 'error' }),
            note('n1', 40, 40, 'Two deliveries, two charges: the handler cannot tell the second run from the first.', { w: 240, state: 'error', title: 'Duplicate' }),
          ),
          { effect: 'error' },
        ),
        'effect', '2 charges',
      ),
      codeRef: { file: 'idempotent_worker.ts', highlightLines: [19] },
    },
    {
      id: 'qu6-2',
      beat: 'technique',
      label: 'Name the operation',
      description:
        'Every message carries an id, and that id names the operation it performs. The id is the hook the whole solution hangs on: same message, same id, same effect.',
      metrics: { context: 'id: msg-42', cost: 'charges: 2' },
      scene: withStates(
        scene(
          iq, iworker, iEqw,
          token('m3', 'msg-42', { at: 'worker' }, { state: 'accent' }),
          note('n2', 40, 40, 'The producer stamps the id; the handler uses it to recognize repeats.', { w: 235, state: 'accent', title: 'The key' }),
        ),
        { worker: 'accent' },
      ),
      codeRef: { file: 'idempotent_worker.ts', highlightLines: [10, 11, 12, 13] },
    },
    {
      id: 'qu6-3',
      beat: 'technique',
      label: 'Claim the id first',
      description:
        'Before doing anything, the handler records the id in a dedupe store. One INSERT decides everything: if the row lands, this run owns the effect.',
      metrics: { context: 'claiming', cost: 'charges: 1' },
      scene: withStates(
        scene(
          iq, iworker, idia, idedupe, ieffect, iEqw, iEwd, iEdy, iEdn,
          token('m3', 'msg-42', { on: 'e-wd', t: 0.5 }, { state: 'accent' }),
          token('c1', 'INSERT', { on: 'e-dy', t: 0.5 }, { state: 'active' }),
        ),
        { dia: 'active', dedupe: 'active', 'e-dy': 'active' },
      ),
      codeRef: { file: 'idempotency.sql', highlightLines: [9, 10, 11] },
    },
    {
      id: 'qu6-4',
      beat: 'technique',
      label: 'Duplicate filtered',
      description:
        'The redelivery arrives with the same id, the INSERT conflicts, and the handler takes the skip path. The effect stays at one; the duplicate becomes a no-op.',
      metrics: { context: 'duplicate: skipped', cost: 'charges: 1' },
      scene: badge(
        withStates(
          scene(
            iq, iworker, idia, idedupeRow, ieffect, iEqw, iEwd, iEdy, iEdn, iEdup,
            token('m4', 'msg-42', { on: 'e-wd', t: 0.5 }, { state: 'active' }),
            token('s1', 'skip', { on: 'e-dup', t: 0.5 }, { state: 'success' }),
          ),
          { dia: 'active', 'e-dup': 'success' },
        ),
        'effect', '1 charge',
      ),
      codeRef: { file: 'idempotency.sql', highlightLines: [11] },
    },
    {
      id: 'qu6-5',
      beat: 'case',
      label: 'Check-then-act race',
      description:
        'Two workers receive the same message and both check the store before either writes. Both see nothing, both proceed, two charges — the check and the act must be one step.',
      metrics: { context: 'race', cost: 'charges: 2' },
      scene: badge(
        withStates(
          scene(
            iq, iworker, iworker2, idia, idedupe, ieffect, iEqw, iEwd, iEw2d, iEdy, iEdn,
            token('m5', 'msg-42', { on: 'e-wd', t: 0.5 }, { state: 'error' }),
            token('m6', 'msg-42', { on: 'e-w2d', t: 0.5 }, { state: 'error' }),
            note('n3', 40, 40, 'Check then act is two steps; two workers interleave them into two effects.', { w: 240, state: 'error', title: 'Race' }),
          ),
          { worker: 'error', worker2: 'error', effect: 'error' },
        ),
        'effect', '2 charges',
      ),
      codeRef: { file: 'idempotency.sql', highlightLines: [13, 14, 15] },
    },
    {
      id: 'qu6-6',
      beat: 'technique',
      label: 'The index is the lock',
      description:
        'Make the id a primary key and the database arbitrates: one INSERT wins, the other conflicts, atomically. No application-level lock you could get wrong under load.',
      metrics: { context: 'atomic', cost: 'charges: 1' },
      scene: badge(
        withStates(
          scene(iq, iworker, iworker2, idia, idedupeRow, ieffect, iEw2d, iEdy, iEdn),
          { dedupe: 'accent' },
        ),
        'dedupe', 'PRIMARY KEY',
      ),
      codeRef: { file: 'idempotency.sql', highlightLines: [3, 11] },
    },
    {
      id: 'qu6-7',
      beat: 'technique',
      label: 'Idempotency keys at the API',
      description:
        'The same trick one layer up: the client sends an idempotency key with each request, and a retry gets the first result back instead of a second charge.',
      metrics: { context: 'api keys', cost: 'charges: 1' },
      scene: withStates(
        scene(
          iq, iworker, idia, idedupeRow, ieffect, iEqw, iEwd, iEdy, iEdn,
          note('n4', 40, 40, 'Same message, same key, same result: the retry returns the stored answer.', { w: 240, state: 'accent', title: 'Replay safe' }),
        ),
        { dedupe: 'accent' },
      ),
      codeRef: { file: 'idempotent_worker.ts', highlightLines: [17] },
    },
    {
      id: 'qu6-8',
      beat: 'case',
      label: 'Not everything can unsend',
      description:
        'An email has no ON CONFLICT. For effects that cannot be reversed, dedupe on recipient plus template plus window, or record the intent before the irreversible step.',
      metrics: { context: 'emails', cost: 'cannot unsend' },
      scene: withStates(
        scene(
          iq, iworker, idia, idedupeRow, ieffect, iEqw, iEwd, iEdy, iEdn,
          note('n5', 40, 40, 'Irreversible effects need the dedupe decision made BEFORE the effect.', { w: 240, state: 'error', title: 'One-way door' }),
        ),
        { effect: 'accent' },
      ),
      codeRef: { file: 'idempotent_worker.ts', highlightLines: [10, 19] },
    },
    {
      id: 'qu6-9',
      beat: 'insight',
      label: 'The pairing is the guarantee',
      description:
        'Neither half works alone: at-least-once without idempotency double-charges, idempotency without redelivery can lose work. Together they behave exactly like exactly-once.',
      metrics: { context: 'effectively once', cost: 'charges: 1' },
      scene: withStates(
        scene(iq, iworker, idia, idedupeRow, ieffect, iEqw, iEwd, iEdy, iEdn, iEdup),
        { worker: 'accent', dedupe: 'accent', effect: 'success' },
      ),
      codeRef: { file: 'idempotency.sql', highlightLines: [1] },
    },
    {
      id: 'qu6-10',
      beat: 'technique',
      label: 'Expire the dedupe store',
      description:
        'The seen-set grows forever unless you expire it: seven days covers any plausible redelivery window, and the unique key stops costing storage for the age of the universe.',
      metrics: { context: 'TTL: 7 days', cost: 'charges: 1' },
      scene: badge(
        withStates(
          scene(iq, iworker, idia, idedupeTtl, ieffect, iEqw, iEwd, iEdy, iEdn),
          { dedupe: 'accent' },
        ),
        'dedupe', 'TTL 7 d',
      ),
      codeRef: { file: 'idempotency.sql', highlightLines: [5] },
    },
    {
      id: 'qu6-11',
      beat: 'recap',
      label: 'Claim, act, expire',
      description:
        'Stamp every message with an id, claim the id atomically before the effect, act only on a fresh claim, and expire old claims. That is exactly-once, assembled from parts you already run.',
      metrics: { context: 'effectively once', cost: 'charges: 1' },
      scene: withStates(
        scene(
          iq, iworker, idia, idedupeRow, ieffect, iEqw, iEwd, iEdy, iEdn, iEdup,
          note('r1', 40, 330, '1 · The id names the operation.', { w: 210, title: 'Takeaway' }),
          note('r2', 280, 330, '2 · Claim it atomically; the index arbitrates.', { w: 220, title: 'Takeaway' }),
          note('r3', 510, 340, '3 · Expire claims past any plausible redelivery.', { w: 225, title: 'Takeaway' }),
        ),
        { worker: 'success', dia: 'success', dedupe: 'success', effect: 'success' },
      ),
      codeRef: { file: 'idempotent_worker.ts', highlightLines: [10, 11, 12] },
    },
  ],
};

/* ── s-qu-7: Dead-letter queues ─────────────────────────────────────────── */

const dq = node('list', 'q', 60, 55, 'orders', { w: 180, h: 150 });
const dworker = node('rect', 'worker', 350, 160, 'worker', { w: 130 });
const ddlq = node('list', 'dlq', 590, 40, 'dead-letter', { w: 150, h: 160 });
const dEqw = edge('e-qw', 'q', 'worker', { label: 'claim' });
const dErq = edge('e-rq', 'worker', 'q', { label: 'requeue', dashed: true, curve: 0.3 });
const dEdq = edge('e-dq', 'worker', 'dlq', { label: 'after 3 attempts', dashed: true });

const dlqLesson: Lesson = {
  id: 's-qu-7',
  title: 'Dead-letter queues',
  minutes: 5,
  summary:
    'A message that fails forever must not fail forever in the main queue: count the attempts, park the poison in a dead-letter queue after N tries, and treat that queue as an alarm on your own bugs.',
  code: [{ file: 'dlq_worker.ts', lang: 'ts', source: DLQ_WORKER }],
  sources: [
    { title: 'AWS SQS: Dead-letter queues', url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html' },
    { title: 'RabbitMQ: Reliability guide', url: 'https://www.rabbitmq.com/docs/reliability' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Queue depth', cost: 'Poison msgs' },
  steps: [
    {
      id: 'qu7-1',
      beat: 'problem',
      label: 'One message fails forever',
      description:
        'A malformed payload makes the handler throw, the broker requeues, and the same failure repeats. One poison message now runs in a loop while everyone behind it waits.',
      metrics: { context: 'stuck: 1 msg', cost: 'poison: 0' },
      scene: withStates(
        scene(
          dq, dworker, ddlq, dEqw, dErq,
          token('m1', 'poison', { at: 'worker' }, { state: 'error' }),
          note('n1', 60, 320, 'Fails, requeues, fails: the same payload churns forever.', { w: 235, state: 'error', title: 'Poison' }),
        ),
        { worker: 'error', q: 'active' },
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [1, 2] },
    },
    {
      id: 'qu7-2',
      beat: 'technique',
      label: 'Count the attempts',
      description:
        'Every redelivery increments the attempt counter carried with the message. The count turns blind repetition into a number you can set a policy on.',
      metrics: { context: 'attempt 2', cost: 'poison: 0' },
      scene: badge(
        withStates(
          scene(
            dq, dworker, ddlq, dEqw, dErq,
            token('m1', 'poison', { on: 'e-rq', t: 0.5 }, { state: 'error' }),
          ),
          { worker: 'active', 'e-rq': 'error' },
        ),
        'worker', 'attempt 2',
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [12] },
    },
    {
      id: 'qu7-3',
      beat: 'technique',
      label: 'Give up after N',
      description:
        'Three attempts is the policy here: past that, redelivering helps nobody. The cap is explicit because forever is a choice too, and it is the wrong one.',
      metrics: { context: 'attempt 3 = last', cost: 'poison: 0' },
      scene: badge(
        withStates(
          scene(dq, dworker, ddlq, dEqw, dErq),
          { worker: 'error' },
        ),
        'worker', 'attempt 3',
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [4, 17] },
    },
    {
      id: 'qu7-4',
      beat: 'technique',
      label: 'Park it in the DLQ',
      description:
        'The worker acknowledges the poison message and publishes it, with its payload and attempt history, to a side queue built for failures. Evidence, not silence.',
      metrics: { context: 'parked', cost: 'poison: 1' },
      scene: badge(
        withStates(
          scene(
            dq, dworker, ddlq, dEqw, dErq, dEdq,
            token('m2', 'poison', { on: 'e-dq', t: 0.5 }, { state: 'error' }),
          ),
          { worker: 'active', dlq: 'accent', 'e-dq': 'error' },
        ),
        'dlq', '1 poison',
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [20, 21, 22, 23, 24] },
    },
    {
      id: 'qu7-5',
      beat: 'technique',
      label: 'The main queue flows again',
      description:
        'With the poison out of the way, the worker claims the next message and throughput returns. The dead-letter queue bought the main queue its speed back.',
      metrics: { context: 'depth falling', cost: 'poison: 1' },
      scene: badge(
        withStates(
          scene(
            dq, dworker, ddlq, dEqw, dErq, dEdq,
            token('m3', 'msg 44', { on: 'e-qw', t: 0.5 }, { state: 'success' }),
          ),
          { q: 'success', worker: 'success' },
        ),
        'q', 'flowing',
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [4] },
    },
    {
      id: 'qu7-6',
      beat: 'case',
      label: 'The DLQ grows silently',
      description:
        'Nobody routed an alert to the side queue, so four hundred failed orders sit there aging. A dead-letter queue nobody watches is a graveyard with your bugs in it.',
      metrics: { context: 'graveyard', cost: 'poison: 412' },
      scene: badge(
        withStates(
          scene(
            dq, dworker, ddlq, dEqw, dErq, dEdq,
            note('n2', 60, 320, 'Alert on DLQ depth like any queue: it is a queue of your bugs.', { w: 235, state: 'error', title: 'Graveyard' }),
          ),
          { dlq: 'error' },
        ),
        'dlq', '412 poison',
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [36, 37, 38] },
    },
    {
      id: 'qu7-7',
      beat: 'technique',
      label: 'Triage: inspect and replay',
      description:
        'The parked payload shows exactly what broke; fix the handler, then replay the message back into the main queue. The DLQ round-trips: park, learn, repair, return.',
      metrics: { context: 'replaying', cost: 'poison: 0' },
      scene: withStates(
        scene(
          dq, dworker, ddlq, dEqw, dErq, dEdq,
          edge('e-replay', 'dlq', 'q', { label: 'replay after fix', dashed: true, curve: 0.25, state: 'accent' }),
          token('m4', 'replay', { on: 'e-replay', t: 0.5 }, { state: 'success' }),
        ),
        { dlq: 'active', q: 'accent' },
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [36, 38] },
    },
    {
      id: 'qu7-8',
      beat: 'case',
      label: 'Poison vs transient',
      description:
        'A network blip deserves backoff and another try, not the graveyard. Only work that cannot possibly succeed — malformed payloads, unknown tenants — belongs in the DLQ.',
      metrics: { context: 'classify', cost: 'retry vs DLQ' },
      scene: withStates(
        scene(
          dq, dworker, ddlq, dEqw, dErq, dEdq,
          note('n3', 60, 320, 'Transient failures retry with backoff; poison messages park. Classify before you route.', { w: 245, state: 'accent', title: 'Two kinds' }),
        ),
        { worker: 'accent', dlq: 'dim' },
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [17, 18] },
    },
    {
      id: 'qu7-9',
      beat: 'technique',
      label: 'The broker has this built in',
      description:
        'SQS drives failures to a DLQ after maxReceiveCount redeliveries; RabbitMQ dead-letter-exchanges route rejected or expired messages. Configure it; do not hand-roll the counting.',
      metrics: { context: 'redrive policy', cost: 'poison: routed' },
      scene: withStates(
        scene(dq, dworker, ddlq, dEqw, dErq, dEdq),
        { dlq: 'accent' },
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [2, 5] },
    },
    {
      id: 'qu7-10',
      beat: 'insight',
      label: 'Failure is a first-class outcome',
      description:
        'A queue design without a failure path is a design without an exit. The DLQ is not an admission of defeat — it is the difference between a system that fails forward and one that jams.',
      metrics: { context: 'exit built', cost: 'poison: routed' },
      scene: withStates(
        scene(
          dq, dworker, ddlq, dEqw, dErq, dEdq,
          note('n4', 60, 320, 'Poison messages need a door. The DLQ is that door, with the evidence attached.', { w: 240, state: 'accent', title: 'The door' }),
        ),
        { dlq: 'accent', worker: 'dim' },
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [1] },
    },
    {
      id: 'qu7-11',
      beat: 'recap',
      label: 'Count, park, alert, replay',
      description:
        'Cap the attempts, route the hopeless to a dead-letter queue, alarm on its depth, and replay after the fix. That closes the last gap between a queue and a system you can operate.',
      metrics: { context: 'exit built', cost: 'poison: 0' },
      scene: withStates(
        scene(
          dq, dworker, ddlq, dEqw, dErq, dEdq,
          note('r1', 60, 320, '1 · Cap attempts; park the hopeless with evidence.', { w: 235, title: 'Takeaway' }),
          note('r2', 330, 320, '2 · Alert on DLQ depth; it is your bug queue.', { w: 225, title: 'Takeaway' }),
          note('r3', 560, 240, '3 · Replay after the fix.', { w: 175, title: 'Takeaway' }),
        ),
        { q: 'success', worker: 'success', dlq: 'success' },
      ),
      codeRef: { file: 'dlq_worker.ts', highlightLines: [4, 20, 24] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-guarantees',
  title: 'Delivery Guarantees',
  blurb: 'Ack timing, idempotent handlers, and the exit ramp for messages that never succeed.',
  lessons: [aloLesson, idemLesson, dlqLesson],
};
