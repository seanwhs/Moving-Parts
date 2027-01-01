/**
 * Chapter 1 — The Idea. One mechanism, stated once: keep a fast copy of
 * something expensive, check the copy first, and pay the full price only
 * when the copy does not have the answer. Then the economics: traffic is
 * lumpy, so a tiny cache can carry most of the load.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const CACHE_TS = `// cache.ts -- the whole axiom: check the copy first; only a miss pays full price.
type Loader<K, V> = (key: K) => Promise<V>;

interface Entry<V> { value: V; storedAt: number; }

export class Cache<K, V> {
  private store = new Map<K, Entry<V>>();
  hits = 0;
  misses = 0;

  constructor(private loader: Loader<K, V>, private ttlMs = 60_000) {}

  async get(key: K): Promise<V> {
    const hit = this.store.get(key);
    if (hit && Date.now() - hit.storedAt < this.ttlMs) {
      this.hits++;                          // the origin never hears about this
      return hit.value;
    }
    this.misses++;                          // the slow path: someone must do the work
    const value = await this.loader(key);
    this.store.set(key, { value, storedAt: Date.now() });
    return value;
  }

  hitRate(): string {
    const total = this.hits + this.misses;
    return total === 0 ? "0%" : \`\${Math.round((100 * this.hits) / total)}%\`;
  }
}

// demo: two reads of the same key, one origin call
let originCalls = 0;
async function dbLookup(_key: string): Promise<number> {
  originCalls++;
  return 42;
}

const cache = new Cache(dbLookup);
await cache.get("price:42");   // miss: the loader runs, the entry is stored
await cache.get("price:42");   // hit: served from the map; the origin rests
console.log(cache.hitRate(), "origin calls:", originCalls);  // 50% 1
`;

const PARETO_PY = `# pareto.py -- real traffic is lumpy: a few keys take most of the reads.
from collections import Counter

REQUESTS = (
    ["profile:42"] * 400               # the celebrity key
    + ["cart:17"] * 80                 # clearly popular
    + ["page:about"] * 12              # barely warm
    + [f"cold:{i}" for i in range(8)]  # the long tail, one read each
)

counts = Counter(REQUESTS)
total = len(REQUESTS)
ranked = counts.most_common()

top_two = sum(n for _, n in ranked[:2])
print(f"{len(counts)} distinct keys, {total} requests")
print(f"top 2 keys carry {100 * top_two / total:.0f}% of all traffic")

# an LRU of just two slots caches the two hot keys and nothing else
cache: dict[str, int] = {}     # insertion-ordered; the front is oldest
hits = 0
for key in REQUESTS:
    if key in cache:
        hits += 1
        cache[key] = cache.pop(key)        # refresh recency
    elif len(cache) >= 2:
        cache.pop(next(iter(cache)))       # evict the least recently used
        cache[key] = 1
    else:
        cache[key] = 1

print(f"2-slot cache hit rate: {100 * hits / total:.0f}%")   # 98%
`;

/* ── s-ca-1: The cache axiom ────────────────────────────────────────────── */

const au = node('user', 'u', 30, 180, 'app', { sublabel: 'the asker' });
const acache = node('db', 'cache', 300, 160, 'cache', { sublabel: 'fast copy' });
const acacheOld = node('db', 'cache', 300, 160, 'cache', { sublabel: 'holds: 40', state: 'error' });
const aorigin = node('cloud', 'origin', 570, 160, 'origin', { sublabel: 'the real data' });
const aEuo = edge('e-uo', 'u', 'origin', { label: '140 ms' });
const aEuc = edge('e-uc', 'u', 'cache', { label: 'ask' });
const aEco = edge('e-co', 'cache', 'origin', { label: 'fetch on miss' });

const axiomLesson: Lesson = {
  id: 's-ca-1',
  title: 'The cache axiom',
  minutes: 5,
  summary:
    'A cache is one bet: keep a fast copy, check it first, and pay the full price only on misses — which is why the hit rate decides what the whole system costs.',
  code: [{ file: 'cache.ts', lang: 'ts', source: CACHE_TS }],
  sources: [
    { title: 'MDN: HTTP caching', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching' },
    { title: 'Cloudflare: What is caching?', url: 'https://www.cloudflare.com/learning/cdn/what-is-caching/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Hit rate', cost: 'Origin load' },
  steps: [
    {
      id: 'ca1-1',
      beat: 'problem',
      label: 'Every read crosses the wire',
      description:
        'The app needs one value that lives in one place, so every request makes the full trip to the origin and back. Nothing is wrong yet — it is just that every ask pays everything.',
      metrics: { context: 'no cache', cost: 'origin 100%' },
      scene: withStates(
        scene(
          au, aorigin, aEuo,
          token('t1', 'request', { on: 'e-uo', t: 0.5 }, { state: 'accent' }),
          note('n1', 250, 350, 'No copy in between: every request pays the round trip and the origin does all of the work.', { w: 245, title: 'Before' }),
        ),
        { u: 'active', origin: 'active', 'e-uo': 'active' },
      ),
      codeRef: { file: 'cache.ts', highlightLines: [33, 34, 35] },
    },
    {
      id: 'ca1-2',
      beat: 'technique',
      label: 'Put a copy on the path',
      description:
        'The oldest trick in computing: keep the answer somewhere closer and cheaper. The cache sits on the path between the asker and the truth.',
      metrics: { context: 'no cache', cost: 'origin 100%' },
      scene: withStates(scene(au, acache, aorigin, aEuc, aEco), { cache: 'accent' }),
      codeRef: { file: 'cache.ts', highlightLines: [6, 7] },
    },
    {
      id: 'ca1-3',
      beat: 'technique',
      label: 'First ask: a miss',
      description:
        'The first request finds nothing stored, so the cache has to fall through and ask the origin. This miss is the down payment on every later hit.',
      metrics: { context: 'hit rate 0%', cost: 'origin 100%' },
      scene: badge(
        withStates(
          scene(
            au, acache, aorigin, aEuc, aEco,
            token('t1', 'request', { on: 'e-uc', t: 0.5 }, { state: 'accent' }),
            note('n2', 300, 60, 'Nothing stored yet, so the cache asks the origin: a miss.', { w: 205, title: 'Miss', state: 'error' }),
          ),
          { cache: 'active', 'e-uc': 'active' },
        ),
        'cache', 'miss',
      ),
      codeRef: { file: 'cache.ts', highlightLines: [14, 15] },
    },
    {
      id: 'ca1-4',
      beat: 'technique',
      label: 'The miss fetches',
      description:
        'On a miss the cache becomes a courier: the request continues to the origin, and the slow part of the trip happens exactly once for this key.',
      metrics: { context: 'hit rate 0%', cost: 'origin 100%' },
      scene: withStates(
        scene(
          au, acache, aorigin, aEuc, aEco,
          token('t1', 'fetch', { on: 'e-co', t: 0.6 }, { state: 'active' }),
        ),
        { origin: 'active', 'e-co': 'active', 'e-uc': 'dim' },
      ),
      codeRef: { file: 'cache.ts', highlightLines: [19, 20] },
    },
    {
      id: 'ca1-5',
      beat: 'technique',
      label: 'Store the copy',
      description:
        'The answer comes back and, instead of being thrown away, is written into the cache next to the asker. The expensive work is now banked.',
      metrics: { context: 'hit rate 0%', cost: 'origin 100%' },
      scene: badge(
        withStates(
          scene(
            au, acache, aorigin, aEuc, aEco,
            token('t2', 'answer', { on: 'e-uc', t: 0.3 }, { state: 'success' }),
            note('n3', 250, 330, 'The answer now lives 4 ms from the asker, ready for the next one.', { w: 235, title: 'Stored' }),
          ),
          { cache: 'success', origin: 'dim' },
        ),
        'cache', '1 entry',
      ),
      codeRef: { file: 'cache.ts', highlightLines: [21] },
    },
    {
      id: 'ca1-6',
      beat: 'technique',
      label: 'Second ask: a hit',
      description:
        'The same key is asked for again and the cache answers from the copy. The origin never hears about this request at all.',
      metrics: { context: 'hit rate 50%', cost: 'origin 50%' },
      scene: badge(
        withStates(
          scene(
            au, acache, aorigin, aEuc, aEco,
            token('t1', 'request', { on: 'e-uc', t: 0.55 }, { state: 'accent' }),
          ),
          { cache: 'success', 'e-uc': 'active', origin: 'dim' },
        ),
        'cache', 'hit',
      ),
      codeRef: { file: 'cache.ts', highlightLines: [15, 16, 17] },
    },
    {
      id: 'ca1-7',
      beat: 'technique',
      label: 'The score builds',
      description:
        'Every request is exactly one of two things: a hit or a miss. Their ratio is the hit rate, and it is the single number the whole design hangs on.',
      metrics: { context: 'hit rate 67%', cost: 'origin 33%' },
      scene: badge(
        withStates(
          scene(
            au, acache, aorigin, aEuc, aEco,
            token('t2', 'hit 2', { on: 'e-uc', t: 0.7 }, { state: 'success' }),
            note('n4', 250, 330, 'Two hits, one miss: hit rate 67%, and the origin feels only the misses.', { w: 240, title: 'The ratio' }),
          ),
          { cache: 'success' },
        ),
        'cache', 'hit rate 67%',
      ),
      codeRef: { file: 'cache.ts', highlightLines: [25, 26, 27] },
    },
    {
      id: 'ca1-8',
      beat: 'technique',
      label: 'Distance makes it pay',
      description:
        'The copy wins because it is close: 4 ms from the map versus 140 ms across the network. The bigger the gap, the more each hit is worth.',
      metrics: { context: 'hit rate 67%', cost: 'origin 33%' },
      scene: withStates(
        scene(
          au, acache, aorigin, aEuc, aEco,
          note('n5', 250, 330, 'Average read: 0.67 x 4 ms + 0.33 x 140 ms, versus 140 ms flat. The gap is the payoff.', { w: 250, state: 'accent', title: 'The math' }),
        ),
        { cache: 'accent', 'e-uc': 'active' },
      ),
      codeRef: { file: 'cache.ts', highlightLines: [1, 39] },
    },
    {
      id: 'ca1-9',
      beat: 'insight',
      label: 'The cache axiom',
      description:
        'Everything above compresses to one sentence: check the fast copy first, and only the miss pays full price. Every cache you will ever meet is this axiom wearing a different costume.',
      metrics: { context: 'hit rate 67%', cost: 'origin 33%' },
      scene: withStates(
        scene(
          au, acache, aorigin, aEuc, aEco,
          note('n6', 250, 330, 'Check the fast copy first. Only misses pay full price. That is the whole idea.', { w: 245, state: 'accent', title: 'The axiom' }),
        ),
        { cache: 'accent', origin: 'dim' },
      ),
      codeRef: { file: 'cache.ts', highlightLines: [1] },
    },
    {
      id: 'ca1-10',
      beat: 'case',
      label: 'A cold key is a miss',
      description:
        'A key nobody has asked for before cannot be anywhere in the cache, so it is a guaranteed miss. Caches only pay off for repeated asks.',
      metrics: { context: 'hit rate 50%', cost: 'origin 100%' },
      scene: badge(
        withStates(
          scene(
            au, acache, aorigin, aEuc, aEco,
            token('t3', 'new key', { on: 'e-uc', t: 0.5 }, { state: 'error' }),
            token('t4', 'fetch', { on: 'e-co', t: 0.5 }, { state: 'error' }),
            note('n7', 250, 330, 'A cold key is always a miss: the copy only exists for keys someone already wanted.', { w: 240, state: 'error', title: 'Cold' }),
          ),
          { cache: 'error', origin: 'active', 'e-co': 'error' },
        ),
        'cache', 'miss',
      ),
      codeRef: { file: 'cache.ts', highlightLines: [14, 19] },
    },
    {
      id: 'ca1-11',
      beat: 'case',
      label: 'The write changes the truth',
      description:
        'An update lands at the origin and the stored value is now wrong. The cache holds a copy of the past, and nothing in the axiom says when the past expires.',
      metrics: { context: 'hit rate 50%', cost: 'origin 100%' },
      scene: badge(
        withStates(
          scene(
            au, acacheOld, aorigin, aEuc, aEco, aEuo,
            token('t5', 'update', { on: 'e-uo', t: 0.8 }, { state: 'error' }),
            note('n8', 250, 330, 'The origin moved on; the copy still says 40. This gap is all of chapter 3.', { w: 240, state: 'error', title: 'Stale' }),
          ),
          { origin: 'active', 'e-uo': 'active', cache: 'error' },
        ),
        'cache', 'stale',
      ),
      codeRef: { file: 'cache.ts', highlightLines: [11] },
    },
    {
      id: 'ca1-12',
      beat: 'recap',
      label: 'Check the copy first',
      description:
        'In your own project: find the expensive ask that repeats, put a fast copy on the path, and watch the hit rate. Then worry about what happens when the truth changes.',
      metrics: { context: 'hit rate 67%', cost: 'origin 33%' },
      scene: withStates(
        scene(
          au, acache, aorigin, aEuc, aEco,
          note('r1', 30, 330, '1 · Check the copy first; only misses pay.', { w: 210, title: 'Takeaway' }),
          note('r2', 260, 360, '2 · The hit rate decides what the system costs.', { w: 225, title: 'Takeaway' }),
          note('r3', 500, 330, '3 · Copies go stale; that is chapter 3.', { w: 200, title: 'Takeaway' }),
        ),
        { cache: 'success', origin: 'success' },
      ),
      codeRef: { file: 'cache.ts', highlightLines: [39, 40, 41] },
    },
  ],
};

/* ── s-ca-2: Hit rates & the Pareto of access ───────────────────────────── */

const pu = node('user', 'u', 30, 180, 'traffic', { sublabel: '500 requests' });
const pcache = node('db', 'cache', 250, 160, 'cache', { sublabel: 'slots: 2' });
const pcacheHot = node('db', 'cache', 250, 160, 'cache', { sublabel: 'slots: 2', state: 'success', badge: 'hit rate 97%' });
const pcacheWash = node('db', 'cache', 250, 160, 'cache', { sublabel: 'slots: 2', state: 'error', badge: 'hit rate 2%' });
const pcacheCel = node('db', 'cache', 250, 160, 'cache', { sublabel: 'slots: 2', state: 'error' });
const porigin = node('cloud', 'origin', 250, 320, 'origin', { sublabel: 'the source' });
const pranking = node('list', 'ranking', 450, 25, 'KEYS BY REQUESTS', { w: 270, h: 385 });
const pka = node('doc', 'ka', 475, 45, 'profile:42', { w: 220, h: 62, badge: '400' });
const pkb = node('doc', 'kb', 475, 133, 'cart:17', { w: 220, h: 62, badge: '80' });
const pkc = node('doc', 'kc', 475, 221, 'page:about', { w: 220, h: 62, badge: '12' });
const pkt = node('doc', 'kt', 475, 309, '8 cold keys', { w: 220, h: 62, badge: '8' });
const pEuc = edge('e-uc', 'u', 'cache', { label: 'ask' });
const pEco = edge('e-co', 'cache', 'origin', { label: 'fetch' });
const pEuco = edge('e-uco', 'u', 'origin', { label: 'no cache', curve: 0.25 });
const pEcl = edge('e-cl', 'cache', 'ka', { label: 'cache the head', dashed: true });

const paretoLesson: Lesson = {
  id: 's-ca-2',
  title: 'Hit rates & the Pareto of access',
  minutes: 5,
  summary:
    'Access is Pareto-shaped: a couple of hot keys carry almost all requests, so a tiny cache holding just the head buys most of the hit rate — and the tail is where caches stop paying.',
  code: [{ file: 'pareto.py', lang: 'python', source: PARETO_PY }],
  sources: [
    { title: 'Cloudflare: What is caching?', url: 'https://www.cloudflare.com/learning/cdn/what-is-caching/' },
    { title: 'Redis docs: Develop with Redis', url: 'https://redis.io/docs/latest/develop/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Hit rate', cost: 'Origin load' },
  steps: [
    {
      id: 'ca2-1',
      beat: 'problem',
      label: 'Where does traffic go?',
      description:
        'Five hundred requests arrive for a thousand possible keys. Before designing any cache, count the log by key: the shape of that histogram is the shape of your hit rate.',
      metrics: { context: 'keys: 500', cost: 'origin 100%' },
      scene: withStates(
        scene(
          pu, porigin, pEuco,
          token('t1', 'request', { on: 'e-uco', t: 0.5 }, { state: 'accent' }),
          note('n1', 20, 60, 'Before sizing anything: count the log by key. The histogram decides the economics.', { w: 215, title: 'Measure' }),
        ),
        { u: 'active', origin: 'active', 'e-uco': 'active' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [4, 5, 6, 7, 8] },
    },
    {
      id: 'ca2-2',
      beat: 'technique',
      label: 'The ranking appears',
      description:
        'Counting reveals the skew: profile:42 was asked for 400 times, cart:17 for 80, and a crowd of cold keys got one read each. The traffic is wildly uneven.',
      metrics: { context: 'top key: 80%', cost: 'origin 100%' },
      scene: withStates(
        scene(pu, pranking, pka, pkb, pkc, pkt),
        { ranking: 'accent', ka: 'accent' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [11, 12, 13] },
    },
    {
      id: 'ca2-3',
      beat: 'insight',
      label: 'Two keys carry 96%',
      description:
        'The top two keys account for 480 of 500 requests: 96 percent of all traffic. This Pareto shape is not an accident — it is how access patterns almost always look.',
      metrics: { context: 'top 2: 96%', cost: 'origin 100%' },
      scene: withStates(
        scene(
          pu, pranking, pka, pkb, pkc, pkt,
          note('n2', 20, 60, 'Top 2 of 11 keys: 480 of 500 requests. The head carries the day.', { w: 215, state: 'accent', title: 'Pareto' }),
        ),
        { ka: 'active', kb: 'active' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [15, 16, 17] },
    },
    {
      id: 'ca2-4',
      beat: 'technique',
      label: 'Cache the head',
      description:
        'Put a tiny cache on the path and let it hold the two hot keys. Two slots out of eleven keys sounds laughably small — the ranking says otherwise.',
      metrics: { context: 'cache: 2 slots', cost: 'origin 100%' },
      scene: withStates(
        scene(
          pu, pcache, porigin, pranking, pka, pkb, pkc, pkt, pEuc, pEco, pEcl,
          note('n3', 20, 60, 'Two slots, holding the head. The ranking tells you which two.', { w: 210, state: 'accent', title: 'The bet' }),
        ),
        { cache: 'accent', ka: 'active' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [19, 20] },
    },
    {
      id: 'ca2-5',
      beat: 'technique',
      label: 'Head requests hit',
      description:
        'Requests for the two hot keys are answered from the copy. The hit rate sits at 97 percent, and the origin only ever sees the leftovers.',
      metrics: { context: 'hit rate 97%', cost: 'origin 3%' },
      scene: badge(
        withStates(
          scene(
            pu, pcacheHot, porigin, pranking, pka, pkb, pkc, pkt, pEuc, pEco,
            token('t2', 'request', { on: 'e-uc', t: 0.5 }, { state: 'success' }),
          ),
          { 'e-uc': 'active', origin: 'dim' },
        ),
        'cache', 'hit rate 97%',
      ),
      codeRef: { file: 'pareto.py', highlightLines: [23, 24, 25] },
    },
    {
      id: 'ca2-6',
      beat: 'technique',
      label: 'A tail request misses',
      description:
        'A cold key is a guaranteed miss, and each one wastes a slot the hot head needs. The tail is one-hit-wonder territory: cached today, never asked for again.',
      metrics: { context: 'hit rate 97%', cost: 'origin 3%' },
      scene: badge(
        withStates(
          scene(
            pu, pcache, porigin, pranking, pka, pkb, pkc, pkt, pEuc, pEco,
            token('t3', 'cold:3', { on: 'e-uc', t: 0.5 }, { state: 'error' }),
            token('t4', 'fetch', { on: 'e-co', t: 0.5 }, { state: 'error' }),
            note('n4', 20, 60, 'Tail keys waste slots: asked for once, never again.', { w: 205, state: 'error', title: 'Cold miss' }),
          ),
          { cache: 'error', origin: 'active', 'e-co': 'error' },
        ),
        'cache', 'miss',
      ),
      codeRef: { file: 'pareto.py', highlightLines: [26, 27, 28] },
    },
    {
      id: 'ca2-7',
      beat: 'technique',
      label: 'LRU keeps the head',
      description:
        'Evict the least recently used entry when a slot is needed. The hot keys are requested every second, so they keep themselves alive; the tail rotates through and out.',
      metrics: { context: 'hit rate 97%', cost: 'origin 3%' },
      scene: withStates(
        scene(
          pu, pcache, porigin, pranking, pka, pkb, pkc, pkt, pEuc,
          edge('e-evict', 'cache', 'cache', { label: 'evict LRU', curve: 1 }),
          note('n5', 20, 60, 'Least-recently-used eviction: popular keys stay, one-hit wonders rotate out.', { w: 225, state: 'accent', title: 'LRU' }),
        ),
        { cache: 'accent' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [27] },
    },
    {
      id: 'ca2-8',
      beat: 'case',
      label: 'A scan washes the head',
      description:
        'A burst of cold keys evicts both hot slots one after another. For the length of the scan the cache is useless — the classic weakness of a small LRU under adversarial traffic.',
      metrics: { context: 'hit rate 2%', cost: 'origin 98%' },
      scene: badge(
        withStates(
          scene(
            pu, pcacheWash, porigin, pranking, pka, pkb, pkc, pkt, pEuc, pEco,
            token('t5', 'cold burst', { on: 'e-uc', t: 0.6 }, { state: 'error' }),
            note('n6', 20, 60, 'One pass of cold keys washes the hot head out of a small cache.', { w: 220, state: 'error', title: 'Scan' }),
          ),
          { cache: 'error', kb: 'dim', 'e-uc': 'error' },
        ),
        'cache', 'hit rate 2%',
      ),
      codeRef: { file: 'pareto.py', highlightLines: [26, 27] },
    },
    {
      id: 'ca2-9',
      beat: 'case',
      label: 'One celebrity key',
      description:
        'profile:42 alone is 80 percent of traffic. Hash-partitioned caches give that one key one shard, so a single node burns while its neighbours idle.',
      metrics: { context: '1 key: 80%', cost: 'origin 3%' },
      scene: badge(
        withStates(
          scene(
            pu, pcacheCel, porigin, pranking, pka, pkb, pkc, pkt, pEuc,
            token('t6', 'req', { on: 'e-uc', t: 0.4 }, { state: 'active' }),
            token('t7', 'req', { on: 'e-uc', t: 0.5 }, { state: 'active' }),
            token('t8', 'req', { on: 'e-uc', t: 0.6 }, { state: 'active' }),
            note('n7', 20, 60, 'One key is 80% of traffic: one cache shard does all of the work.', { w: 220, state: 'error', title: 'Hot key' }),
          ),
          { cache: 'error', ka: 'active', 'e-uc': 'active' },
        ),
        'cache', 'overload',
      ),
      codeRef: { file: 'pareto.py', highlightLines: [5] },
    },
    {
      id: 'ca2-10',
      beat: 'insight',
      label: 'Miss rate is origin load',
      description:
        'The hit rate is not a vanity metric: every point of it is traffic the origin never sees. Ninety-seven percent hits means a fifty-fold smaller database.',
      metrics: { context: 'miss = origin load', cost: 'origin 3%' },
      scene: withStates(
        scene(
          pu, pcache, porigin, pranking, pka, pkb, pkc, pkt, pEuc, pEco,
          note('n8', 20, 60, 'Hit rate 97% = the origin sees 3% of traffic. The ratio is the whole economy.', { w: 230, state: 'accent', title: 'The economy' }),
        ),
        { cache: 'accent', origin: 'dim' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [16, 32] },
    },
    {
      id: 'ca2-11',
      beat: 'recap',
      label: 'Cache the head',
      description:
        'Count your keys before you size anything. Cache the head, evict by recency, and watch reject patterns in the tail — that is where the next lesson, layers, begins.',
      metrics: { context: 'hit rate 97%', cost: 'origin 3%' },
      scene: withStates(
        scene(
          pu, pcache, porigin, pranking, pka, pkb, pkc, pkt, pEuc, pEco,
          note('r1', 20, 60, '1 · Access is Pareto: few keys, most requests.', { w: 210, title: 'Takeaway' }),
          note('r2', 20, 130, '2 · A tiny cache of the head buys most of the hit rate.', { w: 220, title: 'Takeaway' }),
          note('r3', 20, 205, '3 · The tail is one-hit-wonder territory; do not chase it.', { w: 220, title: 'Takeaway' }),
        ),
        { cache: 'success', ka: 'success', kb: 'success' },
      ),
      codeRef: { file: 'pareto.py', highlightLines: [19, 32] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-axiom',
  title: 'The Idea',
  blurb: 'The one bet every cache makes, and the skewed traffic that makes it pay.',
  lessons: [axiomLesson, paretoLesson],
};
