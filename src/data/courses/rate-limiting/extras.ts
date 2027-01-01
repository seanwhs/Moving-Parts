/**
 * Practice data module for rate-limiting: use cases, quiz, incident
 * drills, glossary, projects, current notes -- plus two slider labs
 * (window edge exploit, backoff jitter) and three in-browser katas on
 * fixed windows, token bucket refill math and breaker state machines.
 * Verified against the lesson content of this folder.
 */
import type { Exercise, Mission } from '../../exercises';
import type { Lab } from '../../labs';

/* ── uses ──────────────────────────────────────────────────────────────── */

export const uses: string[] = [
  'API platform team: stop one noisy integration from degrading checkout for everyone else',
  'SRE on-call: explain a 429 wave that starts exactly on the minute boundary',
  'Backend engineer: keep a nightly batch sync from tripping the same limiter as interactive traffic',
  'Mobile team: survive flaky networks without your retry logic flattening the API',
  'Gateway owner: choose between fail open and fail closed when the Redis limiter is down',
  'Billing team: publish quotas and tiers that customers can predict and plan around',
  'SDK author: implement backoff with jitter so customers do not sync into a storm',
  'Enterprise integrator: work within per-key limits without begging for exceptions',
  'Platform SRE: protect a fragile upstream dependency with a circuit breaker',
  'Data team: schedule exports under a monthly quota without a mid-month cliff',
  'Incident lead: tell a self-inflicted retry storm apart from a genuine traffic spike',
  'Public API owner: answer "why was I rate limited?" with headers instead of silence',
];

/* ── quiz ──────────────────────────────────────────────────────────────── */

export const quiz: string[] = [
  'A fixed-window counter resets…|When the calendar minute ticks|After 60 requests total|When traffic drops',
  '100 requests at 12:00:59 and 100 at 12:01:01 against a 100/min limit: a fixed window…|Allows all 200|Refuses the second batch|Rate limits by IP',
  'In a token bucket, the rate r sets…|How fast tokens refill|How many tokens fit|How long 429s last',
  'The bucket capacity b sets…|How much burst is forgiven|The refill rate|The client tier',
  'A sliding window stays honest at boundaries by…|Counting real timestamps in the last 60 seconds|Resetting twice as often|Averaging two windows',
  'The main cost of a sliding window log is…|Memory per key|CPU per token|Extra network hops',
  'Per-key buckets exist to…|Isolate a loud tenant from everyone else|Increase the global limit|Remove the need for quotas',
  'Why keep a global bucket alongside per-key ones?|Many fair shares can still sum to overload|It is cheaper to compute|Clients prefer it',
  'Three replicas each with a local 100-request counter allow…|Up to 300 against a 100 limit|Exactly 100|Nothing without Redis',
  'The distributed-limiter race happens when replicas…|Read the count before any of them decrements|Use Lua scripts|Share one Redis key',
  'The price of a central counter is…|A network round trip on the hot path|Slower refills|Lost fairness',
  'Synchronized retries pulse because clients…|Time out and retry at similar intervals|Use the same SDK version|Share one IP',
  'Full jitter means each retry waits…|A random time up to the backoff window|Exactly the backoff time|Double the backoff time',
  'A circuit breaker in OPEN state…|Rejects without contacting the dependency|Retries in the background|Doubles the timeout',
  'HALF-OPEN exists to…|Test recovery with a single probe|Queue extra traffic|Reset the error counter',
  'An honest 429 includes…|Retry-After and remaining-count headers|A stack trace|A 200 body with an error string',
];

/* ── incident drills ───────────────────────────────────────────────────── */

export const challenges: [string, string][] = [
  ['429s cluster in the first second of every minute, then vanish', 'A fixed-window edge: replace the counter with a token bucket or sliding window, and publish Retry-After so clients spread out'],
  ['One integration partner consumes 40% of API capacity every night at 2am', 'Give the partner its own per-key bucket with a lower rate, keep the global ceiling, and send them their 429 rate weekly'],
  ['The limit started allowing 3x traffic after the autoscaler added replicas', 'The counter is per-process: move check-and-decrement to one atomic central op in Redis'],
  ['After a deploy, traffic doubles for ten minutes and the API buckles', 'Retry amplification: cap client attempts, add exponential backoff with jitter, and honor Retry-After'],
  ['A dependency hangs and every worker is stuck waiting on it', 'Cap in-flight calls to that dependency and add a circuit breaker with a single-probe half-open state'],
  ['Users say the API "randomly" fails with no way to plan around it', 'Quota noise: return 429 with Retry-After, X-RateLimit-Remaining and quota-reset headers, and alert customers at 80%'],
];

/* ── glossary ──────────────────────────────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Fixed window', 'A counter that resets at each calendar interval; cheap but blind to bursts riding the boundary'],
  ['Token bucket', 'Refills at rate r up to capacity b; each request spends one token, so bursts are absorbed until dry'],
  ['Leaky bucket', 'Smooths arrivals at a fixed outflow rate; nginx limit_req models limits this way'],
  ['Sliding window log', 'Stores request timestamps and counts those inside the last window; exact, at memory cost per key'],
  ['Sliding window counter', 'Approximates the log with pre-aggregated buckets; constant memory, slightly fuzzy edges'],
  ['Per-key limiting', 'A separate bucket per API key, tenant or IP so one loud client cannot starve the others'],
  ['Global ceiling', 'One total cap above all per-key limits; the sum of fair shares can still overload the service'],
  ['429 Too Many Requests', 'The rate-limiting status code from RFC 6585; honest replies carry Retry-After'],
  ['Retry-After', 'Response header telling the client how long to wait before trying again'],
  ['Exponential backoff', 'Doubling the wait between retries, capped in both delay and attempt count'],
  ['Full jitter', 'Randomizing each retry wait across the backoff window so retries do not pulse'],
  ['Circuit breaker', 'A closed/open/half-open guard that stops calling a failing dependency and probes before resuming'],
];

/* ── starter project ───────────────────────────────────────────────────── */

export const project: string[] = [
  'Build a rate limiter you can reason about: token bucket plus per-key fairness in front of a toy API',
  'Implement the token bucket (rate r, capacity b) as a pure function of now, tokens and last-refill time, and unit-test the refill math',
  'Add per-key buckets keyed by an API-key header, and one global bucket above them',
  'Wire the limiter in as middleware, and add Retry-After plus X-RateLimit-Remaining headers to every refused reply',
  'Load test with two clients: one steady, one bursting 10x, and record 429 rates per key',
  'Done when the bursting client absorbs its own 429s with backoff-plus-jitter retries while the steady client never sees a single one',
];

export const builder: string[] = [
  'Replace the per-process counter with a central check-and-decrement against Redis, atomic via Lua or WATCH',
  'Prove the race: run two interleaved read-then-write clients and watch the count go negative, then fix it',
  'Add a hybrid sync: local buckets absorb bursts and push deltas to Redis once per second',
  'Simulate a Redis outage and choose fail open vs fail closed deliberately, behind a flag with a dashboard',
  'Done when killing Redis for ten seconds causes neither a limit leak nor a full outage, and the choice is documented',
];

export const stretch: string[] = [
  'Survive a hot key: shard the limiter counter across k Redis keys and sum them on read',
  'Add tiered limits: free, pro and enterprise keys with different r, b and monthly quota',
  'Return RFC-grade 429s: Retry-After, X-RateLimit-Limit, X-RateLimit-Remaining and X-RateLimit-Reset on every reply',
  'Wire a circuit breaker around the slowest downstream dependency and tune the trip threshold plus cooldown',
  'Done when your dashboards show per-key 429 rates, quota burn and breaker state, and on-call can answer "why limited?" from them alone',
];

/* ── current notes ─────────────────────────────────────────────────────── */

export const current: [string, string, string, string][] = [
  [
    'Stripe publishes its rate limits per API resource',
    'Live and test-mode limits are documented per endpoint, with 429 semantics and Retry-After spelled out; the useful reference for tiered, published limits instead of surprises',
    'Stripe: Rate limits',
    'https://docs.stripe.com/rate-limits',
  ],
  [
    '429 got its own RFC',
    'RFC 6585 (2012) introduced 429 Too Many Requests specifically so rate limiting could be machine-readable; MDN documents the Retry-After pairing clients are expected to honor',
    'MDN: 429 Too Many Requests',
    'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429',
  ],
  [
    'AWS codified retry with jitter as a design pattern',
    'The retry backoff pattern prescribes exponential waits with jitter and an attempt cap to prevent retry storms; major cloud SDKs now ship it as a default',
    'AWS: Retry backoff pattern',
    'https://docs.aws.amazon.com/prescriptive-guidance/latest/cloud-design-patterns/retry-backoff.html',
  ],
];

/* ── labs ──────────────────────────────────────────────────────────────── */

export const labs: Lab[] = [
  {
    title: 'Window edge exploit',
    inputs: [
      ['Requests in window tail', 0, 100, 90, 5],
      ['Requests in window head', 0, 100, 90, 5],
      ['Limit per window', 50, 100, 100, 10],
    ],
    run: ([tail = 90, head = 90, limit = 100]) => {
      // The fixed window counts each calendar window separately, so a burst
      // split across the tick passes twice; the sliding window counts the
      // real last window and refuses at the limit.
      const fixed = Math.min(tail, limit) + Math.min(head, limit);
      const sliding = Math.min(tail + head, limit);
      const over = fixed - sliding;
      const note = over > 0
        ? `The boundary zone admits ${fixed} requests against a limit of ${limit}: the fixed window never sees the two halves together. The sliding window refuses at ${sliding}.`
        : 'With the burst inside one window both limiters agree. Drag the tail and head to opposite sides of the tick to open the gap.';
      return {
        rows: [
          ['Fixed window allows', fixed, 'req'],
          ['Sliding window allows', sliding, 'req'],
          ['Boundary-zone overage', over, 'req'],
        ],
        note,
      };
    },
  },
  {
    title: 'Backoff jitter',
    inputs: [
      ['Clients retrying', 10, 400, 100, 10],
      ['Jitter fraction', 0, 1, 0.2, 0.05],
      ['Backoff cap (s)', 1, 16, 8, 1],
    ],
    run: ([clients = 100, jitter = 0.2, cap = 8]) => {
      // Retries spread uniformly across jitter * cap seconds; with zero
      // jitter they land inside one clock tick (modeled as 0.25s), which is
      // the synchronized pulse from lesson 6.
      const spread = Math.max(jitter * cap, 0.25);
      const peak = Math.ceil(clients / spread);
      const overwhelmed = peak > 50 ? 1 : 0;
      const note = overwhelmed === 1
        ? `Peak ${peak} req/s against a 50 rps service: the retry wave overwhelms it. Raise the jitter fraction or the backoff cap and watch the peak collapse.`
        : `Peak ${peak} req/s fits under 50 rps: jittered backoff turned the same ${clients} retries into traffic the service can absorb.`;
      return {
        rows: [
          ['Retry peak', peak, 'req/s'],
          ['Spread window', +spread.toFixed(2), 's'],
          ['Overwhelms a 50 rps service', overwhelmed],
        ],
        note,
      };
    },
  },
];

/* ── missions (keyed by lab title) ─────────────────────────────────────── */

export const missions: Record<string, Mission[]> = {
  'Window edge exploit': [
    ['Push 190 requests past a limit of 100', (v, r) => v[2] === 100 && r[0]! >= 190],
    ['Make both limiters agree', (_v, r) => r[0] === r[1]],
  ],
  'Backoff jitter': [
    ['Make 400 clients retry within a single second', (_v, r) => r[0]! >= 400],
    ['Spread those same 400 clients under 50 req/s', (v, r) => v[0]! >= 400 && r[0]! <= 50],
  ],
};

/* ── exercises (in-browser katas, difficulty ascending) ────────────────── */

export const exercises: Exercise[] = [
  {
    task: 'Fixed-window check: return whether to allow a request, given the count already used this window, the limit, and whether the window rolled over since the last check (a rollover resets the count to zero).',
    starter: 'function allowFixed(used, limit, rolled) {\n  // your code here\n}',
    solution: 'function allowFixed(used, limit, rolled) {\n  return rolled || used < limit;\n}',
    tests: [
      ['allowFixed(99, 100, false)', true],
      ['allowFixed(100, 100, false)', false],
      ['allowFixed(100, 100, true)', true],
      ['allowFixed(0, 100, false)', true],
    ],
  },
  {
    task: 'Token bucket refill step: return the bucket contents after refilling for `elapsed` seconds at `rate` tokens per second, capped at `capacity`.',
    starter: 'function bucketAfter(tokens, rate, elapsed, capacity) {\n  // your code here\n}',
    solution: 'function bucketAfter(tokens, rate, elapsed, capacity) {\n  return Math.min(capacity, tokens + rate * elapsed);\n}',
    tests: [
      ['bucketAfter(10, 5, 2, 20)', 20],
      ['bucketAfter(0, 5, 1, 20)', 5],
      ['bucketAfter(19, 5, 1, 20)', 20],
      ['bucketAfter(3, 0.5, 4, 10)', 5],
    ],
  },
  {
    task: 'Circuit breaker next state: any success closes it; any failure from "closed" or "half-open" trips it to "open"; from "open" it stays "open" until the cooldown elapses (cooled true), which moves it to "half-open".',
    starter: 'function nextBreaker(state, ok, cooled) {\n  // your code here\n}',
    solution: 'function nextBreaker(state, ok, cooled) {\n  if (state === "open") return cooled ? "half-open" : "open";\n  if (ok) return "closed";\n  return "open";\n}',
    tests: [
      ['nextBreaker("closed", true, false)', 'closed'],
      ['nextBreaker("closed", false, false)', 'open'],
      ['nextBreaker("open", false, true)', 'half-open'],
      ['nextBreaker("open", false, false)', 'open'],
      ['nextBreaker("half-open", false, false)', 'open'],
      ['nextBreaker("half-open", true, false)', 'closed'],
    ],
  },
];
