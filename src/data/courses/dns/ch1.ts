/**
 * Chapter 1 — Names to Numbers. The resolver chain from browser to
 * authoritative server, and the delegation tree a cold resolver climbs.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const DIG_BASICS = `# dig — ask DNS directly; read the TTL on the way past
dig example.com
# ;; ANSWER SECTION:
# example.com.    3600  IN  A    93.184.216.34
# ;; Query time: 118 msec        <- cache miss: the full chain ran

dig example.com
# example.com.    3594  IN  A    93.184.216.34
# ;; Query time: 2 msec          <- cache hit: the TTL is ticking

# ask one resolver specifically, skipping your local one:
dig @1.1.1.1 example.com +short

# your machine's resolver comes from /etc/resolv.conf;
# everything above it stays invisible until you go looking
`;

const DIG_TRACE = `# dig +trace — walk the delegation yourself, root to answer
dig +trace example.com

# abridged output — each block is one referral:
# .              518400  IN  NS   a.root-servers.net.
# com.            86400  IN  NS   a.gtld-servers.net.
# example.com.     3600  IN  NS   ns1.example.com.
# example.com.     3600  IN  A    93.184.216.34

# every referral names the next layer's nameservers.
# a cold resolver repeats this whole climb; a warm one
# can start anywhere its cache still holds.

# who are the root servers? thirteen logical services,
# anycast to hundreds of machines worldwide:
dig . NS +short
`;

/* ── s-dns-1: The resolver chain ───────────────────────────────────────── */

const b1 = node('user', 'br', 28, 95, 'browser');
const s1 = node('pill', 'stub', 165, 90, 'stub resolver', { w: 150, h: 55, sublabel: 'your OS' });
const r1 = node('cloud', 'rec', 395, 75, 'recursive resolver', { w: 180, h: 85, sublabel: 'ISP · 1.1.1.1' });
const a1 = node('cloud', 'auth', 645, 75, 'authority', { w: 105, h: 80, sublabel: 'ns1.example.com' });
const c1 = node('db', 'cache', 395, 265, 'resolver cache', { w: 175, h: 70, sublabel: 'answers + TTLs' });
const be1 = edge('e1', 'br', 'stub', {});
const be2 = edge('e2', 'stub', 'rec', {});
const be3 = edge('e3', 'rec', 'auth', { label: 'A? example.com' });
const be4 = edge('e4', 'rec', 'cache', { dashed: true, label: 'cache?' });

const chainLesson: Lesson = {
  id: 's-dns-1',
  title: 'The resolver chain',
  minutes: 6,
  summary:
    'A name becomes a number through a chain — stub, recursive resolver, authoritative server — and every hop on the way caches the answer with a TTL that is always ticking down.',
  code: [{ file: 'dig-basics.sh', lang: 'bash', source: DIG_BASICS }],
  sources: [
    { title: 'Cloudflare: What is DNS?', url: 'https://www.cloudflare.com/learning/dns/what-is-dns/' },
    { title: 'RFC 1034: Domain Names — Concepts and Facilities', url: 'https://www.rfc-editor.org/rfc/rfc1034' },
    { title: 'MDN: DNS (Glossary)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/DNS' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'TTL', cost: 'Latency' },
  steps: [
    {
      id: 'dns1-1',
      beat: 'problem',
      label: 'A name, not an address',
      description:
        'You typed example.com, but packets are routed to numbers. Somewhere between the browser and the first byte, that name has to become an IP address.',
      metrics: { context: 'no cache', cost: '—' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('q', 'example.com?', { at: 'br' }, { state: 'accent' }),
          note('n1', 60, 350, 'You typed a name; the network routes on numbers.', { w: 235, state: 'accent', title: 'The gap' }),
        ),
        { br: 'active' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [1, 2] },
    },
    {
      id: 'dns1-2',
      beat: 'technique',
      label: 'Your OS asks first',
      description:
        'The browser hands the name to the stub resolver inside your operating system. It is small, it has a tiny cache, and it knows one thing: who to ask next.',
      metrics: { context: 'no cache', cost: '—' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('q', 'example.com?', { at: 'stub' }, { state: 'accent' }),
          note('n2', 60, 350, 'The stub resolver in your OS gets the question first.', { w: 230, state: 'accent', title: 'Stub' }),
        ),
        { stub: 'active', e1: 'active' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [14, 15] },
    },
    {
      id: 'dns1-3',
      beat: 'technique',
      label: 'Forward to the resolver',
      description:
        'The stub forwards the question to a recursive resolver — your ISP’s, or a public one. This is the machine that will do the real legwork on your behalf.',
      metrics: { context: 'no cache', cost: '—' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('q', 'example.com?', { on: 'e2', t: 0.5 }, { state: 'accent' }),
        ),
        { e2: 'active', rec: 'accent' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [2, 12] },
    },
    {
      id: 'dns1-4',
      beat: 'technique',
      label: 'Cache check: miss',
      description:
        'First stop inside the resolver is its cache. For this name it is empty — so a full lookup is coming, and you will pay for every hop of it.',
      metrics: { context: 'no cache', cost: 'miss pending' },
      scene: badge(
        withStates(
          scene(
            b1, s1, r1, a1, c1, be1, be2, be3, be4,
            token('m', 'miss', { at: 'cache' }, { state: 'error' }),
            note('n3', 60, 350, 'Nothing cached for this name: a full lookup is coming.', { w: 225, state: 'accent', title: 'Miss' }),
          ),
          { cache: 'error', e4: 'active' },
        ),
        'cache', '—',
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [5] },
    },
    {
      id: 'dns1-5',
      beat: 'technique',
      label: 'Ask the authority',
      description:
        'On a miss, the resolver asks the authoritative nameserver for the zone — the one server whose answer is final for this name.',
      metrics: { context: 'no cache', cost: '118ms' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('q2', 'A? example.com', { on: 'e3', t: 0.5 }, { state: 'accent' }),
        ),
        { e3: 'active', auth: 'accent' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [11, 12] },
    },
    {
      id: 'dns1-6',
      beat: 'technique',
      label: 'The authoritative answer',
      description:
        'The zone answers: example.com is 93.184.216.34. Only this server speaks for the name; everyone else in the chain is repeating or caching its word.',
      metrics: { context: 'no cache', cost: '118ms' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('a', '93.184.216.34', { on: 'e3', t: 0.25 }, { state: 'success' }),
          note('n4', 60, 350, 'Only this server speaks for example.com; its word is final.', { w: 235, state: 'accent', title: 'Authority' }),
        ),
        { auth: 'success', e3: 'active' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [3, 4] },
    },
    {
      id: 'dns1-7',
      beat: 'technique',
      label: 'Remember it, with a clock',
      description:
        'The answer arrives with a TTL: 3600 seconds of trust. The resolver stores the pair and starts the countdown the moment it caches it.',
      metrics: { context: 'TTL 3600s', cost: '118ms' },
      scene: badge(
        withStates(
          scene(
            b1, s1, r1, a1, c1, be1, be2, be3, be4,
            note('n5', 60, 350, 'The answer carries a TTL: reuse it until it expires.', { w: 235, state: 'accent', title: 'Caching' }),
          ),
          { cache: 'success' },
        ),
        'cache', '3600s',
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [4] },
    },
    {
      id: 'dns1-8',
      beat: 'technique',
      label: 'Back to the browser',
      description:
        'The number travels back through resolver and stub, and the browser finally opens a connection. First visit, full price: 118 milliseconds.',
      metrics: { context: 'TTL 3600s', cost: '118ms' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('a2', '.34', { at: 'br' }, { state: 'success' }),
        ),
        { br: 'success', stub: 'success', rec: 'success' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [2, 5] },
    },
    {
      id: 'dns1-9',
      beat: 'technique',
      label: 'Second visit: cache hit',
      description:
        'The next visitor asks the same question and the resolver answers from memory in about 2 milliseconds — same record, no chain, TTL already ticking.',
      metrics: { context: 'TTL 3590s', cost: '2ms' },
      scene: badge(
        withStates(
          scene(
            b1, s1, r1, a1, c1, be1, be2, be3, be4,
            token('h', 'hit', { at: 'cache' }, { state: 'success' }),
            token('a3', '93.184.216.34', { at: 'br' }, { state: 'success' }),
            note('n6', 60, 350, 'Cache hit: same answer, no chain, 2ms.', { w: 225, state: 'success', title: 'Hit' }),
          ),
          { cache: 'success' },
        ),
        'cache', '3590s',
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [9] },
    },
    {
      id: 'dns1-10',
      beat: 'insight',
      label: 'The clock always runs',
      description:
        'Every cached answer is aging from the second it was stored. The badge counts down whether or not anyone asks; at zero the entry is gone.',
      metrics: { context: 'TTL 2900s', cost: 'aging' },
      scene: badge(
        withStates(
          scene(
            b1, s1, r1, a1, c1, be1, be2, be3, be4,
            note('n7', 60, 350, 'Every cached answer ages; at zero it is gone.', { w: 225, state: 'accent', title: 'Countdown' }),
          ),
          { cache: 'active' },
        ),
        'cache', '2900s',
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [8] },
    },
    {
      id: 'dns1-11',
      beat: 'case',
      label: 'When nobody answers',
      description:
        'If the authority times out or the chain breaks, the resolver returns SERVFAIL — and your browser shows its own error page instead of the site.',
      metrics: { context: 'TTL 2900s', cost: 'timeout' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          token('f', 'timeout', { on: 'e3', t: 0.5 }, { state: 'error' }),
          note('n8', 60, 350, 'No answer in time: SERVFAIL, then the browser error page.', { w: 230, state: 'error', title: 'SERVFAIL' }),
        ),
        { rec: 'error', e3: 'error', auth: 'error' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [1, 5] },
    },
    {
      id: 'dns1-12',
      beat: 'recap',
      label: 'Two lookups, one chain',
      description:
        'Recursion means your resolver walks the chain for you; caching means most walks never happen. Both are governed by one small number: the TTL.',
      metrics: { context: 'TTL 3600s', cost: '2ms' },
      scene: withStates(
        scene(
          b1, s1, r1, a1, c1, be1, be2, be3, be4,
          note('r1', 60, 330, 'Your resolver walks the chain for you.', { w: 220, title: '1 · Recursion' }),
          note('r2', 300, 350, 'Every stop caches; TTLs decide how long to trust it.', { w: 235, title: '2 · Caches' }),
        ),
        { rec: 'success', cache: 'success', br: 'success', stub: 'success', auth: 'success' },
      ),
      codeRef: { file: 'dig-basics.sh', highlightLines: [1, 4, 9] },
    },
  ],
};

/* ── s-dns-2: Root, TLD, authoritative ─────────────────────────────────── */

const t2 = node('cloud', 'rec', 40, 185, 'recursive', { w: 150, h: 80, sublabel: 'cache: cold' });
const tRoot = node('cloud', 'root', 330, 35, 'root', { w: 150, h: 65, sublabel: '.' });
const tTld = node('cloud', 'tld', 330, 175, '.com TLD', { w: 150, h: 65, sublabel: 'gtld-servers' });
const tAuth = node('db', 'auth', 330, 315, 'example.com', { w: 170, h: 60, sublabel: 'authoritative zone' });
const te1 = edge('er', 'rec', 'root', { label: 'ask' });
const te2 = edge('et', 'rec', 'tld', { label: 'ask' });
const te3 = edge('ea', 'rec', 'auth', { label: 'ask' });
const tz = zone('z-tree', 300, 15, 230, 380, 'THE DELEGATION TREE');

const delegationLesson: Lesson = {
  id: 's-dns-2',
  title: 'Root, TLD, authoritative',
  minutes: 6,
  summary:
    'No single server knows every name: a cold resolver walks a delegation tree — root, TLD, zone — collecting referrals until one server answers with authority.',
  code: [{ file: 'dig-trace.sh', lang: 'bash', source: DIG_TRACE }],
  sources: [
    { title: 'RFC 1034: Domain Names — Concepts and Facilities', url: 'https://www.rfc-editor.org/rfc/rfc1034' },
    { title: 'RFC 1035: Domain Names — Implementation and Specification', url: 'https://www.rfc-editor.org/rfc/rfc1035' },
    { title: 'Cloudflare: What is DNS?', url: 'https://www.cloudflare.com/learning/dns/what-is-dns/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Delegation', cost: 'RTTs' },
  steps: [
    {
      id: 'dns2-1',
      beat: 'problem',
      label: 'The cache is cold',
      description:
        'A fresh resolver knows nothing about example.com. DNS has no single index of the internet — only a tree, and a rule for climbing it from the top.',
      metrics: { context: 'cold', cost: '3+ RTTs' },
      scene: badge(
        withStates(
          scene(t2, tRoot, tTld, tAuth, te1, te2, te3, tz),
          { rec: 'accent' },
        ),
        'rec', 'cold',
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [11, 12] },
    },
    {
      id: 'dns2-2',
      beat: 'technique',
      label: 'Ask a root server',
      description:
        'The climb starts at the root: thirteen logical services, anycast to hundreds of machines. The question is not the address — it is who to ask next.',
      metrics: { context: 'root', cost: 'RTT 1' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('q1', 'where is example.com?', { on: 'er', t: 0.5 }, { state: 'accent' }),
        ),
        { er: 'active', root: 'accent' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [2, 5] },
    },
    {
      id: 'dns2-3',
      beat: 'technique',
      label: 'A referral, not an answer',
      description:
        'The root does not know the name; it knows the layer below. It returns a referral: the nameservers for .com. That referral is the whole trick.',
      metrics: { context: 'referral', cost: 'RTT 2' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('r1', 'NS: gtld list', { on: 'er', t: 0.25 }, { state: 'accent' }),
          note('n2', 40, 355, 'Roots do not know names; they know who to ask next.', { w: 235, state: 'accent', title: 'Referral' }),
        ),
        { root: 'success' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [5] },
    },
    {
      id: 'dns2-4',
      beat: 'technique',
      label: 'Ask the TLD',
      description:
        'Down one level: the .com registry’s servers know every domain registered under .com — but still not the addresses themselves.',
      metrics: { context: 'tld', cost: 'RTT 3' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('q2', 'example.com?', { on: 'et', t: 0.5 }, { state: 'accent' }),
        ),
        { et: 'active', tld: 'accent', root: 'dim' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [6] },
    },
    {
      id: 'dns2-5',
      beat: 'technique',
      label: 'Another referral',
      description:
        'The TLD answers with the zone’s own nameservers: ns1.example.com. Authority narrows each step — from a whole registry to one zone.',
      metrics: { context: 'referral', cost: 'RTT 4' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('r2', 'NS: ns1.example.com', { on: 'et', t: 0.25 }, { state: 'accent' }),
          note('n3', 40, 355, 'The TLD delegates to the zone’s own nameservers.', { w: 235, state: 'accent', title: 'Referral' }),
        ),
        { tld: 'success' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [7] },
    },
    {
      id: 'dns2-6',
      beat: 'technique',
      label: 'Ask the authority',
      description:
        'Last level: the authoritative nameserver for example.com holds the zone file itself. This is where the question finally becomes answerable.',
      metrics: { context: 'zone', cost: 'RTT 5' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('q3', 'A? example.com', { on: 'ea', t: 0.5 }, { state: 'accent' }),
        ),
        { ea: 'active', auth: 'accent', tld: 'dim' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [7] },
    },
    {
      id: 'dns2-7',
      beat: 'technique',
      label: 'The zone answers',
      description:
        'The authoritative server returns the record: 93.184.216.34, with a TTL. Six round trips for a cold lookup — every one of them will be cached.',
      metrics: { context: 'answer', cost: 'RTT 6' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('a', '93.184.216.34', { on: 'ea', t: 0.25 }, { state: 'success' }),
        ),
        { auth: 'success', ea: 'active' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [8] },
    },
    {
      id: 'dns2-8',
      beat: 'technique',
      label: 'Cache every layer',
      description:
        'The resolver keeps the referrals too: root hints for days, .com for a day, the record for its TTL. The next query starts mid-tree, or not at all.',
      metrics: { context: 'root+com cached', cost: 'next: 1 RTT' },
      scene: badge(
        withStates(
          scene(
            t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
            note('n4', 40, 355, 'Referrals are cached too; the next query starts mid-tree.', { w: 235, state: 'accent', title: 'Layered cache' }),
          ),
          { rec: 'success' },
        ),
        'rec', 'root 2d · com 1d',
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [10, 12] },
    },
    {
      id: 'dns2-9',
      beat: 'insight',
      label: 'Delegation, not consultation',
      description:
        'Nobody looked the name up in a master list. Authority was delegated downward at every level, and the answer came from the party actually responsible for it.',
      metrics: { context: 'tree', cost: '—' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          note('n5', 40, 300, 'One tree: authority delegated downward; every name ends at its own zone.', { w: 240, state: 'accent', title: 'The shape' }),
        ),
        { root: 'accent', tld: 'accent', auth: 'accent' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [14, 15] },
    },
    {
      id: 'dns2-10',
      beat: 'case',
      label: 'A layer fails',
      description:
        'One dead TLD server would be fatal if it were alone — it is not. Every level is a set of redundant servers, and the resolver simply retries another.',
      metrics: { context: 'tld down', cost: 'retry RTT' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          token('f', 'SERVFAIL', { on: 'et', t: 0.4 }, { state: 'error' }),
          note('n6', 40, 355, 'A dead TLD server: the resolver retries another at that level.', { w: 230, state: 'error', title: 'Redundancy' }),
        ),
        { tld: 'error', et: 'error' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [11] },
    },
    {
      id: 'dns2-11',
      beat: 'case',
      label: 'Delegation is cached for days',
      description:
        'NS records carry long TTLs — the .com referral lives for a day, root hints for two. Moving a domain between nameservers has famously slow corners for exactly this reason.',
      metrics: { context: 'NS 172800s', cost: 'slow tail' },
      scene: badge(
        withStates(
          scene(
            t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
            note('n7', 40, 355, 'NS records carry long TTLs; repointing zones has slow corners.', { w: 235, state: 'accent', title: 'Long TTLs' }),
          ),
          { rec: 'active' },
        ),
        'rec', 'NS cached 2d',
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [7] },
    },
    {
      id: 'dns2-12',
      beat: 'recap',
      label: 'The climb, cached',
      description:
        'Root, TLD, zone: a chain of referrals ending in one authoritative answer — and a cache at every level that makes the cold climb rare.',
      metrics: { context: 'warm', cost: '1 RTT' },
      scene: withStates(
        scene(
          t2, tRoot, tTld, tAuth, te1, te2, te3, tz,
          note('r1', 40, 275, 'Root, TLD, zone: referrals down to one answer.', { w: 205, title: '1 · Climb' }),
          note('r2', 40, 350, 'Every level memoizes; cold climbs are rare.', { w: 215, title: '2 · Cache' }),
        ),
        { rec: 'success', root: 'success', tld: 'success', auth: 'success' },
      ),
      codeRef: { file: 'dig-trace.sh', highlightLines: [1, 2] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-names',
  title: 'Names to Numbers',
  blurb: 'The resolver chain, and the delegation tree a cold cache has to climb.',
  lessons: [chainLesson, delegationLesson],
};
