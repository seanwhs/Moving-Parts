/**
 * Chapter 1 — The Bucket. Naive counters fail on bursts; token buckets,
 * sliding windows and per-key fairness are the fix.
 */
import { badge, edge, node, note, patch, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson, SceneElement } from '../../types';

/* ── l-rl-1: Bursts break naive counters ──────────────────────────────── */

const FIXED_WINDOW = `# fixed_window.py -- a naive per-minute limiter, and the burst that fools it.
# LIMIT = 100 requests per client per calendar minute.

from collections import defaultdict

LIMIT = 100
counts = defaultdict(int)      # client -> requests allowed this minute
window_start = 0               # the minute number currently being counted

def allow(client, now):
    """Fixed window: the count resets when the minute number changes."""
    global window_start
    minute = int(now // 60)
    if minute != window_start:     # the cliff: ALL memory is dropped
        window_start = minute
        counts.clear()             # ...even mid-burst
    if counts[client] < LIMIT:
        counts[client] += 1
        return True
    return False                   # -> 429

# The 2x edge burst: 100 requests at 0:59.0-0:59.9, 100 more at 1:00.0-1:00.9.
burst = [59.0 + i * 0.01 for i in range(100)]      # tail of minute 0
burst += [60.0 + i * 0.01 for i in range(100)]     # head of minute 1

ok = sum(allow("tenant-a", t) for t in burst)
print(f"allowed {ok} of 200 requests inside 1.2 seconds")   # -> allowed 200
`;

const u1 = node('user', 'u', 45, 150, 'tenant A', { sublabel: 'bursty client' });
const g1 = node('diamond', 'g', 235, 140, 'Allow?', { w: 120, h: 90 });
const c1 = node('list', 'c', 430, 60, 'minute counter', { w: 180, h: 90, sublabel: 'resets each minute' });
const l1core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 290, 'CLIENTS'),
  zone('z-lim', 410, 30, 220, 180, 'LIMITER'),
  zone('z-wa', 300, 270, 210, 130, 'WINDOW 12:00'),
  zone('z-wb', 530, 270, 210, 130, 'WINDOW 12:01'),
  u1, g1,
  edge('e-ug', 'u', 'g', { label: 'req' }),
  edge('e-gc', 'g', 'c', { label: 'count++', dashed: true }),
  edge('e-gu', 'g', 'u', { label: 'reply', curve: 0.3 }),
];

const counterLesson: Lesson = {
  id: 'l-rl-1',
  title: 'Bursts break naive counters',
  minutes: 6,
  summary:
    'A fixed-window counter forgets at each minute boundary, so a burst riding the edge passes at twice the limit -- and the innocent get punished afterward.',
  code: [{ file: 'fixed_window.py', lang: 'python', source: FIXED_WINDOW }],
  sources: [
    { title: 'NGINX: ngx_http_limit_req_module', url: 'https://nginx.org/en/docs/http/ngx_http_limit_req_module.html' },
    { title: 'MDN: 429 Too Many Requests', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Window', cost: '429s' },
  steps: [
    {
      id: 'rl1-1',
      beat: 'problem',
      label: 'A calm minute',
      description:
        'One client sends requests at a human pace: the counter sits at 12 of 100 and every reply is 200. Nothing to fix yet.',
      metrics: { context: '12 / 100', cost: '0 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '12 / 100'),
          token('t1', 'req', { on: 'e-ug', t: 0.5 }, { state: 'accent' }),
          token('wa1', 'req', { x: 330, y: 320 }),
          token('wa2', 'req', { x: 375, y: 345 }),
          token('wa3', 'req', { x: 420, y: 315 }),
          note('n1', 40, 330, 'Calm traffic: 12 of 100 counted this minute; the counter resets at 12:01.', { w: 235, title: 'Calm minute', state: 'accent' }),
        ),
        { u: 'active', 'e-ug': 'active', c: 'success' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [7, 17, 18] },
    },
    {
      id: 'rl1-2',
      beat: 'problem',
      label: 'The burst arrives',
      description:
        'A launch spike lands 88 requests in the last seconds of the window. The counter tops out at exactly 100.',
      metrics: { context: '100 / 100', cost: '0 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '100 / 100'),
          token('t1', 'req', { on: 'e-ug', t: 0.85 }),
          token('wa1', 'req', { x: 330, y: 320 }, { state: 'accent' }),
          token('wa2', 'req', { x: 375, y: 345 }, { state: 'accent' }),
          token('wa3', 'req', { x: 420, y: 315 }, { state: 'accent' }),
          token('wa4', 'req', { x: 455, y: 345 }, { state: 'accent' }),
          token('wa5', 'req', { x: 395, y: 375 }, { state: 'accent' }),
          token('wa6', 'req', { x: 340, y: 370 }, { state: 'accent' }),
          note('n2', 40, 330, 'A launch spike slams 88 requests into the last seconds of the window.', { w: 235, title: 'The spike', state: 'accent' }),
        ),
        { c: 'active', g: 'active' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [22, 23] },
    },
    {
      id: 'rl1-3',
      beat: 'technique',
      label: 'The minute flips',
      description:
        'The clock ticks to 12:01 and the counter forgets every request it just counted. Window B starts from zero.',
      metrics: { context: '0 / 100', cost: '0 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '0 / 100'),
          token('wa1', 'req', { x: 330, y: 320 }, { state: 'dim' }),
          token('wa2', 'req', { x: 375, y: 345 }, { state: 'dim' }),
          token('wa3', 'req', { x: 420, y: 315 }, { state: 'dim' }),
          token('wb1', 'req', { x: 560, y: 320 }, { state: 'accent' }),
          note('n3', 40, 330, '12:01 arrives: the counter forgets every request it just counted.', { w: 235, title: 'The reset', state: 'accent' }),
        ),
        { c: 'accent', 'z-wb': 'accent' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [13, 14, 15, 16] },
    },
    {
      id: 'rl1-4',
      beat: 'technique',
      label: 'Ride the edge',
      description:
        '100 requests at 12:00:59 fill the tail of window A; 100 more at 12:01:01 fill the head of window B. Two seconds, 200 requests.',
      metrics: { context: '100 + 100', cost: '0 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '100 / 100'),
          token('wa1', 'req', { x: 330, y: 320 }, { state: 'dim' }),
          token('wa4', 'req', { x: 455, y: 345 }, { state: 'accent' }),
          token('wa5', 'req', { x: 395, y: 375 }, { state: 'accent' }),
          token('wb1', 'req', { x: 560, y: 320 }, { state: 'accent' }),
          token('wb2', 'req', { x: 605, y: 345 }, { state: 'accent' }),
          token('wb3', 'req', { x: 650, y: 315 }, { state: 'accent' }),
          token('wb4', 'req', { x: 690, y: 345 }, { state: 'accent' }),
          note('n4', 40, 330, '100 requests at 12:00:59 and 100 more at 12:01:01: 200 requests in two seconds.', { w: 235, title: 'The edge', state: 'accent' }),
        ),
        { 'z-wa': 'accent', 'z-wb': 'accent' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [23, 24] },
    },
    {
      id: 'rl1-5',
      beat: 'technique',
      label: 'Every one allowed',
      description:
        'Each window saw only its own 100, so both halves pass the gate. Two hundred requests went through in two seconds.',
      metrics: { context: '200 in 2s', cost: '0 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '100 / 100'),
          token('t1', 'req', { at: 'g' }, { state: 'success' }),
          token('wa1', 'req', { x: 330, y: 320 }, { state: 'success' }),
          token('wa2', 'req', { x: 375, y: 345 }, { state: 'success' }),
          token('wa4', 'req', { x: 455, y: 345 }, { state: 'success' }),
          token('wa5', 'req', { x: 395, y: 375 }, { state: 'success' }),
          token('wb1', 'req', { x: 560, y: 320 }, { state: 'success' }),
          token('wb2', 'req', { x: 605, y: 345 }, { state: 'success' }),
          token('wb3', 'req', { x: 650, y: 315 }, { state: 'success' }),
          token('wb4', 'req', { x: 690, y: 345 }, { state: 'success' }),
          note('n5', 40, 330, 'Each window saw only its own 100, so both halves passed: 200 requests went through.', { w: 235, title: 'Twice the limit', state: 'success' }),
        ),
        { g: 'success', c: 'success' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [26, 27] },
    },
    {
      id: 'rl1-6',
      beat: 'insight',
      label: 'The counter lied',
      description:
        'Any honest 60-second count says 200 per minute. Each fixed window only ever saw 100, so the limit was silently doubled.',
      metrics: { context: '200 / 60s', cost: '0 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '200 / 60s'),
          token('wa1', 'req', { x: 330, y: 320 }, { state: 'dim' }),
          token('wa2', 'req', { x: 375, y: 345 }, { state: 'dim' }),
          token('wb1', 'req', { x: 560, y: 320 }, { state: 'dim' }),
          token('wb2', 'req', { x: 605, y: 345 }, { state: 'dim' }),
          note('n6', 40, 330, 'Any honest 60-second count says 200 per minute; each fixed window only ever saw 100.', { w: 235, title: 'The lie', state: 'accent' }),
        ),
        { c: 'dim' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [14, 15, 16] },
    },
    {
      id: 'rl1-7',
      beat: 'case',
      label: 'The innocent punished',
      description:
        'A minute later the same client is refused everything: the window that forgot the burst now refuses a perfectly ordinary request.',
      metrics: { context: '100 / 100', cost: '100 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '100 / 100'),
          token('t429', '429', { on: 'e-gu', t: 0.5 }, { state: 'error' }),
          token('wb1', 'req', { x: 560, y: 320 }, { state: 'error' }),
          token('wb2', 'req', { x: 605, y: 345 }, { state: 'error' }),
          token('wb3', 'req', { x: 650, y: 315 }, { state: 'error' }),
          token('wb4', 'req', { x: 690, y: 345 }, { state: 'error' }),
          note('n7', 40, 330, 'One minute later the same client is refused: the window that forgot now refuses everything.', { w: 235, title: 'The flip side', state: 'error' }),
        ),
        { g: 'error', c: 'error' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [17, 20] },
    },
    {
      id: 'rl1-8',
      beat: 'case',
      label: 'Boundary roulette',
      description:
        'The same burst shape can pass cleanly or fail hard depending on where the minute boundary falls. The clock decides, not the client.',
      metrics: { context: 'same burst', cost: '0 or 100' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', 'same burst'),
          token('ok1', '200', { on: 'e-gu', t: 0.4 }, { state: 'success' }),
          token('d1', '429', { on: 'e-gu', t: 0.75 }, { state: 'error' }),
          token('wa1', 'req', { x: 330, y: 320 }, { state: 'success' }),
          token('wb1', 'req', { x: 560, y: 320 }, { state: 'error' }),
          note('n8', 40, 330, 'Same burst shape, opposite outcomes: the minute boundary decides, not the client.', { w: 235, title: 'Roulette', state: 'error' }),
        ),
        { g: 'error' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [23, 24] },
    },
    {
      id: 'rl1-9',
      beat: 'technique',
      label: 'Smooth the edge',
      description:
        'Production limiters soften this: nginx limit_req models a burst allowance instead of a hard reset at the tick.',
      metrics: { context: 'burst 20', cost: 'fewer 429s' },
      scene: withStates(
        scene(
          ...l1core,
          badge(c1, 'c', '100 + burst'),
          token('t1', 'req', { on: 'e-ug', t: 0.5 }, { state: 'accent' }),
          note('n9', 40, 330, 'Real limiters smooth the edge: nginx limit_req adds a burst allowance instead of a hard reset.', { w: 235, title: 'Smoothing', state: 'accent' }),
        ),
        { g: 'accent', c: 'accent' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [1, 2] },
    },
    {
      id: 'rl1-10',
      beat: 'case',
      label: 'Cheap, and blind',
      description:
        'The fixed window needs one integer per client, which is why it is everywhere -- and exactly why it cannot remember the edge.',
      metrics: { context: '8 bytes/key', cost: '0 429s' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l1core, c1,
              token('t1', 'req', { on: 'e-ug', t: 0.5 }),
              note('n10', 40, 330, 'One integer per client: cheap to run, and exactly why it cannot remember the edge.', { w: 235, title: 'The trade', state: 'accent' }),
            ),
            { c: 'dim' },
          ),
          'c',
          { sublabel: 'one integer per client' },
        ),
        'c',
        '8 bytes',
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [7, 8] },
    },
    {
      id: 'rl1-11',
      beat: 'recap',
      label: 'The edge, in one picture',
      description:
        'Fixed windows reset mid-burst and forget the tail, so the edge doubles your limit. Buckets and sliding windows fix this; the token bucket is next.',
      metrics: { context: '1 int/key', cost: 'edge leak' },
      scene: withStates(
        scene(
          zone('z-clients', 15, 25, 150, 290, 'CLIENTS'),
          zone('z-lim', 410, 30, 220, 180, 'LIMITER'),
          u1, g1,
          edge('e-ug', 'u', 'g', { label: 'req' }),
          edge('e-gc', 'g', 'c', { label: 'count++', dashed: true }),
          edge('e-gu', 'g', 'u', { label: 'reply', curve: 0.3 }),
          badge(c1, 'c', '1 int/key'),
          note('r1', 40, 320, 'Fixed windows reset mid-burst and forget the tail.', { w: 225, title: '1 · The edge' }),
          note('r2', 290, 330, '200 requests passed a limit of 100 per minute.', { w: 225, title: '2 · The leak' }),
          note('r3', 520, 330, 'Buckets and sliding windows fix this. Next: the token bucket.', { w: 225, title: '3 · The fix', state: 'accent' }),
        ),
        { c: 'dim', g: 'dim' },
      ),
      codeRef: { file: 'fixed_window.py', highlightLines: [14, 16] },
    },
  ],
};

/* ── l-rl-2: The token bucket ─────────────────────────────────────────── */

const TOKEN_BUCKET = `# token_bucket.py -- refill at r tokens/second, hold at most b, spend 1 per request.
# Unlike the fixed window's cliff, credit drains smoothly and refills continuously.

class TokenBucket:
    def __init__(self, rate, burst):
        self.rate = rate            # r: steady refill, tokens per second
        self.burst = burst          # b: bucket capacity, the burst credit
        self.tokens = float(burst)  # start full: the client has credit to burn
        self.last = 0.0

    def take(self, now, n=1):
        # refill first: credit grows with elapsed time, capped at capacity
        self.tokens = min(self.burst, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= n:        # a burst is absorbed while credit lasts
            self.tokens -= n
            return True
        return False                # empty bucket: 429 until the drip refills

bucket = TokenBucket(rate=5, burst=20)

t = 0.0
print("burst of 30 at once:", sum(bucket.take(t) for _ in range(30)), "allowed")   # 20
t = 4.0  # four idle seconds at r=5 drip 20 tokens back
print("after 4s idle:    ", sum(bucket.take(t) for _ in range(30)), "allowed")     # 20
`;

const u2 = node('user', 'u', 45, 150, 'tenant A', { sublabel: 'bursty client' });
const g2 = node('diamond', 'g', 235, 140, 'Allow?', { w: 120, h: 90 });
const fw2 = node('list', 'fw', 440, 60, 'fixed window', { w: 180, h: 90, sublabel: 'resets each minute', badge: '0 / 100' });
const bkt2 = node('list', 'bkt', 440, 60, 'token bucket', { w: 180, h: 90, sublabel: 'capacity b = 20', badge: '20 / 20' });
const rf2 = node('pill', 'rf', 440, 170, 'refill r/s', { w: 130, badge: 'r = 5/s' });
const u2b = node('user', 'u2', 45, 250, 'tenant B', { sublabel: 'polite' });
const l2core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 290, 'CLIENTS'),
  zone('z-svc', 210, 100, 180, 170, 'THIS SERVICE'),
  u2, g2,
  edge('e-ug', 'u', 'g', { label: 'req' }),
  edge('e-gu', 'g', 'u', { label: 'reply', curve: 0.3 }),
];

const bucketLesson: Lesson = {
  id: 'l-rl-2',
  title: 'The token bucket',
  minutes: 7,
  summary:
    'A token bucket pairs a steady refill rate r with a burst credit b: bursts are absorbed while credit lasts, then refused until the drip refills.',
  code: [{ file: 'token_bucket.py', lang: 'python', source: TOKEN_BUCKET }],
  sources: [
    { title: 'NGINX: ngx_http_limit_req_module', url: 'https://nginx.org/en/docs/http/ngx_http_limit_req_module.html' },
    { title: 'Stripe: Rate limits', url: 'https://docs.stripe.com/rate-limits' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Bucket', cost: '429s' },
  steps: [
    {
      id: 'rl2-1',
      beat: 'problem',
      label: 'Where the cliff was',
      description:
        'The fixed window either strangled honest bursts or forgot them at the boundary. A bucket thinks in credit instead of calendar ticks.',
      metrics: { context: 'window', cost: 'cliff' },
      scene: withStates(
        scene(
          ...l2core,
          fw2,
          token('t1', 'req', { on: 'e-ug', t: 0.5 }, { state: 'accent' }),
          note('n0', 40, 330, 'The fixed window either strangled honest bursts or forgot them at the boundary.', { w: 240, title: 'The cliff', state: 'error' }),
        ),
        { u: 'active', 'e-ug': 'active', fw: 'dim' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [1, 2] },
    },
    {
      id: 'rl2-2',
      beat: 'technique',
      label: 'Meet the bucket',
      description:
        'A bucket holds up to b tokens, and spending one buys one request. The client starts with a full bucket of credit.',
      metrics: { context: 'b = 20', cost: '-' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          bkt2,
          edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
          token('t1', 'req', { on: 'e-ug', t: 0.5 }),
          note('n1', 430, 260, 'A bucket holds up to b tokens; spending one buys one request.', { w: 240, title: 'Capacity b', state: 'accent' }),
        ),
        { bkt: 'accent' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [5, 6, 7, 8] },
    },
    {
      id: 'rl2-3',
      beat: 'technique',
      label: 'Refill at rate r',
      description:
        'Tokens drip back in at r per second, capped at capacity. Credit regrows while the client waits -- time is the refill.',
      metrics: { context: 'r = 5/s', cost: '-' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          bkt2, rf2,
          edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          token('t-dr', '+1', { on: 'e-rb', t: 0.5 }, { state: 'accent' }),
          note('n2', 430, 260, 'Tokens drip back at r per second, capped at capacity: credit regrows while you wait.', { w: 240, title: 'Rate r', state: 'accent' }),
        ),
        { rf: 'accent', 'e-rb': 'active' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [12, 13] },
    },
    {
      id: 'rl2-4',
      beat: 'technique',
      label: 'A request spends one',
      description:
        'One request, one token: the bucket drains by spending and refills by time. The counter never resets -- it settles.',
      metrics: { context: '19 / 20', cost: '200 OK' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          badge(bkt2, 'bkt', '19 / 20'), rf2,
          edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          token('t-sp', '1 req', { on: 'e-gb', t: 0.6 }, { state: 'accent' }),
          note('n3', 40, 330, 'One request, one token: the bucket drains by spending and refills by time.', { w: 240, title: 'The spend', state: 'accent' }),
        ),
        { u: 'active', 'e-gb': 'active' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [15, 16, 17] },
    },
    {
      id: 'rl2-5',
      beat: 'technique',
      label: 'The burst is absorbed',
      description:
        'Ten more requests land inside one second: the bucket pays out its credit instead of refusing, and the burst rides through.',
      metrics: { context: '14 / 20', cost: '200 OK x10' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          badge(bkt2, 'bkt', '14 / 20'), rf2,
          edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          token('tb1', 'req', { on: 'e-gb', t: 0.3 }, { state: 'accent' }),
          token('tb2', 'req', { on: 'e-gb', t: 0.5 }, { state: 'accent' }),
          token('tb3', 'req', { on: 'e-gb', t: 0.7 }, { state: 'accent' }),
          token('t-sp', 'req', { on: 'e-gb', t: 0.9 }),
          note('n4', 40, 330, 'Ten more requests in one second: the bucket pays out credit instead of refusing.', { w: 240, title: 'Absorbed', state: 'accent' }),
        ),
        { bkt: 'active' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [13, 15, 16] },
    },
    {
      id: 'rl2-6',
      beat: 'technique',
      label: 'Empty means 429',
      description:
        'Credit spent: the next request finds no token and gets 429. It is not punished -- it is told to wait for the drip.',
      metrics: { context: '0 / 20', cost: '429s begin' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          badge(bkt2, 'bkt', '0 / 20'), rf2,
          edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          token('t429', '429', { on: 'e-gu', t: 0.5 }, { state: 'error' }),
          note('n5', 40, 330, 'Credit spent: further requests get 429 until the drip refills the bucket.', { w: 240, title: 'Empty', state: 'error' }),
        ),
        { g: 'error', bkt: 'error' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [18, 23] },
    },
    {
      id: 'rl2-7',
      beat: 'technique',
      label: 'The drip refills',
      description:
        'Half a second of idle at r = 5 per second buys three tokens back. The client retries on schedule and succeeds.',
      metrics: { context: '3 / 20', cost: '429s fading' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          badge(bkt2, 'bkt', '3 / 20'), rf2,
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          token('t-dr', '+1', { on: 'e-rb', t: 0.5 }, { state: 'accent' }),
          note('n6', 40, 330, 'Half a second of idle at r = 5/s buys three tokens back.', { w: 240, title: 'Recovering', state: 'accent' }),
        ),
        { bkt: 'accent', rf: 'accent' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [13, 24, 25] },
    },
    {
      id: 'rl2-8',
      beat: 'insight',
      label: 'Average rate, burst credit',
      description:
        'r sets the long-run average you allow; b sets how much spike you forgive. Two dials, one bucket, no calendar anywhere.',
      metrics: { context: 'r + b', cost: '-' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          bkt2, rf2,
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          note('n7', 40, 330, 'r sets the long-run average you allow; b sets how much spike you forgive.', { w: 240, title: 'Two dials', state: 'accent' }),
        ),
        { bkt: 'accent', rf: 'dim', g: 'dim' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [6, 7] },
    },
    {
      id: 'rl2-9',
      beat: 'case',
      label: 'b too small',
      description:
        'A nightly sync of 50 calls against a bucket of 4 fails six requests, every single night. Honest 429s for an honest workload.',
      metrics: { context: 'b = 4', cost: '6 429s' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l2core,
              zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
              bkt2, rf2,
              edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
              edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
              token('t429a', '429', { on: 'e-gu', t: 0.4 }, { state: 'error' }),
              token('t429b', '429', { on: 'e-gu', t: 0.7 }, { state: 'error' }),
              note('n8', 40, 330, 'A nightly sync of 50 calls against b = 4 fails six requests, every night.', { w: 240, title: 'Too small', state: 'error' }),
            ),
            { g: 'error', bkt: 'error' },
          ),
          'bkt',
          { sublabel: 'capacity b = 4' },
        ),
        'bkt',
        '0 / 4',
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [7, 18] },
    },
    {
      id: 'rl2-10',
      beat: 'case',
      label: 'b too big',
      description:
        'A bucket of 500 lets one client occupy the service for seconds at a time, and the polite tenant behind it waits.',
      metrics: { context: 'b = 500', cost: 'unfair' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l2core,
              zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
              u2b, bkt2, rf2,
              edge('e-u2g', 'u2', 'g', { label: 'req', dashed: true }),
              edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
              edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
              token('t-b2', '429', { on: 'e-u2g', t: 0.6 }, { state: 'error' }),
              note('n9', 40, 330, 'b = 500 lets one client occupy the service for seconds; tenant B behind it waits.', { w: 240, title: 'Too big', state: 'error' }),
            ),
            { u: 'active', u2: 'error' },
          ),
          'bkt',
          { sublabel: 'capacity b = 500' },
        ),
        'bkt',
        '500 / 500',
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [7, 13] },
    },
    {
      id: 'rl2-11',
      beat: 'technique',
      label: 'Tune r and b together',
      description:
        'Match r to the client sustained need and b to its p99 burst; measure first, then set. The bucket becomes boring.',
      metrics: { context: 'r=5 b=20', cost: '200 OK' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l2core,
              zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
              bkt2, rf2,
              edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
              edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
              token('t-sp', 'req', { on: 'e-gb', t: 0.5 }, { state: 'success' }),
              token('t-dr', '+1', { on: 'e-rb', t: 0.5 }, { state: 'accent' }),
              note('n10', 40, 330, 'Match r to sustained need and b to the p99 burst; measure first, then set.', { w: 240, title: 'Tuned', state: 'success' }),
            ),
            { bkt: 'success', rf: 'accent' },
          ),
          'bkt',
          { sublabel: 'capacity b = 20' },
        ),
        'bkt',
        '20 / 20',
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [20] },
    },
    {
      id: 'rl2-12',
      beat: 'recap',
      label: 'The bucket, in one picture',
      description:
        'Refill rate is the average you allow, capacity is the burst you forgive, and an empty bucket is a 429 with a known wait.',
      metrics: { context: 'r=5 b=20', cost: '200 OK' },
      scene: withStates(
        scene(
          ...l2core,
          zone('z-bucket', 410, 30, 330, 200, 'THE BUCKET'),
          bkt2, rf2,
          edge('e-gb', 'g', 'bkt', { label: 'take 1', dashed: true }),
          edge('e-rb', 'rf', 'bkt', { label: 'drip', dashed: true }),
          note('r1', 40, 320, 'Refill r: the average you allow.', { w: 225, title: '1 · Rate' }),
          note('r2', 430, 255, 'Capacity b: the burst you forgive.', { w: 225, title: '2 · Credit' }),
          note('r3', 430, 320, 'Empty bucket: 429 now, retry after the drip.', { w: 225, title: '3 · Refuse', state: 'accent' }),
        ),
        { bkt: 'success', rf: 'success', g: 'dim' },
      ),
      codeRef: { file: 'token_bucket.py', highlightLines: [12, 13, 18] },
    },
  ],
};

/* ── l-rl-3: Sliding windows ──────────────────────────────────────────── */

const SLIDING_WINDOW = `# sliding_window.py -- remember real timestamps; count the last 60s exactly.
# The price: one stored timestamp per request, per key, for the whole window.

from collections import defaultdict, deque

WINDOW = 60.0
history = defaultdict(deque)          # key -> arrival timestamps, oldest first

def allow(key, now, limit=100):
    q = history[key]
    cutoff = now - WINDOW
    while q and q[0] <= cutoff:       # drop what slid out the back
        q.popleft()
    if len(q) < limit:
        q.append(now)
        return True
    return False                      # 429, and the count behind it is the truth

# The edge burst that fooled the fixed window: 100 at 0:59, 100 at 1:00+.
burst = [59.0 + i * 0.01 for i in range(100)] + [60.0 + i * 0.01 for i in range(100)]
ok = sum(allow("tenant-a", t) for t in burst)
print(f"sliding window allowed {ok} of 200")   # -> 100: the honest answer
`;

const u3 = node('user', 'u', 45, 150, 'tenant A', { sublabel: 'bursty client' });
const g3 = node('diamond', 'g', 235, 140, 'Allow?', { w: 120, h: 90 });
const fw3 = node('list', 'fw', 440, 60, 'fixed window', { w: 180, h: 90, sublabel: 'one integer per key', badge: '0 / 100' });
const w3 = node('list', 'w', 440, 60, 'timestamps', { w: 190, h: 90, sublabel: 'last 60 seconds', badge: '3 stamps' });
const pr3 = node('pill', 'pr', 445, 170, 'drop old', { w: 130, badge: 't < now-60' });
const u3b = node('user', 'u2', 45, 250, 'scraper bot', { sublabel: 'rotating IPs' });
const l3core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 290, 'CLIENTS'),
  u3, g3,
  edge('e-ug', 'u', 'g', { label: 'req' }),
  edge('e-gu', 'g', 'u', { label: 'reply', curve: 0.3 }),
];

const slidingLesson: Lesson = {
  id: 'l-rl-3',
  title: 'Sliding windows',
  minutes: 6,
  summary:
    'A sliding window remembers real timestamps and counts the last 60 seconds exactly -- honest at every instant, at the price of memory per key.',
  code: [{ file: 'sliding_window.py', lang: 'python', source: SLIDING_WINDOW }],
  sources: [
    { title: 'NGINX: ngx_http_limit_req_module', url: 'https://nginx.org/en/docs/http/ngx_http_limit_req_module.html' },
    { title: 'Stripe: Rate limits', url: 'https://docs.stripe.com/rate-limits' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Mem per key', cost: '429s' },
  steps: [
    {
      id: 'rl3-1',
      beat: 'problem',
      label: 'The boundary amnesia',
      description:
        'Fixed windows forget at each minute tick, which is how the edge burst from last lesson sailed through. Memory was the whole trick.',
      metrics: { context: '1 int/key', cost: 'edge leak' },
      scene: withStates(
        scene(
          ...l3core,
          fw3,
          token('t1', 'req', { on: 'e-ug', t: 0.5 }, { state: 'accent' }),
          note('n1', 40, 330, 'Fixed windows forget at each minute tick: the edge burst sailed right through.', { w: 225, title: 'Amnesia', state: 'error' }),
        ),
        { u: 'active', 'e-ug': 'active', fw: 'dim' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [19, 20] },
    },
    {
      id: 'rl3-2',
      beat: 'technique',
      label: 'Keep every timestamp',
      description:
        'Instead of one integer, remember when each request arrived. The window store now holds a little history per key.',
      metrics: { context: '3 stamps', cost: '-' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          w3,
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          zone('z-tl', 280, 270, 460, 130, 'LAST 60 SECONDS'),
          token('ts1', '0:05', { x: 320, y: 300 }, { state: 'accent' }),
          token('ts2', '0:31', { x: 420, y: 320 }, { state: 'accent' }),
          token('ts3', '0:59', { x: 540, y: 300 }, { state: 'accent' }),
          token('ts5', 'now', { x: 690, y: 300 }),
          note('n2', 40, 330, 'Instead of one integer, remember when each request arrived.', { w: 225, title: 'History', state: 'accent' }),
        ),
        { w: 'accent', 'e-gw': 'active' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [7, 10] },
    },
    {
      id: 'rl3-3',
      beat: 'technique',
      label: 'Count the span',
      description:
        'A request is allowed if fewer than 100 stamps sit inside the last 60 seconds. The count moves with time, not with the calendar.',
      metrics: { context: '59 / 100', cost: '200 OK' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', '59 / 100'),
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          zone('z-tl', 280, 270, 460, 130, 'LAST 60 SECONDS'),
          token('ts1', '0:05', { x: 320, y: 300 }),
          token('ts2', '0:31', { x: 420, y: 320 }),
          token('ts3', '0:59', { x: 540, y: 300 }),
          token('ts5', 'now', { x: 690, y: 300 }),
          token('t1', 'req', { at: 'g' }, { state: 'accent' }),
          note('n3', 40, 330, 'Allowed if fewer than 100 stamps sit inside the last 60 seconds.', { w: 225, title: 'The count', state: 'accent' }),
        ),
        { g: 'active', w: 'active' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [14, 15] },
    },
    {
      id: 'rl3-4',
      beat: 'technique',
      label: 'Old stamps expire',
      description:
        'Stamps older than 60 seconds are dropped, so the window slides forward. Memory stays bounded by the window, not by history.',
      metrics: { context: '2 stamps', cost: '-' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', '2 stamps'), pr3,
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          token('t-pr', 'old', { on: 'e-pw', t: 0.5 }, { state: 'accent' }),
          zone('z-tl', 280, 270, 460, 130, 'LAST 60 SECONDS'),
          token('ts2', '0:31', { x: 420, y: 320 }),
          token('ts3', '0:59', { x: 540, y: 300 }),
          token('ts5', 'now', { x: 690, y: 300 }),
          note('n4', 40, 330, 'Stamps older than 60 seconds are dropped: the window slides forward.', { w: 225, title: 'The slide', state: 'accent' }),
        ),
        { pr: 'accent', 'e-pw': 'active' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [11, 12, 13] },
    },
    {
      id: 'rl3-5',
      beat: 'technique',
      label: 'The edge burst, seen',
      description:
        'The burst from lesson one: 100 stamps at 0:59 and 100 more at 1:01. Both sets live in the same sliding window -- 200 stamps, one truth.',
      metrics: { context: '200 / 100', cost: '-' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', '200 / 100'), pr3,
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          zone('z-tl', 280, 270, 460, 130, 'LAST 60 SECONDS'),
          token('ts2', '0:31', { x: 420, y: 320 }),
          token('ts3', '0:59', { x: 540, y: 300 }, { state: 'accent' }),
          token('ts4', '1:01', { x: 620, y: 320 }, { state: 'accent' }),
          token('ts5', 'now', { x: 690, y: 300 }),
          note('n5', 40, 330, '0:59 and 1:01 land in the same sliding window: 200 stamps, one truth.', { w: 225, title: 'Caught', state: 'accent' }),
        ),
        { w: 'error', 'z-tl': 'accent' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [19, 20] },
    },
    {
      id: 'rl3-6',
      beat: 'technique',
      label: 'Denied, truthfully',
      description:
        'Request 101 is refused because the span genuinely holds 100 stamps. No calendar luck involved -- the count is just correct.',
      metrics: { context: '200 stamps', cost: '429' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', '200 / 100'), pr3,
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          zone('z-tl', 280, 270, 460, 130, 'LAST 60 SECONDS'),
          token('ts3', '0:59', { x: 540, y: 300 }, { state: 'accent' }),
          token('ts4', '1:01', { x: 620, y: 320 }, { state: 'accent' }),
          token('ts5', 'now', { x: 690, y: 300 }),
          token('t429', '429', { on: 'e-gu', t: 0.5 }, { state: 'error' }),
          note('n6', 40, 330, 'Request 101 is refused because the span genuinely holds 100 stamps.', { w: 225, title: 'Honest 429', state: 'error' }),
        ),
        { g: 'error', w: 'error' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [16, 17, 22] },
    },
    {
      id: 'rl3-7',
      beat: 'insight',
      label: 'No amnesia',
      description:
        'The sliding window counts the same span a user would measure: honest at every instant, with no boundary to exploit.',
      metrics: { context: 'exact', cost: '429s only when true' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', 'exact'), pr3,
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          note('n7', 40, 330, 'The sliding window counts the span a user would: honest at every instant.', { w: 225, title: 'The insight', state: 'accent' }),
        ),
        { w: 'accent', g: 'dim' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [1, 2] },
    },
    {
      id: 'rl3-8',
      beat: 'case',
      label: 'Memory is the bill',
      description:
        '100 stamps per key at 8 bytes is 800 bytes. A million keys is 0.8 gigabytes of RAM just to say "you are at 100 per minute".',
      metrics: { context: '0.8 GB', cost: 'ram' },
      scene: badge(
        patch(
          withStates(
            scene(
              ...l3core,
              zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
              w3, pr3,
              edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
              note('n8', 40, 330, '100 stamps per key at 8 bytes is 800 bytes; a million keys is 0.8 GB of RAM.', { w: 225, title: 'The bill', state: 'error' }),
            ),
            { w: 'error' },
          ),
          'w',
          { sublabel: 'n stamps x 8 bytes' },
        ),
        'w',
        '800 B/key',
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [2, 7] },
    },
    {
      id: 'rl3-9',
      beat: 'case',
      label: 'High-cardinality keys',
      description:
        'Every unique IP mints a fresh window. Rotating scrapers with a million addresses blow up the store and evict honest keys.',
      metrics: { context: '1M keys', cost: 'evictions' },
      scene: withStates(
        scene(
          ...l3core,
          u3b,
          edge('e-u2g', 'u2', 'g', { label: 'req', dashed: true }),
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', '1M keys'), pr3,
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          token('t-b3', '429', { on: 'e-u2g', t: 0.6 }, { state: 'error' }),
          note('n9', 40, 330, 'Every unique IP mints a window: rotating scrapers blow up the store.', { w: 225, title: 'Cardinality', state: 'error' }),
        ),
        { w: 'error', u2: 'error' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [7] },
    },
    {
      id: 'rl3-10',
      beat: 'technique',
      label: 'Cheaper cousins',
      description:
        'Bucketed sliding counters and leaky buckets -- nginx limit_req is one -- trade exactness for constant memory per key.',
      metrics: { context: 'O(1)/key', cost: '-' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', 'approx'), pr3,
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          note('n10', 40, 330, 'Bucketed counters and leaky buckets (nginx limit_req) trade exactness for memory.', { w: 225, title: 'Approximate', state: 'accent' }),
        ),
        { pr: 'accent', w: 'dim' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [12, 13] },
    },
    {
      id: 'rl3-11',
      beat: 'recap',
      label: 'The window, in one picture',
      description:
        'Remember arrivals, prune the old, count the real last 60 seconds. Truth costs memory per key, so approximate when keys are many.',
      metrics: { context: 'exact', cost: '429s only when true' },
      scene: withStates(
        scene(
          ...l3core,
          zone('z-mem', 410, 30, 330, 200, 'WINDOW STORE'),
          badge(w3, 'w', 'exact'), pr3,
          edge('e-gw', 'g', 'w', { label: 'push t', dashed: true }),
          edge('e-pw', 'w', 'pr', { label: 'prune', dashed: true }),
          note('r1', 40, 320, 'Remember arrivals, prune the old.', { w: 225, title: '1 · Timestamps' }),
          note('r2', 290, 330, 'Count the real last 60 seconds, not the calendar.', { w: 225, title: '2 · The truth' }),
          note('r3', 450, 355, 'Truth costs memory per key; approximate at scale.', { w: 250, title: '3 · The bill', state: 'accent' }),
        ),
        { w: 'success', pr: 'success', g: 'dim' },
      ),
      codeRef: { file: 'sliding_window.py', highlightLines: [12, 14] },
    },
  ],
};

/* ── l-rl-4: Per-key fairness ─────────────────────────────────────────── */

const PER_KEY = `# per_key.py -- one bucket per API key, plus one global ceiling.
# A loud tenant 429s alone; quiet tenants never notice it exists.

class TokenBucket:
    def __init__(self, rate, burst):
        self.rate, self.burst, self.tokens, self.last = rate, burst, float(burst), 0.0
    def take(self, now, n=1):
        self.tokens = min(self.burst, self.tokens + (now - self.last) * self.rate)
        self.last = now
        if self.tokens >= n:
            self.tokens -= n
            return True
        return False

class Limiter:
    def __init__(self, per=(5, 20), glob=(200, 400)):
        self.per_rate, self.per_burst = per
        self.glob = TokenBucket(*glob)
        self.keys = {}

    def allow(self, key, now):
        b = self.keys.setdefault(key, TokenBucket(self.per_rate, self.per_burst))
        if not b.take(now):
            return "429 per-key"       # the loud tenant trips alone
        if not self.glob.take(now):
            return "429 global"        # many small keys can still sum to the cap
        return "200"

lim = Limiter()
loud = [("loud", 0.01 * i) for i in range(40)]     # 40 requests in 0.4 seconds
quiet = [("quiet", 0.20) for _ in range(2)]        # two polite calls mid-burst
for key, t in loud + quiet:
    print(key, t, lim.allow(key, t))
`;

const ua4 = node('user', 'ua', 40, 60, 'tenant A', { sublabel: 'loud: 90 rps' });
const ub4 = node('user', 'ub', 40, 180, 'tenant B', { sublabel: '5 rps' });
const uc4 = node('user', 'uc', 40, 300, 'tenant C', { sublabel: '2 rps' });
const g4 = node('diamond', 'g', 230, 180, 'Allow?', { w: 120, h: 90 });
const kp4 = node('pill', 'kp', 240, 310, 'key = X-API-Key', { w: 130 });
const kp4ip = node('pill', 'kp', 240, 310, 'key = IP addr', { w: 130 });
const sb4 = node('list', 'sb', 430, 150, 'shared counter', { w: 180, h: 90, badge: '100 / 100' });
const ba4 = node('list', 'ba', 420, 45, 'bucket A', { w: 170, h: 70, sublabel: 'per-key limit 100', badge: '90 / 100' });
const bb4 = node('list', 'bb', 420, 155, 'bucket B', { w: 170, h: 70, badge: '3 / 100' });
const bc4 = node('list', 'bc', 420, 265, 'bucket C', { w: 170, h: 70, badge: '1 / 100' });
const gb4 = node('list', 'gb', 635, 160, 'global cap', { w: 110, h: 60, badge: '380 / 500' });
const l4core: SceneElement[] = [
  zone('z-clients', 15, 25, 150, 380, 'CLIENTS'),
  zone('z-keys', 400, 20, 215, 330, 'PER-KEY BUCKETS'),
  zone('z-global', 620, 120, 130, 140, 'CEILING'),
  ua4, ub4, uc4, g4, ba4, bb4, bc4, gb4,
  edge('e-uga', 'ua', 'g', { label: '90 rps' }),
  edge('e-ugb', 'ub', 'g', { label: 'req' }),
  edge('e-ugc', 'uc', 'g', { label: 'req' }),
  edge('e-ga', 'g', 'ba', { label: 'key A', dashed: true }),
  edge('e-gb2', 'g', 'bb', { label: 'key B', dashed: true }),
  edge('e-gc2', 'g', 'bc', { label: 'key C', dashed: true }),
  edge('e-aga', 'ba', 'gb', { label: 'sum', dashed: true }),
  edge('e-bgb', 'bb', 'gb', { label: 'sum', dashed: true }),
  edge('e-cgb', 'bc', 'gb', { label: 'sum', dashed: true }),
  edge('e-rga', 'g', 'ua', { label: '429', curve: 0.3, dashed: true }),
];

const fairnessLesson: Lesson = {
  id: 'l-rl-4',
  title: 'Per-key fairness',
  minutes: 6,
  summary:
    'Per-key buckets isolate a loud tenant from everyone else, while a global ceiling keeps the sum of fair shares from killing the service.',
  code: [{ file: 'per_key.py', lang: 'python', source: PER_KEY }],
  sources: [
    { title: 'Stripe: Rate limits', url: 'https://docs.stripe.com/rate-limits' },
    { title: 'MDN: 429 Too Many Requests', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/429' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Buckets', cost: '429 rate' },
  steps: [
    {
      id: 'rl4-1',
      beat: 'problem',
      label: 'One shared bucket',
      description:
        'A single counter for everyone: tenant A sends ninety requests a second and takes the whole limit. B and C get 429s for existing.',
      metrics: { context: '1 bucket', cost: 'B: 429s' },
      scene: withStates(
        scene(
          zone('z-clients', 15, 25, 150, 380, 'CLIENTS'),
          zone('z-shared', 400, 20, 215, 330, 'ONE SHARED BUCKET'),
          ua4, ub4, uc4, g4, sb4,
          edge('e-uga', 'ua', 'g', { label: '90 rps' }),
          edge('e-ugb', 'ub', 'g', { label: 'req' }),
          edge('e-ugc', 'uc', 'g', { label: 'req' }),
          edge('e-gs', 'g', 'sb', { label: 'count++', dashed: true }),
          token('t1', 'req', { on: 'e-uga', t: 0.5 }, { state: 'accent' }),
          note('n1', 185, 45, 'One counter for everyone: the loud tenant takes the whole limit; B and C get 429s.', { w: 200, title: 'Starved', state: 'error' }),
        ),
        { ua: 'active', sb: 'error', ub: 'error' },
      ),
      codeRef: { file: 'per_key.py', highlightLines: [21, 22] },
    },
    {
      id: 'rl4-2',
      beat: 'technique',
      label: 'Key the traffic',
      description:
        'Group requests by a key: an API key, a tenant id, or an IP. The key decides whose bucket fills when a request arrives.',
      metrics: { context: 'per key', cost: '-' },
      scene: withStates(
        scene(
          zone('z-clients', 15, 25, 150, 380, 'CLIENTS'),
          zone('z-shared', 400, 20, 215, 330, 'ONE SHARED BUCKET'),
          ua4, ub4, uc4, g4, kp4, sb4,
          edge('e-uga', 'ua', 'g', { label: '90 rps' }),
          edge('e-ugb', 'ub', 'g', { label: 'req' }),
          edge('e-ugc', 'uc', 'g', { label: 'req' }),
          edge('e-gs', 'g', 'sb', { label: 'count++', dashed: true }),
          note('n2', 185, 45, 'Group requests by a key: API key, tenant id, or IP. The key owns the bucket.', { w: 200, title: 'The key', state: 'accent' }),
        ),
        { kp: 'accent', sb: 'dim' },
      ),
      codeRef: { file: 'per_key.py', highlightLines: [21, 22] },
    },
    {
      id: 'rl4-3',
      beat: 'technique',
      label: 'A bucket per key',
      description:
        'Each key gets its own token bucket with its own budget of 100. First request from a key mints its bucket; nothing is shared.',
      metrics: { context: '3 buckets', cost: '-' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                ...l4core,
                kp4,
                note('n3', 185, 45, 'Each key gets its own bucket with its own budget of 100.', { w: 200, title: 'Minted', state: 'accent' }),
              ),
              { ba: 'accent', bb: 'accent', bc: 'accent', gb: 'dim' },
            ),
            'ba', '0 / 100',
          ),
          'bb', '0 / 100',
        ),
        'bc', '0 / 100',
      ),
      codeRef: { file: 'per_key.py', highlightLines: [22] },
    },
    {
      id: 'rl4-4',
      beat: 'technique',
      label: 'Noise isolated',
      description:
        'A floods its own bucket and gets 429 against itself. B and C keep drawing from untouched buckets and never feel the flood.',
      metrics: { context: 'A: 429', cost: 'B,C: 200' },
      scene: badge(
        withStates(
          scene(
            ...l4core,
            kp4,
            token('t429', '429', { on: 'e-rga', t: 0.5 }, { state: 'error' }),
            note('n4', 185, 45, 'The flood 429s against A own bucket; B and C never feel it.', { w: 200, title: 'Isolated', state: 'error' }),
          ),
          { ua: 'error', ba: 'error', bb: 'success', bc: 'success' },
        ),
        'ba', '100 / 100',
      ),
      codeRef: { file: 'per_key.py', highlightLines: [23, 24] },
    },
    {
      id: 'rl4-5',
      beat: 'technique',
      label: 'The global ceiling',
      description:
        'Per-key fairness still needs a total cap: every per-key bucket drains into one global bucket, because the sum of fair shares can kill the service.',
      metrics: { context: '380 / 500', cost: '-' },
      scene: badge(
        withStates(
          scene(
            ...l4core,
            kp4,
            token('s1', 'req', { on: 'e-aga', t: 0.5 }, { state: 'accent' }),
            token('s2', 'req', { on: 'e-bgb', t: 0.5 }, { state: 'accent' }),
            note('n5', 185, 45, 'Every per-key bucket drains into one global ceiling: the sum needs a cap too.', { w: 200, title: 'The ceiling', state: 'accent' }),
          ),
          { gb: 'accent', 'e-aga': 'active', 'e-bgb': 'active' },
        ),
        'gb', '380 / 500',
      ),
      codeRef: { file: 'per_key.py', highlightLines: [25, 26] },
    },
    {
      id: 'rl4-6',
      beat: 'insight',
      label: 'Isolation plus ceiling',
      description:
        'Per-key buckets give isolation; the global bucket guarantees survival. Fairness without a ceiling is not protection, it is bookkeeping.',
      metrics: { context: '2 layers', cost: '-' },
      scene: withStates(
        scene(
          ...l4core,
          kp4,
          note('n6', 185, 45, 'Per-key buckets isolate; the global bucket guarantees survival. You need both.', { w: 200, title: 'Two layers', state: 'accent' }),
        ),
        { ba: 'success', bb: 'success', bc: 'success', gb: 'accent', g: 'dim' },
      ),
      codeRef: { file: 'per_key.py', highlightLines: [22, 25] },
    },
    {
      id: 'rl4-7',
      beat: 'case',
      label: 'Death by a thousand smalls',
      description:
        'Ten thousand keys, each politely under its own limit, still sum to the global cap. Tenant N arrives and is refused by arithmetic.',
      metrics: { context: '500 / 500', cost: 'N: 429' },
      scene: badge(
        badge(
          withStates(
            scene(
              ...l4core,
              kp4,
              token('s1', 'req', { on: 'e-aga', t: 0.4 }, { state: 'accent' }),
              token('s2', 'req', { on: 'e-bgb', t: 0.5 }, { state: 'accent' }),
              token('s3', 'req', { on: 'e-cgb', t: 0.6 }, { state: 'accent' }),
              note('n7', 185, 45, 'Each key is under its own limit, but the sum fills the global cap: N is refused.', { w: 200, title: 'The crowd', state: 'error' }),
            ),
            { gb: 'error' },
          ),
          'gb', '500 / 500',
        ),
        'ba', '90 / 100',
      ),
      codeRef: { file: 'per_key.py', highlightLines: [25, 26, 32, 33] },
    },
    {
      id: 'rl4-8',
      beat: 'case',
      label: 'Choose the key well',
      description:
        'IP keys punish whole offices behind one NAT; shared API keys leak across teams. The key choice IS the fairness policy.',
      metrics: { context: 'key choice', cost: 'false 429s' },
      scene: withStates(
        scene(
          ...l4core,
          kp4ip,
          token('t-nat', 'office', { on: 'e-rga', t: 0.5 }, { state: 'error' }),
          note('n8', 185, 45, 'IP keys punish offices behind NAT; shared API keys leak. The key IS the policy.', { w: 200, title: 'Key choice', state: 'error' }),
        ),
        { kp: 'error', ub: 'error' },
      ),
      codeRef: { file: 'per_key.py', highlightLines: [22] },
    },
    {
      id: 'rl4-9',
      beat: 'technique',
      label: 'Weight the keys',
      description:
        'Tiers weight the buckets: paying keys get larger rate and burst allowances, the way Stripe publishes per-tier limits.',
      metrics: { context: 'weighted', cost: '-' },
      scene: badge(
        patch(
          patch(
            withStates(
              scene(
                ...l4core,
                kp4,
                note('n9', 185, 45, 'Tiers weight the buckets: paying keys get larger rate and burst.', { w: 200, title: 'Tiers', state: 'accent' }),
              ),
              { ba: 'accent' },
            ),
            'ba',
            { sublabel: 'tier: pro · limit 200' },
          ),
          'bb',
          { sublabel: 'tier: free' },
        ),
        'ba',
        '120 / 200',
      ),
      codeRef: { file: 'per_key.py', highlightLines: [16, 17] },
    },
    {
      id: 'rl4-10',
      beat: 'case',
      label: 'Fair is not equal',
      description:
        'Equal shares starve heavy but legitimate users; weighted shares need tuning. Watch per-key 429 rates and adjust.',
      metrics: { context: 'p99 per key', cost: 'tune' },
      scene: badge(
        withStates(
          scene(
            ...l4core,
            kp4,
            note('n10', 185, 45, 'Equal shares starve heavy users; weighted shares need tuning. Watch per-key 429s.', { w: 200, title: 'Tuning', state: 'accent' }),
          ),
          { ba: 'dim', bc: 'dim', g: 'dim' },
        ),
        'bc', '1 / 100',
      ),
      codeRef: { file: 'per_key.py', highlightLines: [24, 27] },
    },
    {
      id: 'rl4-11',
      beat: 'recap',
      label: 'Fair share, in one picture',
      description:
        'Isolate each key with its own bucket, cap the sum globally, and pick keys that match real identity. That is fair sharing.',
      metrics: { context: '2 layers', cost: '-' },
      scene: withStates(
        scene(
          ...l4core,
          note('r1', 185, 40, 'Per-key buckets absorb each tenant noise.', { w: 210, title: '1 · Isolate' }),
          note('r2', 185, 330, 'A global ceiling caps the sum of fair shares.', { w: 210, title: '2 · Cap' }),
          note('r3', 450, 360, 'Pick keys that match identity: key choice is the policy.', { w: 250, title: '3 · Keys', state: 'accent' }),
        ),
        { ba: 'success', bb: 'success', bc: 'success', gb: 'success' },
      ),
      codeRef: { file: 'per_key.py', highlightLines: [22, 25] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-rl-basics',
  title: 'The Bucket',
  blurb: 'Naive counters fail on bursts; buckets and windows are the fix.',
  lessons: [counterLesson, bucketLesson, slidingLesson, fairnessLesson],
};
