/**
 * Chapter 2 — At Scale. Limits behind many servers, retry storms,
 * circuit breakers, and the response itself.
 */
import { badge, edge, node, note, patch, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson, SceneElement } from '../../types';

/* ── l-rl-5: Distributed limiters ─────────────────────────────────────── */

const REDIS_COUNTER = `# redis_counter.py -- why read-then-write leaks, and what atomicity buys.
# A shared limit must be checked and decremented in ONE operation.

LIMIT = 100

# Three replicas, three local counters: the fleet allows three times the limit.
local = {"r1": 100, "r2": 100, "r3": 100}
print("local counters sum to", sum(local.values()), "allowed, limit was", LIMIT)   # 300

# The race, replayed: two replicas GET the central count before either DECRs.
shared = {"n": 1}
read_a = shared["n"]                   # replica A reads 1
read_b = shared["n"]                   # replica B reads the same 1
ok_a, ok_b = read_a > 0, read_b > 0    # both decide "allow"
shared["n"] -= (ok_a + ok_b)           # both writes land after the fact
print("naive race: both allowed =", ok_a and ok_b, "counter:", shared["n"])   # -1

import threading

class FakeRedis:
    """Stand-in for Redis: single-threaded, so each command is atomic."""
    def __init__(self, n):
        self.n = n
        self.lock = threading.Lock()
    def decr_if_positive(self):        # the atomic check-and-decrement
        with self.lock:
            if self.n > 0:
                self.n -= 1
                return True            # allowed
            return False               # -> 429

r = FakeRedis(1)
print("atomic replica A:", r.decr_if_positive())   # True, counter now 0
print("atomic replica B:", r.decr_if_positive())   # False -> honest 429
`;

const u5 = node('user', 'u', 45, 170, 'clients', { sublabel: 'the fleet' });
const r15 = node('rect', 'r1', 225, 50, 'replica 1', { w: 170, h: 60, sublabel: 'local bucket', badge: '100 / 100' });
const r25 = node('rect', 'r2', 225, 160, 'replica 2', { w: 170, h: 60, sublabel: 'local bucket', badge: '100 / 100' });
const r35 = node('rect', 'r3', 225, 270, 'replica 3', { w: 170, h: 60, sublabel: 'local bucket', badge: '100 / 100' });
const op5 = node('pill', 'op', 490, 90, 'CHECK & DECR', { w: 130, badge: 'atomic' });
const db5 = node('db', 'db', 500, 180, 'Redis counter', { w: 170, h: 90, sublabel: 'fleet limit: 100', badge: 'n = 0' });
const l5core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 340, 'CLIENTS'),
  zone('z-svc', 200, 20, 220, 340, 'THIS SERVICE'),
  u5, r15, r25, r35,
  edge('e-1', 'u', 'r1', { label: 'req' }),
  edge('e-2', 'u', 'r2', { label: 'req' }),
  edge('e-3', 'u', 'r3', { label: 'req' }),
];

const distributedLesson: Lesson = {
  id: 'l-rl-5',
  title: 'Distributed limiters',
  minutes: 7,
  summary:
    'Behind a load balancer the count must live in one place: atomic central check-and-decrement fixes the 3x leak at the price of a round trip and a new failure mode.',
  code: [{ file: 'redis_counter.py', lang: 'python', source: REDIS_COUNTER }],
  sources: [
    { title: 'Stripe: Rate limits', url: 'https://docs.stripe.com/rate-limits' },
    { title: 'NGINX: ngx_http_limit_req_module', url: 'https://nginx.org/en/docs/http/ngx_http_limit_req_module.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Redis RTT', cost: '429s' },
  steps: [
    {
      id: 'rl5-1',
      beat: 'problem',
      label: 'Three replicas, three counters',
      description:
        'The limiter worked perfectly on one box. Behind the load balancer, every replica brings its own counter with it.',
      metrics: { context: '3 counters', cost: '-' },
      scene: withStates(
        scene(
          ...l5core,
          token('t1', 'req', { on: 'e-1', t: 0.5 }, { state: 'accent' }),
          token('t2', 'req', { on: 'e-2', t: 0.4 }),
          token('t3', 'req', { on: 'e-3', t: 0.6 }),
          note('n1', 185, 365, 'The limiter worked on one box. Behind the balancer, every replica brings its own counter.', { w: 250, title: 'The fleet', state: 'accent' }),
        ),
        { r1: 'active', r2: 'active', r3: 'active', u: 'active' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [6, 7] },
    },
    {
      id: 'rl5-2',
      beat: 'technique',
      label: 'The 3x leak',
      description:
        'Each replica happily allows its own 100. The fleet allows 300 against a limit of 100, and no single box knows anything is wrong.',
      metrics: { context: '300 allowed', cost: '3x leak' },
      scene: withStates(
        scene(
          ...l5core,
          token('t1', 'req', { at: 'r1' }, { state: 'success' }),
          token('t2', 'req', { at: 'r2' }, { state: 'success' }),
          token('t3', 'req', { at: 'r3' }, { state: 'success' }),
          note('n2', 185, 365, 'Each replica allows its own 100: the fleet allows 300 against a limit of 100.', { w: 250, title: 'The leak', state: 'error' }),
        ),
        { r1: 'success', r2: 'success', r3: 'success' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [8] },
    },
    {
      id: 'rl5-3',
      beat: 'technique',
      label: 'One counter, one place',
      description:
        'Move the count to Redis: every replica asks the same number before serving, and the fleet shares one truth.',
      metrics: { context: '1 counter', cost: '-' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          badge(db5, 'db', 'n = 100'), op5,
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          note('n3', 470, 15, 'One counter in Redis; every replica asks it before serving a request.', { w: 270, title: 'Centralized', state: 'accent' }),
        ),
        { db: 'accent', op: 'dim', r1: 'dim', r2: 'dim', r3: 'dim' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [20, 21, 22] },
    },
    {
      id: 'rl5-4',
      beat: 'technique',
      label: 'Check and decrement',
      description:
        'One atomic command: test that n is positive and subtract, or refuse. No gap between the read and the write.',
      metrics: { context: 'n = 99', cost: '+2ms' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'n = 99'),
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          edge('e-od', 'op', 'db', { label: 'n--', dashed: true }),
          token('t-d', 'DECR', { on: 'e-1r', t: 0.6 }, { state: 'accent' }),
          note('n4', 185, 365, 'One atomic command: test n > 0 and subtract, or refuse. No gap, no race.', { w: 250, title: 'Atomic', state: 'accent' }),
        ),
        { op: 'accent', 'e-1r': 'active' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [25, 26, 27, 28] },
    },
    {
      id: 'rl5-5',
      beat: 'case',
      label: 'The race, replayed',
      description:
        'Without atomicity: two replicas read n = 1, both decide allow, both decrement. The counter goes negative and the limit leaks.',
      metrics: { context: 'n = -1', cost: '1 leaked' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'n = -1'),
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          edge('e-od', 'op', 'db', { label: 'n--', dashed: true }),
          token('t-a', 'GET n=1', { on: 'e-1r', t: 0.5 }, { state: 'error' }),
          token('t-b', 'GET n=1', { on: 'e-2r', t: 0.5 }, { state: 'error' }),
          note('n5', 185, 365, 'Two replicas read n = 1, both decide allow, both decrement: the limit leaks.', { w: 250, title: 'The race', state: 'error' }),
        ),
        { db: 'error', r1: 'error', r2: 'error' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [12, 13, 14, 15] },
    },
    {
      id: 'rl5-6',
      beat: 'technique',
      label: 'Make it one command',
      description:
        'Redis runs one command at a time, so a check-and-decrement as a single op -- INCR then test, or a Lua script -- leaves no gap.',
      metrics: { context: 'atomic', cost: '+2ms' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'n = 0'),
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          edge('e-od', 'op', 'db', { label: 'n--', dashed: true }),
          token('t-d', 'DECR', { on: 'e-2r', t: 0.6 }, { state: 'accent' }),
          note('n6', 185, 365, 'Redis runs one command at a time: a single check-and-decr leaves no gap.', { w: 250, title: 'Fixed', state: 'accent' }),
        ),
        { op: 'accent', db: 'accent' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [32, 33, 34] },
    },
    {
      id: 'rl5-7',
      beat: 'technique',
      label: 'The latency bill',
      description:
        'Every request now pays a network round trip to the counter before it can be served. At ten thousand rps, that is real money.',
      metrics: { context: '1 RTT/req', cost: '+2ms p95' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'n = 46'),
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          edge('e-od', 'op', 'db', { label: 'n--', dashed: true }),
          token('t-r', 'req', { on: 'e-2r', t: 0.4 }, { state: 'accent' }),
          note('n7', 185, 365, 'Every request pays a round trip to the counter; at 10k rps that is real cost.', { w: 250, title: 'The bill', state: 'accent' }),
        ),
        { db: 'active', op: 'active' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [2] },
    },
    {
      id: 'rl5-8',
      beat: 'case',
      label: 'Redis falls over',
      description:
        'Counter down: fail open and serve without limits, or fail closed and refuse everyone? Pick deliberately, not by accident.',
      metrics: { context: 'down', cost: 'all or nothing' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'down'),
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          token('t-503', '503', { on: 'e-2r', t: 0.7 }, { state: 'error' }),
          note('n8', 185, 365, 'Counter down: fail open (no limits) or fail closed (all 429)? Choose on purpose.', { w: 250, title: 'Down', state: 'error' }),
        ),
        { db: 'error', r2: 'error' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [30] },
    },
    {
      id: 'rl5-9',
      beat: 'technique',
      label: 'Absorb shocks locally',
      description:
        'Hybrid: serve from a local bucket and sync deltas to Redis once a second. Blips in the center stop mattering.',
      metrics: { context: 'local + sync', cost: '+0ms' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                ...l5core,
                zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
                op5, badge(db5, 'db', 'n = 46'),
                edge('e-1r', 'r1', 'op', { label: 'sync', dashed: true }),
                edge('e-2r', 'r2', 'op', { label: 'sync', dashed: true }),
                edge('e-3r', 'r3', 'op', { label: 'sync', dashed: true }),
                note('n9', 185, 365, 'Hybrid: serve from a local bucket, sync to Redis every second. Blips stop mattering.', { w: 250, title: 'Hybrid', state: 'accent' }),
              ),
              { r1: 'accent', r2: 'accent', r3: 'accent', db: 'success' },
            ),
            'r1', '18 / 100',
          ),
          'r2', '18 / 100',
        ),
        'r3', '18 / 100',
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [7] },
    },
    {
      id: 'rl5-10',
      beat: 'insight',
      label: 'One number, one place',
      description:
        'A limit is only real if the count lives in exactly one place. Every replica-local copy is a cache, and caches drift.',
      metrics: { context: '1 source', cost: '-' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'n = 46'),
          edge('e-1r', 'r1', 'op', { label: 'sync', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'sync', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'sync', dashed: true }),
          note('n10', 185, 365, 'A limit is real only if the count lives in one place; local copies are caches.', { w: 250, title: 'The insight', state: 'accent' }),
        ),
        { db: 'accent', r1: 'dim', r2: 'dim', r3: 'dim', op: 'dim' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [20, 25] },
    },
    {
      id: 'rl5-11',
      beat: 'case',
      label: 'The hot key',
      description:
        'One hot tenant hammers one DECR key thousands of times a second, and the centralizer becomes the bottleneck. Shard the counter.',
      metrics: { context: 'hot key', cost: 'redis CPU' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'CPU 100%'),
          edge('e-1r', 'r1', 'op', { label: 'ask', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'ask', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'ask', dashed: true }),
          edge('e-od', 'op', 'db', { label: 'n--', dashed: true }),
          token('t-h1', 'DECR', { on: 'e-1r', t: 0.5 }, { state: 'error' }),
          token('t-h2', 'DECR', { on: 'e-2r', t: 0.6 }, { state: 'error' }),
          note('n11', 185, 365, 'One hot tenant hammers one key: shard the counter across k keys, sum on read.', { w: 250, title: 'Hot key', state: 'error' }),
        ),
        { db: 'error', op: 'error' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [25, 30] },
    },
    {
      id: 'rl5-12',
      beat: 'recap',
      label: 'The fleet, in one picture',
      description:
        'Centralize the count, decrement atomically, and let local buckets absorb the blips. That is a distributed limiter.',
      metrics: { context: '1 source', cost: '-' },
      scene: withStates(
        scene(
          ...l5core,
          zone('z-redis', 460, 60, 290, 250, 'CENTRAL STORE'),
          op5, badge(db5, 'db', 'n = 46'),
          edge('e-1r', 'r1', 'op', { label: 'sync', dashed: true }),
          edge('e-2r', 'r2', 'op', { label: 'sync', dashed: true }),
          edge('e-3r', 'r3', 'op', { label: 'sync', dashed: true }),
          note('nr1', 185, 365, 'The count lives in one place, not in every replica.', { w: 250, title: '1 · Centralize' }),
          note('nr2', 470, 15, 'Check and decrement as one atomic command.', { w: 270, title: '2 · Atomize' }),
          note('nr3', 470, 320, 'Local buckets plus periodic sync absorb Redis blips.', { w: 270, title: '3 · Absorb', state: 'accent' }),
        ),
        { db: 'success', op: 'success' },
      ),
      codeRef: { file: 'redis_counter.py', highlightLines: [25, 26] },
    },
  ],
};

/* ── l-rl-6: Retry storms and jittered backoff ────────────────────────── */

const BACKOFF = `# backoff.py -- exponential backoff with full jitter (the AWS pattern).
# The wait grows 2^n and is capped; jitter breaks synchronized retries.

import random

def backoff_waits(attempts=5, base=0.5, cap=8.0):
    """Sleep before retry n: base * 2**n, capped so retries stay bounded."""
    return [min(cap, base * 2 ** n) for n in range(attempts)]   # .5 1 2 4 8

def jittered(attempts=5, base=0.5, cap=8.0, seed=7):
    rng = random.Random(seed)
    # full jitter: uniform in [0, wait) -- everyone wakes at a different time
    return [round(rng.uniform(0, w), 2) for w in backoff_waits(attempts, base, cap)]

plain = backoff_waits()
print("no jitter :", plain)       # every client sleeps the SAME amounts...
print("jittered  :", jittered())  # ...so they all wake together: one pulse.

# Cap the attempts too: five tries, then give up and surface the error.
for i, w in enumerate(backoff_waits(attempts=3)):
    print(f"attempt {i + 1} after {w}s")
`;

const u16 = node('user', 'u1', 40, 60, 'client 1');
const u26 = node('user', 'u2', 40, 170, 'client 2');
const u36 = node('user', 'u3', 40, 280, 'client 3');
const svc6 = node('rect', 'svc', 295, 130, 'api', { w: 170, h: 100, sublabel: 'capacity 100 rps', badge: 'p95 200ms' });
const dep6 = node('cloud', 'dep', 605, 140, 'dependency', { w: 110, h: 70, badge: 'healthy' });
const l6core: SceneElement[] = [
  zone('z-clients', 15, 25, 170, 340, 'CLIENTS'),
  zone('z-svc', 270, 30, 200, 300, 'THIS SERVICE'),
  zone('z-up', 580, 30, 150, 300, 'UPSTREAM'),
  u16, u26, u36,
  edge('e-1', 'u1', 'svc', { label: 'req' }),
  edge('e-2', 'u2', 'svc', { label: 'req' }),
  edge('e-3', 'u3', 'svc', { label: 'req' }),
  edge('e-sd', 'svc', 'dep', { label: 'call', dashed: true }),
  edge('e-ds', 'dep', 'svc', { label: '503', dashed: true, curve: 0.2 }),
];

const retryLesson: Lesson = {
  id: 'l-rl-6',
  title: 'Retry storms and jittered backoff',
  minutes: 7,
  summary:
    'Retries multiply load exactly when capacity is lowest; exponential backoff caps attempts and jitter spreads the synchronized pulse into absorbable noise.',
  code: [{ file: 'backoff.py', lang: 'python', source: BACKOFF }],
  sources: [
    { title: 'AWS: Retry backoff pattern', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/retry-backoff.html' },
    { title: 'MDN: 429 Too Many Requests', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Retry amp', cost: 'p95' },
  steps: [
    {
      id: 'rl6-1',
      beat: 'problem',
      label: 'The dependency hiccups',
      description:
        'An upstream dependency slows down. Calls time out, the service starts answering 503, and every client on the other side notices.',
      metrics: { context: 'dep slow', cost: '503s begin' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 2s'),
          badge(dep6, 'dep', 'slow'),
          token('t-e', '503', { on: 'e-ds', t: 0.5 }, { state: 'error' }),
          note('n1', 190, 375, 'An upstream slows; calls time out and the service answers 503.', { w: 250, title: 'The hiccup', state: 'error' }),
        ),
        { dep: 'error', svc: 'active', 'e-ds': 'active' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [1, 2] },
    },
    {
      id: 'rl6-2',
      beat: 'technique',
      label: 'Clients retry',
      description:
        'Every client library retries by default. Each failed request quietly becomes a brand new arrival a moment later.',
      metrics: { context: '1x', cost: '2x load' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 2s'),
          badge(dep6, 'dep', 'slow'),
          token('t-r1', 'retry 1x', { on: 'e-1', t: 0.6 }, { state: 'accent' }),
          note('n2', 190, 375, 'Every client library retries: each failure becomes a new arrival.', { w: 250, title: 'Retry 1x', state: 'accent' }),
        ),
        { u1: 'active', 'e-1': 'active' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [15, 16] },
    },
    {
      id: 'rl6-3',
      beat: 'technique',
      label: 'Load multiplies',
      description:
        'Two failed attempts hide behind every slow one: arrivals double while capacity stays exactly where it was.',
      metrics: { context: '2x', cost: '4x load' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 5s'),
          badge(dep6, 'dep', 'slow'),
          token('t-r2', 'retry 2x', { on: 'e-2', t: 0.6 }, { state: 'accent' }),
          token('t-r3', 'retry 2x', { on: 'e-3', t: 0.6 }, { state: 'accent' }),
          note('n3', 190, 375, 'Two failed attempts behind every slow one: arrivals double, capacity does not.', { w: 250, title: 'Retry 2x', state: 'accent' }),
        ),
        { u2: 'active', u3: 'active', 'e-2': 'active', 'e-3': 'active' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [8] },
    },
    {
      id: 'rl6-4',
      beat: 'technique',
      label: 'Then it compounds',
      description:
        'Retries of retries: four times the traffic against a service that now has less usable capacity than when this started.',
      metrics: { context: '4x', cost: 'self-DDoS' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 9s'),
          badge(dep6, 'dep', 'slow'),
          token('t-r4', 'retry 4x', { on: 'e-1', t: 0.5 }, { state: 'error' }),
          token('t-r2', 'retry 2x', { on: 'e-2', t: 0.6 }, { state: 'error' }),
          note('n4', 190, 375, 'Retries of retries: 4x the traffic against a service with less capacity.', { w: 250, title: 'The storm', state: 'error' }),
        ),
        { svc: 'error', 'e-1': 'error' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [8, 16] },
    },
    {
      id: 'rl6-5',
      beat: 'technique',
      label: 'The synchronized wave',
      description:
        'Similar client timeouts mean retries land together: one pulse that beats the service like a drum, exactly when it cannot absorb it.',
      metrics: { context: 'pulsed', cost: 'wave every 2s' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 9s'),
          badge(dep6, 'dep', 'slow'),
          token('w1', 'retry', { on: 'e-1', t: 0.85 }, { state: 'accent' }),
          token('w2', 'retry', { on: 'e-2', t: 0.85 }, { state: 'accent' }),
          token('w3', 'retry', { on: 'e-3', t: 0.85 }, { state: 'accent' }),
          note('n5', 480, 350, 'Similar timeouts mean retries land together: one pulse, like a drumbeat.', { w: 250, title: 'The wave', state: 'error' }),
        ),
        { svc: 'error' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [16] },
    },
    {
      id: 'rl6-6',
      beat: 'technique',
      label: 'Jitter spreads the pulse',
      description:
        'Add a random delay to each retry: the wave becomes scattered noise that a recovering service can actually absorb.',
      metrics: { context: 'spread', cost: 'no pulse' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 5s'),
          badge(dep6, 'dep', 'slow'),
          token('j1', 'retry', { on: 'e-2', t: 0.25 }, { state: 'accent' }),
          token('j2', 'retry', { on: 'e-2', t: 0.5 }, { state: 'accent' }),
          token('j3', 'retry', { on: 'e-2', t: 0.7 }, { state: 'accent' }),
          token('j4', 'retry', { on: 'e-2', t: 0.9 }, { state: 'accent' }),
          note('n6', 480, 350, 'A random delay per retry turns the wave into spread-out noise.', { w: 250, title: 'Jitter', state: 'accent' }),
        ),
        { u2: 'active', 'e-2': 'active' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [10, 11, 12, 13] },
    },
    {
      id: 'rl6-7',
      beat: 'technique',
      label: 'Exponential backoff',
      description:
        'Double the wait each attempt: 1s, 2s, 4s, 8s -- and stop after five tries. Effort drops as failure persists.',
      metrics: { context: '2^n', cost: 'capped at 5' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 5s'),
          badge(dep6, 'dep', 'slow'),
          token('b1', 'wait 1s', { on: 'e-3', t: 0.3 }, { state: 'accent' }),
          token('b2', 'wait 2s', { on: 'e-3', t: 0.55 }, { state: 'accent' }),
          token('b3', 'wait 4s', { on: 'e-3', t: 0.8 }, { state: 'accent' }),
          note('n7', 480, 350, 'Double the wait each attempt: 1s, 2s, 4s, 8s -- stop after five tries.', { w: 250, title: 'Backoff', state: 'accent' }),
        ),
        { u3: 'active', 'e-3': 'active' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [6, 7, 8] },
    },
    {
      id: 'rl6-8',
      beat: 'insight',
      label: 'Reshaping arrivals',
      description:
        'Backoff and jitter do not reduce failures; they reshape the same retries into traffic the service can survive while it heals.',
      metrics: { context: 'shaped', cost: 'healing' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 400ms'),
          badge(dep6, 'dep', 'recovering'),
          token('b3', 'wait 4s', { on: 'e-3', t: 0.8 }, { state: 'dim' }),
          note('n8', 190, 375, 'Backoff and jitter do not reduce failures; they spread them into survivable traffic.', { w: 250, title: 'The insight', state: 'accent' }),
        ),
        { svc: 'success', dep: 'dim' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [1, 2] },
    },
    {
      id: 'rl6-9',
      beat: 'case',
      label: 'Retries without end',
      description:
        'No attempt cap: the client retries forever, the storm never dies down, and the service never gets the quiet it needs.',
      metrics: { context: 'uncapped', cost: 'storm' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 9s'),
          badge(dep6, 'dep', 'slow'),
          token('t-i1', 'retry 7', { on: 'e-1', t: 0.6 }, { state: 'error' }),
          token('t-i2', 'retry 8', { on: 'e-1', t: 0.8 }, { state: 'error' }),
          note('n9', 190, 375, 'No attempt cap: the client retries forever and the storm never ends.', { w: 250, title: 'Forever', state: 'error' }),
        ),
        { svc: 'error', 'e-1': 'error' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [19, 20] },
    },
    {
      id: 'rl6-10',
      beat: 'case',
      label: 'Retry a payment twice',
      description:
        'Retrying a non-idempotent POST can charge a card twice. Make writes idempotent, or retry only reads.',
      metrics: { context: 'POST', cost: '2 charges' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 5s'),
          badge(dep6, 'dep', 'charged twice'),
          token('dup', '2x charge', { on: 'e-ds', t: 0.5 }, { state: 'error' }),
          note('n10', 190, 375, 'Retrying a non-idempotent POST can charge a card twice.', { w: 250, title: 'Idempotency', state: 'error' }),
        ),
        { dep: 'error' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [2] },
    },
    {
      id: 'rl6-11',
      beat: 'technique',
      label: 'Honor Retry-After',
      description:
        'When the service says wait 30 seconds, waiting 30 seconds is the cheapest retry policy anyone has invented.',
      metrics: { context: 'told', cost: 'obey' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 5s'),
          badge(dep6, 'dep', 'recovering'),
          token('ra', 'Retry-After: 30', { on: 'e-ds', t: 0.4 }, { state: 'success' }),
          note('n11', 190, 375, 'When the service says wait 30 seconds, waiting 30 seconds is cheapest.', { w: 250, title: 'Retry-After', state: 'success' }),
        ),
        { dep: 'success', svc: 'success' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [7, 8] },
    },
    {
      id: 'rl6-12',
      beat: 'recap',
      label: 'The storm, in one picture',
      description:
        'Cap attempts, back off exponentially, jitter every wait, honor Retry-After, and make writes idempotent. The storm never forms.',
      metrics: { context: 'shaped', cost: 'healing' },
      scene: withStates(
        scene(
          ...l6core,
          badge(svc6, 'svc', 'p95 400ms'),
          badge(dep6, 'dep', 'healthy'),
          note('nr1', 190, 375, 'Five attempts, exponential waits, jittered.', { w: 250, title: '1 · Back off' }),
          note('nr2', 480, 350, 'Randomize every retry; kill the pulse.', { w: 250, title: '2 · Jitter' }),
          note('nr3', 480, 290, 'Honor Retry-After; make writes idempotent.', { w: 250, title: '3 · Obey', state: 'accent' }),
        ),
        { svc: 'success', dep: 'success' },
      ),
      codeRef: { file: 'backoff.py', highlightLines: [6, 13, 19] },
    },
  ],
};

/* ── l-rl-7: Concurrency limits and circuit breakers ──────────────────── */

const CIRCUIT = `// circuit_breaker.ts -- a three-state breaker: closed, open, half-open.
// The trick: only a failing probe keeps the circuit open.

type State = "closed" | "open" | "half-open";

export class Breaker {
  state: State = "closed";
  private failures = 0;
  private openedAt = 0;
  constructor(private threshold = 5, private cooldownMs = 10_000) {}

  allow(now: number): boolean {
    if (this.state === "open") {
      if (now - this.openedAt >= this.cooldownMs) this.state = "half-open"; // probe time
      else return false;               // fail fast: no call, no wait, no worker held
    }
    return true;                       // closed always; half-open admits the probe
  }

  record(ok: boolean, now: number): void {
    if (ok) {
      this.state = "closed";           // one healthy reply heals everything
      this.failures = 0;
      return;
    }
    this.failures++;
    if (this.state === "half-open" || this.failures >= this.threshold) {
      this.state = "open";             // a failing probe re-opens instantly
      this.openedAt = now;
    }
  }
}

const b = new Breaker(3, 5_000);
[false, false, false].forEach((ok) => b.record(ok, 0));
console.log(b.state, b.allow(1_000));   // open false
console.log(b.state, b.allow(6_000));   // half-open true -- the one probe
b.record(false, 6_001);
console.log(b.state, b.allow(6_500));   // open false again
b.record(true, 16_000);
console.log(b.state);                   // closed
`;

const u7 = node('user', 'u', 45, 150, 'clients');
const g7 = node('diamond', 'g', 225, 60, 'Allow?', { w: 110, h: 80 });
const infl7 = node('list', 'infl', 215, 190, 'in-flight', { w: 160, h: 70, sublabel: 'cap 10', badge: '8 / 10' });
const q7 = node('list', 'q', 215, 300, 'waiters', { w: 160, h: 60, badge: '5 waiting' });
const dep7 = node('cloud', 'dep', 545, 110, 'payments-api', { w: 150, h: 80, badge: 'healthy' });
const cb7 = node('rect', 'cb', 545, 260, 'circuit', { w: 150, h: 70, sublabel: 'errors 2%', badge: 'CLOSED' });
const cb61 = node('rect', 'cb', 545, 260, 'circuit', { w: 150, h: 70, sublabel: 'errors 61%', badge: 'CLOSED' });
const cbTrip = node('rect', 'cb', 545, 260, 'circuit', { w: 150, h: 70, sublabel: 'tripped', badge: 'OPEN' });
const cbTh = node('rect', 'cb', 545, 260, 'circuit', { w: 150, h: 70, sublabel: 'threshold 2', badge: 'OPEN' });
const l7core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 290, 'CLIENTS'),
  zone('z-svc', 200, 25, 240, 390, 'THIS SERVICE'),
  zone('z-up', 520, 25, 220, 390, 'UPSTREAM'),
  u7, g7,
  edge('e-ug', 'u', 'g', { label: 'req' }),
];

const breakerLesson: Lesson = {
  id: 'l-rl-7',
  title: 'Concurrency limits and circuit breakers',
  minutes: 7,
  summary:
    'Concurrency limits stop a slow dependency from hogging every worker; a circuit breaker trips on error rate, waits, probes once, and closes again on proof of health.',
  code: [{ file: 'circuit_breaker.ts', lang: 'ts', source: CIRCUIT }],
  sources: [
    { title: 'AWS: Retry backoff pattern', url: 'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/retry-backoff.html' },
    { title: 'MDN: 429 Too Many Requests', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'In-flight', cost: 'Error rate' },
  steps: [
    {
      id: 'rl7-1',
      beat: 'problem',
      label: 'The hang',
      description:
        'A dependency slows and every request holds a worker while it waits. Threads pile up until the whole service hangs, not just the calls that need the dependency.',
      metrics: { context: '30 hung', cost: 'p95 8s' },
      scene: withStates(
        scene(
          ...l7core,
          badge(dep7, 'dep', 'slow'),
          edge('e-id', 'g', 'dep', { label: 'call' }),
          edge('e-di', 'dep', 'g', { label: '503', dashed: true, curve: 0.3 }),
          token('p1', 'call', { x: 430, y: 80 }, { state: 'accent' }),
          token('p2', 'call', { x: 430, y: 130 }, { state: 'accent' }),
          token('p3', 'call', { x: 430, y: 180 }, { state: 'accent' }),
          token('t-e', '503', { on: 'e-di', t: 0.5 }, { state: 'error' }),
          note('n1', 40, 330, 'A dependency slows; every request holds a worker while it waits.', { w: 240, title: 'The hang', state: 'error' }),
        ),
        { u: 'active', dep: 'error' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [1, 2] },
    },
    {
      id: 'rl7-2',
      beat: 'technique',
      label: 'Cap what is in flight',
      description:
        'Count concurrent calls to the dependency and refuse beyond ten. The hang stops spreading; everything past the cap fails fast instead.',
      metrics: { context: '10 / 10', cost: 'fast 503' },
      scene: withStates(
        scene(
          ...l7core,
          badge(infl7, 'infl', '10 / 10'), badge(dep7, 'dep', 'slow'),
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          edge('e-id', 'infl', 'dep', { label: 'call' }),
          token('t1', 'call', { on: 'e-id', t: 0.5 }, { state: 'accent' }),
          token('t-503a', '503', { on: 'e-ug', t: 0.6 }, { state: 'error' }),
          note('n2', 40, 330, 'Count concurrent calls and refuse beyond ten: the hang stops spreading.', { w: 240, title: 'The cap', state: 'accent' }),
        ),
        { infl: 'accent', 'e-gi': 'active' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [12, 15] },
    },
    {
      id: 'rl7-3',
      beat: 'technique',
      label: 'Bound the queue',
      description:
        'Refused requests may wait, but waiters queue with a deadline. A full queue or a timed-out waiter fails fast, same as the cap.',
      metrics: { context: '5 waiting', cost: 'wait 200ms' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, badge(q7, 'q', '5 waiting'), badge(dep7, 'dep', 'slow'),
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          edge('e-gq', 'g', 'q', { label: 'queue', dashed: true }),
          edge('e-id', 'infl', 'dep', { label: 'call' }),
          token('t-w', 'wait', { on: 'e-gq', t: 0.5 }, { state: 'accent' }),
          note('n3', 40, 375, 'Waiters queue with a deadline; a full or timed-out queue fails fast too.', { w: 240, title: 'The queue', state: 'accent' }),
        ),
        { q: 'accent', 'e-gq': 'active', infl: 'dim' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [12, 17] },
    },
    {
      id: 'rl7-4',
      beat: 'technique',
      label: 'Watch the error rate',
      description:
        'A counter next to the dependency tracks failures. At 61 percent errors the caller is paying full price for a broken path.',
      metrics: { context: 'errors 61%', cost: '503s' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, q7,
          badge(cb61, 'cb', 'CLOSED'), badge(dep7, 'dep', 'errors'),
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          edge('e-id', 'infl', 'dep', { label: 'call' }),
          edge('e-di', 'dep', 'infl', { label: '503', dashed: true, curve: 0.3 }),
          edge('e-cbd', 'dep', 'cb', { label: 'errors', dashed: true }),
          token('t-e2', '503', { on: 'e-di', t: 0.5 }, { state: 'error' }),
          note('n4', 40, 375, 'A counter tracks failures: at 61% errors the breaker is about to trip.', { w: 240, title: 'Error rate', state: 'error' }),
        ),
        { cb: 'accent', 'e-cbd': 'active', dep: 'error' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [26, 27] },
    },
    {
      id: 'rl7-5',
      beat: 'technique',
      label: 'The circuit opens',
      description:
        'OPEN rejects instantly, without touching the dependency: no call, no wait, no worker held. The caller learns in a millisecond.',
      metrics: { context: 'OPEN', cost: 'instant 503' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, q7,
          cbTrip,
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          edge('e-cbg', 'cb', 'g', { label: 'trip', dashed: true }),
          token('t-r', '503', { on: 'e-ug', t: 0.5 }, { state: 'error' }),
          note('n5', 40, 375, 'OPEN rejects instantly without touching the dependency: no call, no wait.', { w: 240, title: 'OPEN', state: 'error' }),
        ),
        { cb: 'error', g: 'error', 'e-cbg': 'error' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [27, 28, 29] },
    },
    {
      id: 'rl7-6',
      beat: 'technique',
      label: 'The cooldown',
      description:
        'Nothing flows for ten seconds. The dependency finally gets the quiet it needs, which is the one thing no amount of retrying provides.',
      metrics: { context: 'OPEN 10s', cost: '0 calls' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, q7, badge(cb7, 'cb', 'OPEN 10s'), badge(dep7, 'dep', 'slow'),
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          token('t-quiet', 'quiet', { x: 430, y: 230 }, { state: 'dim' }),
          note('n6', 40, 375, 'Nothing flows for ten seconds; the dependency gets the quiet it needs to heal.', { w: 240, title: 'Cooldown', state: 'accent' }),
        ),
        { cb: 'error', infl: 'dim', q: 'dim', dep: 'dim' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [13, 14, 15] },
    },
    {
      id: 'rl7-7',
      beat: 'technique',
      label: 'Half-open: one probe',
      description:
        'After the cooldown, one probe request is allowed through. Everyone else still waits for the verdict.',
      metrics: { context: 'HALF-OPEN', cost: '1 probe' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, q7, badge(cb7, 'cb', 'HALF-OPEN'), badge(dep7, 'dep', 'slow'),
          edge('e-probe', 'g', 'dep', { label: 'probe', dashed: true }),
          token('t-p', 'probe', { on: 'e-probe', t: 0.5 }, { state: 'accent' }),
          note('n7', 40, 375, 'One probe request is allowed through; everyone else still waits.', { w: 240, title: 'HALF-OPEN', state: 'accent' }),
        ),
        { cb: 'accent', 'e-probe': 'active' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [14, 17] },
    },
    {
      id: 'rl7-8',
      beat: 'technique',
      label: 'Proof, then close',
      description:
        'The probe comes back healthy, so the circuit closes and full traffic resumes. Proof, not hope, reopens the door.',
      metrics: { context: 'CLOSED', cost: '200 OK' },
      scene: withStates(
        scene(
          ...l7core,
          badge(cb7, 'cb', 'CLOSED'), badge(dep7, 'dep', 'healthy'),
          badge(infl7, 'infl', '4 / 10'),
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          edge('e-id', 'infl', 'dep', { label: 'call' }),
          token('t-ok', '200', { on: 'e-id', t: 0.5 }, { state: 'success' }),
          note('n8', 40, 330, 'A healthy probe closes the circuit and full traffic resumes.', { w: 240, title: 'CLOSED', state: 'success' }),
        ),
        { cb: 'success', dep: 'success', infl: 'success' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [21, 22, 23] },
    },
    {
      id: 'rl7-9',
      beat: 'insight',
      label: 'Fail fast, heal apart',
      description:
        'The breaker protects both sides at once: the caller stops paying for a broken path, and the dependency gets time to recover.',
      metrics: { context: 'both sides', cost: '-' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, badge(cb7, 'cb', 'CLOSED'), badge(dep7, 'dep', 'healthy'),
          edge('e-id', 'infl', 'dep', { label: 'call' }),
          edge('e-cbd', 'dep', 'cb', { label: 'errors', dashed: true }),
          note('n9', 40, 330, 'The breaker protects the caller from hanging and the dependency from traffic.', { w: 240, title: 'Both sides', state: 'accent' }),
        ),
        { cb: 'accent', g: 'dim', dep: 'dim' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [1, 2] },
    },
    {
      id: 'rl7-10',
      beat: 'case',
      label: 'Trips on one blip',
      description:
        'A threshold too tight: one blip opens the circuit and healthy traffic fails for ten seconds. Add hysteresis and minimum throughput.',
      metrics: { context: '1 blip', cost: 'false OPEN' },
      scene: withStates(
        scene(
          ...l7core,
          infl7,
          cbTh,
          edge('e-cbg', 'cb', 'g', { label: 'trip', dashed: true }),
          token('t-r2', '503', { on: 'e-ug', t: 0.5 }, { state: 'error' }),
          note('n10', 40, 330, 'One blip opens the circuit and healthy traffic fails for ten seconds.', { w: 240, title: 'Too eager', state: 'error' }),
        ),
        { cb: 'error', g: 'error' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [10] },
    },
    {
      id: 'rl7-11',
      beat: 'case',
      label: 'The probe storm',
      description:
        'A half-open state that admits many probes fails them all at once and re-opens. One probe at a time, or the breaker thrashes.',
      metrics: { context: '8 probes', cost: 're-OPEN' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, badge(cb7, 'cb', 'HALF-OPEN x8'), badge(dep7, 'dep', 'slow'),
          edge('e-probe', 'g', 'dep', { label: 'probe', dashed: true }),
          token('pr1', 'probe', { on: 'e-probe', t: 0.3 }, { state: 'error' }),
          token('pr2', 'probe', { on: 'e-probe', t: 0.5 }, { state: 'error' }),
          token('pr3', 'probe', { on: 'e-probe', t: 0.7 }, { state: 'error' }),
          note('n11', 40, 330, 'Half-open that admits many probes fails them all at once and re-opens.', { w: 240, title: 'Probe storm', state: 'error' }),
        ),
        { cb: 'error', dep: 'error', 'e-probe': 'error' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [17] },
    },
    {
      id: 'rl7-12',
      beat: 'recap',
      label: 'The breaker, in one picture',
      description:
        'Bound in-flight calls per dependency, trip on error rate, and probe alone before closing. Fast failure is a feature.',
      metrics: { context: 'CLOSED', cost: '200 OK' },
      scene: withStates(
        scene(
          ...l7core,
          infl7, badge(cb7, 'cb', 'CLOSED'), badge(dep7, 'dep', 'healthy'),
          edge('e-gi', 'g', 'infl', { label: 'acquire', dashed: true }),
          edge('e-id', 'infl', 'dep', { label: 'call' }),
          edge('e-cbd', 'dep', 'cb', { label: 'errors', dashed: true }),
          note('nr1', 40, 320, 'Bound in-flight per dependency; queue with a deadline.', { w: 240, title: '1 · Cap' }),
          note('nr2', 450, 380, 'Open on error rate; reject in a millisecond.', { w: 250, title: '2 · Trip' }),
          note('nr3', 40, 375, 'One probe, then close on proof.', { w: 240, title: '3 · Probe', state: 'accent' }),
        ),
        { cb: 'success', dep: 'success', infl: 'success' },
      ),
      codeRef: { file: 'circuit_breaker.ts', highlightLines: [12, 21, 27] },
    },
  ],
};

/* ── l-rl-8: Quotas, tiers and honest 429s ────────────────────────────── */

const HONEST_429 = `// honest429.ts -- a 429 is a contract, not a shrug: say which dial, say when.

interface Quota {
  used: number;
  monthly: number;        // the slow dial: per billing period
  burstRemaining: number; // the fast dial: per second
}

interface LimitResult {
  status: number;
  headers: Record<string, string>;
}

function check(q: Quota, retryAfter = 12): LimitResult {
  if (q.burstRemaining <= 0) {
    return {
      status: 429,
      headers: {
        "Retry-After": String(retryAfter),          // RFC 6585: when to come back
        "X-RateLimit-Limit": "100",
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(retryAfter),
      },
    };
  }
  if (q.used >= q.monthly) {
    return {
      status: 429,                                   // same code, different story
      headers: { "Retry-After": "86400", "X-Quota-Reset": "2027-02-01T00:00:00Z" },
    };
  }
  return { status: 200, headers: { "X-RateLimit-Remaining": String(q.burstRemaining - 1) } };
}

console.log(check({ used: 10, monthly: 1000, burstRemaining: 0 }));
console.log(check({ used: 1000, monthly: 1000, burstRemaining: 5 }));
`;

const u8 = node('user', 'u', 45, 110, 'tenant A', { sublabel: 'one client' });
const g8 = node('diamond', 'g', 235, 110, 'Allow?', { w: 120, h: 90 });
const bkt8 = node('list', 'bkt', 420, 55, 'burst bucket', { w: 170, h: 70, sublabel: 'per second', badge: '18 / 20' });
const quota8 = node('doc', 'quota', 420, 175, 'monthly quota', { w: 170, h: 80, badge: '2.0M / 2.0M' });
const tier8 = node('pill', 'tier', 645, 80, 'tier: pro', { w: 95, badge: 'r 50/s' });
const resp8 = node('doc', 'resp', 230, 300, 'HTTP/1.1 429', { w: 190, h: 110, sublabel: 'Retry-After: 12' });
const l8core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 240, 'CLIENTS'),
  zone('z-limits', 400, 30, 220, 240, 'TWO DIALS'),
  zone('z-tier', 635, 40, 110, 140, 'TIERS'),
  u8, g8, bkt8, quota8, tier8, resp8,
  edge('e-ug', 'u', 'g', { label: 'req' }),
  edge('e-gb', 'g', 'bkt', { label: 'burst check', dashed: true }),
  edge('e-gq', 'g', 'quota', { label: 'quota check', dashed: true }),
  edge('e-gu', 'g', 'u', { label: 'reply', curve: 0.3 }),
  edge('e-gr', 'g', 'resp', { label: 'denied', dashed: true }),
];

const quotaLesson: Lesson = {
  id: 'l-rl-8',
  title: 'Quotas, tiers and honest 429s',
  minutes: 5,
  summary:
    'Burst limits and monthly quotas are different dials, and an honest 429 carries Retry-After and remaining-count headers so clients can behave.',
  code: [{ file: 'honest_429.ts', lang: 'ts', source: HONEST_429 }],
  sources: [
    { title: 'MDN: 429 Too Many Requests', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429' },
    { title: 'RFC 6585: Additional HTTP Status Codes', url: 'https://www.rfc-editor.org/rfc/rfc6585' },
    { title: 'Stripe: Rate limits', url: 'https://docs.stripe.com/rate-limits' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Quota', cost: '429 rate' },
  steps: [
    {
      id: 'rl8-1',
      beat: 'problem',
      label: 'Passing bursts, failing months',
      description:
        'The per-second limit is fine but the month is spent: every request fails, and nothing in the reply says why or for how long.',
      metrics: { context: 'quota 100%', cost: '429s' },
      scene: withStates(
        scene(
          ...l8core,
          token('t1', 'req', { on: 'e-ug', t: 0.5 }, { state: 'accent' }),
          note('n1', 180, 40, 'The per-second limit is fine but the month is spent; the client cannot tell why.', { w: 200, title: 'The confusion', state: 'error' }),
        ),
        { quota: 'error', g: 'active' },
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [26, 27] },
    },
    {
      id: 'rl8-2',
      beat: 'technique',
      label: 'Two dials, one limit',
      description:
        'A burst limit protects right now; a quota protects the business model. They fail differently, so enforce both.',
      metrics: { context: '2 dials', cost: '-' },
      scene: withStates(
        scene(
          ...l8core,
          note('n2', 180, 40, 'A burst limit protects right now; a quota protects the business model.', { w: 200, title: 'Two dials', state: 'accent' }),
        ),
        { bkt: 'accent', quota: 'accent' },
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [5, 6] },
    },
    {
      id: 'rl8-3',
      beat: 'technique',
      label: 'Tiers price the limits',
      description:
        'Free, pro, enterprise: each tier is a different rate, burst and quota. Stripe publishes exactly these numbers per API resource.',
      metrics: { context: 'tier pro', cost: '-' },
      scene: badge(
        patch(
          patch(
            withStates(
              scene(
                ...l8core,
                note('n3', 180, 40, 'Free, pro, enterprise: each tier is a different rate, burst and quota.', { w: 200, title: 'Tiers', state: 'accent' }),
              ),
              { tier: 'accent' },
            ),
            'bkt',
            { sublabel: 'tier pro' },
          ),
          'quota',
          { badge: '10M / 10M' },
        ),
        'bkt',
        '50 / 50',
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [3, 4, 5, 6] },
    },
    {
      id: 'rl8-4',
      beat: 'technique',
      label: 'The honest 429',
      description:
        'A useful 429 says which dial tripped and when to come back. The reply itself carries the guidance.',
      metrics: { context: '429 + headers', cost: 'honest' },
      scene: withStates(
        scene(
          ...l8core,
          token('t-429', '429', { on: 'e-gr', t: 0.5 }, { state: 'accent' }),
          note('n4', 180, 40, 'A useful 429 says which dial tripped and when to come back.', { w: 200, title: 'Honest 429', state: 'accent' }),
        ),
        { resp: 'accent', 'e-gr': 'active' },
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [16, 17, 18, 19] },
    },
    {
      id: 'rl8-5',
      beat: 'technique',
      label: 'Headers are the contract',
      description:
        'Retry-After: when to return. X-RateLimit-Remaining: what is left. Send them on every reply, not just failures.',
      metrics: { context: '3 headers', cost: '-' },
      scene: patch(
        withStates(
          scene(
            ...l8core,
            note('n5', 180, 40, 'Retry-After and remaining-count headers on every reply, not just failures.', { w: 200, title: 'The contract', state: 'accent' }),
          ),
          { resp: 'active' },
        ),
        'resp',
        { sublabel: 'X-RateLimit-Remaining: 0' },
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [19, 20, 21, 22] },
    },
    {
      id: 'rl8-6',
      beat: 'technique',
      label: 'The client obeys',
      description:
        'A client that reads Retry-After fires one request in twelve seconds instead of fifty blind ones. The storm never forms.',
      metrics: { context: '1 retry', cost: 'no storm' },
      scene: badge(
        withStates(
          scene(
            ...l8core,
            token('t-wait', 'wait 12s', { on: 'e-gu', t: 0.5 }, { state: 'success' }),
            note('n6', 180, 40, 'A client that reads Retry-After fires one request instead of fifty blind ones.', { w: 200, title: 'Obedience', state: 'success' }),
          ),
          { bkt: 'success', 'e-gu': 'active' },
        ),
        'bkt', '20 / 20',
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [32, 35] },
    },
    {
      id: 'rl8-7',
      beat: 'insight',
      label: '429 as API design',
      description:
        'RFC 6585 exists precisely so a rate-limited reply can carry this guidance: 429 Too Many Requests, with headers that machines can read.',
      metrics: { context: 'RFC 6585', cost: '-' },
      scene: withStates(
        scene(
          ...l8core,
          note('n7', 180, 40, 'RFC 6585 made 429 official so rate-limit replies could be machine-readable.', { w: 200, title: 'The RFC', state: 'accent' }),
        ),
        { resp: 'accent', g: 'dim', bkt: 'dim', quota: 'dim', tier: 'dim' },
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [1] },
    },
    {
      id: 'rl8-8',
      beat: 'case',
      label: 'The silent 429',
      description:
        'No headers, no reason: clients retry blind, and the limiter becomes a retry multiplier against itself.',
      metrics: { context: 'blind', cost: 'storm' },
      scene: withStates(
        scene(
          zone('z-clients', 15, 25, 150, 240, 'CLIENTS'),
          zone('z-limits', 400, 30, 220, 240, 'TWO DIALS'),
          zone('z-tier', 635, 40, 110, 140, 'TIERS'),
          u8, g8, bkt8, quota8, tier8,
          edge('e-ug', 'u', 'g', { label: 'req' }),
          edge('e-gb', 'g', 'bkt', { label: 'burst check', dashed: true }),
          edge('e-gq', 'g', 'quota', { label: 'quota check', dashed: true }),
          edge('e-gu', 'g', 'u', { label: 'reply', curve: 0.3 }),
          token('blind1', 'retry', { on: 'e-ug', t: 0.4 }, { state: 'error' }),
          token('blind2', 'retry', { on: 'e-ug', t: 0.6 }, { state: 'error' }),
          token('blind3', 'retry', { on: 'e-ug', t: 0.8 }, { state: 'error' }),
          note('n8', 460, 300, 'No headers, no reason: clients retry blind and the limiter multiplies the retries.', { w: 270, title: 'Silent 429', state: 'error' }),
        ),
        { g: 'error', u: 'error' },
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [28, 29] },
    },
    {
      id: 'rl8-9',
      beat: 'case',
      label: 'The quota cliff',
      description:
        'A batch job dies mid-month when the quota runs out. Alert at 80 percent, before the cliff, not after.',
      metrics: { context: 'cliff 29th', cost: 'job dead' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l8core,
              note('n9', 180, 40, 'A batch job dies mid-month when the quota runs out; alert at 80% first.', { w: 200, title: 'The cliff', state: 'error' }),
            ),
            { quota: 'error' },
          ),
          'quota',
          { badge: '100% on the 29th' },
        ),
        'quota',
        '100% on the 29th',
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [26, 29] },
    },
    {
      id: 'rl8-10',
      beat: 'technique',
      label: 'Dashboard the rejections',
      description:
        'Track 429 rate per key and per endpoint; the top-talker list is your fairness report and your sales lead list.',
      metrics: { context: '429/key', cost: 'visible' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l8core,
              note('n10', 460, 300, 'Track 429 rate per key and endpoint; top talkers are the fairness report.', { w: 270, title: 'Dashboards', state: 'accent' }),
            ),
            { quota: 'success' },
          ),
          'quota',
          { badge: '82% used' },
        ),
        'quota',
        '82% used',
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [35, 36] },
    },
    {
      id: 'rl8-11',
      beat: 'recap',
      label: 'The reply, in one picture',
      description:
        'Burst and quota are different dials, the reply carries its own guidance, and the dashboard catches the cliff before clients do.',
      metrics: { context: 'Quota', cost: '429 rate' },
      scene: badge(
        withStates(
          scene(
            ...l8core,
            note('nr1', 180, 40, 'Burst and quota fail differently; enforce both.', { w: 200, title: '1 · Two dials' }),
            note('nr2', 460, 300, 'Retry-After and remaining headers make clients behave.', { w: 270, title: '2 · Honest 429' }),
            note('nr3', 460, 360, 'Alert at 80% of quota; rank talkers by 429s.', { w: 270, title: '3 · Watch it', state: 'accent' }),
          ),
          { bkt: 'success', quota: 'success', resp: 'success', g: 'dim' },
        ),
        'quota', '82% used',
      ),
      codeRef: { file: 'honest_429.ts', highlightLines: [1, 19, 26] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-rl-scale',
  title: 'At Scale',
  blurb: 'Limits behind many servers, retry storms, and the response itself.',
  lessons: [distributedLesson, retryLesson, breakerLesson, quotaLesson],
};
