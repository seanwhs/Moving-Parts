/**
 * Chapter 3 — When DNS Lies. The propagation myth (nothing is pushed),
 * and DNSSEC: signatures that let a resolver reject a forged answer.
 */
import { badge, edge, node, note, scene, show, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const CUTOVER_SH = `# migration cutover: ask every resolver the same question
dig @8.8.8.8 www.example.com +short
# 203.0.113.50                      # new address

dig @1.1.1.1 www.example.com +short
# 203.0.113.50                      # new address

dig @ns.isp.example www.example.com +short
# 198.51.100.20                     # old address, 3400s TTL left

# loop these digs until every answer agrees.
# there is no global "propagation complete" flag to poll —
# propagation finished is a thing you verify, resolver
# by resolver, with exactly this command.
# and then raise the TTL back: short TTLs are surgery, not a lifestyle.
`;

const DNSSEC_SH = `# ask a validating resolver, with DNSSEC records in the answer
dig @1.1.1.1 example.com A +dnssec

# ;; flags: qr rd ra ad;    <- "ad": the answer validated
# ;; ANSWER SECTION:
# example.com. 3600 IN A     93.184.216.34
# example.com. 3600 IN RRSIG A 8 2 3600 (
#                20270101000000 20261201000000 ... )

# +cd would skip validation — exactly what an attacker wants:
# dig @1.1.1.1 example.com A +cd +dnssec

# no "ad" flag, or status SERVFAIL, means something is wrong:
# a forged answer was refused, or a signature went stale.
# expired signatures are an outage: test after every re-sign.
`;

/* ── s-dns-5: Propagation myths ────────────────────────────────────────── */

const pu = node('user', 'u', 28, 185, 'you', { sublabel: 'dig @resolver' });
const pra = node('cloud', 'ra', 250, 55, 'resolver A', { w: 175, h: 75, sublabel: 'an ISP' });
const prb = node('cloud', 'rb', 250, 290, 'resolver B', { w: 175, h: 75, sublabel: '1.1.1.1' });
const pauth = node('db', 'auth', 590, 180, 'authoritative', { w: 160, h: 75 });
const pe1 = edge('e1', 'u', 'ra', { label: 'same question' });
const pe2 = edge('e2', 'u', 'rb', { label: 'same question' });
const pe3 = edge('e3', 'ra', 'auth', { dashed: true, label: 'on expiry' });
const pe4 = edge('e4', 'rb', 'auth', { dashed: true, label: 'on expiry' });

const propagationLesson: Lesson = {
  id: 's-dns-5',
  title: 'Propagation myths',
  minutes: 5,
  summary:
    'DNS changes are never pushed anywhere: "propagation" is just every resolver independently waiting out its own TTL, which is why you lower TTLs in advance and verify resolver by resolver.',
  code: [{ file: 'cutover.sh', lang: 'bash', source: CUTOVER_SH }],
  sources: [
    { title: 'RFC 1034: Domain Names — Concepts and Facilities', url: 'https://www.rfc-editor.org/rfc/rfc1034' },
    { title: 'Cloudflare: What is DNS?', url: 'https://www.cloudflare.com/learning/dns/what-is-dns/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'TTL', cost: 'Stale users' },
  steps: [
    {
      id: 'dns5-1',
      beat: 'problem',
      label: 'Half see the old site',
      description:
        'You changed the A record ten minutes ago, yet users disagree about which site they see. Two resolvers, two clocks: one holds the old answer, one has already refreshed.',
      metrics: { context: 'mixed', cost: '22% stale' },
      scene: badge(
        badge(
          withStates(
            scene(
              pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
              note('n1', 435, 345, 'You changed the record 10 minutes ago; caches disagree.', { w: 230, state: 'error', title: 'Split brain' }),
            ),
            { ra: 'accent', rb: 'accent' },
          ),
          'ra', 'old · 3400s',
        ),
        'rb', 'new · 45s',
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [8, 9] },
    },
    {
      id: 'dns5-2',
      beat: 'technique',
      label: 'Nothing is pushed',
      description:
        'There is no propagation signal in DNS — no message that tells caches a record changed. Every resolver serves what it holds until its own copy expires.',
      metrics: { context: 'pull only', cost: '—' },
      scene: withStates(
        scene(
          pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
          note('n2', 435, 345, 'No propagation signal exists; each cache waits out its own TTL.', { w: 230, state: 'accent', title: 'Pull only' }),
        ),
        { ra: 'accent', rb: 'accent' },
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [11, 12] },
    },
    {
      id: 'dns5-3',
      beat: 'technique',
      label: 'A: still serving yesterday',
      description:
        'Resolver A cached the old answer an hour ago with a 3600 TTL. It will keep answering 198.51.100.20 with total confidence — its copy is valid by the rules.',
      metrics: { context: '3400s', cost: 'stale' },
      scene: badge(
        withStates(
          scene(
            pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
            token('o', '198.51.100.20', { on: 'e3', t: 0.35 }, { state: 'error' }),
            note('n3', 435, 345, 'A’s copy expires on its own schedule, not yours.', { w: 230, state: 'error', title: 'Old clock' }),
          ),
          { ra: 'error', e3: 'active' },
        ),
        'ra', 'old · 3400s',
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [9] },
    },
    {
      id: 'dns5-4',
      beat: 'technique',
      label: 'B: expired, refreshed',
      description:
        'Resolver B’s short-lived copy ran out seconds ago, so it re-asked the authority and got the new address. Same change, different calendar.',
      metrics: { context: '3600s', cost: 'fresh' },
      scene: badge(
        withStates(
          scene(
            pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
            token('nw', '203.0.113.50', { on: 'e4', t: 0.35 }, { state: 'success' }),
            note('n4', 435, 345, 'B’s TTL ran out; it re-asked the authority.', { w: 225, state: 'success', title: 'New clock' }),
          ),
          { rb: 'success', e4: 'active', auth: 'success' },
        ),
        'rb', 'new · 3600s',
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [5, 6] },
    },
    {
      id: 'dns5-5',
      beat: 'insight',
      label: 'Propagation is TTL math',
      description:
        'The worst case of your cutover was fixed the moment you published the old TTL: every cache in the world holds the change for at most that long. Nothing you do today shortens it.',
      metrics: { context: 'TTL math', cost: '—' },
      scene: withStates(
        scene(
          pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
          note('n5', 435, 345, 'The longest TTL you ever published sets your worst cutover.', { w: 235, state: 'accent', title: 'The truth' }),
        ),
        { ra: 'accent', rb: 'accent', auth: 'accent' },
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [12, 13, 14] },
    },
    {
      id: 'dns5-6',
      beat: 'case',
      label: 'The 48-hour myth',
      description:
        '“Wait 48 hours for propagation” mistakes caches for a broadcast system. Registries push nothing; the tail is simply every cache aging out at its own pace.',
      metrics: { context: 'myth', cost: '22% stale' },
      scene: withStates(
        scene(
          pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
          note('n6', 435, 345, 'Registries push nothing; the tail is every cache aging out.', { w: 230, state: 'error', title: 'Myth' }),
        ),
        { ra: 'error' },
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [12] },
    },
    {
      id: 'dns5-7',
      beat: 'technique',
      label: 'Plan the cutover',
      description:
        'The playbook: lower the TTL a day ahead, wait out the old TTL once, then change the record. Yesterday’s decision sets today’s blast radius.',
      metrics: { context: '300s', cost: 'planned' },
      scene: badge(
        withStates(
          scene(
            pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
            note('n7', 435, 345, 'Lower TTLs a day ahead; wait one old TTL; then change.', { w: 235, state: 'accent', title: 'Playbook' }),
          ),
          { ra: 'accent' },
        ),
        'ra', 'lowered · 300s',
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [11] },
    },
    {
      id: 'dns5-8',
      beat: 'case',
      label: 'The layers you forgot',
      description:
        'Resolvers are not the only caches: browsers and operating systems hold copies too, and nameserver changes wait on parent NS records with day-long TTLs.',
      metrics: { context: '3 layers', cost: 'long tail' },
      scene: withStates(
        scene(
          pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
          note('n8', 435, 345, 'Browser and OS caches, and parent NS records, keep their own clocks.', { w: 230, state: 'error', title: 'Forgotten' }),
        ),
        { ra: 'error', rb: 'error' },
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [8, 9] },
    },
    {
      id: 'dns5-9',
      beat: 'technique',
      label: 'Verify per resolver',
      description:
        'Do not wait on a myth — measure: ask each resolver the same question and compare. The cutover is done when the answers agree, not when a timer elapses.',
      metrics: { context: 'per resolver', cost: 'verifying' },
      scene: withStates(
        scene(
          pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
          token('v1', 'old?', { on: 'e1', t: 0.5 }, { state: 'accent' }),
          token('v2', 'new?', { on: 'e2', t: 0.5 }, { state: 'accent' }),
          note('n9', 435, 345, 'dig @each-resolver until the answers agree.', { w: 230, state: 'accent', title: 'Verify' }),
        ),
        { e1: 'active', e2: 'active' },
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [2, 5, 8] },
    },
    {
      id: 'dns5-10',
      beat: 'technique',
      label: 'Raise the TTL back',
      description:
        'Once every resolver agrees, restore the production TTL: short TTLs are for surgery days. Leaving them short turns every hiccup into authority load.',
      metrics: { context: '3600s', cost: 'done' },
      scene: badge(
        badge(
          withStates(
            scene(
              pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
              note('n10', 435, 345, 'Short TTLs are for surgery days, not forever.', { w: 230, state: 'accent', title: 'Restore' }),
            ),
            { ra: 'success', rb: 'success', auth: 'success' },
          ),
          'ra', '3600s restored',
        ),
        'rb', '3600s',
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [15] },
    },
    {
      id: 'dns5-11',
      beat: 'recap',
      label: 'Cutover, de-mythified',
      description:
        'Plan in TTL units, wait one old TTL, verify resolver by resolver — propagation is not weather you wait out, it is arithmetic you scheduled yesterday.',
      metrics: { context: '3600s', cost: '0 stale' },
      scene: withStates(
        scene(
          pu, pra, prb, pauth, pe1, pe2, pe3, pe4,
          note('r1', 430, 60, 'Old answers die on their own TTL clock.', { w: 240, title: '1 · Wait it out' }),
          note('r2', 435, 345, 'Cutover done is something you prove with dig.', { w: 230, title: '2 · Verify' }),
        ),
        { ra: 'success', rb: 'success', auth: 'success' },
      ),
      codeRef: { file: 'cutover.sh', highlightLines: [1, 14] },
    },
  ],
};

/* ── s-dns-6: DNS hijacking ────────────────────────────────────────────── */

const hu = node('user', 'br', 28, 110, 'browser');
const hrec = node('cloud', 'rec', 270, 100, 'recursive resolver', { w: 180, h: 85, sublabel: 'validating?' });
const hauth = node('db', 'auth', 610, 100, 'signed zone', { w: 140, h: 75, sublabel: 'example.com' });
const hatk = node('pill', 'atk', 270, 290, 'on-path attacker', { w: 175, h: 50, state: 'error', hidden: true });
const hroot = node('cloud', 'root', 450, 15, 'root', { w: 110, h: 55, hidden: true });
const htld = node('cloud', 'tld', 590, 15, '.com TLD', { w: 110, h: 55, hidden: true });
const he1 = edge('e1', 'br', 'rec', {});
const he2 = edge('e2', 'rec', 'auth', { label: 'A?' });
const he3 = edge('e3', 'atk', 'rec', { label: 'fast lie', curve: 0.3, hidden: true });
const he4 = edge('e4', 'root', 'tld', { label: 'DS', dashed: true, hidden: true });
const he5 = edge('e5', 'tld', 'auth', { label: 'DS', dashed: true, hidden: true });

const hijackLesson: Lesson = {
  id: 's-dns-6',
  title: 'DNS hijacking',
  minutes: 5,
  summary:
    'A resolver believes whoever answers first — so an on-path liar can redirect a domain, and only cryptographic signatures (DNSSEC) plus registrar security make the directory trustworthy.',
  code: [{ file: 'dnssec.sh', lang: 'bash', source: DNSSEC_SH }],
  sources: [
    { title: 'Cloudflare: How DNSSEC works', url: 'https://www.cloudflare.com/dns/dnssec/how-dnssec-works/' },
    { title: 'MDN: DNS (Glossary)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/DNS' },
    { title: 'RFC 1035: Domain Names — Implementation and Specification', url: 'https://www.rfc-editor.org/rfc/rfc1035' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Trust', cost: 'Forged answers' },
  steps: [
    {
      id: 'dns6-1',
      beat: 'problem',
      label: 'First answer wins',
      description:
        'An attacker positioned on the network path replies to the resolver before the real authority does. DNS has no built-in way to tell a fast lie from the truth.',
      metrics: { context: 'unsigned', cost: 'forged 1' },
      scene: show(
        show(
          withStates(
            scene(
              hu, hrec, hauth, hatk, he1, he2, he3,
              token('lie', '93.184.216.6', { on: 'e3', t: 0.6 }, { state: 'error' }),
              note('n1', 30, 350, 'The attacker answers faster than the authority; the resolver cannot tell.', { w: 235, state: 'error', title: 'Spoofed' }),
            ),
            { rec: 'accent', e3: 'error' },
          ),
          'atk',
        ),
        'e3',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [1, 2] },
    },
    {
      id: 'dns6-2',
      beat: 'problem',
      label: 'Users land on the fake',
      description:
        'The resolver cached and served the forged address. The browser opens a connection to the attacker’s server, which looks exactly like the login page.',
      metrics: { context: 'unsigned', cost: 'users lost' },
      scene: show(
        show(
          withStates(
            scene(
              hu, hrec, hauth, hatk, he1, he2, he3,
              token('f2', 'phish', { at: 'br' }, { state: 'error' }),
              note('n2', 30, 350, 'The lie points at a copy of your login page.', { w: 230, state: 'error', title: 'Phished' }),
            ),
            { br: 'error', rec: 'error' },
          ),
          'atk',
        ),
        'e3',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [13, 14] },
    },
    {
      id: 'dns6-3',
      beat: 'technique',
      label: 'Where the lies come from',
      description:
        'Three ways the directory lies: spoofed replies injected on the path, a compromised resolver or router, and a hijacked registrar account that simply republishes the zone.',
      metrics: { context: 'threats', cost: '—' },
      scene: withStates(
        scene(
          hu, hrec, hauth, he1, he2,
          note('n3', 30, 350, 'Spoofed replies on the path, hijacked resolvers, stolen registrar logins.', { w: 240, state: 'accent', title: 'Threats' }),
        ),
        { rec: 'accent' },
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [10, 11] },
    },
    {
      id: 'dns6-4',
      beat: 'technique',
      label: 'Sign every answer',
      description:
        'DNSSEC has the zone publish signatures alongside its records. The answer now carries proof it came from the zone’s key — unforgeable without that key.',
      metrics: { context: 'RRSIG', cost: '—' },
      scene: show(
        show(
          badge(
            withStates(
              scene(
                hu, hrec, hauth, hatk, he1, he2, he3,
                token('sig', 'RRSIG', { on: 'e2', t: 0.5 }, { state: 'accent' }),
                note('n4', 30, 350, 'DNSSEC: the zone publishes signatures beside its records.', { w: 235, state: 'accent', title: 'Signed' }),
              ),
              { rec: 'accent', atk: 'dim', e2: 'active' },
            ),
            'auth', 'signed',
          ),
          'atk',
        ),
        'e3',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [7, 8] },
    },
    {
      id: 'dns6-5',
      beat: 'technique',
      label: 'Trust flows from the root',
      description:
        'Who vouches for the zone’s key? The parent does, with a DS record — and the parent’s key is vouched for by the one above it, all the way to the root.',
      metrics: { context: 'DS chain', cost: 'extra RTTs' },
      scene: show(
        show(
          show(
            show(
              withStates(
                scene(
                  hu, hrec, hauth, hatk, hroot, htld, he1, he2, he3, he4, he5,
                  note('n5', 30, 350, 'The root vouches for .com; .com vouches for the zone (DS records).', { w: 240, state: 'accent', title: 'Chain of trust' }),
                ),
                { root: 'accent', tld: 'accent', atk: 'dim' },
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [4] },
    },
    {
      id: 'dns6-6',
      beat: 'technique',
      label: 'Validate, then serve',
      description:
        'A validating resolver checks the signature against the key chain before caching. Answers that pass get the AD flag; validation happens once, inside the resolver.',
      metrics: { context: 'validated', cost: 'AD flag' },
      scene: show(
        show(
          show(
            show(
              withStates(
                scene(
                  hu, hrec, hauth, hatk, hroot, htld, he1, he2, he3, he4, he5,
                  token('ok', 'sig ok', { at: 'rec' }, { state: 'success' }),
                  note('n6', 30, 350, 'The resolver checks the signature before caching or serving.', { w: 230, state: 'success', title: 'Validated' }),
                ),
                { rec: 'success', root: 'success', tld: 'success', atk: 'dim' },
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [4, 13] },
    },
    {
      id: 'dns6-7',
      beat: 'technique',
      label: 'The forged answer dies',
      description:
        'The attacker’s replay arrives too — and fails verification, because it does not carry the zone’s signature. It is discarded before it ever reaches a user.',
      metrics: { context: 'validated', cost: 'forged 0' },
      scene: show(
        show(
          show(
            show(
              withStates(
                scene(
                  hu, hrec, hauth, hatk, hroot, htld, he1, he2, he3, he4, he5,
                  token('lie2', 'sig invalid', { on: 'e3', t: 0.6 }, { state: 'error' }),
                  note('n7', 30, 350, 'The forgery fails verification and is dropped.', { w: 230, state: 'success', title: 'Rejected' }),
                ),
                { rec: 'success', atk: 'error', e3: 'error', root: 'success', tld: 'success' },
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [13, 14] },
    },
    {
      id: 'dns6-8',
      beat: 'technique',
      label: 'Proof you can see',
      description:
        'dig +dnssec makes validation visible: the ad flag in the header means a validating resolver checked the signature before handing you the answer.',
      metrics: { context: 'ad flag', cost: '—' },
      scene: show(
        show(
          show(
            show(
              withStates(
                scene(
                  hu, hrec, hauth, hroot, htld, he1, he2, he4, he5,
                  note('n8', 30, 350, 'dig +dnssec shows the ad flag when validation passed.', { w: 230, state: 'accent', title: 'Evidence' }),
                ),
                { rec: 'accent', root: 'success', tld: 'success' },
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [4] },
    },
    {
      id: 'dns6-9',
      beat: 'case',
      label: 'What DNSSEC does not do',
      description:
        'It does not encrypt queries — anyone on the path still reads names. It does not protect the registrar login. And it does not replace TLS: signatures are not credentials.',
      metrics: { context: 'limits', cost: '—' },
      scene: show(
        show(
          show(
            show(
              withStates(
                scene(
                  hu, hrec, hauth, hroot, htld, he1, he2, he4, he5,
                  note('n9', 30, 350, 'Queries stay readable; registrar logins are not covered; TLS still matters.', { w: 240, state: 'accent', title: 'Limits' }),
                ),
                { rec: 'accent' },
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [10, 11] },
    },
    {
      id: 'dns6-10',
      beat: 'case',
      label: 'Broken signatures are an outage',
      description:
        'Let a signature lapse or publish a wrong DS at the parent, and validating resolvers refuse the whole zone: for honest resolvers, DNSSEC failures are worse than lies.',
      metrics: { context: 'expired', cost: '100% SERVFAIL' },
      scene: show(
        show(
          show(
            show(
              badge(
                withStates(
                  scene(
                    hu, hrec, hauth, hroot, htld, he1, he2, he4, he5,
                    token('sf', 'SERVFAIL', { on: 'e2', t: 0.4 }, { state: 'error' }),
                    note('n10', 30, 350, 'A lapsed signature makes honest resolvers refuse the whole zone.', { w: 235, state: 'error', title: 'Self-inflicted' }),
                  ),
                  { rec: 'error', auth: 'error', e2: 'error' },
                ),
                'auth', 'RRSIG expired',
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [15] },
    },
    {
      id: 'dns6-11',
      beat: 'insight',
      label: 'DNS plus TLS, both or neither',
      description:
        'DNSSEC authenticates the directory: the name maps to the right server. TLS authenticates the endpoint: that server is who it claims. A phishing site with a valid cert for the wrong name defeats neither alone.',
      metrics: { context: 'defense in depth', cost: '—' },
      scene: show(
        show(
          show(
            show(
              withStates(
                scene(
                  hu, hrec, hauth, hroot, htld, he1, he2, he4, he5,
                  note('n11', 30, 350, 'DNSSEC authenticates the directory; TLS authenticates the endpoint.', { w: 235, state: 'accent', title: 'The pair' }),
                ),
                { rec: 'accent', auth: 'accent', root: 'accent', tld: 'accent' },
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [13, 15] },
    },
    {
      id: 'dns6-12',
      beat: 'recap',
      label: 'A directory you can trust',
      description:
        'Sign the zone, keep signatures fresh, lock the registrar account, and keep TLS: trusting DNS is a chain of small operations, each of which can silently fail.',
      metrics: { context: 'validated', cost: 'forged 0' },
      scene: show(
        show(
          show(
            show(
              badge(
                withStates(
                  scene(
                    hu, hrec, hauth, hroot, htld, he1, he2, he4, he5,
                    note('r1', 30, 320, 'Signed answers survive hostile networks.', { w: 220, title: '1 · Sign' }),
                    note('r2', 250, 350, 'Signature lifetimes and registrar locks are uptime work.', { w: 230, title: '2 · Operate' }),
                  ),
                  { rec: 'success', auth: 'success', root: 'success', tld: 'success' },
                ),
                'auth', 'signed',
              ),
              'root',
            ),
            'tld',
          ),
          'e4',
        ),
        'e5',
      ),
      codeRef: { file: 'dnssec.sh', highlightLines: [1, 4, 15] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-lies',
  title: 'When DNS Lies',
  blurb: 'Propagation is TTL arithmetic, not weather — and DNSSEC is how a resolver rejects a forgery.',
  lessons: [propagationLesson, hijackLesson],
};
