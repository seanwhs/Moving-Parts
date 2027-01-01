/**
 * Chapter 1 — One Server Breaks. The traffic cliff, and the door you put
 * in front of it: why one box fails sharply and what a second server buys.
 */
import { badge, edge, node, note, scene, show, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const LOADTEST_SH = `#!/usr/bin/env bash
# loadtest.sh — find the cliff before your users do
set -euo pipefail

BASE="\${1:-http://localhost:8080/}"

# sweep concurrency; watch p95, not the average
for c in 10 50 100 200 400; do
  echo "== concurrency \${c} =="
  hey -z 10s -c "$c" "$BASE" | grep -E "Requests/sec|p95|Status codes"
  sleep 2   # let the server breathe between rounds
done

# watch the box itself while the sweep runs
#   top -H        CPU per thread
#   vmstat 1      run queue length
#
# the tell: p95 climbs long before throughput stops
# growing — by then the cliff is already under you
`;

const NGINX_MIN = `# /etc/nginx/conf.d/app.conf — the smallest useful balancer
upstream app {
    server 10.0.0.11:8080;    # app-a
    server 10.0.0.12:8080;    # app-b
}

server {
    listen 80;

    location / {
        proxy_pass http://app;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_connect_timeout 2s;
    }
}
`;

const HAPROXY_MIN = `# haproxy.cfg — the same two servers, HAProxy dialect
global
    log stdout format raw local0

defaults
    mode    http
    timeout connect 3s
    timeout server  30s

frontend web
    bind *:80
    default_backend app

backend app
    balance roundrobin
    server app-a 10.0.0.11:8080 check
    server app-b 10.0.0.12:8080 check

listen stats              # who is up, right now?
    bind *:8404
    stats enable
`;

/* ── s-lb-1: The traffic cliff ─────────────────────────────────────────── */

const cu1 = node('user', 'u1', 28, 55, 'user 1');
const cu2 = node('user', 'u2', 28, 185, 'user 2');
const cu3 = node('user', 'u3', 28, 315, 'user 3');
const csrv = node('rect', 'srv', 360, 150, 'app server', { w: 175, h: 96, sublabel: '4 vCPU · worker pool' });
const cbig = node('rect', 'srv', 350, 138, 'app · 16 vCPU', { w: 195, h: 112, sublabel: 'vertical scaling' });
const ce1 = edge('e1', 'u1', 'srv', { label: 'req' });
const ce2 = edge('e2', 'u2', 'srv', { label: 'req' });
const ce3 = edge('e3', 'u3', 'srv', { label: 'req' });

const cliffLesson: Lesson = {
  id: 's-lb-1',
  title: 'The traffic cliff',
  minutes: 5,
  summary:
    'One server fails sharply, not gradually: as arrivals approach capacity, queues grow nonlinearly, p95 bends long before anything crashes, and retries dig the hole deeper.',
  code: [{ file: 'loadtest.sh', lang: 'bash', source: LOADTEST_SH }],
  sources: [
    { title: 'NGINX: Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' },
    { title: 'HAProxy: Load balancing tutorial', url: 'https://www.haproxy.com/documentation/haproxy-configuration-tutorials/load-balancing/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Arrivals', cost: 'p95' },
  steps: [
    {
      id: 'lb1-1',
      beat: 'problem',
      label: 'Three users, one server',
      description:
        'Ten users on one app server is a non-event: requests arrive, get served, and p95 sits at 45 milliseconds. The box looks bored.',
      metrics: { context: '12 rps', cost: '45ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 31%'), ce1, ce2, ce3,
          token('t1', 'req', { on: 'e1', t: 0.5 }, { state: 'accent' }),
          token('t2', 'req', { on: 'e2', t: 0.4 }),
          token('t3', 'req', { on: 'e3', t: 0.6 }),
        ),
        { u1: 'active', e1: 'active', srv: 'success' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [5, 10] },
    },
    {
      id: 'lb1-2',
      beat: 'problem',
      label: 'Launch day: everyone arrives',
      description:
        'A link goes viral and arrivals jump forty-fold. The server can only start a request when a worker frees up, so a queue of waiting requests appears between the users and the CPU.',
      metrics: { context: '480 rps', cost: '120ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 62%'), ce1, ce2, ce3,
          token('t1', 'req', { on: 'e1', t: 0.8 }),
          token('q1', 'req', { x: 150, y: 115 }, { state: 'accent' }),
          token('q2', 'req', { x: 150, y: 175 }),
          token('q3', 'req', { x: 150, y: 235 }),
          token('q4', 'req', { x: 225, y: 145 }),
          token('q5', 'req', { x: 225, y: 205 }),
          token('q6', 'req', { x: 285, y: 175 }),
        ),
        { srv: 'active', e1: 'active' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [7, 8, 12] },
    },
    {
      id: 'lb1-3',
      beat: 'technique',
      label: 'One worker per request',
      description:
        'Each in-flight request holds a worker slot for its whole duration. Thirty-two workers means thirty-two requests in progress; everything else waits in line doing nothing.',
      metrics: { context: '480 rps', cost: '210ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 71%'), ce1, ce2, ce3,
          token('t1', 'req', { at: 'srv' }, { state: 'accent' }),
          token('q1', 'req', { x: 150, y: 115 }),
          token('q2', 'req', { x: 150, y: 175 }),
          token('q3', 'req', { x: 150, y: 235 }),
          token('q4', 'req', { x: 225, y: 145 }),
          note('n1', 150, 352, 'Each request holds a worker slot until it finishes; the rest wait.', { w: 240, state: 'accent', title: 'Workers' }),
        ),
        { srv: 'active' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [10] },
    },
    {
      id: 'lb1-4',
      beat: 'technique',
      label: 'Arrivals outrun service',
      description:
        'Once the arrival rate passes the service rate, the queue stops fluctuating and starts growing — it will not shrink until arrivals drop or capacity rises.',
      metrics: { context: '480 rps', cost: '400ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 88%'), ce1, ce2, ce3,
          token('t1', 'req', { at: 'srv' }),
          token('q1', 'req', { x: 150, y: 115 }, { state: 'accent' }),
          token('q2', 'req', { x: 150, y: 175 }),
          token('q3', 'req', { x: 150, y: 235 }),
          token('q4', 'req', { x: 225, y: 145 }),
          token('q5', 'req', { x: 225, y: 205 }),
          token('q6', 'req', { x: 285, y: 175 }),
          note('n2', 430, 350, 'Arrivals exceed service rate: the queue only grows.', { w: 235, state: 'accent', title: 'Overloaded' }),
        ),
        { srv: 'active', e2: 'active' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [8, 12] },
    },
    {
      id: 'lb1-5',
      beat: 'technique',
      label: 'Saturation',
      description:
        'At CPU 100% the server is not slow, it is gone: every spare cycle goes to queue management and context switching instead of finishing user work.',
      metrics: { context: '480 rps', cost: '1200ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 100%'), ce1, ce2, ce3,
          token('t1', 'req', { at: 'srv' }, { state: 'error' }),
          token('q1', 'req', { x: 150, y: 115 }),
          token('q2', 'req', { x: 150, y: 175 }),
          token('q3', 'req', { x: 150, y: 235 }),
          token('q4', 'req', { x: 225, y: 145 }),
          token('q5', 'req', { x: 225, y: 205 }),
          token('q6', 'req', { x: 285, y: 175 }),
          note('n3', 430, 350, 'Past saturation, added load makes things worse, not more done.', { w: 235, state: 'error', title: 'CPU 100%' }),
        ),
        { srv: 'error', ce1: 'error', ce2: 'error', ce3: 'error' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [10] },
    },
    {
      id: 'lb1-6',
      beat: 'technique',
      label: 'Clients time out first',
      description:
        'Before the server admits defeat, clients give up: the first user-visible symptom is 504s and broken pages, produced by their own timers, not by the CPU.',
      metrics: { context: '480 rps', cost: 'timeout' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 100%'), ce1, ce2, ce3,
          token('k1', '504', { on: 'e1', t: 0.35 }, { state: 'error' }),
          token('k2', '504', { on: 'e2', t: 0.3 }, { state: 'error' }),
          token('q1', 'req', { x: 150, y: 115 }),
          token('q2', 'req', { x: 150, y: 175 }),
          note('n4', 150, 352, 'Users see timeouts their own clients generated while waiting.', { w: 235, state: 'error', title: '504s' }),
        ),
        { u2: 'error', srv: 'error' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [14, 18, 19] },
    },
    {
      id: 'lb1-7',
      beat: 'insight',
      label: 'Latency bends before it breaks',
      description:
        'The cliff is visible early if you look at the right signal: at 70% utilization p95 has already doubled, and at 100% it explodes. Latency is the early warning.',
      metrics: { context: '480 rps', cost: '9000ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(csrv, 'srv', 'CPU 100%'), ce1, ce2, ce3,
          token('q1', 'req', { x: 150, y: 115 }),
          token('q2', 'req', { x: 150, y: 175 }),
          note('n5', 430, 350, 'At 70% utilization p95 doubles; at 100% it explodes.', { w: 235, state: 'accent', title: 'The knee' }),
        ),
        { srv: 'error' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [18, 19] },
    },
    {
      id: 'lb1-8',
      beat: 'technique',
      label: 'Buy a bigger box',
      description:
        'Vertical scaling swaps in a server with four times the cores: the same spike now lands at 57% CPU. The cliff moved right — its shape did not change.',
      metrics: { context: '480 rps', cost: '310ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(cbig, 'srv', 'CPU 57%'), ce1, ce2, ce3,
          token('t1', 'req', { at: 'srv' }, { state: 'success' }),
          token('q1', 'req', { x: 150, y: 115 }),
          token('q2', 'req', { x: 150, y: 175 }),
          note('n6', 430, 350, 'A bigger box moves the cliff right; the shape of failure stays.', { w: 235, state: 'accent', title: 'Scaled up' }),
        ),
        { srv: 'success' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [15, 16] },
    },
    {
      id: 'lb1-9',
      beat: 'case',
      label: 'The retry storm',
      description:
        'Failing clients retry, and those retries are new arrivals that land exactly when the server is least able to serve them. The outage feeds itself.',
      metrics: { context: '920 rps', cost: 'timeout' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(cbig, 'srv', 'CPU 97%'), ce1, ce2, ce3,
          token('r1', 'retry', { on: 'e2', t: 0.4 }, { state: 'error' }),
          token('r2', 'retry', { on: 'e3', t: 0.6 }, { state: 'error' }),
          token('q1', 'req', { x: 150, y: 115 }),
          token('q2', 'req', { x: 150, y: 175 }),
          note('n7', 430, 350, 'Retries arrive hardest when capacity is lowest.', { w: 235, state: 'error', title: 'Retry storm' }),
        ),
        { srv: 'error' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [10] },
    },
    {
      id: 'lb1-10',
      beat: 'case',
      label: 'Shed load on purpose',
      description:
        'When a queued request would only produce a timeout anyway, answering 429 immediately frees the client to back off. Failing fast is a service, not an insult.',
      metrics: { context: '920 rps', cost: 'fast 429' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(cbig, 'srv', 'CPU 88%'), ce1, ce2, ce3,
          token('s1', '429', { on: 'e1', t: 0.5 }, { state: 'accent' }),
          token('q1', 'req', { x: 150, y: 115 }),
          note('n8', 430, 350, 'Answer 429 early and let clients back off instead of timing out.', { w: 235, state: 'accent', title: 'Shed' }),
        ),
        { srv: 'active' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [7, 8] },
    },
    {
      id: 'lb1-11',
      beat: 'recap',
      label: 'The cliff, in one picture',
      description:
        'Latency is the early warning, saturation is the cliff, and retries dig it deeper. The fix is more doors, not just a bigger door — the balancer is the next lesson.',
      metrics: { context: '12 rps', cost: '45ms' },
      scene: withStates(
        scene(
          cu1, cu2, cu3, badge(cbig, 'srv', 'CPU 40%'), ce1, ce2, ce3,
          note('r1', 150, 335, 'Latency bends long before servers break.', { w: 220, title: '1 · Watch p95' }),
          note('r2', 340, 350, 'Scale out across doors; the balancer is next.', { w: 230, title: '2 · Plan the pool' }),
        ),
        { srv: 'success' },
      ),
      codeRef: { file: 'loadtest.sh', highlightLines: [5, 18, 19] },
    },
  ],
};

/* ── s-lb-2: Add a second server ───────────────────────────────────────── */

const du1 = node('user', 'u1', 28, 60, 'user 1');
const du2 = node('user', 'u2', 28, 190, 'user 2');
const du3 = node('user', 'u3', 28, 320, 'user 3');
const dsolo = node('rect', 'srva', 480, 60, 'app', { w: 160, h: 72, sublabel: 'the only box' });
const dsa = node('rect', 'srva', 480, 60, 'app a', { w: 160, h: 72, sublabel: '10.0.0.11' });
const dsb = node('rect', 'srvb', 480, 240, 'app b', { w: 160, h: 72, sublabel: '10.0.0.12', hidden: true });
const dlb = node('diamond', 'lb', 230, 160, 'balancer', { w: 135, h: 100, sublabel: 'nginx · ALB', hidden: true });
const dlb2 = node('diamond', 'lb2', 100, 355, 'balancer 2', { w: 120, h: 72, sublabel: 'VRRP pair', hidden: true });
const ddb = node('db', 'db', 480, 352, 'shared db', { sublabel: 'the next wall', hidden: true });
const dde1 = edge('de1', 'u1', 'srva', { label: 'req' });
const dde2 = edge('de2', 'u2', 'srva', { label: 'req' });
const dde3 = edge('de3', 'u3', 'srva', { label: 'req' });
const dle1 = edge('le1', 'u1', 'lb', {});
const dle2 = edge('le2', 'u2', 'lb', {});
const dle3 = edge('le3', 'u3', 'lb', {});
const dea = edge('ea', 'lb', 'srva', {});
const deb = edge('eb', 'lb', 'srvb', {});
const dz = zone('z-pool', 450, 25, 240, 320, 'THE POOL');

const secondServerLesson: Lesson = {
  id: 's-lb-2',
  title: 'Add a second server',
  minutes: 5,
  summary:
    'A balancer plus a pool turns one cliff into a lobby: capacity scales by adding ordinary boxes, at the price of a new single point of failure that you then have to pair.',
  code: [
    { file: 'nginx-min.conf', lang: 'bash', source: NGINX_MIN },
    { file: 'haproxy-min.cfg', lang: 'bash', source: HAPROXY_MIN },
  ],
  sources: [
    { title: 'NGINX: Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' },
    { title: 'NGINX: ngx_http_upstream_module', url: 'https://nginx.org/en/docs/http/ngx_http_upstream_module.html' },
    { title: 'HAProxy: Load balancing tutorial', url: 'https://www.haproxy.com/documentation/haproxy-configuration-tutorials/load-balancing/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Servers', cost: 'p95' },
  steps: [
    {
      id: 'lb2-1',
      beat: 'problem',
      label: 'One box, redlining',
      description:
        'The launch spike from last lesson: one server, CPU 91%, p95 climbing. You cannot buy your way out with one heroic machine — the cliff just moves.',
      metrics: { context: '1 server', cost: '9s' },
      scene: withStates(
        scene(
          du1, du2, du3, badge(dsolo, 'srva', 'CPU 91%'), dde1, dde2, dde3,
          token('t1', 'req', { on: 'de1', t: 0.5 }, { state: 'accent' }),
          token('t2', 'req', { on: 'de2', t: 0.5 }),
          note('n0', 150, 352, 'One server, one cliff: every spike lands on it.', { w: 235, state: 'error', title: 'The wall' }),
        ),
        { srva: 'error', de1: 'active', u2: 'active' },
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [1, 2] },
    },
    {
      id: 'lb2-2',
      beat: 'technique',
      label: 'Put a door in front',
      description:
        'A balancer is a small, fast program whose only job is accepting requests and handing each one to a server in the pool. Users never talk to the servers directly again.',
      metrics: { context: '2 servers', cost: '52ms' },
      scene: show(
        show(withStates(
          scene(
            du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
            token('t1', 'req', { at: 'lb' }, { state: 'accent' }),
          ),
          { lb: 'accent', srvb: 'accent' },
        ), 'lb'),
      'srvb'),
      codeRef: { file: 'nginx-min.conf', highlightLines: [2, 3, 4, 5] },
    },
    {
      id: 'lb2-3',
      beat: 'technique',
      label: 'First request: server A',
      description:
        'The first request goes to A. The balancer does not think hard about it — the default rotation simply deals the next turn.',
      metrics: { context: '2 servers', cost: '52ms' },
      scene: badge(
        withStates(
          scene(
            du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
            token('r1', 'req', { on: 'ea', t: 0.5 }, { state: 'accent' }),
          ),
          { lb: 'active', ea: 'active' },
        ),
        'srva', '1 conn',
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [11, 12] },
    },
    {
      id: 'lb2-4',
      beat: 'technique',
      label: 'Second request: server B',
      description:
        'The next request goes to B. Two requests, two boxes — the spike is being shared in real time without anyone redeploying anything.',
      metrics: { context: '2 servers', cost: '52ms' },
      scene: withStates(
        scene(
          du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
          token('r1', 'req', { on: 'ea', t: 0.8 }),
          token('r2', 'req', { on: 'eb', t: 0.5 }, { state: 'accent' }),
        ),
        { lb: 'active', eb: 'active' },
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [3, 4] },
    },
    {
      id: 'lb2-5',
      beat: 'technique',
      label: 'Capacity doubles',
      description:
        'Half the traffic each means half the heat each: 48% and 46% CPU where one box showed 91. Throughput doubled with two ordinary machines.',
      metrics: { context: '2 servers', cost: '48ms' },
      scene: badge(
        badge(
          withStates(
            scene(
              du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
              token('r3', 'req', { on: 'ea', t: 0.3 }, { state: 'success' }),
              token('r4', 'req', { on: 'eb', t: 0.6 }, { state: 'success' }),
              note('n1', 150, 352, 'Two ordinary boxes beat one heroic box, and fail less.', { w: 240, state: 'accent', title: 'Doubled' }),
            ),
            { srva: 'success', srvb: 'success' },
          ),
          'srva', 'CPU 48%',
        ),
        'srvb', 'CPU 46%',
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [3, 4] },
    },
    {
      id: 'lb2-6',
      beat: 'technique',
      label: 'The cliff moves out',
      description:
        'The same spike that saturated one box now reads as a boring dashboard: both servers under half load, p95 flat at 52 milliseconds.',
      metrics: { context: '2 servers', cost: '52ms' },
      scene: badge(
        withStates(
          scene(
            du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
            token('r1', 'req', { on: 'ea', t: 0.5 }, { state: 'success' }),
            token('r2', 'req', { on: 'eb', t: 0.5 }, { state: 'success' }),
          ),
          { lb: 'success' },
        ),
        'lb', 'pool: 2',
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [7, 8] },
    },
    {
      id: 'lb2-7',
      beat: 'insight',
      label: 'Until the next bottleneck',
      description:
        'Two app servers still share one database. The pool multiplied the front door only — the next wall is wherever the shared state lives.',
      metrics: { context: '2 servers', cost: '52ms' },
      scene: show(
        withStates(
          scene(
            du1, du2, du3, dlb, dsa, dsb, ddb, dle1, dle2, dle3, dea, deb, dz,
            note('n2', 240, 350, 'Both boxes still queue on one shared database.', { w: 235, state: 'accent', title: 'Next wall' }),
          ),
          { db: 'dim' },
        ),
        'db',
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [12, 13] },
    },
    {
      id: 'lb2-8',
      beat: 'case',
      label: 'The door becomes the choke point',
      description:
        'Every request now crosses the balancer. If it dies, the pool is unreachable no matter how healthy the servers are: it inherited the single point of failure.',
      metrics: { context: '2 servers', cost: 'dead' },
      scene: withStates(
        scene(
          du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
          token('d1', 'dead', { at: 'lb' }, { state: 'error' }),
          note('n3', 240, 350, 'If the door dies, the lobby dies with it.', { w: 235, state: 'error', title: 'SPOF' }),
        ),
        { lb: 'error', le1: 'error', le2: 'error', le3: 'error' },
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [7, 11] },
    },
    {
      id: 'lb2-9',
      beat: 'technique',
      label: 'Two doors, one address',
      description:
        'Run a second balancer sharing a floating IP. VRRP moves that address to the survivor in about a second when the active one stops answering.',
      metrics: { context: '2 balancers', cost: '52ms' },
      scene: show(
        withStates(
          scene(
            du1, du2, du3, dlb, dlb2, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
            note('n4', 240, 350, 'A floating IP moves to the survivor automatically.', { w: 235, state: 'accent', title: 'Pair' }),
          ),
          { lb: 'success', lb2: 'accent' },
        ),
        'lb2',
      ),
      codeRef: { file: 'haproxy-min.cfg', highlightLines: [19, 22] },
    },
    {
      id: 'lb2-10',
      beat: 'case',
      label: 'Redundant is not bulletproof',
      description:
        'Two balancers with drifted configs route differently: one still sends traffic to a server you removed last week. Pairs fail over; they do not fix bad configuration.',
      metrics: { context: '2 balancers', cost: '52ms' },
      scene: withStates(
        scene(
          du1, du2, du3, dlb, dlb2, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
          note('n5', 240, 350, 'Failover copies the failure if the configs diverge.', { w: 235, state: 'error', title: 'Drift' }),
        ),
        { lb: 'success', lb2: 'error' },
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [1, 2] },
    },
    {
      id: 'lb2-11',
      beat: 'recap',
      label: 'A lobby, not a door',
      description:
        'Balancer plus pool turns one cliff into a lobby: add servers to add capacity, pair the balancers to remove the new single point of failure. Next: how the balancer chooses.',
      metrics: { context: '2 servers', cost: '52ms' },
      scene: withStates(
        scene(
          du1, du2, du3, dlb, dsa, dsb, dle1, dle2, dle3, dea, deb, dz,
          note('r1', 150, 335, 'Servers scale capacity, not the door.', { w: 215, title: '1 · Pool' }),
          note('r2', 340, 350, 'The door itself must also be redundant.', { w: 225, title: '2 · Pair it' }),
        ),
        { lb: 'success', srva: 'success', srvb: 'success' },
      ),
      codeRef: { file: 'nginx-min.conf', highlightLines: [2, 11] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-cliff',
  title: 'One Server Breaks',
  blurb: 'Why one box fails sharply, and what a door in front of the pool really buys.',
  lessons: [cliffLesson, secondServerLesson],
};
