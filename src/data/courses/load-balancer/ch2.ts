/**
 * Chapter 2 — Round Robin & Friends. The three workhorse selection rules:
 * deal turns, count connections, or hash a stable key — and what each one
 * is blind to.
 */
import { badge, edge, node, note, scene, show, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const NGINX_RR = `# nginx: round robin is the default — weights bend the share
upstream app {
    server 10.0.0.11:8080;           # weight=1 by default
    server 10.0.0.12:8080;
    server 10.0.0.13:8080 weight=2;  # the big box takes twice the turns
}

server {
    listen 80;
    location / {
        proxy_pass http://app;
    }
}

# what round robin cannot see:
#   - one request holding a worker for three seconds
#   - an old box with half the cores of its neighbours
# it deals turns, not milliseconds — right when servers
# and requests are alike, blind when they are not
`;

const NGINX_LEASTCONN = `# nginx: least_conn — send work where fewer connections are open
upstream app {
    least_conn;
    server 10.0.0.11:8080;
    server 10.0.0.12:8080;
}

# boxes differ in size? weights still apply:
upstream app_weighted {
    least_conn;
    server 10.0.0.11:8080 weight=2;
    server 10.0.0.12:8080;
}

# built for mixed traffic: 20ms JSON next to 2s exports.
# blind spot: a connection is not a unit of CPU work —
# one streaming endpoint can sit at "1 conn" and eat a core.
`;

const NGINX_HASH = `# nginx: pin a client to one server by hashing a key
upstream app {
    ip_hash;                       # hash the client IP
    server 10.0.0.11:8080;
    server 10.0.0.12:8080;
}

# any request property can be the key. with consistent
# hashing, adding a server moves only ~1/n of the mappings:
upstream app_consistent {
    hash $cookie_session_id consistent;
    server 10.0.0.11:8080;
    server 10.0.0.12:8080;
    server 10.0.0.13:8080;
}

# caveat: every user behind one office NAT shares one
# hash — and lands on the same box together
`;

/* ── s-lb-3: Round robin ───────────────────────────────────────────────── */

const ru = node('user', 'u', 28, 185, 'users');
const rlb = node('diamond', 'lb', 160, 155, 'balancer', { w: 135, h: 100, sublabel: 'round robin' });
const rsa = node('rect', 'sa', 470, 30, 'app a', { w: 155, h: 58, sublabel: 'identical' });
const rsaOld = node('rect', 'sa', 470, 30, 'app a', { w: 155, h: 58, sublabel: 'older box', state: 'error' });
const rsb = node('rect', 'sb', 470, 165, 'app b', { w: 155, h: 58, sublabel: 'identical' });
const rsc = node('rect', 'sc', 470, 300, 'app c', { w: 155, h: 58, sublabel: 'identical' });
const rscBig = node('rect', 'sc', 470, 300, 'app c', { w: 155, h: 58, sublabel: '2x bigger' });
const rea = edge('ea', 'lb', 'sa', { label: 'turn 1' });
const reb = edge('eb', 'lb', 'sb', { label: 'turn 2' });
const rec = edge('ec', 'lb', 'sc', { label: 'turn 3' });
const rz = zone('z-pool', 445, 12, 215, 370, 'THE POOL');
const rdns = node('cloud', 'dns', 30, 40, 'DNS', { w: 130, h: 60, sublabel: 'A records', hidden: true });
const redns = edge('edns', 'dns', 'u', { label: 'A, B, C', dashed: true, hidden: true });

const rrLesson: Lesson = {
  id: 's-lb-3',
  title: 'Round robin',
  minutes: 6,
  summary:
    'Round robin deals turns in a fixed order — fair, stateless, O(1) — and is exactly right when servers and requests are alike; weights bend the share when the boxes are not.',
  code: [{ file: 'nginx-rr.conf', lang: 'bash', source: NGINX_RR }],
  sources: [
    { title: 'NGINX: Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' },
    { title: 'HAProxy: Load balancing tutorial', url: 'https://www.haproxy.com/documentation/haproxy-configuration-tutorials/load-balancing/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Algorithm', cost: 'Skew' },
  steps: [
    {
      id: 'lb3-1',
      beat: 'problem',
      label: 'Three identical doors',
      description:
        'Three identical app servers and a stream of traffic that must spread evenly across them. No server is special, so the simplest rule that could work is: take turns.',
      metrics: { context: 'round robin', cost: '—' },
      scene: badge(
        withStates(
          scene(ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz),
          { lb: 'accent', sa: 'accent', sb: 'accent', sc: 'accent' },
        ),
        'lb', 'next: A',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [2, 3, 4, 5] },
    },
    {
      id: 'lb3-2',
      beat: 'technique',
      label: 'Rule one: take turns',
      description:
        'The balancer keeps one pointer and deals the next server in a fixed order: A, B, C, then A again. No measurements, no memory of past requests.',
      metrics: { context: 'round robin', cost: '—' },
      scene: badge(
        withStates(scene(ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz), { lb: 'accent' }),
        'lb', 'next: A',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [2] },
    },
    {
      id: 'lb3-3',
      beat: 'technique',
      label: 'Request one: A',
      description:
        'The first request is dealt to A, and the pointer advances. The request carries no sticky state; the next one could have gone anywhere.',
      metrics: { context: 'round robin', cost: 'Skew 0%' },
      scene: badge(
        withStates(
          scene(
            ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz,
            token('r1', 'req', { on: 'ea', t: 0.5 }, { state: 'accent' }),
          ),
          { lb: 'active', ea: 'active' },
        ),
        'sa', '1',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [3] },
    },
    {
      id: 'lb3-4',
      beat: 'technique',
      label: 'Request two: B',
      description:
        'Turn two goes to B. Every server gets the next turn regardless of how busy it is — the rotation is blind by design.',
      metrics: { context: 'round robin', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz,
          token('r1', 'req', { on: 'ea', t: 0.8 }),
          token('r2', 'req', { on: 'eb', t: 0.5 }, { state: 'accent' }),
        ),
        { lb: 'active', eb: 'active' },
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [4] },
    },
    {
      id: 'lb3-5',
      beat: 'technique',
      label: 'Request three: C',
      description:
        'Turn three goes to C and the cycle restarts at A. After every third request the counts are perfectly even again.',
      metrics: { context: 'round robin', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz,
          token('r2', 'req', { on: 'eb', t: 0.8 }),
          token('r3', 'req', { on: 'ec', t: 0.5 }, { state: 'accent' }),
        ),
        { lb: 'active', ec: 'active' },
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [5] },
    },
    {
      id: 'lb3-6',
      beat: 'technique',
      label: 'Fair share in steady state',
      description:
        'Under sustained traffic the counts stay within one request of each other: an exact fair share, with zero coordination between servers.',
      metrics: { context: 'round robin', cost: 'Skew 0%' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz,
                token('r4', 'req', { on: 'ea', t: 0.3 }, { state: 'success' }),
                token('r5', 'req', { on: 'eb', t: 0.5 }, { state: 'success' }),
                token('r6', 'req', { on: 'ec', t: 0.7 }, { state: 'success' }),
              ),
              { lb: 'success' },
            ),
            'sa', '41',
          ),
          'sb', '41',
        ),
        'sc', '42',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lb3-7',
      beat: 'technique',
      label: 'Weights bend the share',
      description:
        'Server C is twice the machine, so it gets weight=2: it takes double turns and ends up with half the traffic. Weights are how round robin handles unequal boxes.',
      metrics: { context: 'weighted rr', cost: 'Skew 0%' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(
                ru, rlb, rsa, rsb, rscBig, rea, reb, edge('ec', 'lb', 'sc', { label: 'weight=2' }), rz,
              ),
              { lb: 'accent', sc: 'accent' },
            ),
            'sa', '25',
          ),
          'sb', '25',
        ),
        'sc', '50',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [5] },
    },
    {
      id: 'lb3-8',
      beat: 'case',
      label: 'A slow request pins a worker',
      description:
        'A two-second report export parks three workers on A. Round robin does not care: it keeps dealing turns evenly, so new users keep landing on the busiest box.',
      metrics: { context: 'round robin', cost: 'Skew 31%' },
      scene: badge(
        withStates(
          scene(
            ru, rlb, rsa, rsb, rscBig, rea, reb, rec, rz,
            token('slow', 'export 2s', { at: 'sa' }, { state: 'active' }),
          ),
          { sa: 'active' },
        ),
        'sa', '3 conns',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [15, 16] },
    },
    {
      id: 'lb3-9',
      beat: 'case',
      label: 'An old box, same share',
      description:
        'An aging server keeps its exact third of traffic no matter how slow it is: one in three users eats its p95 while the dashboards of the other two look perfect.',
      metrics: { context: 'round robin', cost: 'Skew 4x p95' },
      scene: badge(
        withStates(
          scene(
            ru, rlb, rsaOld, rsb, rscBig, rea, reb, rec, rz,
            token('r7', 'req', { on: 'ea', t: 0.5 }, { state: 'error' }),
            note('n5', 60, 340, 'Same share, worse p95 for whoever lands here.', { w: 225, state: 'error', title: 'Unequal boxes' }),
          ),
          { sa: 'error', ea: 'error' },
        ),
        'sa', '41',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [17] },
    },
    {
      id: 'lb3-10',
      beat: 'insight',
      label: 'It deals turns, not load',
      description:
        'Round robin is O(1) with zero shared state, which is why it is the default everywhere. The price is blindness: it measures turns served, never load carried.',
      metrics: { context: 'round robin', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz,
          note('n6', 250, 350, 'O(1), zero state — right for alike servers and requests.', { w: 215, state: 'accent', title: 'The fit' }),
        ),
        { lb: 'accent' },
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [18, 20] },
    },
    {
      id: 'lb3-11',
      beat: 'technique',
      label: 'The oldest round robin: DNS',
      description:
        'Before balancers were common, zones published several A records and every lookup rotated through them. Same idea, cruder mechanics: no health checks, slow to heal.',
      metrics: { context: 'dns rr', cost: 'Skew slow to heal' },
      scene: show(
        show(
          withStates(
            scene(
              ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz, rdns, redns,
              token('rr', 'A, B, C', { on: 'edns', t: 0.5 }, { state: 'accent' }),
              note('n7', 250, 350, 'Multiple A records rotate per lookup — cruder, slower to heal.', { w: 215, state: 'accent', title: 'DNS' }),
            ),
            { dns: 'accent' },
          ),
          'dns',
        ),
        'edns',
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [1] },
    },
    {
      id: 'lb3-12',
      beat: 'recap',
      label: 'Turns, weights, limits',
      description:
        'Round robin: the stateless default. Weights fix unequal boxes. Nothing fixes unequal requests — that needs the next algorithm.',
      metrics: { context: 'round robin', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ru, rlb, rsa, rsb, rsc, rea, reb, rec, rz,
          note('r1', 60, 315, 'Default, stateless, fair for alike workloads.', { w: 205, title: '1 · Turns' }),
          note('r2', 280, 355, 'Weights fix unequal boxes, not requests.', { w: 185, title: '2 · Limits' }),
        ),
        { lb: 'success', sa: 'success', sb: 'success', sc: 'success' },
      ),
      codeRef: { file: 'nginx-rr.conf', highlightLines: [2, 5] },
    },
  ],
};

/* ── s-lb-4: Least connections ─────────────────────────────────────────── */

const lu = node('user', 'u', 28, 185, 'users');
const llb = node('diamond', 'lb', 160, 155, 'balancer', { w: 135, h: 100, sublabel: 'least_conn' });
const lsa = node('rect', 'sa', 450, 55, 'app a', { w: 160, h: 76 });
const lsb = node('rect', 'sb', 450, 245, 'app b', { w: 160, h: 76 });
const lea = edge('ea', 'lb', 'sa', { label: '20ms JSON' });
const leb = edge('eb', 'lb', 'sb', { label: '2s export' });
const leab = edge('eab', 'sa', 'sb', { label: 'compare', dashed: true, hidden: true });

const leastConnLesson: Lesson = {
  id: 's-lb-4',
  title: 'Least connections',
  minutes: 6,
  summary:
    'Least connections routes each request to the server with the fewest open connections, adapting automatically to uneven request durations — with the caveat that a connection is not a unit of work.',
  code: [{ file: 'nginx-leastconn.conf', lang: 'bash', source: NGINX_LEASTCONN }],
  sources: [
    { title: 'NGINX: ngx_http_upstream_module', url: 'https://nginx.org/en/docs/http/ngx_http_upstream_module.html' },
    { title: 'HAProxy: Load balancing tutorial', url: 'https://www.haproxy.com/documentation/haproxy-configuration-tutorials/load-balancing/' },
    { title: 'AWS: Application Load Balancer — introduction', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Connections', cost: 'p95' },
  steps: [
    {
      id: 'lb4-1',
      beat: 'problem',
      label: 'Not every request is equal',
      description:
        'Your API mixes 20ms JSON pings with two-second report exports. Both count as one request, but they occupy a server for a hundred times as long.',
      metrics: { context: 'mixed', cost: 'p95 40ms' },
      scene: withStates(
        scene(
          lu, llb, lsa, lsb, lea, leb,
          token('j', 'json 20ms', { on: 'ea', t: 0.3 }, { state: 'accent' }),
          token('x', 'export 2s', { on: 'eb', t: 0.3 }),
          note('n1', 60, 350, 'A JSON ping and a report export are both just "one request".', { w: 235, state: 'accent', title: 'Mixed' }),
        ),
        { ea: 'active' },
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [15] },
    },
    {
      id: 'lb4-2',
      beat: 'problem',
      label: 'Round robin shrugs',
      description:
        'Exports pile up on A and its connection count climbs while B sits idle — yet the rotation keeps sending every third user straight to the busiest box.',
      metrics: { context: 'round robin', cost: 'p95 240ms' },
      scene: badge(
        badge(
          withStates(
            scene(
              lu, llb, lsa, lsb, lea, leb,
              token('slow', 'export', { at: 'sa' }, { state: 'active' }),
              token('next', 'next →', { on: 'ea', t: 0.7 }, { state: 'error' }),
              note('n2', 300, 350, 'Workers stuck on exports; the rotation still says "A".', { w: 240, state: 'error', title: 'Mismatch' }),
            ),
            { sa: 'error', ea: 'error' },
          ),
          'sa', '3 conns',
        ),
        'sb', '0 conns',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [1] },
    },
    {
      id: 'lb4-3',
      beat: 'technique',
      label: 'Rule: fewest open connections',
      description:
        'Least connections changes the question from "whose turn is it" to "who is least busy right now": compare open connection counts and send the request to the smallest.',
      metrics: { context: 'least_conn', cost: 'p95 40ms' },
      scene: badge(
        show(
          withStates(
            scene(lu, llb, lsa, lsb, lea, leb, leab),
            { lb: 'accent', eab: 'accent' },
          ),
          'eab',
        ),
        'lb', '3 vs 0',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [3] },
    },
    {
      id: 'lb4-4',
      beat: 'technique',
      label: 'The next request goes to B',
      description:
        'Three versus zero: the new request goes to B without hesitation. A keeps chewing its exports; B starts fresh work.',
      metrics: { context: 'least_conn', cost: 'p95 45ms' },
      scene: badge(
        badge(
          withStates(
            scene(
              lu, llb, lsa, lsb, lea, leb, leab,
              token('r1', 'req', { on: 'eb', t: 0.5 }, { state: 'accent' }),
            ),
            { eb: 'active' },
          ),
          'sa', '3 conns',
        ),
        'sb', '1 conns',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [4, 5] },
    },
    {
      id: 'lb4-5',
      beat: 'technique',
      label: 'Counts move as work finishes',
      description:
        'Each finished request decrements its server count, each new one increments the winner. The two numbers constantly chase each other toward balance.',
      metrics: { context: 'least_conn', cost: 'p95 60ms' },
      scene: badge(
        badge(
          withStates(
            scene(
              lu, llb, lsa, lsb, lea, leb, leab,
              token('done', 'done', { at: 'sa' }, { state: 'success' }),
            ),
            { sa: 'success' },
          ),
          'sa', '2 conns',
        ),
        'sb', '1 conns',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [4, 5] },
    },
    {
      id: 'lb4-6',
      beat: 'technique',
      label: 'Self-correcting under load',
      description:
        'Under sustained mixed traffic the counts hover near each other even though request durations differ by 100x — the algorithm absorbs the skew without configuration.',
      metrics: { context: 'least_conn', cost: 'p95 95ms' },
      scene: badge(
        badge(
          withStates(
            scene(
              lu, llb, lsa, lsb, lea, leb,
              token('r2', 'req', { on: 'ea', t: 0.4 }, { state: 'success' }),
              token('r3', 'req', { on: 'eb', t: 0.6 }, { state: 'success' }),
            ),
            { lb: 'success' },
          ),
          'sa', '2 conns',
        ),
        'sb', '2 conns',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lb4-7',
      beat: 'technique',
      label: 'Ties fall back to rotation',
      description:
        'When two servers hold the same count, the algorithm breaks the tie in rotation order — round robin reborn inside the tiebreak, keeping it deterministic.',
      metrics: { context: 'least_conn', cost: 'p95 95ms' },
      scene: badge(
        withStates(
          scene(
            lu, llb, lsa, lsb, lea, leb,
            token('r4', 'req', { on: 'ea', t: 0.5 }, { state: 'accent' }),
            note('n4', 60, 350, 'Equal counts? Rotate among the tied, like round robin.', { w: 230, state: 'accent', title: 'Tiebreak' }),
          ),
          { ea: 'active' },
        ),
        'lb', 'tie → rotate',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [3] },
    },
    {
      id: 'lb4-8',
      beat: 'insight',
      label: 'Occupancy, not cost',
      description:
        'Least connections measures how many conversations are open, not how expensive each one is. One streaming connection can eat a whole core while counting as one.',
      metrics: { context: 'least_conn', cost: 'p95 95ms' },
      scene: withStates(
        scene(
          lu, llb, lsa, lsb, lea, leb,
          note('n5', 300, 350, 'One streaming connection can eat a core while counting as one.', { w: 240, state: 'accent', title: 'The catch' }),
        ),
        { lb: 'accent' },
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [16, 17] },
    },
    {
      id: 'lb4-9',
      beat: 'case',
      label: 'Long-lived connections skew it',
      description:
        'A server holding Server-Sent Events keeps connections open for minutes. By connection count it looks idle; by CPU it is the busiest box in the pool.',
      metrics: { context: 'least_conn', cost: 'p95 uneven' },
      scene: badge(
        withStates(
          scene(
            lu, llb, lsa, lsb, lea, leb,
            token('ws', 'websocket', { at: 'sa' }, { state: 'active' }),
            note('n6', 60, 350, 'SSE and WebSocket servers look idle by count, busy by CPU.', { w: 230, state: 'error', title: 'Sticky conns' }),
          ),
          { sa: 'active' },
        ),
        'sa', '1 conn',
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [16, 17] },
    },
    {
      id: 'lb4-10',
      beat: 'case',
      label: 'HTTP/2 hides the work',
      description:
        'One HTTP/2 connection multiplexes dozens of concurrent streams. Connection-based counters under-report real concurrency for modern clients.',
      metrics: { context: 'least_conn', cost: 'p95 uneven' },
      scene: withStates(
        scene(
          lu, llb, lsa, lsb, lea, leb,
          token('h2', 'h2 streams', { at: 'sb' }, { state: 'active' }),
          note('n7', 300, 350, 'One HTTP/2 connection carries dozens of streams; counts under-report.', { w: 240, state: 'accent', title: 'Multiplexed' }),
        ),
        { sb: 'active' },
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [15, 16] },
    },
    {
      id: 'lb4-11',
      beat: 'recap',
      label: 'Count the right thing',
      description:
        'Least connections adapts to request length with one integer per server — a huge win for mixed traffic, as long as you remember the counter is a proxy, not a truth.',
      metrics: { context: 'least_conn', cost: 'p95 95ms' },
      scene: withStates(
        scene(
          lu, llb, lsa, lsb, lea, leb,
          note('r1', 60, 330, 'Least_conn adapts to request length automatically.', { w: 225, title: '1 · Counts' }),
          note('r2', 300, 355, 'Connection count is a proxy, not the truth.', { w: 235, title: '2 · Proxy' }),
        ),
        { lb: 'success', sa: 'success', sb: 'success' },
      ),
      codeRef: { file: 'nginx-leastconn.conf', highlightLines: [3, 15] },
    },
  ],
};

/* ── s-lb-5: IP hash & stickiness ──────────────────────────────────────── */

const ha = node('user', 'ca', 28, 55, 'client a', { sublabel: '203.0.113.7' });
const hb = node('user', 'cb', 28, 185, 'client b', { sublabel: 'same NAT' });
const hc = node('user', 'cc', 28, 315, 'client c', { sublabel: '198.51.100.9' });
const hhash = node('pill', 'hash', 220, 180, 'hash(ip) mod n', { w: 160, h: 60 });
const hhashRing = node('pill', 'hash', 220, 180, 'hash(key) ring', { w: 160, h: 60 });
const hsa = node('rect', 'sa', 480, 95, 'app a', { w: 150, h: 70 });
const hsaDown = node('rect', 'sa', 480, 95, 'app a', { w: 150, h: 70, sublabel: 'down', state: 'error' });
const hsb = node('rect', 'sb', 480, 265, 'app b', { w: 150, h: 70 });
const he1 = edge('e1', 'ca', 'hash', { label: 'ip' });
const he2 = edge('e2', 'cb', 'hash', { label: 'ip' });
const he3 = edge('e3', 'cc', 'hash', { label: 'ip' });
const heha = edge('eha', 'hash', 'sa', { label: 'slot 0' });
const hehb = edge('ehb', 'hash', 'sb', { label: 'slot 1' });

const ipHashLesson: Lesson = {
  id: 's-lb-5',
  title: 'IP hash & stickiness',
  minutes: 6,
  summary:
    'Hashing a stable key like the client IP gives free affinity — same input, same server, no shared table — but NATs skew it and pool changes break it, which is why externalized state usually wins.',
  code: [{ file: 'nginx-hash.conf', lang: 'bash', source: NGINX_HASH }],
  sources: [
    { title: 'NGINX: ngx_http_upstream_module', url: 'https://nginx.org/en/docs/http/ngx_http_upstream_module.html' },
    { title: 'NGINX: Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Affinity', cost: 'Skew' },
  steps: [
    {
      id: 'lb5-1',
      beat: 'problem',
      label: 'The cart lives in RAM',
      description:
        'The app keeps the shopping cart in server memory. The first request builds it on A; the second lands on B, which has never heard of this user.',
      metrics: { context: 'affinity: none', cost: 'broken' },
      scene: badge(
        withStates(
          scene(
            ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
            token('cart', 'cart u42', { at: 'sa' }, { state: 'success' }),
            token('req2', 'req 2', { on: 'ehb', t: 0.5 }, { state: 'error' }),
            note('n1', 150, 362, 'Second request, different server: the cart is gone.', { w: 235, state: 'error', title: 'Lost state' }),
          ),
          { sa: 'success', sb: 'error', ehb: 'error' },
        ),
        'sa', 'cart: u42',
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [1] },
    },
    {
      id: 'lb5-2',
      beat: 'technique',
      label: 'Hash the client IP',
      description:
        'The fix without a shared table: hash the client address modulo the pool size. Deterministic math replaces bookkeeping — same input always picks the same server.',
      metrics: { context: 'ip_hash', cost: 'Skew 0%' },
      scene: withStates(
        scene(ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb),
        { hash: 'accent' },
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [3] },
    },
    {
      id: 'lb5-3',
      beat: 'technique',
      label: 'Client a maps to A',
      description:
        'Client a’s address hashes to slot 0. The balancer does no lookup — it computes the answer from the request itself, in constant time.',
      metrics: { context: 'ip_hash', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
          token('ip', '203.0.113.7', { on: 'e1', t: 0.4 }, { state: 'accent' }),
        ),
        { e1: 'active', hash: 'active' },
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [3, 4] },
    },
    {
      id: 'lb5-4',
      beat: 'technique',
      label: 'They keep landing there',
      description:
        'Every later request from the same address computes the same slot: the cart is always found. Affinity emerged from arithmetic, with nothing stored anywhere.',
      metrics: { context: 'ip_hash', cost: 'Skew 0%' },
      scene: badge(
        withStates(
          scene(
            ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
            token('ip2', 'visit 14', { on: 'eha', t: 0.5 }, { state: 'success' }),
          ),
          { sa: 'success', eha: 'active' },
        ),
        'sa', '203.0.113.7',
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [4] },
    },
    {
      id: 'lb5-5',
      beat: 'technique',
      label: 'A different IP maps elsewhere',
      description:
        'Client c hashes to a different slot and lands on B. The hash spreads clients across the pool roughly uniformly — that is what a good hash does.',
      metrics: { context: 'ip_hash', cost: 'Skew 0%' },
      scene: badge(
        withStates(
          scene(
            ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
            token('ip3', '198.51.100.9', { on: 'ehb', t: 0.6 }, { state: 'accent' }),
          ),
          { ehb: 'active' },
        ),
        'sb', '198.51.100.9',
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [5] },
    },
    {
      id: 'lb5-6',
      beat: 'technique',
      label: 'Consistent hashing, better cousin',
      description:
        'Plain modulo reshuffles every client when the pool changes. Consistent hashing (hash ... consistent) uses a ring, so adding a server moves only about 1/n of the mappings.',
      metrics: { context: 'consistent', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ha, hb, hc, hhashRing, hsa, hsb, he1, he2, he3, heha, hehb,
          note('n3', 150, 362, 'with consistent: adding a server moves only ~1/n of mappings.', { w: 235, state: 'accent', title: 'Ketama' }),
        ),
        { hash: 'accent' },
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [11] },
    },
    {
      id: 'lb5-7',
      beat: 'case',
      label: 'Two clients, one NAT',
      description:
        'Client b sits behind the same office NAT as client a — identical source address, identical hash, identical server. Half the floor now shares one box.',
      metrics: { context: 'ip_hash', cost: 'Skew 58%' },
      scene: badge(
        badge(
          withStates(
            scene(
              ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
              token('nat', 'same IP', { on: 'e2', t: 0.4 }, { state: 'active' }),
              note('n4', 330, 360, 'An office NAT turns a floor of users into one hash.', { w: 235, state: 'error', title: 'NAT skew' }),
            ),
            { sa: 'active', e2: 'active' },
          ),
          'sa', '2 clients',
        ),
        'sb', '0 clients',
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [17, 18] },
    },
    {
      id: 'lb5-8',
      beat: 'case',
      label: 'Carrier NAT, mobile fleets',
      description:
        'Mobile networks are worse: millions of phones share a handful of carrier egress addresses. IP hashing can put entire cities on one server.',
      metrics: { context: 'ip_hash', cost: 'Skew 62%' },
      scene: badge(
        badge(
          withStates(
            scene(
              ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
              token('cgnat', 'thousands', { on: 'e2', t: 0.6 }, { state: 'error' }),
              note('n5', 150, 362, 'Millions of phones, a handful of egress IPs: hash skews hard.', { w: 235, state: 'error', title: 'CGNAT' }),
            ),
            { sa: 'error', e2: 'error' },
          ),
          'sa', '5 clients',
        ),
        'sb', '1 client',
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [17, 18] },
    },
    {
      id: 'lb5-9',
      beat: 'technique',
      label: 'When the mapped box is down',
      description:
        'A falls out of the pool and its clients hash to nothing — nginx falls back to the next server. Affinity breaks, and every RAM-held session on A breaks with it.',
      metrics: { context: 'ip_hash', cost: 'affinity lost' },
      scene: badge(
        withStates(
          scene(
            ha, hb, hc, hhash, hsaDown, hsb, he1, he2, he3, heha, hehb,
            token('fb', 'fallback', { on: 'ehb', t: 0.5 }, { state: 'accent' }),
            note('n6', 330, 360, 'Affinity falls back to the next server; the session breaks too.', { w: 235, state: 'error', title: 'Failover' }),
          ),
          { sa: 'error', ehb: 'active' },
        ),
        'sa', 'down',
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [5] },
    },
    {
      id: 'lb5-10',
      beat: 'insight',
      label: 'Affinity is a lease, not a guarantee',
      description:
        'Hash stickiness buys locality with zero infrastructure — but couples users to boxes and skews under NAT. It is a lease the pool can revoke at any moment.',
      metrics: { context: 'affinity', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
          note('n7', 150, 362, 'Stickiness buys locality; it also couples users to boxes.', { w: 235, state: 'accent', title: 'The trade' }),
        ),
        { hash: 'accent' },
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [8, 9] },
    },
    {
      id: 'lb5-11',
      beat: 'recap',
      label: 'Hash, skew, and the way out',
      description:
        'Hashing is free affinity with skew as the price. The durable answer is not better pinning — it is moving session state somewhere every server can reach. Next chapter.',
      metrics: { context: 'affinity', cost: 'Skew 0%' },
      scene: withStates(
        scene(
          ha, hb, hc, hhash, hsa, hsb, he1, he2, he3, heha, hehb,
          note('r1', 150, 345, 'Free affinity, with skew as the price.', { w: 220, title: '1 · Hash' }),
          note('r2', 330, 355, 'Externalize state; affinity becomes optional.', { w: 235, title: '2 · Next' }),
        ),
        { hash: 'success', sa: 'success', sb: 'success' },
      ),
      codeRef: { file: 'nginx-hash.conf', highlightLines: [3, 11] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-algos',
  title: 'Round Robin & Friends',
  blurb: 'Deal turns, count connections, or hash a stable key — three rules, three blind spots.',
  lessons: [rrLesson, leastConnLesson, ipHashLesson],
};
