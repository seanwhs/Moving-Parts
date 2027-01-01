/**
 * Chapter 2 — Caching & TTL. The shelf life of an answer, and the cache
 * that remembers absence: TTL trade-offs and negative caching.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const TTL_WATCH = `# watch a TTL tick down in a resolver's cache
dig example.com | grep -E '^example'
# example.com.    3600  IN  A    93.184.216.34

dig example.com | grep -E '^example'
# example.com.    2873  IN  A    93.184.216.34    # 12 min later

dig example.com | grep -E '^example'
# example.com.       4  IN  A    93.184.216.34    # seconds left

# the migration playbook, as a checklist:
#   1. lower the record's TTL to 300s — 24h before the change
#   2. wait out the OLD ttl once (3600s here)
#   3. repoint the record
#   4. raise the TTL back once traffic has drained
`;

const NXDOMAIN_SH = `# ask for a name that does not exist
dig shop.example.com

# ;; ->>HEADER<<- opcode: QUERY, status: NXDOMAIN
# ;; AUTHORITY SECTION:
# example.com.  1800  IN  SOA  ns1.example.com. hostmaster.example.com. (
#               2026010101 7200 900 1209600 180 )
#                                            ^^ negative TTL = 1800s

# the last number of the SOA ("minimum") tells resolvers
# how long they may cache this NXDOMAIN.

# keep it short (300s) on zones where records get created
# often — otherwise your brand-new subdomain looks broken
# to half the internet for hours after you add it.
`;

/* ── s-dns-3: TTL trade-offs ───────────────────────────────────────────── */

const wu = node('user', 'br', 28, 185, 'browser');
const wrec = node('cloud', 'rec', 195, 180, 'recursive', { w: 150, h: 80 });
const wcache = node('db', 'cache', 440, 75, 'resolver cache', { w: 175, h: 70 });
const wauth = node('db', 'auth', 440, 290, 'authoritative', { w: 175, h: 70 });
const we1 = edge('e1', 'br', 'rec', { label: 'name?' });
const we2 = edge('e2', 'rec', 'cache', { dashed: true, label: 'cache?' });
const we3 = edge('e3', 'rec', 'auth', { label: 'miss → ask' });

const ttlLesson: Lesson = {
  id: 's-dns-3',
  title: 'TTL trade-offs',
  minutes: 5,
  summary:
    'TTL is a bet on how often an answer changes versus how often it is asked: long TTLs make caches cheap and migrations slow, short TTLs do the reverse — and migrations are planned in TTL units.',
  code: [{ file: 'ttl-watch.sh', lang: 'bash', source: TTL_WATCH }],
  sources: [
    { title: 'RFC 1034: Domain Names — Concepts and Facilities', url: 'https://www.rfc-editor.org/rfc/rfc1034' },
    { title: 'RFC 1035: Domain Names — Implementation and Specification', url: 'https://www.rfc-editor.org/rfc/rfc1035' },
    { title: 'Cloudflare: What is DNS?', url: 'https://www.cloudflare.com/learning/dns/what-is-dns/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'TTL', cost: 'Cutover wait' },
  steps: [
    {
      id: 'dns3-1',
      beat: 'problem',
      label: 'The address changed at midnight',
      description:
        'You repointed the A record to the new server. The resolver’s cache still holds yesterday’s address with 3400 seconds left on its clock.',
      metrics: { context: '3400s left', cost: 'stale' },
      scene: badge(
        withStates(
          scene(
            wu, wrec, wcache, wauth, we1, we2, we3,
            token('old', '198.51.100.20', { at: 'br' }, { state: 'error' }),
            note('n1', 60, 350, 'You repointed the record; caches still serve yesterday’s IP.', { w: 235, state: 'error', title: 'Stale' }),
          ),
          { br: 'error', cache: 'error' },
        ),
        'cache', 'old IP · 3400s',
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [3, 6] },
    },
    {
      id: 'dns3-2',
      beat: 'technique',
      label: 'TTL is the shelf life',
      description:
        'TTL is the number of seconds a resolver may reuse an answer. 3600 means: trust this for an hour, then ask the authority again.',
      metrics: { context: '3600s', cost: '—' },
      scene: withStates(
        scene(
          wu, wrec, wcache, wauth, we1, we2, we3,
          token('t', 'TTL 3600', { at: 'cache' }, { state: 'accent' }),
          note('n2', 60, 350, 'TTL 3600: reuse this answer for one hour, no longer.', { w: 235, state: 'accent', title: 'Shelf life' }),
        ),
        { cache: 'accent' },
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [1, 3] },
    },
    {
      id: 'dns3-3',
      beat: 'technique',
      label: 'Hits are free and fast',
      description:
        'While the TTL runs, every lookup stops at the cache: 2 milliseconds, zero work for the authority. This is what keeps DNS cheap at internet scale.',
      metrics: { context: '3400s', cost: '2ms' },
      scene: badge(
        withStates(
          scene(
            wu, wrec, wcache, wauth, we1, we2, we3,
            token('h', 'hit', { at: 'cache' }, { state: 'success' }),
          ),
          { cache: 'success' },
        ),
        'cache', '3400s',
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [5, 6] },
    },
    {
      id: 'dns3-4',
      beat: 'technique',
      label: 'Expiry forces a refresh',
      description:
        'The countdown reaches zero and the entry evaporates. The next query is a miss — the cache must go ask the authority whether anything changed.',
      metrics: { context: '0s', cost: 'miss' },
      scene: badge(
        withStates(
          scene(
            wu, wrec, wcache, wauth, we1, we2, we3,
            token('e', 'expired', { at: 'cache' }, { state: 'error' }),
            note('n3', 60, 350, 'At zero the cache must ask the authority again.', { w: 235, state: 'accent', title: 'Expiry' }),
          ),
          { cache: 'error' },
        ),
        'cache', '0s',
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [8, 9] },
    },
    {
      id: 'dns3-5',
      beat: 'technique',
      label: 'The authority has the new answer',
      description:
        'The refresh finally reaches the zone: the new address, cached with a fresh 3600. Change landed — one TTL after the old cache died.',
      metrics: { context: '3600s new', cost: 'fresh' },
      scene: badge(
        withStates(
          scene(
            wu, wrec, wcache, wauth, we1, we2, we3,
            token('na', '203.0.113.50', { on: 'e3', t: 0.3 }, { state: 'success' }),
          ),
          { auth: 'success', e3: 'active', cache: 'success' },
        ),
        'cache', '3600s (new)',
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [9, 3] },
    },
    {
      id: 'dns3-6',
      beat: 'case',
      label: 'Long TTL: calm and stale',
      description:
        'A day-long TTL barely loads the authority and answers instantly — but a migration waits out every one of those seconds while users hit the old server.',
      metrics: { context: '3600s', cost: '+1h cutover' },
      scene: badge(
        withStates(
          scene(
            wu, wrec, wcache, wauth, we1, we2, we3,
            note('n4', 60, 350, 'Cheap and fast, but a migration waits out every second.', { w: 235, state: 'accent', title: 'Long TTL' }),
          ),
          { cache: 'active' },
        ),
        'cache', '3550s',
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [6] },
    },
    {
      id: 'dns3-7',
      beat: 'case',
      label: 'Short TTL: nimble and loud',
      description:
        'A 60-second TTL makes changes land in a minute — and multiplies the authority’s load by 60, plus a cold miss at the top of every minute for every resolver.',
      metrics: { context: '60s', cost: 'auth qps x60' },
      scene: badge(
        withStates(
          scene(
            wu, wrec, wcache, wauth, we1, we2, we3,
            token('miss', 'miss again', { on: 'e3', t: 0.5 }, { state: 'error' }),
            note('n5', 60, 350, 'Changes land in a minute; the authority sees 60x the queries.', { w: 235, state: 'error', title: 'Short TTL' }),
          ),
          { e3: 'active', auth: 'active' },
        ),
        'cache', 'TTL 60',
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [2] },
    },
    {
      id: 'dns3-8',
      beat: 'technique',
      label: 'The migration playbook',
      description:
        'The standard drill: lower the TTL a day before the change, wait out the old TTL once, repoint, verify, then raise it back once traffic has drained.',
      metrics: { context: 'planned', cost: '0 stale' },
      scene: withStates(
        scene(
          wu, wrec, wcache, wauth, we1, we2, we3,
          note('n6', 250, 365, 'Lower TTLs a day early; wait one old TTL; change; raise back.', { w: 240, state: 'accent', title: 'Playbook' }),
        ),
        { cache: 'accent', auth: 'accent' },
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [11, 12, 13, 14, 15] },
    },
    {
      id: 'dns3-9',
      beat: 'insight',
      label: 'TTL is a bet',
      description:
        'You are betting the answer’s stability against its popularity. Popular and rarely changing earns a long TTL; anything you might repoint earns a short one, planned ahead.',
      metrics: { context: 'the bet', cost: '—' },
      scene: withStates(
        scene(
          wu, wrec, wcache, wauth, we1, we2, we3,
          note('n7', 250, 365, 'Popular and stable earns long TTLs; migrations earn short ones.', { w: 240, state: 'accent', title: 'The bet' }),
        ),
        { cache: 'accent' },
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [11] },
    },
    {
      id: 'dns3-10',
      beat: 'case',
      label: 'Every layer caches',
      description:
        'The browser holds a copy, the OS holds a copy, the resolver holds a copy — each with its own countdown. Your change is done when the slowest layer expires, not the first.',
      metrics: { context: '3 layers', cost: 'max of all' },
      scene: withStates(
        scene(
          wu, wrec, wcache, wauth, we1, we2, we3,
          note('n8', 60, 350, 'Browser, OS, resolver: each holds a copy with its own countdown.', { w: 235, state: 'accent', title: 'Layers' }),
        ),
        { br: 'accent', cache: 'accent' },
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [1] },
    },
    {
      id: 'dns3-11',
      beat: 'recap',
      label: 'Own your TTLs',
      description:
        'TTL trades agility against query load, and you choose it per record. Treat migrations as TTL arithmetic planned days in advance, not as propagation you wait out.',
      metrics: { context: '3600s', cost: '0 stale' },
      scene: withStates(
        scene(
          wu, wrec, wcache, wauth, we1, we2, we3,
          note('r1', 60, 320, 'TTL trades agility against query load.', { w: 215, title: '1 · The bet' }),
          note('r2', 290, 375, 'Migrations are planned in TTL units, days ahead.', { w: 225, title: '2 · The drill' }),
        ),
        { cache: 'success', rec: 'success', auth: 'success' },
      ),
      codeRef: { file: 'ttl-watch.sh', highlightLines: [11, 15] },
    },
  ],
};

/* ── s-dns-4: Negative caching ─────────────────────────────────────────── */

const nu = node('user', 'br', 28, 185, 'browser');
const nrec = node('cloud', 'rec', 195, 180, 'recursive', { w: 150, h: 80 });
const ncache = node('db', 'cache', 440, 75, 'resolver cache', { w: 175, h: 70 });
const nauth = node('db', 'auth', 440, 290, 'authoritative', { w: 175, h: 70 });
const ne1 = edge('e1', 'br', 'rec', { label: 'name?' });
const ne2 = edge('e2', 'rec', 'cache', { dashed: true, label: 'cache?' });
const ne3 = edge('e3', 'rec', 'auth', { label: 'miss → ask' });

const negativeLesson: Lesson = {
  id: 's-dns-4',
  title: 'Negative caching',
  minutes: 4,
  summary:
    'NXDOMAIN is an answer too, and resolvers cache it for the negative TTL in the zone’s SOA record — which is why a brand-new subdomain can look broken to half the internet.',
  code: [{ file: 'nxdomain.sh', lang: 'bash', source: NXDOMAIN_SH }],
  sources: [
    { title: 'RFC 1034: Domain Names — Concepts and Facilities', url: 'https://www.rfc-editor.org/rfc/rfc1034' },
    { title: 'RFC 1035: Domain Names — Implementation and Specification', url: 'https://www.rfc-editor.org/rfc/rfc1035' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Negative TTL', cost: 'Wasted walks' },
  steps: [
    {
      id: 'dns4-1',
      beat: 'problem',
      label: 'A name that is not there',
      description:
        'A user typos the subdomain. The name does not exist — but the query still walks the whole chain, and it will not be the last such walk today.',
      metrics: { context: 'no cache', cost: 'full walk' },
      scene: withStates(
        scene(
          nu, nrec, ncache, nauth, ne1, ne2, ne3,
          token('q', 'shop.example.com?', { on: 'e1', t: 0.5 }, { state: 'accent' }),
          note('n1', 60, 350, 'A user typos the subdomain; the chain still walks.', { w: 235, state: 'accent', title: 'Typo' }),
        ),
        { e1: 'active' },
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [1, 2] },
    },
    {
      id: 'dns4-2',
      beat: 'technique',
      label: 'The authority says no',
      description:
        'The zone’s authoritative server answers NXDOMAIN: a signed, official statement that this name does not exist — not an error, not a timeout.',
      metrics: { context: 'NXDOMAIN', cost: 'walk done' },
      scene: withStates(
        scene(
          nu, nrec, ncache, nauth, ne1, ne2, ne3,
          token('nx', 'NXDOMAIN', { on: 'e3', t: 0.3 }, { state: 'accent' }),
          note('n2', 60, 350, 'The zone proves the name does not exist — authoritatively.', { w: 230, state: 'accent', title: 'NXDOMAIN' }),
        ),
        { e3: 'active', auth: 'accent' },
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [4] },
    },
    {
      id: 'dns4-3',
      beat: 'technique',
      label: 'Cache the no',
      description:
        'The resolver stores the negative answer too, with its own TTL. The next thousand typo queries die at the cache instead of walking the tree.',
      metrics: { context: '1800s', cost: 'saved walks' },
      scene: badge(
        withStates(
          scene(
            nu, nrec, ncache, nauth, ne1, ne2, ne3,
            note('n3', 60, 350, 'Negative caching: absence is remembered too.', { w: 235, state: 'accent', title: 'Cache the no' }),
          ),
          { cache: 'accent' },
        ),
        'cache', 'NXDOMAIN 1800s',
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [5, 6, 7, 8] },
    },
    {
      id: 'dns4-4',
      beat: 'technique',
      label: 'Every retry stops at the cache',
      description:
        'Same typo, different user: NXDOMAIN in 2 milliseconds, no authority contact. The cache is doing its job perfectly.',
      metrics: { context: '1800s', cost: '2ms' },
      scene: badge(
        withStates(
          scene(
            nu, nrec, ncache, nauth, ne1, ne2, ne3,
            token('nx2', 'NXDOMAIN', { at: 'cache' }, { state: 'accent' }),
          ),
          { cache: 'success' },
        ),
        'cache', 'NXDOMAIN 1800s',
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [10, 11] },
    },
    {
      id: 'dns4-5',
      beat: 'case',
      label: 'Now the record exists',
      description:
        'You create shop.example.com and the authority answers happily — but resolvers holding the cached NXDOMAIN keep swearing the name is missing until the negative TTL runs out.',
      metrics: { context: '1800s', cost: 'stale 30min' },
      scene: badge(
        withStates(
          scene(
            nu, nrec, ncache, nauth, ne1, ne2, ne3,
            token('lie', 'NXDOMAIN (cached)', { at: 'cache' }, { state: 'error' }),
            note('n4', 60, 350, 'You created the subdomain; caches still swear it is missing.', { w: 240, state: 'error', title: 'The trap' }),
          ),
          { cache: 'error', auth: 'success' },
        ),
        'auth', 'shop: .7 (new)',
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [13, 14, 15] },
    },
    {
      id: 'dns4-6',
      beat: 'technique',
      label: 'The negative TTL: SOA minimum',
      description:
        'How long a no may be cached is not the record TTL — it is the last field of the zone’s SOA record, the “minimum” value, carried with every NXDOMAIN.',
      metrics: { context: 'SOA min', cost: '—' },
      scene: withStates(
        scene(
          nu, nrec, ncache, nauth, ne1, ne2, ne3,
          note('n5', 250, 365, 'The SOA record’s last field says how long a no may be cached.', { w: 240, state: 'accent', title: 'SOA minimum' }),
        ),
        { auth: 'accent' },
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [10, 11] },
    },
    {
      id: 'dns4-7',
      beat: 'technique',
      label: 'Keep it short on purpose',
      description:
        'On zones where records get created often, set the negative TTL to a few minutes: mistakes heal fast, and new records are found quickly.',
      metrics: { context: '300s', cost: 'fast heal' },
      scene: badge(
        withStates(
          scene(
            nu, nrec, ncache, nauth, ne1, ne2, ne3,
            note('n6', 60, 350, '300s: mistakes heal in minutes, not hours.', { w: 230, state: 'accent', title: 'Short no' }),
          ),
          { cache: 'success' },
        ),
        'cache', 'NXDOMAIN 300s',
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [13] },
    },
    {
      id: 'dns4-8',
      beat: 'case',
      label: 'NXDOMAIN vs NODATA',
      description:
        'A name that exists but lacks the record type returns NOERROR with no answer — NODATA, not NXDOMAIN. Both are cached; neither is an error.',
      metrics: { context: 'NODATA', cost: 'cached too' },
      scene: withStates(
        scene(
          nu, nrec, ncache, nauth, ne1, ne2, ne3,
          token('nd', 'NOERROR/empty', { at: 'auth' }, { state: 'accent' }),
          note('n7', 250, 365, 'Name exists, record type missing: NOERROR, no answer. Both cached.', { w: 240, state: 'accent', title: 'NODATA' }),
        ),
        { auth: 'accent' },
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [4, 5] },
    },
    {
      id: 'dns4-9',
      beat: 'insight',
      label: 'A fast no is a service',
      description:
        'Without negative caching, every typo, probe and crawler costs a full walk to the authority. Caching the no is what keeps both resolvers and zones cheap.',
      metrics: { context: 'negative TTL', cost: '—' },
      scene: withStates(
        scene(
          nu, nrec, ncache, nauth, ne1, ne2, ne3,
          note('n8', 60, 350, 'Without negative caching, every typo costs a walk to the authority.', { w: 235, state: 'accent', title: 'Fast no' }),
        ),
        { cache: 'accent' },
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [8] },
    },
    {
      id: 'dns4-10',
      beat: 'recap',
      label: 'Absence is data',
      description:
        'NXDOMAIN is an answer with its own TTL, set by the SOA minimum. Keep it short where records churn, and remember: creating a record does not invalidate cached nos.',
      metrics: { context: '300s', cost: 'fast heal' },
      scene: withStates(
        scene(
          nu, nrec, ncache, nauth, ne1, ne2, ne3,
          note('r1', 60, 320, 'NXDOMAIN is an answer; TTL applies.', { w: 215, title: '1 · Cache the no' }),
          note('r2', 290, 375, 'New records appear fast when negatives expire fast.', { w: 225, title: '2 · Short negatives' }),
        ),
        { cache: 'success', rec: 'success', auth: 'success' },
      ),
      codeRef: { file: 'nxdomain.sh', highlightLines: [1, 4] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-ttl',
  title: 'Caching & TTL',
  blurb: 'The shelf life of an answer — and the cached no that outlives your new record.',
  lessons: [ttlLesson, negativeLesson],
};
