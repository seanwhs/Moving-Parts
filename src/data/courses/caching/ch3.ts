/**
 * Chapter 3 — Invalidation. The hard half of the axiom: a copy is a promise
 * about the future, and the truth moves. Writes can delete the key or
 * supersede it with a version; time can expire it; events can retire it the
 * moment the facts change. None of them is sufficient alone.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const INVALIDATE = `// invalidate.ts -- a write must reach the copy too, or the copy lies.
interface Store { setPrice(sku: string, cents: number): Promise<void>; }
interface Cacher { del(key: string): Promise<void>; }

// pattern 1: delete on write. The next read is a miss that heals itself.
export class PriceService {
  constructor(private db: Store, private cache: Cacher) {}

  async update(sku: string, cents: number): Promise<void> {
    await this.db.setPrice(sku, cents);      // 1. commit the truth
    await this.cache.del(\`price:\${sku}\`);        // 2. drop the copy
    // if step 2 fails, the old price is served until the TTL --
    // deletion is a network call, and network calls fail quietly.
  }
}

// pattern 2: versioned keys. Never delete -- supersede. The old copy
// is unreachable by name, so it cannot be served, only wasted.
export class VersionedPrices {
  private version = 0;

  async update(sku: string, cents: number, db: Store, cache: Cacher): Promise<string> {
    this.version += 1;
    await db.setPrice(sku, cents);
    return \`price:\${sku}:v\${this.version}\`;      // reads ask for exactly this key
  }
}
`;

const TTL_EVENTS = `# ttl_events.py -- two clocks on one cached entry: a countdown and a fact.
import json
import redis

r = redis.Redis()
ENTRY = "price:42"
TTL_SECONDS = 60

def load_from_db(sku):
    return {"sku": sku, "cents": 3900}       # stand-in for the real query

def read_price(sku):
    cached = r.get(ENTRY)
    if cached:
        return json.loads(cached)
    price = load_from_db(sku)                # the only path that hits the source
    r.set(ENTRY, json.dumps(price), ex=TTL_SECONDS)   # clock one: time
    return price

def on_price_changed(price):
    # clock two: the fact. Fires the moment the write commits, so the
    # stale window shrinks from "up to the TTL" to "before this runs".
    r.delete(ENTRY)

def listen():
    pub = r.pubsub()
    pub.subscribe("price.changed")
    for msg in pub.listen():
        if msg["type"] == "message":
            on_price_changed(json.loads(msg["data"]))
    # the TTL remains: if this listener dies, time still expires the entry.
`;

/* ── s-ca-6: Cache invalidation, honestly ───────────────────────────────── */

const iAdmin = node('user', 'admin', 30, 50, 'admin', { sublabel: 'writes' });
const iApp = node('rect', 'app', 220, 45, 'app', { w: 130, sublabel: 'write path' });
const iAppV2 = node('rect', 'app', 220, 45, 'app', { w: 130, sublabel: 'write path', badge: 'v2' });
const iPg = node('db', 'pg', 450, 35, 'postgres', { sublabel: 'price: 39' });
const iShopper = node('user', 'shopper', 30, 210, 'shopper', { sublabel: 'reads' });
const iCdn = node('db', 'cdn', 640, 60, 'CDN edge', { w: 100, h: 70, state: 'error' });
const iBrowser = node('doc', 'browser', 640, 220, 'browser cache', { w: 110, h: 80, state: 'error' });
const iCache40 = node('db', 'cache', 450, 190, 'cache', { sublabel: 'price: 40' });
const iCacheGone = node('db', 'cache', 450, 190, 'cache', { sublabel: 'key: gone', state: 'dim' });
const iCache39 = node('db', 'cache', 450, 190, 'cache', { sublabel: 'price: 39', state: 'success' });
const iCacheV2 = node('db', 'cache', 450, 190, 'cache', { sublabel: 'price:42:v2', state: 'accent' });
const iCacheLost = node('db', 'cache', 450, 190, 'cache', { sublabel: 'price: 40', state: 'error' });
const iEwa = edge('e-wa', 'admin', 'app', { label: 'PUT /price' });
const iEap = edge('e-ap', 'app', 'pg', { label: 'commit' });
const iEad = edge('e-ad', 'app', 'cache', { label: 'DEL price:42', dashed: true });
const iEsc = edge('e-sc', 'shopper', 'cache', { label: 'GET price' });
const iEcp = edge('e-cp', 'cache', 'pg', { label: 'miss: fetch', dashed: true });
const iEsb = edge('e-sb', 'shopper', 'pg', { label: 'bypass', dashed: true, curve: 0.15 });

const invalidationLesson: Lesson = {
  id: 's-ca-6',
  title: 'Cache invalidation, honestly',
  minutes: 6,
  summary:
    'A write that only reaches the origin leaves every copy lying: delete-on-write turns staleness into a healing miss, versioned keys make staleness unservable — and both can still fail, which is why TTL exists.',
  code: [{ file: 'invalidate.ts', lang: 'ts', source: INVALIDATE }],
  sources: [
    { title: 'MDN: HTTP caching', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching' },
    { title: 'Redis docs: Develop with Redis', url: 'https://redis.io/docs/latest/develop/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Freshness', cost: 'Stale reads' },
  steps: [
    {
      id: 'ca6-1',
      beat: 'problem',
      label: 'The write commits',
      description:
        'The admin updates the price and the transaction commits: Postgres now says 39. The database kept its promise — but it is not the only place that remembers this price.',
      metrics: { context: 'origin: fresh', cost: 'stale reads: 0' },
      scene: withStates(
        scene(
          iAdmin, iApp, iPg, iCache40, iEwa, iEap,
          token('t1', 'PUT 39', { on: 'e-wa', t: 0.5 }, { state: 'accent' }),
          token('t2', 'commit', { on: 'e-ap', t: 0.5 }, { state: 'success' }),
          note('n1', 30, 330, 'The database says 39. Somewhere, a copy still says 40.', { w: 225, title: 'The write' }),
        ),
        { admin: 'active', app: 'active', pg: 'success' },
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [10] },
    },
    {
      id: 'ca6-2',
      beat: 'problem',
      label: 'A shopper sees 40',
      description:
        'The next shopper reads through the cache, which answers instantly and wrongly. No error anywhere: the copy is doing exactly what a cache does, holding the past.',
      metrics: { context: 'cache: stale', cost: 'stale reads: 1' },
      scene: badge(
        withStates(
          scene(
            iAdmin, iApp, iPg, iCache40, iShopper, iEwa, iEap, iEsc,
            token('t3', 'GET', { on: 'e-sc', t: 0.5 }, { state: 'error' }),
            token('t4', '40', { on: 'e-sc', t: 0.3 }, { state: 'error' }),
            note('n2', 30, 330, 'The cache answered before anyone told it the truth changed.', { w: 220, state: 'error', title: 'Stale served' }),
          ),
          { cache: 'error', 'e-sc': 'error', pg: 'dim' },
        ),
        'cache', '40 (stale)',
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [12, 13] },
    },
    {
      id: 'ca6-3',
      beat: 'technique',
      label: 'Delete the key on write',
      description:
        'The write path reaches the cache too: after committing, delete the key. The copy is not updated — it is removed, and the next read starts from the truth.',
      metrics: { context: 'delete-on-write', cost: 'stale reads: 1' },
      scene: badge(
        withStates(
          scene(
            iAdmin, iApp, iPg, iCacheGone, iShopper, iEwa, iEap, iEad, iEsc,
            token('t5', 'DEL', { on: 'e-ad', t: 0.5 }, { state: 'accent' }),
          ),
          { cache: 'dim', 'e-ad': 'active' },
        ),
        'cache', 'key gone',
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [11] },
    },
    {
      id: 'ca6-4',
      beat: 'technique',
      label: 'The next read repopulates',
      description:
        'The shopper\'s read now misses, fetches 39 from the origin, and stores it. Deletion turned staleness into a miss, and misses heal themselves.',
      metrics: { context: 'cache: fresh', cost: 'stale reads: 0' },
      scene: badge(
        withStates(
          scene(
            iAdmin, iApp, iPg, iCache39, iShopper, iEap, iEsc, iEcp,
            token('t6', 'miss', { on: 'e-sc', t: 0.5 }, { state: 'active' }),
            token('t7', '39', { on: 'e-cp', t: 0.5 }, { state: 'success' }),
            note('n3', 30, 330, 'The miss fetched 39 and stored it: the cache converged without any instruction.', { w: 230, title: 'Healed' }),
          ),
          { cache: 'success', pg: 'active', 'e-cp': 'active' },
        ),
        'cache', '39',
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [5, 11] },
    },
    {
      id: 'ca6-5',
      beat: 'technique',
      label: 'Versioned keys',
      description:
        'The second pattern never deletes at all: each write bumps a version and reads ask for price:42:v2 by name. The old entry is not wrong — it is simply unreachable.',
      metrics: { context: 'versioned', cost: 'stale reads: 0' },
      scene: withStates(
        scene(
          iAdmin, iAppV2, iPg, iCacheV2, iShopper, iEap, iEsc,
          token('t8', 'GET v2', { on: 'e-sc', t: 0.5 }, { state: 'accent' }),
          note('n4', 30, 330, 'Reads ask for the new name; the old copy is orphaned and ages out.', { w: 225, state: 'accent', title: 'Supersede' }),
        ),
        { app: 'accent', cache: 'accent' },
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [22, 25] },
    },
    {
      id: 'ca6-6',
      beat: 'insight',
      label: 'A new key cannot be stale',
      description:
        'Deletion is a message, and messages get lost. A fresh key name is not a message at all — staleness stops being something you must prevent and becomes something you cannot serve.',
      metrics: { context: 'versioned', cost: 'stale reads: 0' },
      scene: withStates(
        scene(iAdmin, iAppV2, iPg, iCacheV2, iShopper, iEap, iEsc),
        { cache: 'accent' },
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [17, 18] },
    },
    {
      id: 'ca6-7',
      beat: 'case',
      label: 'The delete gets lost',
      description:
        'The cache was mid-restart when the DEL arrived, and the delete vanished. The commit succeeded, the invalidation did not, and 40 keeps being served as if nothing happened.',
      metrics: { context: 'delete lost', cost: 'stale reads: growing' },
      scene: badge(
        withStates(
          scene(
            iAdmin, iApp, iPg, iCacheLost, iShopper, iEwa, iEap, iEad, iEsc,
            token('t9', 'DEL', { on: 'e-ad', t: 0.5 }, { state: 'error' }),
            note('n5', 30, 330, 'Invalidation is a distributed commit: it can fail after the write succeeded.', { w: 235, state: 'error', title: 'Lost DEL' }),
          ),
          { cache: 'error', 'e-ad': 'error' },
        ),
        'cache', '40 (stale)',
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [12, 13] },
    },
    {
      id: 'ca6-8',
      beat: 'case',
      label: 'Other layers still lie',
      description:
        'You deleted the app cache — but the CDN edge and the browser hold copies too. Invalidation must name every layer, or freshness is only as good as the laziest one.',
      metrics: { context: '3 layers', cost: 'stale reads: 2 layers' },
      scene: badge(
        withStates(
          scene(
            iAdmin, iApp, iPg, iCache39, iShopper, iEap, iEsc, iCdn, iBrowser,
            note('n6', 30, 330, 'App cache: fixed. CDN and browser: still serving the old page.', { w: 230, state: 'error', title: 'Layers' }),
          ),
          { cache: 'success', cdn: 'error', browser: 'error' },
        ),
        'cdn', 'stale',
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [1] },
    },
    {
      id: 'ca6-9',
      beat: 'technique',
      label: 'Read-your-own-writes',
      description:
        'The writer herself is the customer who notices stale data first. After a write, serve that user from the origin directly — one dashed bypass, no math required.',
      metrics: { context: 'RYOW bypass', cost: 'stale reads: 0' },
      scene: withStates(
        scene(
          iAdmin, iApp, iPg, iCache39, iShopper, iEap, iEsc, iEsb,
          token('t10', 'own read', { on: 'e-sb', t: 0.5 }, { state: 'accent' }),
          note('n7', 30, 330, 'After a write, read your own data from the source; let everyone else use the copy.', { w: 235, state: 'accent', title: 'RYOW' }),
        ),
        { shopper: 'accent', pg: 'active', cache: 'dim' },
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [9, 10, 11] },
    },
    {
      id: 'ca6-10',
      beat: 'case',
      label: 'Stale can be a feature',
      description:
        'View counts and leaderboards do not need to be right — they need to exist. For data like that, skip invalidation entirely and let a TTL do all of the work.',
      metrics: { context: 'TTL-only', cost: 'stale: acceptable' },
      scene: badge(
        withStates(
          scene(
            iAdmin, iApp, iPg, iCache39, iShopper, iEap, iEsc,
            note('n8', 30, 330, 'Not every key deserves the machinery: TTL-only is the honest cheap tier.', { w: 230, state: 'accent', title: 'Cheap tier' }),
          ),
          { cache: 'success' },
        ),
        'cache', 'TTL only',
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [11] },
    },
    {
      id: 'ca6-11',
      beat: 'insight',
      label: 'Freshness costs; choose per key',
      description:
        'Perfect freshness means no cache at all. Every key sits somewhere on the line between never wrong and occasionally wrong — pick the point per key, not per system.',
      metrics: { context: 'per-key policy', cost: 'stale: chosen' },
      scene: withStates(
        scene(iAdmin, iApp, iPg, iCache39, iShopper, iEap, iEsc),
        { cache: 'accent', pg: 'dim' },
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [17, 25] },
    },
    {
      id: 'ca6-12',
      beat: 'recap',
      label: 'Delete, version, or expire',
      description:
        'On write: delete the key or supersede it with a version. On failure: a TTL bounds how long any lie can last. On read: bypass for the writer. That is the honest toolkit.',
      metrics: { context: 'per-key policy', cost: 'stale: chosen' },
      scene: withStates(
        scene(
          iAdmin, iAppV2, iPg, iCache39, iShopper, iEap, iEsc, iEcp,
          note('r1', 30, 330, '1 · Delete-on-write: staleness becomes a miss.', { w: 225, title: 'Takeaway' }),
          note('r2', 260, 320, '2 · Versioned keys: staleness becomes unservable.', { w: 225, title: 'Takeaway' }),
          note('r3', 530, 330, '3 · TTL bounds the lie when the rest fails.', { w: 215, title: 'Takeaway' }),
        ),
        { cache: 'success', pg: 'success', app: 'success' },
      ),
      codeRef: { file: 'invalidate.ts', highlightLines: [11, 25] },
    },
  ],
};

/* ── s-ca-7: TTL vs events ──────────────────────────────────────────────── */

const tCache = node('db', 'cache', 60, 100, 'redis', { w: 110 });
const tEntry = node('doc', 'entry', 210, 35, 'price:42', { w: 150, h: 90, sublabel: 'the copy', badge: 'TTL 60 s' });
const tEntry45 = node('doc', 'entry', 210, 35, 'price:42', { w: 150, h: 90, sublabel: 'the copy', badge: 'TTL 45 s' });
const tEntryFresh = node('doc', 'entry', 210, 35, 'price:42', { w: 150, h: 90, sublabel: 'the copy', state: 'success', badge: 'fresh' });
const tEntryExpired = node('doc', 'entry', 210, 35, 'price:42', { w: 150, h: 90, sublabel: 'the copy', state: 'error', badge: 'expired' });
const tEntry600 = node('doc', 'entry', 210, 35, 'price:42', { w: 150, h: 90, sublabel: 'the copy', badge: 'TTL 600 s' });
const tEntryStale = node('doc', 'entry', 210, 35, 'price:42', { w: 150, h: 90, sublabel: 'the copy', state: 'error', badge: 'stale again' });
const tOrigin = node('db', 'pg', 600, 230, 'postgres', { sublabel: 'the truth' });
const tBus = node('rect', 'bus', 140, 300, 'event bus', { w: 170, sublabel: 'topic: price.changed' });
const tAdmin = node('user', 'admin', 500, 300, 'admin', { sublabel: 'writes' });
const tZone = zone('z-cache', 30, 30, 340, 150, 'IN THE CACHE');
const tEao = edge('e-ao', 'admin', 'pg', { label: 'UPDATE 39' });
const tEbc = edge('e-bc', 'bus', 'cache', { label: 'invalidate', dashed: true });
const tEco = edge('e-co', 'cache', 'pg', { label: 'miss: fetch' });

const ttlLesson: Lesson = {
  id: 's-ca-7',
  title: 'TTL vs events',
  minutes: 5,
  summary:
    'A cached entry can die by countdown or by fact: the TTL bounds how long a lie can last and always fires, while events bound how fast the truth arrives — mature systems run both clocks.',
  code: [{ file: 'ttl_events.py', lang: 'python', source: TTL_EVENTS }],
  sources: [
    { title: 'Redis docs: Develop with Redis', url: 'https://redis.io/docs/latest/develop/' },
    { title: 'MDN: HTTP caching', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Staleness window', cost: 'Origin load' },
  steps: [
    {
      id: 'ca7-1',
      beat: 'problem',
      label: 'One entry, two clocks',
      description:
        'The copy of price:42 expires in sixty seconds by its own countdown — or sooner, if something tells the cache the price changed. Two mechanisms, one entry, and they solve different halves of the problem.',
      metrics: { context: 'staleness: up to TTL', cost: 'origin: 1/min' },
      scene: withStates(
        scene(
          tZone, tCache, tEntry,
          note('n1', 430, 60, 'The entry dies by countdown, or by fact. Two clocks, one copy.', { w: 220, state: 'accent', title: 'Two clocks' }),
        ),
        { 'z-cache': 'accent', entry: 'accent' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [6, 7] },
    },
    {
      id: 'ca7-2',
      beat: 'technique',
      label: 'Clock one: the countdown',
      description:
        'The TTL is beautifully simple: store the entry with a lifetime and let time do the bookkeeping. The price is equally simple — for up to the whole TTL, the copy may be wrong.',
      metrics: { context: 'staleness: up to TTL', cost: 'origin: 1/min' },
      scene: withStates(
        scene(
          tZone, tCache, tEntry45,
          note('n2', 430, 60, 'Simple and automatic; the lie can last as long as the TTL.', { w: 215, title: 'TTL' }),
        ),
        { entry: 'accent', cache: 'active' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [17] },
    },
    {
      id: 'ca7-3',
      beat: 'technique',
      label: 'Clock two: the fact',
      description:
        'The event path works on facts instead of time: when the write commits, a price.changed message is published. The cache does not guess — it is told.',
      metrics: { context: 'event: pending', cost: 'origin: 1' },
      scene: withStates(
        scene(
          tZone, tCache, tEntry, tBus, tAdmin, tOrigin, tEao,
          token('t1', 'UPDATE', { on: 'e-ao', t: 0.5 }, { state: 'accent' }),
        ),
        { bus: 'accent', admin: 'active', pg: 'active' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [25, 27] },
    },
    {
      id: 'ca7-4',
      beat: 'technique',
      label: 'The event wins the race',
      description:
        'Five seconds after the write, the invalidation lands and the entry is gone — fifty-five seconds earlier than the TTL would ever have noticed. Freshness by fact beats freshness by luck.',
      metrics: { context: 'staleness: 5 s', cost: 'origin: 1' },
      scene: withStates(
        scene(
          tZone, tCache, tBus, tAdmin, tOrigin, tEao, tEbc,
          token('t2', 'invalidate', { on: 'e-bc', t: 0.5 }, { state: 'accent' }),
          note('n3', 430, 60, 'Deleted at t=5 s: the TTL would have waited until t=60.', { w: 215, state: 'accent', title: 'Faster' }),
        ),
        { bus: 'active', cache: 'error', 'e-bc': 'active' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [23] },
    },
    {
      id: 'ca7-5',
      beat: 'technique',
      label: 'The next read refills',
      description:
        'The next read misses, fetches 39 from the source, and the entry is born again with a fresh countdown. The event retired the old copy; the TTL now guards the new one.',
      metrics: { context: 'staleness: 0 s', cost: 'origin: 1' },
      scene: withStates(
        scene(
          tZone, tCache, tEntryFresh, tOrigin, tEco,
          token('t3', '39', { on: 'e-co', t: 0.5 }, { state: 'success' }),
        ),
        { cache: 'active', entry: 'success', pg: 'active', 'e-co': 'active' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [16, 17] },
    },
    {
      id: 'ca7-6',
      beat: 'case',
      label: 'The event gets lost',
      description:
        'The bus consumer was down when the change published. No invalidation ever arrived — and the TTL, unfashionable as it is, quietly expired the stale entry anyway. That is why both clocks run.',
      metrics: { context: 'TTL as safety net', cost: 'origin: 1' },
      scene: withStates(
        scene(
          tZone, tCache, tEntryExpired, tBus, tOrigin, tEco,
          token('t4', '39 (late)', { on: 'e-co', t: 0.5 }, { state: 'active' }),
          note('n4', 430, 60, 'Event lost, TTL held: the stale copy died at t=60 as scheduled.', { w: 220, state: 'accent', title: 'Safety net' }),
        ),
        { bus: 'error', entry: 'error', cache: 'active' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [31] },
    },
    {
      id: 'ca7-7',
      beat: 'technique',
      label: 'Sizing the TTL',
      description:
        'The TTL is a dial between freshness and load: sixty seconds means one refill per minute per hot key; six hundred seconds cuts that tenfold and stretches the worst-case lie to ten minutes.',
      metrics: { context: 'TTL 600 s', cost: 'origin: 0.1/min' },
      scene: withStates(
        scene(
          tZone, tCache, tEntry600, tOrigin,
          note('n5', 430, 60, 'TTL 60 s: fresh, refills every minute. TTL 600 s: 10x cheaper, 10 minutes wrong.', { w: 235, state: 'accent', title: 'The dial' }),
        ),
        { entry: 'accent' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [7] },
    },
    {
      id: 'ca7-8',
      beat: 'case',
      label: 'Event storms',
      description:
        'A price that changes fifty times a minute publishes fifty invalidations, and every read in between refills the entry. High-churn keys can make the event path more expensive than no cache at all.',
      metrics: { context: 'event storm', cost: 'origin: 50/min' },
      scene: badge(
        withStates(
          scene(
            tZone, tCache, tEntry, tBus, tOrigin, tEbc, tEco,
            token('e1', 'inv', { on: 'e-bc', t: 0.4 }, { state: 'error' }),
            token('e2', 'inv', { on: 'e-bc', t: 0.6 }, { state: 'error' }),
            token('e3', 'inv', { on: 'e-bc', t: 0.8 }, { state: 'error' }),
            note('n6', 430, 60, 'Churn beats the mechanism: invalidating faster than reads can cache.', { w: 225, state: 'error', title: 'Storm' }),
          ),
          { bus: 'error', cache: 'error', 'e-bc': 'error' },
        ),
        'bus', '50 ev/min',
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [28, 30] },
    },
    {
      id: 'ca7-9',
      beat: 'case',
      label: 'The invalidation race',
      description:
        'A read that raced ahead of the write can refill the entry with the old value after the invalidation already fired. Events are not ordered against reads — versions on the entry settle that race.',
      metrics: { context: 'race', cost: 'stale: 1 refill' },
      scene: withStates(
        scene(
          tZone, tCache, tEntryStale, tBus, tOrigin, tEbc, tEco,
          token('t5', 'old 40', { on: 'e-co', t: 0.6 }, { state: 'error' }),
          note('n7', 430, 60, 'Invalidated, then refilled with pre-write data: stamp entries with versions.', { w: 235, state: 'error', title: 'Race' }),
        ),
        { entry: 'error', cache: 'error', 'e-co': 'error' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [23] },
    },
    {
      id: 'ca7-10',
      beat: 'insight',
      label: 'TTL bounds the lie; events bound the wait',
      description:
        'Neither mechanism is sufficient: events fail silently, TTLs are slow and blind. Together they give a guarantee neither offers alone — the lie can last at most the TTL, and usually lasts milliseconds.',
      metrics: { context: 'both clocks', cost: 'origin: 1/min' },
      scene: withStates(
        scene(
          tZone, tCache, tEntryFresh, tBus, tOrigin,
          note('n8', 430, 60, 'TTL: worst case bounded. Events: usual case fast. Run both.', { w: 225, state: 'accent', title: 'Belt and suspenders' }),
        ),
        { bus: 'accent', entry: 'success' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [1] },
    },
    {
      id: 'ca7-11',
      beat: 'recap',
      label: 'Run both clocks',
      description:
        'Set a TTL that matches how stale you can afford to be, publish invalidations for the changes that must arrive fast, and version the entries so late events cannot resurrect old data.',
      metrics: { context: 'both clocks', cost: 'origin: 1/min' },
      scene: withStates(
        scene(
          tZone, tCache, tEntryFresh, tBus, tOrigin, tEco,
          note('r1', 430, 40, '1 · TTL: the floor that always fires.', { w: 200, title: 'Takeaway' }),
          note('r2', 430, 130, '2 · Events: the fast path when they work.', { w: 210, title: 'Takeaway' }),
          note('r3', 430, 330, '3 · Versions settle the race between them.', { w: 215, title: 'Takeaway' }),
        ),
        { cache: 'success', entry: 'success', bus: 'success' },
      ),
      codeRef: { file: 'ttl_events.py', highlightLines: [17, 23, 31] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-inval',
  title: 'Invalidation',
  blurb: 'Writes, versions, countdowns and events — the honest machinery behind fresh-enough.',
  lessons: [invalidationLesson, ttlLesson],
};
