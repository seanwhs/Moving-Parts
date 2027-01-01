/**
 * Chapter 3 — The Server. The stabilizing layer in front of the app farm,
 * and the exact anatomy of what comes back.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const SERVER_TS = `// app.ts — the boring origin behind the reverse proxy
import { createServer } from "node:http";

const server = createServer((req, res) => {
  // the proxy already did TLS, auth and rate limiting
  const client = req.headers["x-forwarded-for"] ?? "unknown";

  if (req.url === "/healthz") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ status: "ok", client }));
    return;
  }

  res.writeHead(200, { "content-type": "text/plain" });
  res.end(\`hello from \${process.pid}, forwarded for \${client}\`);
});

server.listen(3000);
// the proxy load-balances across N of these; none has a public IP
`;

const PROXY_SH = `#!/usr/bin/env bash
# same origin, with and without the proxy in the path

# through the proxy (what users hit):
curl -sS -D - https://api.example.com/whoami -o /dev/null | grep -i "via\\|server"
# server: edge-proxy
# via: 1.1 edge-proxy

# what the app itself receives:
curl -sS http://app1.internal:3000/whoami -H "X-Forwarded-For: 203.0.113.7"
# hello from 4207, forwarded for 203.0.113.7

# trust is a policy: only trust X-Forwarded-For from the
# proxy's own IPs. a client that reaches the app directly
# can write any header it wants.
`;

const RESPONSE_SH = `#!/usr/bin/env bash
# a response is status + headers + body; read all three

curl -sS -i https://blog.example.com/api/posts/42 | head -12
# HTTP/2 200                  <- status: it worked
# content-type: application/json; charset=utf-8
# content-length: 1284        <- body size in bytes
# cache-control: max-age=60   <- how copies may be stored
# etag: "7c1d4e"
#
# {"id":42,"title":"one request, three parts","tags":["http"]}

# error responses carry the contract too:
curl -sS -i https://blog.example.com/api/posts/999 | head -4
# HTTP/2 404                  <- client-side problem: no such post
# 429/503 answers carry retry-after: wait N seconds, then retry

# a 200 with an error INSIDE the body is a lying API:
# check status AND the parsed body before celebrating
`;

/* ── s-ht-6: Reverse proxies ────────────────────────────────────────────── */

const prUser = node('user', 'user', 28, 200, 'browser', { sublabel: 'https://api.example.com' });
const prProxy = node('pill', 'proxy', 250, 195, 'reverse proxy', { w: 160, h: 52, sublabel: 'TLS · routing · limits' });
const prApp1 = node('rect', 'app1', 480, 80, 'app 1', { sublabel: ':3000' });
const prApp2 = node('rect', 'app2', 480, 190, 'app 2', { sublabel: ':3000' });
const prFarm = zone('z-farm', 440, 40, 290, 240, 'APP FARM · private network');
const prEUB = edge('e-ub', 'user', 'proxy', { label: 'HTTPS :443' });
const prEPA = edge('e-pa', 'proxy', 'app1', { label: 'HTTP :3000' });
const prEPB = edge('e-pb', 'proxy', 'app2', { label: 'HTTP :3000' });
const prEHealth = edge('e-health', 'proxy', 'app2', { label: 'health check', dashed: true, curve: 0.45 });
const prStatic = node('db', 'static', 250, 70, 'static cache', { w: 130, sublabel: '/assets/*' });

const proxyLesson: Lesson = {
  id: 's-ht-6',
  title: 'Reverse proxies',
  minutes: 6,
  summary:
    'A reverse proxy is one public door in front of the app farm: it terminates TLS, routes paths, balances load, buffers slow clients and evicts dead servers — so the apps themselves can stay simple and stateless.',
  code: [
    { file: 'app.ts', lang: 'ts', source: SERVER_TS },
    { file: 'proxy.sh', lang: 'bash', source: PROXY_SH },
  ],
  sources: [
    { title: 'MDN Web Docs — An overview of HTTP (proxies and gateways)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
    { title: 'RFC 9112: HTTP/1.1 (message framing through intermediaries)', url: 'https://www.rfc-editor.org/rfc/rfc9112' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Proxy role', cost: 'App hits' },
  steps: [
    {
      id: 'hp-1',
      beat: 'problem',
      label: 'Everyone needs a front door',
      description:
        'There are N app servers and one public name. Somebody has to terminate TLS, spread the traffic, and keep working when one app crashes.',
      metrics: { context: 'exposed', cost: 'N public IPs' },
      scene: withStates(
        scene(prUser, prApp1, prApp2, prFarm, note('n0', 150, 320, 'Without a front door: N certificates, N public addresses, N things that can fail loudly.', { w: 225, state: 'error', title: 'Raw exposure' })),
        { user: 'accent', 'app1': 'accent', 'app2': 'accent', 'z-farm': 'accent' },
      ),
      codeRef: { file: 'app.ts', highlightLines: [1, 18, 19] },
    },
    {
      id: 'hp-2',
      beat: 'technique',
      label: 'One public endpoint',
      description:
        'The reverse proxy takes the public IP and the domain. Users talk to it; apps never face the internet.',
      metrics: { context: 'one door', cost: 'N app hits' },
      scene: withStates(
        scene(prUser, prProxy, prApp1, prApp2, prFarm, prEUB, token('t-tls', 'HTTPS', { on: 'e-ub', t: 0.5 }, { state: 'accent' })),
        { proxy: 'accent', 'e-ub': 'active' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [4, 5, 6, 7] },
    },
    {
      id: 'hp-3',
      beat: 'technique',
      label: 'TLS terminates here',
      description:
        'Certificates live on the proxy and renew in one place. Inside the private network, the proxy talks plain HTTP to the apps.',
      metrics: { context: 'tls edge', cost: 'N app hits' },
      scene: withStates(
        scene(prUser, prApp1, prApp2, prFarm, prEUB, prEPA, badge(prProxy, 'proxy', 'cert here'), token('t-tls', 'HTTPS', { at: 'proxy' }, { state: 'success' }), token('t-http', 'HTTP', { on: 'e-pa', t: 0.5 }, { state: 'accent' })),
        { proxy: 'success', 'e-pa': 'active' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [8, 9, 10, 11] },
    },
    {
      id: 'hp-4',
      beat: 'technique',
      label: 'Routing by path',
      description:
        '/api goes to the app farm; /static is answered from the edge cache without touching an app at all.',
      metrics: { context: 'routing', cost: 'fewer app hits' },
      scene: withStates(
        scene(prUser, prProxy, prApp1, prApp2, prFarm, prStatic, prEUB, prEPA, token('t-route', '/api', { on: 'e-pa', t: 0.5 }, { state: 'accent' }), token('t-asset', '/assets', { at: 'static' }, { state: 'success' })),
        { static: 'accent', 'e-pa': 'active', proxy: 'active' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [4, 5, 6] },
    },
    {
      id: 'hp-5',
      beat: 'technique',
      label: 'Balancing across the farm',
      description:
        'Round robin spreads requests evenly. The apps are identical, so any of them can serve any request.',
      metrics: { context: 'balancing', cost: 'even load' },
      scene: withStates(
        scene(prUser, prProxy, prFarm, prEUB, prEPA, prEPB, badge(prApp1, 'app1', '3 hits'), badge(prApp2, 'app2', '3 hits'), token('t-bal', 'req', { on: 'e-pa', t: 0.5 }, { state: 'accent' })),
        { 'e-pa': 'active', 'e-pb': 'active', proxy: 'active' },
      ),
      codeRef: { file: 'app.ts', highlightLines: [18, 19] },
    },
    {
      id: 'hp-6',
      beat: 'technique',
      label: 'Buffering slow clients',
      description:
        'A client on 2G dribbles bytes for a minute. The proxy parks that connection and keeps app workers free for requests they can finish fast.',
      metrics: { context: 'buffering', cost: 'protected' },
      scene: withStates(
        scene(prUser, prProxy, prApp1, prApp2, prFarm, prEUB, prEPA, prEPB, note('n1', 130, 320, 'Slow-client pain is absorbed at the edge; apps see fast LAN-speed callers.', { w: 220, state: 'accent', title: 'Why buffering' })),
        { proxy: 'accent', user: 'dim' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [4, 5, 6] },
    },
    {
      id: 'hp-7',
      beat: 'technique',
      label: 'Health checks + failover',
      description:
        'The proxy polls /healthz. App 2 stops answering, so its share of traffic moves to app 1 with nobody noticing except a dashboard.',
      metrics: { context: 'failover', cost: '1 app down' },
      scene: withStates(
        scene(prUser, prProxy, prFarm, prEUB, prEPA, prEPB, prEHealth, badge(prApp1, 'app1', 'all hits'), badge(prApp2, 'app2', 'DOWN'), token('t-hc', '/healthz', { on: 'e-health', t: 0.5 }, { state: 'error' })),
        { 'app2': 'error', 'e-health': 'error', 'e-pa': 'success', proxy: 'active' },
      ),
      codeRef: { file: 'app.ts', highlightLines: [8, 9, 10, 11, 12] },
    },
    {
      id: 'hp-8',
      beat: 'insight',
      label: 'One stabilization layer',
      description:
        'TLS, routing, limits, forwarding headers, retries and compression all live in one place. The apps stay boring, stateless, and easy to replace.',
      metrics: { context: 'layer', cost: 'protected' },
      scene: withStates(
        scene(prUser, prProxy, prApp1, prApp2, prFarm, prEUB, note('n2', 130, 320, 'Everything annoying about HTTP gets solved once, here — not N times in the apps.', { w: 220, state: 'accent', title: 'The point' })),
        { proxy: 'accent', 'z-farm': 'success' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [13, 14, 15] },
    },
    {
      id: 'hp-9',
      beat: 'case',
      label: 'The door becomes the bottleneck',
      description:
        'Now every connection, every memory buffer, every open file handle is the proxy\'s problem. One proxy is also one thing that can fail — run two behind a floating IP and watch queue depth.',
      metrics: { context: 'ceiling', cost: 'conn cap' },
      scene: withStates(
        scene(prUser, prApp1, prApp2, prFarm, prEUB, badge(prProxy, 'proxy', 'conn cap'), note('n3', 130, 320, 'The fix layer becomes the limit layer. Scale it like an app, monitor it like one.', { w: 220, state: 'error', title: 'New ceiling' })),
        { proxy: 'error' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [4, 5, 6] },
    },
    {
      id: 'hp-10',
      beat: 'case',
      label: 'Spoofable headers',
      description:
        'X-Forwarded-For is whatever the previous hop wrote. Trusting it blindly lets any direct-to-app client invent an IP — rate-limit bypass starts exactly there.',
      metrics: { context: 'spoofing', cost: 'trust broken' },
      scene: withStates(
        scene(prUser, prProxy, prApp1, prApp2, prFarm, prEUB, prEPA, token('t-xff', 'X-Forwarded-For: 1.2.3.4', { on: 'e-pa', t: 0.5 }, { state: 'error' }), note('n4', 130, 320, 'Only trust forwarded headers from your own proxy IPs. That is a config line, and it matters.', { w: 220, state: 'error', title: 'Lies inbound' })),
        { 'e-pa': 'error', 'app1': 'error' },
      ),
      codeRef: { file: 'proxy.sh', highlightLines: [13, 14, 15] },
    },
    {
      id: 'hp-11',
      beat: 'recap',
      label: 'The door in one picture',
      description:
        'Public traffic hits one proxy: TLS ends, paths route, load spreads, dead servers drain. Apps stay private and replaceable.',
      metrics: { context: 'layered', cost: 'protected' },
      scene: withStates(
        scene(
          prUser,
          prProxy,
          prApp1,
          prApp2,
          prFarm,
          prStatic,
          prEUB,
          prEPA,
          prEPB,
          note('r1', 60, 320, 'TLS + routing + balancing, once.', { w: 205, title: '1 · The edge' }),
          note('r2', 280, 335, 'Health checks evict the dead.', { w: 200, title: '2 · Failover' }),
          note('r3', 500, 320, 'Apps stay boring and stateless.', { w: 205, title: '3 · The farm' }),
        ),
        { proxy: 'success', 'z-farm': 'success', static: 'success' },
      ),
      codeRef: { file: 'app.ts', highlightLines: [1, 18, 19] },
    },
  ],
};

/* ── s-ht-7: The response ───────────────────────────────────────────────── */

const rsOrigin = node('rect', 'origin', 30, 190, 'origin', { sublabel: 'just finished work' });
const rsBrowser = node('user', 'browser', 620, 190, 'browser', { sublabel: 'reads the response' });
const rsEResp = edge('e-resp', 'origin', 'browser', { label: 'response bytes' });
const rsStatus = node('pill', 'status', 430, 60, '200 OK', { w: 110, sublabel: 'status line' });
const rsHeaders = node('list', 'headers', 420, 150, 'headers', { w: 130, sublabel: 'content-type · cache-control' });
const rsBody = node('doc', 'body', 430, 250, 'body', { sublabel: 'the bytes' });

const responseLesson: Lesson = {
  id: 's-ht-7',
  title: 'The response',
  minutes: 5,
  summary:
    'Every response is three parts: a status line that is the verdict, headers that carry the contract, and a body that is the typed payload — and a 200 with an error inside breaks all of it.',
  code: [{ file: 'response.sh', lang: 'bash', source: RESPONSE_SH }],
  sources: [
    { title: 'RFC 9112: HTTP/1.1 (message format and responses)', url: 'https://www.rfc-editor.org/rfc/rfc9112' },
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Response part', cost: 'Status' },
  steps: [
    {
      id: 'hr-1',
      beat: 'problem',
      label: 'What exactly comes back?',
      description:
        'The request did its job. What returns is not just content: it is a verdict, a set of rules, and then — finally — the bytes.',
      metrics: { context: 'in flight', cost: 'pending' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, note('n0', 200, 320, 'One response, three parts: status line, headers, body. All three carry meaning.', { w: 225, state: 'accent', title: 'Read all three' })),
        { origin: 'accent', browser: 'accent', 'e-resp': 'active' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [2, 4] },
    },
    {
      id: 'hr-2',
      beat: 'technique',
      label: 'The status line',
      description:
        'One line, one verdict: 1x information, 2x success, 3x go elsewhere, 4x you messed up, 5x I messed up.',
      metrics: { context: 'status', cost: '200' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, badge(rsStatus, 'status', '200'), token('t-status', '200', { at: 'status' }, { state: 'success' })),
        { status: 'success', 'e-resp': 'accent' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [4, 5] },
    },
    {
      id: 'hr-3',
      beat: 'technique',
      label: 'Headers: the contract',
      description:
        'Headers carry everything that is not payload: how to parse the body, how long to cache it, which cookies to keep.',
      metrics: { context: 'headers', cost: '200' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsStatus, rsHeaders, token('t-heads', 'headers', { at: 'headers' }, { state: 'accent' })),
        { headers: 'accent', status: 'success' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [6, 7, 8, 9] },
    },
    {
      id: 'hr-4',
      beat: 'technique',
      label: 'Body: typed payload',
      description:
        'The body is just bytes until content-type says otherwise. JSON parsed as text is a bug report waiting to happen.',
      metrics: { context: 'body', cost: '200' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsStatus, rsHeaders, rsBody, token('t-body', '1284 bytes', { on: 'e-resp', t: 0.7 }, { state: 'success' })),
        { body: 'accent', headers: 'success', status: 'success' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [6, 10, 11] },
    },
    {
      id: 'hr-5',
      beat: 'technique',
      label: 'Redirects: 301 + Location',
      description:
        'A 3xx answer carries a Location header and no useful body; the browser repeats the whole request at the new URL. curl needs -L to follow.',
      metrics: { context: 'redirect', cost: '301 + 1 RTT' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsHeaders, rsBody, badge(rsStatus, 'status', '301'), token('t-301', '301', { at: 'status' }, { state: 'accent' })),
        { status: 'accent', body: 'dim' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [13, 14, 15] },
    },
    {
      id: 'hr-6',
      beat: 'technique',
      label: '4xx vs 5xx, and retries',
      description:
        '404 will not fix itself no matter how often you retry. 429 and 503 carry Retry-After and deserve a real backoff; retrying 5xx blindly is how you DDoS your own backend.',
      metrics: { context: 'errors', cost: '404 / 503' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsHeaders, rsBody, badge(rsStatus, 'status', '503'), token('t-503', '503', { at: 'status' }, { state: 'error' })),
        { status: 'error', browser: 'error' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [16, 17] },
    },
    {
      id: 'hr-7',
      beat: 'technique',
      label: 'Chunked: length unknown',
      description:
        'When the server cannot know the size up front, content-length is absent and the body streams in chunks, ending with a zero-size one.',
      metrics: { context: 'streaming', cost: '200 (chunked)' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsStatus, rsHeaders, rsBody, token('t-chunk', 'chunk 2', { on: 'e-resp', t: 0.55 }, { state: 'active' }), note('n1', 200, 320, 'No content-length means the body can start before the server knows how it ends.', { w: 220, state: 'accent', title: 'Streaming' })),
        { 'e-resp': 'active', body: 'accent' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [2, 4, 7] },
    },
    {
      id: 'hr-8',
      beat: 'insight',
      label: 'Status + headers are the API',
      description:
        'Machines read the status and headers; humans read the body. Designing an endpoint means designing all three, deliberately.',
      metrics: { context: 'contract', cost: '200' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsStatus, rsHeaders, rsBody, note('n2', 200, 320, 'The body is the payload. The contract lives above it.', { w: 220, state: 'accent', title: 'Layers' })),
        { status: 'accent', headers: 'accent', body: 'accent' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [4, 6, 7, 8, 9] },
    },
    {
      id: 'hr-9',
      beat: 'case',
      label: '200 with an error inside',
      description:
        'The endpoint answers 200 and puts {"error": "..."} in the body. Every cache, monitor and retry policy now believes nothing went wrong. Errors deserve error statuses.',
      metrics: { context: 'lying 200', cost: '200 (wrong)' },
      scene: withStates(
        scene(rsOrigin, rsBrowser, rsEResp, rsStatus, rsHeaders, badge(rsBody, 'body', '"error"'), note('n3', 200, 320, 'A lying 200 poisons caches and silences monitors. Fix the status, not the client.', { w: 220, state: 'error', title: 'Anti-pattern' })),
        { body: 'error', status: 'error' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [18, 19] },
    },
    {
      id: 'hr-10',
      beat: 'technique',
      label: 'HEAD: headers, no body',
      description:
        'HEAD is GET without the payload: same status, same headers, zero bytes. Health checks and cache validators live on it.',
      metrics: { context: 'probe', cost: 'headers only' },
      scene: withStates(
        scene(rsOrigin, rsEResp, rsStatus, rsHeaders, badge(rsBrowser, 'browser', 'probe'), note('n4', 200, 320, 'Cheap liveness: full contract, no payload. Probes should not pay for bodies.', { w: 220, state: 'accent', title: 'Cheap check' })),
        { body: 'dim', browser: 'accent' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [6, 7, 8, 9] },
    },
    {
      id: 'hr-11',
      beat: 'recap',
      label: 'Verdict, contract, payload',
      description:
        'Status is the verdict, headers are the contract, body is the payload. Redirects add a hop, 4xx and 5xx mean different retry policies, and honesty lives in the status line.',
      metrics: { context: 'complete', cost: '200' },
      scene: withStates(
        scene(
          rsOrigin,
          rsBrowser,
          rsEResp,
          rsStatus,
          rsHeaders,
          rsBody,
          note('r1', 200, 330, 'Status: 2x good, 4x yours, 5x mine.', { w: 210, title: '1 · Verdict' }),
          note('r2', 425, 335, 'Headers: cache, type, cookies.', { w: 205, title: '2 · Contract' }),
          note('r3', 520, 330, 'Body: bytes with a declared type.', { w: 215, title: '3 · Payload' }),
        ),
        { status: 'success', headers: 'success', body: 'success', origin: 'success', browser: 'success' },
      ),
      codeRef: { file: 'response.sh', highlightLines: [4, 6, 11] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-server',
  title: 'The Server',
  blurb: 'One public door in front of the farm, and the three-part answer it hands back.',
  lessons: [proxyLesson, responseLesson],
};
