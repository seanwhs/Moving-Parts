/**
 * Practice data for "Load Balancing a Million Users": use cases, quiz,
 * incident drills, glossary, projects, current notes, one lab and one
 * in-browser exercise. Verified against the lesson content of this folder.
 */
import type { Lab } from '../../labs';
import type { Exercise } from '../../exercises';

export const uses: string[] = [
  'Launch team: keep a product-launch spike from flattening one app server',
  'Platform team: roll out deploys without dropping in-flight requests',
  'SRE on-call: explain why p95 doubled while average CPU looked fine',
  'API owners: keep one slow tenant from starving every other caller',
  'Checkout team: keep carts and logins alive across a deploy',
  'Infra planners: size the pool for the day the biggest box dies',
  'Game backend: pin players to servers despite session state in RAM',
  'Analytics service: keep 2s exports from delaying 20ms reads',
  'Compliance: prove a dead instance stops receiving traffic within seconds',
  'Cost owners: replace one over-provisioned box with a right-sized pool',
  'Mobile backend: survive carrier-NAT address sharing without hot spots',
  'Security: prove health probes do not trust user-supplied input',
  'Agencies: fail over between regions when a provider has a bad night',
];

export const quiz: string[] = [
  'Round robin distributes requests by…|A fixed rotation, one turn each|Fewest open connections|Current CPU load',
  'When is plain round robin a bad fit?|Requests differ a lot in duration|All servers are identical|Traffic is perfectly even',
  'What does least connections actually compare?|Open connections per server|Total requests served since boot|Disk queue depth',
  'A blind spot of least connections?|One connection can cost wildly different CPU|It needs a shared database|It cannot respect weights',
  'ip_hash pins a client so that…|The same IP maps to the same server|The same user gets the fastest server|Sessions replicate automatically',
  'The skew risk of IP hashing?|Many users behind one NAT map to one box|Hashes are expensive to compute|Servers change IP on each boot',
  'What marks a server down in nginx OSS?|Passive checks counting real failures|A nightly cron job|DNS TTL expiry',
  'Active health checks differ because they…|Probe on a schedule with or without traffic|Only run during deploys|Replace the need for monitoring',
  'Why mark a server "backup"?|It joins only when the pool runs dry|It receives double traffic|It skips health checks',
  'Automatically retrying a payment POST risks…|Double charges|Slower DNS resolution|Lost cookies',
  'Draining a server means…|Finish old requests, accept no new ones|Delete its session store|Shut it down immediately',
  'The cleanest fix for sessions in RAM is…|Move session state to a shared store|Bigger RAM on one box|Longer sticky cookies',
  'Why can a green health check coexist with a broken app?|The probe never touches the failing dependency|Probes run only at night|The balancer hides 500s',
  'As utilization approaches 100%, queueing delay…|Grows sharply and nonlinearly|Stays flat|Falls to zero',
  'A layer-4 balancer cannot…|Read HTTP paths, cookies or statuses|Forward TCP traffic|Hold connections open',
  'A retry storm makes an outage worse because…|Retries add load exactly when capacity is lowest|Retries raise TTLs|They exhaust health check budgets',
];

export const challenges: [string, string][] = [
  ['Checkout succeeds one minute and 401s the next, mostly after deploys', 'Sessions live in server RAM: move them to a shared store with TTLs, or drain servers one at a time'],
  ['One app server shows 20x the p95 of its identical twins', 'Confirm hardware or noisy-neighbor causes, then take it out of rotation and rebuild it — do not restart it straight back into the pool'],
  ['Every user behind the office VPN lands on the same server', 'NAT skew under IP hashing: switch the hash key to a per-user cookie with consistent hashing'],
  ['A server OOM-killed at 3am kept serving errors for 11 minutes', 'Checks are passive-only: add active probes against a real dependency path, not just an open port'],
  ['Failover works, but the surviving boxes fall over at 95% CPU', 'The pool is sized for N, not N-1: add headroom and a marked-backup node'],
  ['Deploys drop long-running SSE connections mid-stream', 'Drain with a connection grace period and keep long-lived streams on dedicated instances with slower rotation'],
];

export const glossary: [string, string][] = [
  ['Round robin', 'Rotation-based distribution: each server takes turns in a fixed order, regardless of load'],
  ['Least connections', 'Routing to the server with the fewest open connections right now'],
  ['Weighted balancing', 'Giving proportionally more turns to bigger servers via weight=N'],
  ['IP hash', 'Client-to-server affinity computed by hashing the client address'],
  ['Consistent hashing', 'Key-to-server mapping that moves only about 1/n of keys when the pool changes'],
  ['Sticky session', 'Cookie- or hash-based pinning of a user to one server'],
  ['Passive health check', 'Marking a server down after it fails real requests (max_fails in nginx OSS)'],
  ['Active health check', 'Scheduled probes that test readiness independent of user traffic'],
  ['Failover', 'Redirecting traffic away from failed servers to survivors or backups'],
  ['Draining', 'Stopping new work on a server while letting existing requests finish'],
  ['Session store', 'External shared storage (e.g. Redis) holding login state so any server can serve anyone'],
  ['Idempotency', 'The property that lets a retried request run twice without repeating its side effect'],
  ['Queueing delay', 'Extra latency from requests waiting while a server is saturated'],
];

export const project: string[] = [
  'Put a load balancer in front of two copies of your app',
  'Configure an upstream block on default round robin and load test with a concurrency sweep',
  'Kill one server mid-test and watch requests fail over to the survivor',
  'Switch to least_conn and compare p95 under mixed fast and slow endpoints',
  'Done when one server dies at peak load without a single user-visible 5xx in your test',
];

export const builder: string[] = [
  'Make the pool honest about broken apps: add an active health check that hits a real dependency (SELECT 1)',
  'Break the dependency and confirm the server leaves the pool within five seconds',
  'Add slow-start so a returning server ramps up instead of stampeding',
  'Wire retries for idempotent methods only, with an idempotency key on POSTs',
  'Done when breaking the dependency causes zero user-facing failures and full recovery inside a minute',
];

export const stretch: string[] = [
  'Survive the balancer itself dying: run two balancers sharing a floating IP (keepalived/VRRP)',
  'Kill the active balancer mid-load-test',
  'Measure the gap: how many requests fail before the floating IP moves',
  'Shrink the gap with shorter advertise intervals or BFD if your platform allows',
  'Done when losing either balancer costs less than one second of errors',
];

export const current: [string, string, string, string][] = [
  [
    'NGINX OSS checks passively; NGINX Plus checks actively',
    'The open-source upstream module judges servers by real-traffic failures (max_fails/fail_timeout); periodic active probes are an NGINX Plus feature, while HAProxy and cloud balancers probe actively out of the box. Know which mode you deployed before designing a health-check drill.',
    'NGINX: Active or Passive Health Checks',
    'https://www.f5.com/company/blog/nginx/active-or-passive-health-checks-which-is-right-for-you.html',
  ],
  [
    'HTTP/3 moves the balancer’s transport job to QUIC and UDP',
    'QUIC replaces the TCP handshake and folds in TLS 1.3, so layer-4 balancers must handle UDP flows and connection IDs that can migrate across addresses. NGINX ships an HTTP/3 listener; pool strategy barely changes, flow handling does.',
    'NGINX: QUIC and HTTP/3',
    'https://nginx.org/en/docs/quic.html',
  ],
  [
    'Managed balancers expose least-outstanding-requests',
    'AWS Application Load Balancer can route each request to the target with the fewest requests in flight — the same insight as least_conn, one level up. Read the algorithm list before assuming round robin is what your ALB is doing.',
    'AWS: Application Load Balancer — introduction',
    'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html',
  ],
];

export const labs: Lab[] = [
  {
    title: 'The queueing cliff',
    inputs: [['Utilization', 0.1, 0.99, 0.5, 0.01], ['Service time (ms)', 5, 200, 20, 5]],
    run: ([rho = 0.5, s = 20]) => {
      const wait = (rho * s) / (1 - rho);
      const p95 = s + 2 * wait;
      return {
        rows: [
          ['Avg queue wait', +wait.toFixed(0), 'ms'],
          ['p95 latency', +p95.toFixed(0), 'ms'],
          ['Spare capacity', +((1 - rho) * 100).toFixed(1), '%'],
        ],
        note: rho >= 0.9
          ? 'Past 90% utilization the average request waits about 10x its service time; at 95% it is 20x. The cliff hides in the last few points of capacity.'
          : 'Below 90% utilization, queueing is nearly free. Drag utilization toward 1.0 and watch p95 go vertical long before any counter hits 100%.',
      };
    },
  },
];

export const exercises: Exercise[] = [
  {
    task: 'Weighted round robin: given server names, per-server weights and request number i, return whose turn request i is (slot i of the schedule each weight expands into).',
    starter: 'function wrr(names, weights, i) {\n  // your code here\n}',
    solution: 'function wrr(names, weights, i) {\n  const total = weights.reduce((a, b) => a + b, 0);\n  let slot = i % total;\n  for (let k = 0; k < names.length; k++) {\n    slot -= weights[k];\n    if (slot < 0) return names[k];\n  }\n  return names[names.length - 1];\n}',
    tests: [
      ['wrr(["a","b"], [1,1], 0)', 'a'],
      ['wrr(["a","b"], [1,1], 2)', 'a'],
      ['wrr(["a","b"], [1,3], 2)', 'b'],
      ['wrr(["a","b","c"], [1,1,2], 5)', 'b'],
    ],
  },
];
