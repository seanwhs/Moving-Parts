/**
 * Chapter 4 — Session State. Why state in server memory quietly defeats
 * every balancing decision you made, and the two ways out: pin the user,
 * or move the state. Plus what the balancer can never see.
 */
import { badge, edge, node, note, scene, show, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const SESSION_TS = `// session.ts — the app no longer cares which server served you
import { createClient } from "redis";

const redis = createClient({ url: "redis://10.0.9.5:6379" });
await redis.connect();

export async function getSession(token: string) {
  const raw = await redis.get("sess:" + token);
  return raw ? JSON.parse(raw) : null;
}

export async function saveSession(token: string, data: unknown, ttlSec = 3600) {
  await redis.set("sess:" + token, JSON.stringify(data), { EX: ttlSec });
  // the TTL expires sessions even if the user never logs out
}

export async function destroySession(token: string) {
  await redis.del("sess:" + token);
  // one delete: every server sees the logout immediately
}
`;

const NGINX_STICKY = `# nginx: cookie affinity — the quick fix while state lives in RAM
upstream app {
    hash $cookie_lb consistent;   # the app sets lb=<its own id>
    server 10.0.0.11:8080;
    server 10.0.0.12:8080;
}

# server a responds with:  Set-Cookie: lb=a; Max-Age=3600
# server b responds with:  Set-Cookie: lb=b; Max-Age=3600
#
# it works — until you drain that server, or until the very
# first request arrives with no cookie to hash.
#
# two hidden costs:
#   - one hot server holds every session it ever issued
#   - a lost cookie is a lost session, mid-shopping-cart
#
# sessions in a shared store (see session.ts) remove
# the coupling entirely. prefer that design.
`;

const DEEPCHECK_SH = `#!/usr/bin/env bash
# deepcheck.sh — a health check that checks the dependencies too
set -euo pipefail

fail() { echo "UNHEALTHY: $1"; exit 1; }

# 1. is the app process up at all?
curl -fsS -m 2 http://localhost:8080/healthz >/dev/null || fail "app down"

# 2. can it reach the database it cannot live without?
pg_isready -h "$DB_HOST" -p 5432 -t 2 || fail "db unreachable"

# 3. can it do real work on the hot path?
code=$(curl -fsS -m 3 -o /dev/null -w '%{http_code}' http://localhost:8080/api/products/1) || fail "hot path failed"
[ "$code" = "200" ] || fail "hot path returned $code"

echo "HEALTHY"
`;

/* ── s-lb-8: Sticky sessions vs shared state ───────────────────────────── */

const su = node('user', 'u', 28, 110, 'user', { sublabel: 'logged in' });
const slb = node('diamond', 'lb', 165, 95, 'balancer', { w: 120, h: 88 });
const ssa = node('rect', 'sa', 380, 40, 'app a', { w: 150, h: 60 });
const ssb = node('rect', 'sb', 380, 180, 'app b', { w: 150, h: 60 });
const sram = node('db', 'ram', 600, 40, 'RAM', { w: 120, h: 60, sublabel: 'sessions of a' });
const sredis = node('db', 'redis', 590, 180, 'redis', { w: 140, h: 70, sublabel: 'shared store', hidden: true });
const scookie = node('pill', 'cookie', 165, 235, 'Set-Cookie: lb=a', { w: 170, h: 50, hidden: true });
const sera = edge('era', 'sa', 'ram', { label: 'local' });
const serra = edge('erra', 'sa', 'redis', { label: 'GET/SET', dashed: true, curve: -0.2, hidden: true });
const serrb = edge('errb', 'sb', 'redis', { label: 'GET/SET', dashed: true, hidden: true });
const sela = edge('ela', 'lb', 'sa', {});
const selb = edge('elb', 'lb', 'sb', {});

const stickyLesson: Lesson = {
  id: 's-lb-8',
  title: 'Sticky sessions vs shared state',
  minutes: 6,
  summary:
    'Session state in server memory pins users to boxes; sticky cookies formalize the pin, but moving the state to a shared, expiring store makes servers interchangeable and deploys boring.',
  code: [
    { file: 'session.ts', lang: 'ts', source: SESSION_TS },
    { file: 'nginx-sticky.conf', lang: 'bash', source: NGINX_STICKY },
  ],
  sources: [
    { title: 'NGINX: Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' },
    { title: 'AWS: Application Load Balancer — introduction', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Session store', cost: 'Logins lost' },
  steps: [
    {
      id: 'lb8-1',
      beat: 'technique',
      label: 'Sessions live in server RAM',
      description:
        'The login flow wrote a session object into app a’s process memory. It works perfectly — for every request that happens to reach this one box.',
      metrics: { context: 'RAM per box', cost: '0 logins lost' },
      scene: badge(
        badge(
          withStates(
            scene(
              su, slb, ssa, ssb, sram, sera, sela, selb,
              token('sess', 'sess u42', { at: 'sa' }, { state: 'success' }),
              note('n1', 60, 320, 'Login state lives inside this one process.', { w: 230, state: 'accent', title: 'Local' }),
            ),
            { sa: 'success', era: 'active' },
          ),
          'sa', 'sessions: 300',
        ),
        'sb', 'sessions: 0',
      ),
      codeRef: { file: 'session.ts', highlightLines: [1, 8] },
    },
    {
      id: 'lb8-2',
      beat: 'problem',
      label: 'Serve the user elsewhere and it breaks',
      description:
        'Round robin sends the next request to B, which has never seen this user: 401, cart gone, session treated as a first visit. The balancer broke a working app.',
      metrics: { context: 'RAM per box', cost: '50% of users' },
      scene: withStates(
        scene(
          su, slb, ssa, ssb, sram, sera, sela, selb,
          token('req', 'req', { on: 'elb', t: 0.6 }, { state: 'error' }),
          token('err', '401', { on: 'elb', t: 0.2 }, { state: 'error' }),
          note('n2', 330, 320, 'App B has never seen this user: logged out.', { w: 235, state: 'error', title: '401' }),
        ),
        { sb: 'error', elb: 'error', u: 'error' },
      ),
      codeRef: { file: 'session.ts', highlightLines: [8, 9] },
    },
    {
      id: 'lb8-3',
      beat: 'technique',
      label: 'Fix one: pin the user',
      description:
        'Sticky sessions: the app names its box in a cookie, and the balancer routes on that cookie. Every request from this user now lands on A, and the session is always found.',
      metrics: { context: 'sticky cookie', cost: '0 logins lost' },
      scene: show(
        badge(
          withStates(
            scene(
              su, slb, ssa, ssb, sram, scookie, sera, sela, selb,
              token('c', 'cookie lb=a', { on: 'ela', t: 0.5 }, { state: 'accent' }),
              note('n3', 330, 320, 'A cookie names the server; the balancer obeys.', { w: 230, state: 'accent', title: 'Sticky' }),
            ),
            { sa: 'success', ela: 'active', cookie: 'accent' },
          ),
          'sa', 'sessions: 301',
        ),
        'cookie',
      ),
      codeRef: { file: 'nginx-sticky.conf', highlightLines: [3, 8] },
    },
    {
      id: 'lb8-4',
      beat: 'case',
      label: 'Sticky couples users to boxes',
      description:
        'A restarts for a deploy and every user pinned to it is logged out at once. Stickiness also makes capacity lumpy: the oldest box always owns the oldest users.',
      metrics: { context: 'sticky cookie', cost: '40% of logins' },
      scene: badge(
        withStates(
          scene(
            su, slb, ssa, ssb, sram, scookie, sera, sela, selb,
            token('err2', '401', { on: 'ela', t: 0.4 }, { state: 'error' }),
            note('n4', 330, 320, 'Restart A and every pinned user logs out together.', { w: 235, state: 'error', title: 'Deploy' }),
          ),
          { sa: 'error', ela: 'error' },
        ),
        'sa', 'restarting',
      ),
      codeRef: { file: 'nginx-sticky.conf', highlightLines: [11, 15, 16] },
    },
    {
      id: 'lb8-5',
      beat: 'technique',
      label: 'Fix two: share the state',
      description:
        'Move sessions out of process memory into a store every server can reach. The servers stop owning users; they become interchangeable readers of one truth.',
      metrics: { context: 'shared store', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                su, slb, ssa, ssb, sram, sredis, sera, serra, serrb, sela, selb,
                note('n5', 60, 320, 'Sessions move to a store both servers can read.', { w: 230, state: 'accent', title: 'Shared' }),
              ),
              { redis: 'accent', serra: 'active', serrb: 'active', ram: 'dim' },
            ),
            'redis',
          ),
          'erra',
        ),
        'errb',
      ),
      codeRef: { file: 'session.ts', highlightLines: [4, 5] },
    },
    {
      id: 'lb8-6',
      beat: 'technique',
      label: 'Any box can serve anyone',
      description:
        'A request lands on B, B reads the session from the store, and serves the user exactly as A would. Round robin stopped mattering the moment state stopped being local.',
      metrics: { context: 'shared store', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                su, slb, ssa, ssb, sram, sredis, serra, serrb, sela, selb,
                token('get', 'sess u42', { on: 'errb', t: 0.5 }, { state: 'accent' }),
                token('ok', '200', { on: 'elb', t: 0.4 }, { state: 'success' }),
                note('n6', 330, 320, 'Read the session from the store; serve from anywhere.', { w: 235, state: 'success', title: 'Interchangeable' }),
              ),
              { sb: 'success', elb: 'active', serrb: 'active' },
            ),
            'redis',
          ),
          'erra',
        ),
        'errb',
      ),
      codeRef: { file: 'session.ts', highlightLines: [7, 8, 9] },
    },
    {
      id: 'lb8-7',
      beat: 'technique',
      label: 'Deploys without goodbyes',
      description:
        'Drain A before restarting: stop giving it new connections, let in-flight ones finish, then bounce it. Nobody is logged out; nobody notices a deploy happened.',
      metrics: { context: 'shared store', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            badge(
              withStates(
                scene(
                  su, slb, ssa, ssb, sram, sredis, serra, serrb, sela, selb,
                  note('n7', 60, 320, 'Stop new connections, finish old ones, restart: nobody logs out.', { w: 235, state: 'accent', title: 'Drain' }),
                ),
                { sa: 'dim', sela: 'dim', serra: 'dim' },
              ),
              'sa', 'draining',
            ),
            'redis',
          ),
          'erra',
        ),
        'errb',
      ),
      codeRef: { file: 'session.ts', highlightLines: [12, 14] },
    },
    {
      id: 'lb8-8',
      beat: 'case',
      label: 'The store joins the critical path',
      description:
        'Every session now costs one extra network hop, and when the store itself dies, every server loses every user at once. The shared store must be redundant too.',
      metrics: { context: 'store down', cost: '100% of logins' },
      scene: show(
        show(
          show(
            badge(
              withStates(
                scene(
                  su, slb, ssa, ssb, sram, sredis, serra, serrb, sela, selb,
                  token('down', 'down', { at: 'redis' }, { state: 'error' }),
                  note('n8', 330, 320, 'Every request pays the store hop; the store needs HA too.', { w: 235, state: 'error', title: 'New SPOF' }),
                ),
                { redis: 'error', serra: 'error', serrb: 'error', u: 'error' },
              ),
              'redis', 'down',
            ),
            'erra',
          ),
          'errb',
        ),
        'redis',
      ),
      codeRef: { file: 'session.ts', highlightLines: [4] },
    },
    {
      id: 'lb8-9',
      beat: 'case',
      label: 'Statelessness is a spectrum',
      description:
        'A signed JWT cookie pushes state onto the client: no store, no lookup, instant scale — but revoking a stolen token becomes a problem you did not have before.',
      metrics: { context: 'jwt', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                su, slb, ssa, ssb, sram, sredis, sera, serra, serrb, sela, selb,
                note('n9', 330, 320, 'Signed JWT cookie: state on the client; revocation gets harder.', { w: 240, state: 'accent', title: 'Spectrum' }),
              ),
              { redis: 'dim', ram: 'dim', serra: 'dim', serrb: 'dim' },
            ),
            'redis',
          ),
          'erra',
        ),
        'errb',
      ),
      codeRef: { file: 'nginx-sticky.conf', highlightLines: [8, 9] },
    },
    {
      id: 'lb8-10',
      beat: 'insight',
      label: 'Move the state, not the user',
      description:
        'Both fixes make round robin survivable, but they cost different things: stickiness pins users and complicates deploys; a shared store pins data and complicates the store. The second scales.',
      metrics: { context: 'shared store', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            withStates(
              scene(
                su, slb, ssa, ssb, sram, sredis, serra, serrb, sela, selb,
                note('n10', 60, 320, 'Shared state makes servers interchangeable; stickiness is a patch.', { w: 235, state: 'accent', title: 'The design' }),
              ),
              { redis: 'accent', serra: 'active', serrb: 'active', sa: 'success', sb: 'success' },
            ),
            'redis',
          ),
          'erra',
        ),
        'errb',
      ),
      codeRef: { file: 'session.ts', highlightLines: [1, 7] },
    },
    {
      id: 'lb8-11',
      beat: 'technique',
      label: 'Expiry keeps the store honest',
      description:
        'Set a TTL on every session: users who never log out still expire, the store cannot grow forever, and stolen cookies die of old age.',
      metrics: { context: 'TTL 3600s', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            badge(
              withStates(
                scene(
                  su, slb, ssa, ssb, sram, sredis, serra, serrb, sela, selb,
                  note('n11', 330, 320, 'Sessions expire on their own; the store does not grow forever.', { w: 235, state: 'accent', title: 'TTL' }),
                ),
                { redis: 'success', serra: 'success', serrb: 'success' },
              ),
              'redis', 'TTL 3600s',
            ),
            'erra',
          ),
          'errb',
        ),
        'redis',
      ),
      codeRef: { file: 'session.ts', highlightLines: [12, 13, 14] },
    },
    {
      id: 'lb8-12',
      beat: 'recap',
      label: 'State, stores, drains',
      description:
        'RAM sessions break the pool; a shared store restores it. Drain servers on deploy, expire sessions on a clock, and treat the store as the critical path it has become.',
      metrics: { context: 'shared store', cost: '0 logins lost' },
      scene: show(
        show(
          show(
            badge(
              withStates(
                scene(
                  su, slb, ssa, ssb, sram, sredis, serra, serrb, sela, selb,
                  note('r1', 60, 310, 'RAM sessions break the pool; shared state restores it.', { w: 235, title: '1 · Stores' }),
                ),
                { redis: 'success', sa: 'success', sb: 'success', serra: 'success', serrb: 'success' },
              ),
              'redis', 'TTL 3600s',
            ),
            'erra',
          ),
          'errb',
        ),
        'redis',
      ),
      codeRef: { file: 'session.ts', highlightLines: [12, 17] },
    },
  ],
};

/* ── s-lb-9: The load balancer's blind spots ───────────────────────────── */

const bu = node('user', 'u', 28, 185, 'users');
const blb = node('diamond', 'lb', 160, 160, 'balancer', { w: 130, h: 96 });
const bsa = node('rect', 'sa', 380, 60, 'app a', { w: 150, h: 62 });
const bsb = node('rect', 'sb', 380, 240, 'app b', { w: 150, h: 62 });
const bdb = node('db', 'db', 620, 150, 'orders db', { w: 130, h: 70 });
const beda = edge('eda', 'sa', 'db', { label: 'SELECT' });
const bedb = edge('edb', 'sb', 'db', { label: 'SELECT' });
const bela = edge('ela', 'lb', 'sa', {});
const belb = edge('elb', 'lb', 'sb', {});
const bprobe = node('pill', 'probe', 160, 300, 'GET /healthz', { w: 150, h: 50, hidden: true });
const beprobe = edge('eprobe', 'lb', 'sa', { dashed: true, curve: 0.35, label: 'probe', hidden: true });

const blindSpotsLesson: Lesson = {
  id: 's-lb-9',
  title: "The load balancer's blind spots",
  minutes: 5,
  summary:
    'A balancer sees ports and statuses, not product: green checks and a full pool can coexist with broken checkout, so deep checks and end-to-end app metrics must cover what it cannot.',
  code: [{ file: 'deepcheck.sh', lang: 'bash', source: DEEPCHECK_SH }],
  sources: [
    { title: 'AWS: Application Load Balancer — introduction', url: 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html' },
    { title: 'NGINX: Using nginx as HTTP load balancer', url: 'https://nginx.org/en/docs/http/load_balancing.html' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Signal', cost: 'False 200s' },
  steps: [
    {
      id: 'lb9-1',
      beat: 'problem',
      label: 'Everything is green',
      description:
        'Both servers pass their checks, the pool is full, CPU is boring — and the support queue is filling with failed checkouts. Two green dashboards, one broken product.',
      metrics: { context: 'pool 2/2', cost: '0 false 200s' },
      scene: badge(
        badge(
          badge(
            withStates(
              scene(bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb),
              { lb: 'success', sa: 'success', sb: 'success', db: 'success' },
            ),
            'lb', 'pool: 2/2',
          ),
          'sa', '200',
        ),
        'sb', '200',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [2, 7, 8] },
    },
    {
      id: 'lb9-2',
      beat: 'problem',
      label: 'The probe proves only that the process lives',
      description:
        'The health path touches nothing but the process itself. It returns 200 from an app that cannot reach its database — the check answers a question nobody asked.',
      metrics: { context: 'pool 2/2', cost: 'false 200s' },
      scene: show(
        show(
          badge(
            withStates(
              scene(bu, blb, bsa, bsb, bdb, bprobe, beda, bedb, bela, belb, beprobe),
              { probe: 'accent', eprobe: 'accent', eda: 'error' },
            ),
            'sa', '200',
          ),
          'probe',
        ),
        'eprobe',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [7, 8] },
    },
    {
      id: 'lb9-3',
      beat: 'technique',
      label: 'Trace the real path',
      description:
        'Checkout flows user → balancer → app → orders db. The failing hop is the last one — the one no probe ever followed.',
      metrics: { context: 'pool 2/2', cost: 'false 200s' },
      scene: badge(
        withStates(
          scene(
            bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb,
            token('fail', 'connection refused', { on: 'edb', t: 0.5 }, { state: 'error' }),
            note('n3', 330, 360, 'Checkout calls the orders db; the health path does not.', { w: 235, state: 'accent', title: 'Real path' }),
          ),
          { db: 'error', eda: 'error', edb: 'error' },
        ),
        'db', 'down',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [10, 11] },
    },
    {
      id: 'lb9-4',
      beat: 'technique',
      label: 'The pool keeps routing',
      description:
        'From the balancer’s seat nothing changed: ports open, 200s flowing. It forwards into the wall with perfect confidence, request after request.',
      metrics: { context: 'pool 2/2', cost: 'all 5xx at app' },
      scene: badge(
        withStates(
          scene(
            bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb,
            token('route', 'broken checkout', { on: 'elb', t: 0.6 }, { state: 'error' }),
            note('n4', 60, 360, 'Pool up, app broken: the balancer forwards into the wall.', { w: 235, state: 'error', title: 'Blind' }),
          ),
          { sb: 'error', elb: 'error', u: 'error' },
        ),
        'lb', 'pool: 2/2',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [13, 14] },
    },
    {
      id: 'lb9-5',
      beat: 'technique',
      label: 'Make the check honest',
      description:
        'A ready check that runs SELECT 1 against the orders db fails exactly when checkout fails. Heavier per probe — and the first check that has ever told the truth.',
      metrics: { context: 'deep probe', cost: '0 false 200s' },
      scene: badge(
        show(
          show(
            badge(
              withStates(
                scene(bu, blb, bsa, bsb, bdb, bprobe, beda, bedb, bela, belb, beprobe),
                { probe: 'accent', eprobe: 'success', eda: 'success', db: 'success' },
              ),
              'sa', '200 real',
            ),
            'probe',
          ),
          'eprobe',
        ),
        'db', 'up',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [13, 15] },
    },
    {
      id: 'lb9-6',
      beat: 'technique',
      label: 'Ready vs live',
      description:
        'Readiness and liveness are different questions: failing readiness removes the server from the pool; failing liveness restarts the process. Confuse them and you get restart loops.',
      metrics: { context: 'deep probe', cost: '0 false 200s' },
      scene: show(
        show(
          withStates(
            scene(bu, blb, bsa, bsb, bdb, bprobe, beda, bedb, bela, belb, beprobe),
            { probe: 'accent' },
          ),
          'probe',
        ),
        'eprobe',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [7] },
    },
    {
      id: 'lb9-7',
      beat: 'case',
      label: 'Retry into the same wall',
      description:
        'A shallow check plus aggressive retries sends the same request through the broken path three times: the failure is amplified, not contained.',
      metrics: { context: 'shallow+retry', cost: '3x amplification' },
      scene: badge(
        withStates(
          scene(
            bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb,
            token('e1', 'ERR', { on: 'ela', t: 0.5 }, { state: 'error' }),
            token('e2', 'ERR', { on: 'elb', t: 0.5 }, { state: 'error' }),
            note('n7', 60, 360, 'A shallow check plus retries amplifies the failure.', { w: 235, state: 'error', title: 'Amplified' }),
          ),
          { lb: 'error', ela: 'error', elb: 'error', db: 'error' },
        ),
        'lb', 'retries: 3',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [5] },
    },
    {
      id: 'lb9-8',
      beat: 'technique',
      label: 'Layer 4 sees bytes, not paths',
      description:
        'A TCP pass-through balancer cannot read the URL, cookie, or status code at all: it forwards bytes. Every idea in this course gets shallower one layer down.',
      metrics: { context: 'L4 vs L7', cost: 'false 200s' },
      scene: withStates(
        scene(bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb),
        { lb: 'dim', bsa: 'dim', bsb: 'dim', bdb: 'dim' },
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [7, 8] },
    },
    {
      id: 'lb9-9',
      beat: 'insight',
      label: 'Ports, not product',
      description:
        'The balancer measures plumbing; users experience the product. Pair pool signals — 5xx rate, pool size, drain state — with rate, errors and duration from the app itself.',
      metrics: { context: 'pool + RED', cost: '0 false 200s' },
      scene: withStates(
        scene(
          bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb,
          note('n9', 330, 360, 'Pair pool signals with RED metrics from the app.', { w: 235, state: 'accent', title: 'Observability' }),
        ),
        { lb: 'accent', sa: 'accent', sb: 'accent', db: 'accent' },
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [2, 10, 13] },
    },
    {
      id: 'lb9-10',
      beat: 'case',
      label: 'Healthy pool, unhappy users',
      description:
        'Pool 2/2, checks green, error rate flat — and conversion down 12%, because users experienced a path no dashboard measured. Monitor what they feel, end to end.',
      metrics: { context: 'pool 2/2', cost: 'conv -12%' },
      scene: badge(
        badge(
          withStates(
            scene(bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb),
            { lb: 'success', sa: 'success', sb: 'success', u: 'error' },
          ),
          'lb', 'pool: 2/2',
        ),
        'sa', '200',
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [17] },
    },
    {
      id: 'lb9-11',
      beat: 'recap',
      label: 'Cover the blind spots',
      description:
        'The balancer measures plumbing. Deep dependency checks, honest readiness, and app-side RED metrics cover the rest — the pool is one signal among many, never the whole story.',
      metrics: { context: 'pool + RED', cost: '0 false 200s' },
      scene: withStates(
        scene(
          bu, blb, bsa, bsb, bdb, beda, bedb, bela, belb,
          note('r1', 60, 330, 'The balancer measures plumbing.', { w: 200, title: '1 · Limits' }),
          note('r2', 330, 350, 'Deep checks plus app SLOs cover the rest.', { w: 225, title: '2 · Cover' }),
        ),
        { lb: 'success', sa: 'success', sb: 'success', db: 'success' },
      ),
      codeRef: { file: 'deepcheck.sh', highlightLines: [8, 11, 15] },
    },
  ],
};

export const ch4: Chapter = {
  id: 'ch-session',
  title: 'Session State',
  blurb: 'State in server memory quietly defeats balancing — pin users or move the state, and know what the balancer cannot see.',
  lessons: [stickyLesson, blindSpotsLesson],
};
