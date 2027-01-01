/**
 * Chapter 3 — Health Checks & Failover. The pool has to know which servers
 * deserve traffic: learn from real failures, probe on a schedule, and
 * reroute with a plan for the capacity you have left.
 */
import { badge, edge, node, note, scene, show, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const NGINX_PASSIVE = `# nginx OSS: passive checks — failures counted from real traffic
upstream app {
    server 10.0.0.11:8080 max_fails=3 fail_timeout=10s;
    server 10.0.0.12:8080 max_fails=3 fail_timeout=10s;
    # 3 failures within fail_timeout -> out of rotation for fail_timeout
}

server {
    listen 80;
    location / {
        proxy_pass http://app;
        proxy_next_upstream error timeout http_500;  # try the next box
        proxy_connect_timeout 2s;
        proxy_read_timeout 5s;
    }
}
`;

const HAPROXY_ACTIVE = `# haproxy: active checks — probe servers on a schedule
backend app
    mode http
    balance roundrobin
    timeout check 2s
    option httpchk GET /healthz          # the probe itself
    http-check expect status 200         # what counts as healthy
    default-server inter 2s fall 3 rise 2
    server app-a 10.0.0.11:8080 check
    server app-b 10.0.0.12:8080 check

# inter 2s : probe every two seconds, traffic or no traffic
# fall 3   : three failed probes -> marked down
# rise 2   : two good probes    -> back in rotation
# passive learns from victims; active probes find them first
`;

const NGINX_FAILOVER = `# nginx: what happens when a server dies mid-request
upstream app {
    server 10.0.0.11:8080 max_fails=2 fail_timeout=30s;
    server 10.0.0.12:8080 max_fails=2 fail_timeout=30s;
    server 10.0.0.13:8080 backup;  # joins only when the pool is empty
}

server {
    listen 80;
    location / {
        proxy_next_upstream error timeout http_502 http_503;
        #                ^ retry the failed request on another box
        proxy_connect_timeout 1s;   # fail fast, fail over fast
        proxy_read_timeout    5s;
        # without "non_idempotent", POSTs are never retried —
        # which is exactly what you want for payments
    }
}
`;

/* ── s-lb-6: Health checks ─────────────────────────────────────────────── */

const hu = node('user', 'u', 28, 175, 'users');
const hlb = node('diamond', 'lb', 160, 155, 'balancer', { w: 130, h: 96 });
const hsa = node('rect', 'sa', 460, 35, 'app a', { w: 150, h: 58 });
const hsb = node('rect', 'sb', 460, 165, 'app b', { w: 150, h: 58 });
const hsc = node('rect', 'sc', 460, 295, 'app c', { w: 150, h: 58, sublabel: 'OOM-killed' });
const hea = edge('ea', 'lb', 'sa', {});
const heb = edge('eb', 'lb', 'sb', {});
const hec = edge('ec', 'lb', 'sc', {});
const hpa = edge('pa', 'lb', 'sa', { dashed: true, curve: 0.25, label: 'probe', hidden: true });
const hpb = edge('pb', 'lb', 'sb', { dashed: true, curve: -0.25, label: 'probe', hidden: true });
const hpc = edge('pc', 'lb', 'sc', { dashed: true, curve: 0.25, label: 'probe', hidden: true });
const hz = zone('z-pool', 440, 15, 220, 355, 'THE POOL');

const healthLesson: Lesson = {
  id: 's-lb-6',
  title: 'Health checks',
  minutes: 6,
  summary:
    'A pool only helps if it stops routing to dead servers: passive checks learn from real failures at users’ expense, active probes catch failures before anyone else does — if they check the right thing.',
  code: [
    { file: 'nginx-passive.conf', lang: 'bash', source: NGINX_PASSIVE },
    { file: 'haproxy-active.cfg', lang: 'bash', source: HAPROXY_ACTIVE },
  ],
  sources: [
    { title: 'NGINX: ngx_http_upstream_module', url: 'https://nginx.org/en/docs/http/ngx_http_upstream_module.html' },
    { title: 'AWS: Application Load Balancer — introduction', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Probes', cost: 'Bad requests' },
  steps: [
    {
      id: 'lb6-1',
      beat: 'problem',
      label: 'A server died quietly',
      description:
        'App C was OOM-killed at 3am. Nothing announced it; the process is simply gone. The balancer still holds it in the rotation and keeps dealing turns to it.',
      metrics: { context: 'no checks', cost: '500s' },
      scene: badge(
        withStates(
          scene(
            hu, hlb, hsa, hsb, hsc, hea, heb, hec, hz,
            token('err', '500', { on: 'ec', t: 0.5 }, { state: 'error' }),
            note('n1', 60, 350, 'App C crashed; the balancer has no idea.', { w: 230, state: 'error', title: '3am' }),
          ),
          { sc: 'error', ec: 'error' },
        ),
        'sc', 'dead',
      ),
      codeRef: { file: 'nginx-passive.conf', highlightLines: [1, 3, 4] },
    },
    {
      id: 'lb6-2',
      beat: 'problem',
      label: 'So it keeps sending',
      description:
        'Every rotation turn still lands on the corpse. Each one is a real user holding an error page instead of their checkout.',
      metrics: { context: 'no checks', cost: '500s' },
      scene: withStates(
        scene(
          hu, hlb, hsa, hsb, hsc, hea, heb, hec, hz,
          token('victim', 'users hurt', { on: 'ec', t: 0.8 }, { state: 'error' }),
          note('n2', 330, 365, 'Every turn still lands on the dead box.', { w: 235, state: 'error', title: 'No signal' }),
        ),
        { sc: 'error', ec: 'error', u: 'error' },
      ),
      codeRef: { file: 'nginx-passive.conf', highlightLines: [11] },
    },
    {
      id: 'lb6-3',
      beat: 'technique',
      label: 'Passive: count real failures',
      description:
        'nginx counts failures per server as they happen in real traffic: max_fails=3 means three bad outcomes within the window start the eviction clock.',
      metrics: { context: 'passive', cost: '3 bad reqs' },
      scene: badge(
        badge(
          withStates(
            scene(hu, hlb, hsa, hsb, hsc, hea, heb, hec, hz),
            { lb: 'accent', sc: 'error' },
          ),
          'lb', 'C: 1 fails',
        ),
        'sc', 'dead',
      ),
      codeRef: { file: 'nginx-passive.conf', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lb6-4',
      beat: 'technique',
      label: 'The threshold trips',
      description:
        'The third failure inside fail_timeout trips the threshold: C leaves the rotation and stays out for fail_timeout, whether or not it has recovered.',
      metrics: { context: 'passive', cost: '3 bad reqs' },
      scene: badge(
        badge(
          withStates(
            scene(hu, hlb, hsa, hsb, hsc, hea, heb, hec, hz),
            { lb: 'accent', sc: 'dim', ec: 'dim' },
          ),
          'lb', 'C: 3/3 fails',
        ),
        'sc', 'down 10s',
      ),
      codeRef: { file: 'nginx-passive.conf', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lb6-5',
      beat: 'technique',
      label: 'Traffic rebalances',
      description:
        'The pool is two servers now, and every request reaches a working box. The users stopped noticing anything after the third failure.',
      metrics: { context: 'passive', cost: '0 bad reqs' },
      scene: badge(
        withStates(
          scene(
            hu, hlb, hsa, hsb, hsc, hea, heb, hec, hz,
            token('r1', 'req', { on: 'ea', t: 0.4 }, { state: 'success' }),
            token('r2', 'req', { on: 'eb', t: 0.6 }, { state: 'success' }),
          ),
          { sc: 'dim', lb: 'success' },
        ),
        'lb', '2 up',
      ),
      codeRef: { file: 'nginx-passive.conf', highlightLines: [11] },
    },
    {
      id: 'lb6-6',
      beat: 'technique',
      label: 'The price of passive',
      description:
        'Passive checks are free to run but expensive to trigger: real requests must fail first. Three users ate the 500s before the pool noticed anything.',
      metrics: { context: 'passive', cost: '3 bad reqs' },
      scene: withStates(
        scene(
          hu, hlb, hsa, hsb, hsc, hea, heb, hec, hz,
          note('n5', 330, 365, 'Three real users ate the 500s before the pool noticed.', { w: 235, state: 'error', title: 'The price' }),
        ),
        { sc: 'dim' },
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [15] },
    },
    {
      id: 'lb6-7',
      beat: 'technique',
      label: 'Active: probe on a schedule',
      description:
        'Active checks flip the model: the balancer sends GET /healthz every two seconds with or without traffic, so the pool learns about failures from itself.',
      metrics: { context: 'active', cost: 'probes only' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                hu, hlb, hsa, hsb, hsc, hea, heb, hec, hpa, hpb, hpc, hz,
                token('probe', 'GET /healthz', { on: 'pa', t: 0.5 }, { state: 'accent' }),
                note('n6', 60, 350, 'Probes every 2s, traffic or no traffic.', { w: 225, state: 'accent', title: 'Active' }),
              ),
              { lb: 'accent', pa: 'accent', pb: 'accent', pc: 'accent', sc: 'dim' },
            ),
            'pa',
          ),
          'pb',
        ),
        'pc',
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [6, 8] },
    },
    {
      id: 'lb6-8',
      beat: 'technique',
      label: 'Probe before the user does',
      description:
        'The probe to C comes back 500 before any user is sent there. C leaves the pool with zero bad requests charged to real traffic.',
      metrics: { context: 'active', cost: '0 bad reqs' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                hu, hlb, hsa, hsb, hsc, hea, heb, hpa, hpb, hpc, hz,
                token('bad', '500', { on: 'pc', t: 0.5 }, { state: 'error' }),
                note('n7', 330, 365, 'The probe catches it; users never see the bad box.', { w: 235, state: 'success', title: 'Early' }),
              ),
              { lb: 'active', pc: 'error', sc: 'error' },
            ),
            'pa',
          ),
          'pb',
        ),
        'pc',
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [12, 13, 14] },
    },
    {
      id: 'lb6-9',
      beat: 'insight',
      label: 'How deep should a probe go?',
      description:
        'Three depths, in order of honesty: a TCP connect proves the port is open; an HTTP path proves the app answers; a dependency check proves the app can actually work.',
      metrics: { context: 'active', cost: 'probe load' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                hu, hlb, hsa, hsb, hsc, hea, heb, hpa, hpb, hpc, hz,
                token('ok', '200', { on: 'pa', t: 0.4 }, { state: 'success' }),
                note('n8', 330, 365, 'TCP open < HTTP path < dependency check (SELECT 1).', { w: 235, state: 'accent', title: 'Depth' }),
              ),
              { sc: 'dim', pa: 'success' },
            ),
            'pa',
          ),
          'pb',
        ),
        'pc',
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [6, 7] },
    },
    {
      id: 'lb6-10',
      beat: 'case',
      label: 'The green lie',
      description:
        'A shallow check passes while the app is useless: the port is open, /healthz returns 200, and the database it needs is dead. Green probes, broken users.',
      metrics: { context: 'shallow', cost: 'false 200s' },
      scene: show(
        show(
          show(
            badge(
              withStates(
                scene(
                  hu, hlb, hsa, hsb, hsc, hea, heb, hpa, hpb, hpc, hz,
                  token('lie', '200 (lie)', { on: 'pc', t: 0.5 }, { state: 'error' }),
                  note('n9', 330, 365, 'A port-open check misses an app wedged on a dead dependency.', { w: 235, state: 'error', title: 'Green lie' }),
                ),
                { sc: 'error', pc: 'error' },
              ),
              'sc', 'up (shallow)',
            ),
            'pa',
          ),
          'pb',
        ),
        'pc',
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [7] },
    },
    {
      id: 'lb6-11',
      beat: 'case',
      label: 'Flapping on recovery',
      description:
        'A recovering server that passes one probe and fails the next would flap in and out of rotation. fall 3, rise 2, and slow-start make the return boring instead of bouncy.',
      metrics: { context: 'active', cost: 'probe load' },
      scene: show(
        show(
          show(
            badge(
              show(
                withStates(
                  scene(
                    hu, hlb, hsa, hsb, hsc, hea, heb, hec, hpa, hpb, hpc, hz,
                    token('ramp', 'slow ramp', { on: 'ec', t: 0.4 }, { state: 'accent' }),
                    note('n10', 60, 350, 'fall 3, rise 2 and slow-start stop the flapping.', { w: 230, state: 'accent', title: 'Recovery' }),
                  ),
                  { sc: 'accent', ec: 'accent' },
                ),
                'ec',
              ),
              'sc', 'up → down → up',
            ),
            'pa',
          ),
          'pb',
        ),
        'pc',
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [12, 13, 14] },
    },
    {
      id: 'lb6-12',
      beat: 'recap',
      label: 'Passive vs active',
      description:
        'Passive learns from victims and costs nothing; active probes first and costs probe load. Depth is the real decision — a check is only as honest as what it touches.',
      metrics: { context: 'active', cost: '0 bad reqs' },
      scene: show(
        show(
          show(
            badge(
              withStates(
                scene(
                  hu, hlb, hsa, hsb, hsc, hea, heb, hec, hpa, hpb, hpc, hz,
                  note('r1', 60, 330, 'Passive learns from victims; active probes first.', { w: 225, title: '1 · Checks' }),
                ),
                { sc: 'success', lb: 'success' },
              ),
              'sc', 'healthy',
            ),
            'pa',
          ),
          'pb',
        ),
        'pc',
      ),
      codeRef: { file: 'haproxy-active.cfg', highlightLines: [1, 15] },
    },
  ],
};

/* ── s-lb-7: Failover in the wild ──────────────────────────────────────── */

const fu = node('user', 'u', 28, 185, 'users');
const flb = node('diamond', 'lb', 160, 160, 'balancer', { w: 130, h: 96 });
const fsa = node('rect', 'sa', 450, 60, 'app a', { w: 160, h: 70 });
const fsb = node('rect', 'sb', 450, 230, 'app b', { w: 160, h: 70 });
const fsc = node('rect', 'sc', 640, 150, 'app c', { w: 110, h: 60, sublabel: 'backup', hidden: true });
const fea = edge('ea', 'lb', 'sa', {});
const feb = edge('eb', 'lb', 'sb', {});
const fec = edge('ec', 'lb', 'sc', { dashed: true, hidden: true });

const failoverLesson: Lesson = {
  id: 's-lb-7',
  title: 'Failover in the wild',
  minutes: 6,
  summary:
    'Failover is a timed sequence, not magic: detect, mark down, reroute, retry what is safe to retry — all against a pool that just lost part of its capacity.',
  code: [{ file: 'nginx-failover.conf', lang: 'bash', source: NGINX_FAILOVER }],
  sources: [
    { title: 'NGINX: ngx_http_upstream_module', url: 'https://nginx.org/en/docs/http/ngx_http_upstream_module.html' },
    { title: 'AWS: Application Load Balancer — introduction', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Pool', cost: 'Failed reqs' },
  steps: [
    {
      id: 'lb7-1',
      beat: 'technique',
      label: 'A normal minute',
      description:
        'Two servers, steady traffic, p95 at 40ms. Nothing is wrong — which is exactly when you should be rehearsing the moment something is.',
      metrics: { context: '3 with backup', cost: '0 failed' },
      scene: badge(
        badge(
          withStates(
            scene(
              fu, flb, fsa, fsb, fea, feb,
              token('r1', 'req', { on: 'ea', t: 0.4 }, { state: 'success' }),
              token('r2', 'req', { on: 'eb', t: 0.6 }, { state: 'success' }),
            ),
            { lb: 'success' },
          ),
          'sa', 'CPU 55%',
        ),
        'sb', 'CPU 55%',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [3, 4] },
    },
    {
      id: 'lb7-2',
      beat: 'problem',
      label: 'A dies mid-flight',
      description:
        'A kernel panic kills A instantly. Two requests are already inside it — they are the first casualties, and nothing has failed yet from the balancer’s point of view.',
      metrics: { context: 'pool: 2/3', cost: '2 in flight' },
      scene: badge(
        badge(
          withStates(
            scene(
              fu, flb, fsa, fsb, fea, feb,
              token('f1', 'req', { on: 'ea', t: 0.3 }, { state: 'error' }),
              token('f2', 'req', { on: 'ea', t: 0.7 }, { state: 'error' }),
              note('n1', 60, 350, 'Two requests already inside the dying box.', { w: 230, state: 'error', title: 'Mid-flight' }),
            ),
            { sa: 'error', ea: 'error' },
          ),
          'sa', 'kernel panic',
        ),
        'sb', 'CPU 55%',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [3] },
    },
    {
      id: 'lb7-3',
      beat: 'case',
      label: 'Detection is not free',
      description:
        'Those in-flight requests hang until a timer fires: one second for a dead connect, five for a wedged read. The users holding them pay for the detection delay.',
      metrics: { context: 'pool: 2/3', cost: '2 failed' },
      scene: withStates(
        scene(
          fu, flb, fsa, fsb, fea, feb,
          token('t1', '504', { on: 'ea', t: 0.3 }, { state: 'error' }),
          token('t2', '504', { on: 'ea', t: 0.55 }, { state: 'error' }),
          note('n2', 60, 350, 'Connect timeout 1s, read timeout 5s: those users waited.', { w: 235, state: 'error', title: 'Timeouts' }),
        ),
        { sa: 'error', ea: 'error', u: 'error' },
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [13, 14] },
    },
    {
      id: 'lb7-4',
      beat: 'technique',
      label: 'The pool updates itself',
      description:
        'The failure count trips max_fails: A leaves the rotation for fail_timeout=30s. No human paged, no config changed — the pool healed its own map.',
      metrics: { context: 'pool: 2/3', cost: '2 failed' },
      scene: badge(
        badge(
          withStates(scene(fu, flb, fsa, fsb, fea, feb), { sa: 'dim', ea: 'dim', lb: 'accent' }),
          'sa', 'down 30s',
        ),
        'lb', 'A: down',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [3, 4] },
    },
    {
      id: 'lb7-5',
      beat: 'technique',
      label: 'Retry the request elsewhere',
      description:
        'proxy_next_upstream tells nginx to replay a failed request on the next box. The user who was about to see a 504 gets their page instead — if the retry is safe.',
      metrics: { context: 'pool: 2/3', cost: '0 user-failed' },
      scene: badge(
        withStates(
          scene(
            fu, flb, fsa, fsb, fea, feb,
            token('retry', 'retry', { on: 'eb', t: 0.5 }, { state: 'accent' }),
            note('n4', 400, 360, 'proxy_next_upstream replays the request on the next box.', { w: 230, state: 'accent', title: 'Retry' }),
          ),
          { lb: 'active', eb: 'active' },
        ),
        'lb', 'A: down',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [11, 12] },
    },
    {
      id: 'lb7-6',
      beat: 'technique',
      label: 'One fewer server, all the load',
      description:
        'Losing one of three boxes means the survivors each take 50% more traffic. Failover works only if the remaining pool fits the load — capacity is part of the design.',
      metrics: { context: 'pool: 2/3', cost: '0 user-failed' },
      scene: badge(
        badge(
          withStates(
            scene(
              fu, flb, fsa, fsb, fea, feb,
              token('r3', 'req', { on: 'eb', t: 0.4 }, { state: 'success' }),
              note('n5', 60, 350, 'Lose 1 of 3 and survivors take +50% each.', { w: 225, state: 'accent', title: 'The math' }),
            ),
            { lb: 'success' },
          ),
          'sb', 'CPU 82%',
        ),
        'sa', 'down 30s',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lb7-7',
      beat: 'technique',
      label: 'The backup joins',
      description:
        'A server marked backup idles while anyone healthy remains, then joins the moment the pool runs dry — spare capacity that costs nothing until the bad day.',
      metrics: { context: 'pool: 3/3', cost: '0 user-failed' },
      scene: badge(
        badge(
          show(
            show(
              withStates(
                scene(
                  fu, flb, fsa, fsb, fsc, fea, feb, fec,
                  note('n6', 400, 360, 'backup: idle until the pool runs dry.', { w: 220, state: 'accent', title: 'Backup' }),
                ),
                { sc: 'accent', ec: 'accent' },
              ),
              'sc',
            ),
            'ec',
          ),
          'sb', 'CPU 64%',
        ),
        'lb', 'pool: 3/3',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [5] },
    },
    {
      id: 'lb7-8',
      beat: 'case',
      label: 'Retries need idempotency',
      description:
        'Replaying a payment POST creates two charges. That is why nginx refuses to retry non-idempotent methods unless you say so — and why payments carry idempotency keys.',
      metrics: { context: 'pool: 3/3', cost: '0 user-failed' },
      scene: withStates(
        scene(
          fu, flb, fsa, fsb, fea, feb,
          token('post', 'POST /pay', { at: 'lb' }, { state: 'error' }),
          note('n7', 60, 350, 'Retry a payment twice and you charge twice; retry only safe methods.', { w: 240, state: 'error', title: 'Double charge' }),
        ),
        { lb: 'error' },
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [15, 16] },
    },
    {
      id: 'lb7-9',
      beat: 'case',
      label: 'The return stampede',
      description:
        'A recovers and every connection rushes back at once, redlining it within seconds. slow-start ramps its share gradually so recovery does not look like another outage.',
      metrics: { context: 'pool: 3/3', cost: '1 risky' },
      scene: badge(
        badge(
          withStates(
            scene(
              fu, flb, fsa, fsb, fea, feb,
              token('rush', 'rush', { on: 'ea', t: 0.5 }, { state: 'error' }),
              note('n8', 400, 360, 'It comes back all at once; slow-start ramps it.', { w: 220, state: 'error', title: 'Stampede' }),
            ),
            { sa: 'error', ea: 'error' },
          ),
          'sa', 'CPU 95%',
        ),
        'lb', 'pool: 3/3',
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [13] },
    },
    {
      id: 'lb7-10',
      beat: 'insight',
      label: 'Failover is a capacity plan',
      description:
        'The mechanics are table stakes; the design question is arithmetic. A pool sized for N survives nothing — plan for N-1, with the biggest box dying at peak.',
      metrics: { context: 'pool: 3/3', cost: '0 user-failed' },
      scene: withStates(
        scene(
          fu, flb, fsa, fsb, fea, feb,
          note('n9', 60, 350, 'Design for N-1: the biggest box dies at peak.', { w: 235, state: 'accent', title: 'The rule' }),
        ),
        { lb: 'accent' },
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [5] },
    },
    {
      id: 'lb7-11',
      beat: 'recap',
      label: 'Detect, reroute, absorb',
      description:
        'Fail fast, mark down, retry what is safe, join the backup, ramp the return — and size the pool for the day the biggest box dies.',
      metrics: { context: 'pool: 3/3', cost: '0 user-failed' },
      scene: withStates(
        scene(
          fu, flb, fsa, fsb, fea, feb,
          note('r1', 60, 330, 'Failover = detect, reroute, retry safely.', { w: 215, title: '1 · The dance' }),
          note('r2', 400, 360, 'Capacity for N-1 keeps it boring.', { w: 210, title: '2 · The math' }),
        ),
        { lb: 'success', sa: 'success', sb: 'success' },
      ),
      codeRef: { file: 'nginx-failover.conf', highlightLines: [11, 13] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-health',
  title: 'Health Checks & Failover',
  blurb: 'The pool must know which servers deserve traffic — and survive losing one.',
  lessons: [healthLesson, failoverLesson],
};
