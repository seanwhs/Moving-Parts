/**
 * Chapter 2 — TCP & TLS. The handshake that builds the pipe, the handshake
 * that hides it, and the multiplexing that finally uses it well.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code samples ───────────────────────────────────────────────────────── */

const HANDSHAKE_SH = `#!/usr/bin/env bash
# prove the handshake happens once per connection, not per request

# request one: a new connection (SYN, SYN-ACK, ACK happen before TLS)
curl -sv https://blog.example.com/ -o /dev/null 2>&1 | grep -i "connected\\|reused"
# * Connected to blog.example.com (93.184.216.34) port 443

# request two: same pipe, zero handshake
curl -sv https://blog.example.com/app.js -o /dev/null 2>&1 | grep -i reused
# * Re-using existing connection with token #

# the handshake is pure latency, and curl can measure it:
curl -sS -o /dev/null -w "tcp=%{time_connect}s tls=%{time_appconnect}s total=%{time_total}s\\n" \\
     https://blog.example.com/
# tcp=0.031s tls=0.090s total=0.142s
#    ^ 1 RTT for TCP   ^ +1 RTT for TLS   ^ then HTTP at last
`;

const TLS_SH = `#!/usr/bin/env bash
# watch a TLS 1.3 handshake end to end
openssl s_client -connect blog.example.com:443 -servername blog.example.com < /dev/null
# ---
# Certificate chain
#  0 s:CN = blog.example.com
#    i:C = US, O = Let's Encrypt, CN = E5
#  1 s:C = US, O = Let's Encrypt, CN = E5
#    i:C = US, O = ISRG, CN = ISRG Root X1
# Verify return code: 0 (ok)     <- the trust check every browser runs
# ---
# New, TLSv1.3, Cipher is TLS_AES_128_GCM_SHA256
# Server Temp Key: X25519, 253 bits   <- the ephemeral key share
# ---
# read the certificate's own expiry dates:
echo | openssl s_client -connect blog.example.com:443 -servername blog.example.com 2>/dev/null \\
  | openssl x509 -noout -dates
# notBefore=Dec  1 09:00:00 2026 GMT
# notAfter =Mar  1 09:00:00 2027 GMT
`;

const H2_SH = `#!/usr/bin/env bash
# is HTTP/2 actually in use? ask, do not assume

curl -sS --http2 -D - -o /dev/null https://blog.example.com/ | head -1
# HTTP/2 200                 <- the response version IS the protocol

curl -sS --http1.1 -D - -o /dev/null https://blog.example.com/ | head -1
# HTTP/1.1 200 OK            <- force the old world for comparison

# servers advertise HTTP/3 for next time:
curl -sSI https://blog.example.com/ | grep -i alt-svc
# alt-svc: h3=":443"; ma=86400

# how many connections does one page need?
# devtools -> network -> protocol column:
#   every asset says h2, all on ONE connection (multiplexed)
# vs HTTP/1.1: six parallel connections, then queuing
`;

/* ── s-ht-3: The three-way handshake ────────────────────────────────────── */

const hsClient = node('user', 'client', 30, 110, 'client', { sublabel: 'port 51024' });
const hsServer = node('rect', 'server', 600, 110, 'server', { w: 130, sublabel: 'listening :443' });
const hsESyn = edge('e-syn', 'client', 'server', { label: 'SYN seq=1000', curve: -0.2 });
const hsESa = edge('e-synack', 'server', 'client', { label: 'SYN-ACK', curve: -0.2 });
const hsEAck = edge('e-ack', 'client', 'server', { label: 'ACK', curve: 0.2 });
const hsEData = edge('e-data', 'client', 'server', { label: 'TLS + HTTP' });

const handshakeLesson: Lesson = {
  id: 's-ht-3',
  title: 'The three-way handshake',
  minutes: 6,
  summary:
    'Before HTTP can flow, TCP spends one round trip syncing sequence numbers in both directions: SYN, SYN-ACK, ACK. Reuse the connection afterward or pay it again on every request.',
  code: [{ file: 'handshake.sh', lang: 'bash', source: HANDSHAKE_SH }],
  sources: [
    { title: 'MDN Web Docs — How browsers work (the TCP handshake)', url: 'https://developer.mozilla.org/en-US/docs/Web/Performance/How_browsers_work' },
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'TCP state', cost: 'Round trips' },
  steps: [
    {
      id: 'hh-1',
      beat: 'problem',
      label: 'No pipe yet',
      description:
        'The cache said: go to the network. But there is no pipe yet — TCP has to build a reliable byte stream between two endpoints that have never spoken.',
      metrics: { context: 'CLOSED', cost: '—' },
      scene: withStates(scene(hsClient, hsServer, note('n0', 380, 230, 'Both sides are deaf to each other until sequence numbers are agreed.', { w: 220, state: 'accent', title: 'Where to start?' })), {
        client: 'accent',
      }),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 5, 6] },
    },
    {
      id: 'hh-2',
      beat: 'technique',
      label: 'SYN: here is my number',
      description:
        'The client picks a random starting sequence number, 1000, and sends SYN seq=1000. That number is how every later byte will be counted and confirmed.',
      metrics: { context: 'SYN-SENT', cost: '0.5 RTT' },
      scene: withStates(
        scene(hsServer, hsESyn, badge(hsClient, 'client', 'seq 1000'), token('t-syn', 'SYN', { on: 'e-syn', t: 0.45 }, { state: 'accent' })),
        { client: 'active', 'e-syn': 'active' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 6] },
    },
    {
      id: 'hh-3',
      beat: 'technique',
      label: 'SYN-ACK: here is mine',
      description:
        'The server answers with its own starting number and an acknowledgement: SYN-ACK seq=5000 ack=1001 — I heard you up to 1000, send 1001 next.',
      metrics: { context: 'SYN-RECEIVED', cost: '0.5 RTT' },
      scene: withStates(
        scene(hsESyn, hsESa, badge(hsClient, 'client', 'seq 1000'), badge(hsServer, 'server', 'seq 5000'), token('t-syn', 'SYN', { at: 'server' }, { state: 'success' }), token('t-sa', 'SYN-ACK', { on: 'e-synack', t: 0.5 }, { state: 'accent' })),
        { server: 'active', 'e-synack': 'active', client: 'active' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 6] },
    },
    {
      id: 'hh-4',
      beat: 'technique',
      label: 'ACK: established',
      description:
        'The client confirms the server\'s number: ACK ack=5001. Both sockets are now ESTABLISHED and the first HTTP byte can finally be sent.',
      metrics: { context: 'ESTABLISHED', cost: '1 RTT' },
      scene: withStates(
        scene(hsESyn, hsESa, hsEAck, badge(hsClient, 'client', 'ack 5001'), badge(hsServer, 'server', 'ack 1001'), token('t-ack', 'ACK', { on: 'e-ack', t: 0.7 }, { state: 'success' })),
        { client: 'success', server: 'success', 'e-ack': 'active' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 6] },
    },
    {
      id: 'hh-5',
      beat: 'technique',
      label: 'Why exactly three',
      description:
        'Two messages would sync the client\'s number but leave the server\'s unconfirmed. Each direction needs its own sequence space, so each needs to hear its own number echoed.',
      metrics: { context: 'ESTABLISHED', cost: '1 RTT' },
      scene: withStates(
        scene(hsClient, hsServer, hsESyn, hsESa, hsEAck, note('n1', 380, 235, 'Three is the minimum: one SYN each way, plus one ACK to confirm the second SYN.', { w: 225, state: 'accent', title: 'Not two, not four' })),
        { client: 'dim', server: 'dim', 'e-syn': 'accent', 'e-synack': 'accent', 'e-ack': 'accent' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [2] },
    },
    {
      id: 'hh-6',
      beat: 'insight',
      label: 'One RTT before any HTTP',
      description:
        'The handshake is pure latency paid before the first byte of content. On a 200ms link that is a fifth of a second of nothing — which is why connection reuse matters so much.',
      metrics: { context: 'ESTABLISHED', cost: '1 RTT' },
      scene: withStates(
        scene(hsClient, hsServer, hsESyn, hsESa, hsEAck, note('n2', 380, 235, 'Handshake = pure latency. Every request that reuses the pipe skips it.', { w: 225, state: 'accent', title: 'The tax' })),
        { client: 'success', server: 'success' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [12, 13, 15, 16] },
    },
    {
      id: 'hh-7',
      beat: 'technique',
      label: 'Keep-alive: reuse the pipe',
      description:
        'The next request rides the same connection. No SYN, no SYN-ACK, no repeat — the four-tuple (ports and addresses) still identifies it.',
      metrics: { context: 'reused', cost: '1 RTT total' },
      scene: withStates(
        scene(hsEData, badge(hsClient, 'client', 'conn 1'), badge(hsServer, 'server', 'conn reused'), token('t-get', 'GET /app.js', { on: 'e-data', t: 0.5 }, { state: 'accent' })),
        { 'e-data': 'active', client: 'active', server: 'active' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [8, 9, 10] },
    },
    {
      id: 'hh-8',
      beat: 'case',
      label: 'The SYN that vanished',
      description:
        'A congested router drops the SYN. The client retransmits after 1 second, then 2, then 4 — exponential backoff. The user feels every one of those seconds before the server even knows.',
      metrics: { context: 'SYN-SENT', cost: '3s+ RTT' },
      scene: withStates(
        scene(hsServer, hsESyn, badge(hsClient, 'client', 'retry 2'), token('t-syn', 'SYN', { on: 'e-syn', t: 0.15 }, { state: 'error' }), note('n3', 380, 235, 'Retransmit timers start at the click, not at the server. Lost SYNs are silent waiting.', { w: 225, state: 'error', title: 'Packet loss' })),
        { client: 'error', 'e-syn': 'error' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 6, 16] },
    },
    {
      id: 'hh-9',
      beat: 'case',
      label: 'SYN flood: half-open exhaustion',
      description:
        'An attacker sends thousands of SYNs and never ACKs. Each half-open connection holds server memory until the table is full. Syncookies answer without storing state.',
      metrics: { context: 'flooded', cost: 'no new conns' },
      scene: withStates(
        scene(hsClient, hsESyn, badge(hsServer, 'server', 'half-open 65k'), note('n4', 380, 235, 'Every SYN reserves state. Attackers know that; syncookies make stateless answers possible.', { w: 225, state: 'error', title: 'DoS vector' })),
        { server: 'error', 'e-syn': 'error' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [2, 6] },
    },
    {
      id: 'hh-10',
      beat: 'technique',
      label: 'Ports keep conversations apart',
      description:
        'Your browser used port 51024; the server listens on 443. Those four numbers — both IPs, both ports — name the connection, which is how one server serves thousands of clients at once.',
      metrics: { context: 'ESTABLISHED', cost: '1 RTT' },
      scene: withStates(
        scene(hsEData, badge(hsClient, 'client', '51024'), badge(hsServer, 'server', ':443'), note('n5', 380, 235, 'Connection = (src IP, src port, dst IP, dst port). The 4-tuple is the identity.', { w: 225, state: 'accent', title: 'Four numbers' })),
        { client: 'accent', server: 'accent' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 6] },
    },
    {
      id: 'hh-11',
      beat: 'recap',
      label: 'SYN, SYN-ACK, ACK',
      description:
        'One round trip to agree on sequence numbers in both directions, then a long-lived pipe that every later request should reuse.',
      metrics: { context: 'ESTABLISHED', cost: '1 RTT' },
      scene: withStates(
        scene(
          hsClient,
          hsServer,
          hsESyn,
          hsESa,
          hsEAck,
          hsEData,
          note('r1', 60, 300, 'SYN: propose a sequence number.', { w: 200, title: '1 · Propose' }),
          note('r2', 275, 320, 'SYN-ACK + ACK: both sides confirmed.', { w: 215, title: '2 · Confirm' }),
          note('r3', 500, 300, 'Reuse the connection; skip the tax.', { w: 205, title: '3 · Reuse' }),
        ),
        { client: 'success', server: 'success', 'e-data': 'accent' },
      ),
      codeRef: { file: 'handshake.sh', highlightLines: [4, 6, 10] },
    },
  ],
};

/* ── s-ht-4: TLS hello ──────────────────────────────────────────────────── */

const tlsClient = node('user', 'client', 30, 190, 'client', { sublabel: 'browser' });
const tlsServer = node('rect', 'server', 590, 190, 'server', { w: 130, sublabel: ':443 · private key' });
const tlsCA = node('cloud', 'ca', 330, 35, 'CA roots', { w: 150, sublabel: 'pre-installed trust' });
const tlsCert = node('doc', 'cert', 420, 85, 'certificate', { w: 145, sublabel: 'name · issuer · dates · key' });
const tlsEHello = edge('e-hello', 'client', 'server', { label: 'ClientHello' });
const tlsECert = edge('e-cert', 'server', 'client', { label: 'certificate', curve: 0.25 });
const tlsEVerify = edge('e-verify', 'client', 'ca', { label: 'who signed?', dashed: true, curve: -0.15 });
const tlsEShare = edge('e-share', 'server', 'client', { label: 'key share', curve: 0.25 });
const tlsEFin = edge('e-fin', 'client', 'server', { label: 'Finished', curve: 0.25 });

const tlsLesson: Lesson = {
  id: 's-ht-4',
  title: 'TLS hello',
  minutes: 6,
  summary:
    'TLS 1.3 turns the TCP pipe into an authenticated encrypted one in a single round trip: hellos with key shares, a certificate the browser verifies against pre-installed roots, and a Finished message over the whole transcript.',
  code: [{ file: 'tls-handshake.sh', lang: 'bash', source: TLS_SH }],
  sources: [
    { title: 'RFC 8446: TLS 1.3', url: 'https://www.rfc-editor.org/rfc/rfc8446' },
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'TLS phase', cost: 'Round trips' },
  steps: [
    {
      id: 'ht-1',
      beat: 'problem',
      label: 'A readable pipe',
      description:
        'TCP delivered reliability, not secrecy. Anyone on the path — the wifi, the ISP, a state — can read and rewrite every byte. The web cannot run like that.',
      metrics: { context: 'plaintext', cost: '1 RTT (TCP)' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsEHello, note('n0', 360, 300, 'TCP gives order and retries. It gives no secrecy and no identity.', { w: 215, state: 'error', title: 'Naked pipe' })),
        { client: 'accent', server: 'accent', 'e-hello': 'error' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [2, 3] },
    },
    {
      id: 'ht-2',
      beat: 'technique',
      label: 'ClientHello',
      description:
        'The client opens with a hello: the cipher suites it supports, an ephemeral X25519 key share, and the server name (SNI) it wants. No secrets in it — it can be seen.',
      metrics: { context: 'ClientHello', cost: '0.5 RTT' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsEHello, tlsCA, token('t-ch', 'ClientHello', { on: 'e-hello', t: 0.5 }, { state: 'accent' })),
        { client: 'active', 'e-hello': 'active' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [3] },
    },
    {
      id: 'ht-3',
      beat: 'technique',
      label: 'ServerHello + certificate',
      description:
        'The server picks the cipher, sends its own key share, and presents the certificate chain that claims: I am blog.example.com.',
      metrics: { context: 'ServerHello', cost: '0.5 RTT' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsEHello, tlsCA, tlsCert, tlsECert, token('t-ch', 'ClientHello', { at: 'server' }, { state: 'success' }), token('t-cert', 'certificate', { on: 'e-cert', t: 0.55 }, { state: 'accent' })),
        { server: 'active', 'e-cert': 'active', cert: 'accent' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [5, 6, 7, 8] },
    },
    {
      id: 'ht-4',
      beat: 'technique',
      label: 'Verify the chain, locally',
      description:
        'The browser checks the chain up to a pre-installed root, matches the hostname, and reads the dates. No network needed — the trust store ships with the browser.',
      metrics: { context: 'verifying', cost: '0 RTT' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsCA, tlsEVerify, tlsECert, badge(tlsCert, 'cert', 'valid 90d'), token('t-cert', 'certificate', { at: 'cert' }, { state: 'accent' })),
        { client: 'active', 'e-verify': 'active', ca: 'accent', cert: 'accent' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [5, 6, 7, 8, 9, 10] },
    },
    {
      id: 'ht-5',
      beat: 'technique',
      label: 'Both derive the same key',
      description:
        'ECDHE: each side combines the two key shares and derives the same secret without ever transmitting it. An eavesdropper with both hellos still cannot compute it.',
      metrics: { context: 'key exchange', cost: '0 RTT' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsEHello, tlsCert, tlsEShare, token('t-ks', 'key share', { on: 'e-share', t: 0.55 }, { state: 'accent' }), token('t-key', 'shared key', { at: 'client' }, { state: 'success' })),
        { 'e-share': 'active', client: 'active', server: 'accent' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [13] },
    },
    {
      id: 'ht-6',
      beat: 'technique',
      label: 'Finished: switch to ciphertext',
      description:
        'Each side sends a Finished message that authenticates the whole transcript. From the next byte on, HTTP flows encrypted.',
      metrics: { context: 'encrypted', cost: '1 RTT total' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsEHello, tlsCert, tlsEShare, tlsEFin, token('t-fin', 'Finished', { on: 'e-fin', t: 0.7 }, { state: 'success' }), token('t-key', 'shared key', { at: 'server' }, { state: 'success' })),
        { client: 'success', server: 'success', 'e-fin': 'active' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [12, 13] },
    },
    {
      id: 'ht-7',
      beat: 'insight',
      label: 'Identity bound to a key',
      description:
        'The certificate binds a DNS name to a public key, and ECDHE makes that binding forward-secret: stealing the server\'s private key next year cannot decrypt today\'s captures.',
      metrics: { context: 'encrypted', cost: '1 RTT total' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsCA, tlsCert, tlsEVerify, note('n1', 360, 300, 'Name + key, signed by a root you already trust. That triangle is the whole trust model.', { w: 225, state: 'accent', title: 'The triangle' })),
        { cert: 'accent', ca: 'accent' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [5, 9, 10] },
    },
    {
      id: 'ht-8',
      beat: 'technique',
      label: 'TLS 1.3: one round trip',
      description:
        'TLS 1.2 needed two round trips; 1.3 folds the key exchange into the hellos. Session resumption can skip even that on the next visit.',
      metrics: { context: '1-RTT', cost: '1 RTT (was 2)' },
      scene: withStates(
        scene(tlsServer, tlsEHello, tlsCert, tlsEFin, badge(tlsClient, 'client', '1 RTT'), note('n2', 360, 300, 'Every RTT removed here is removed from every first visit to every site.', { w: 225, state: 'accent', title: 'Why 1.3 won' })),
        { client: 'accent', server: 'accent', 'e-fin': 'accent' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [2, 12] },
    },
    {
      id: 'ht-9',
      beat: 'case',
      label: 'Expired certificate, hard stop',
      description:
        'The certificate expired last night. The browser blocks the page with no click-through: a failed identity check is not a warning, it is a stop sign.',
      metrics: { context: 'failed', cost: '0 (blocked)' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsCA, tlsEVerify, badge(tlsCert, 'cert', 'expired'), note('n3', 360, 300, 'Wrong dates or wrong hostname means the identity claim is false. Browsers refuse.', { w: 225, state: 'error', title: 'Hard fail' })),
        { cert: 'error', client: 'error', 'e-verify': 'error' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [18, 19] },
    },
    {
      id: 'ht-10',
      beat: 'case',
      label: '0-RTT data can be replayed',
      description:
        'Resumption lets the client send early data in its first flight. An attacker can record and replay that flight verbatim — which is why 0-RTT is only safe for idempotent GETs.',
      metrics: { context: '0-RTT', cost: 'replay risk' },
      scene: withStates(
        scene(tlsClient, tlsServer, tlsEHello, tlsEFin, token('t-0rtt', '0-RTT', { on: 'e-fin', t: 0.3 }, { state: 'error' }), note('n4', 360, 300, 'Early data has no replay protection. Never accept 0-RTT on anything that spends money.', { w: 225, state: 'error', title: 'Trap' })),
        { client: 'error', 'e-fin': 'error' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [2, 12] },
    },
    {
      id: 'ht-11',
      beat: 'recap',
      label: 'Hello, verify, encrypt',
      description:
        'Hellos with key shares, a certificate verified against roots you already trust, a Finished over the transcript — one round trip, then the pipe is private and named.',
      metrics: { context: 'encrypted', cost: '1 RTT' },
      scene: withStates(
        scene(
          tlsClient,
          tlsServer,
          tlsCA,
          tlsCert,
          tlsEHello,
          tlsECert,
          tlsEFin,
          note('r1', 60, 300, 'Chain verified locally, in microseconds.', { w: 210, title: '1 · Identity' }),
          note('r2', 285, 320, 'ECDHE: forward secrecy by default.', { w: 205, title: '2 · Secrecy' }),
          note('r3', 505, 300, 'TLS 1.3: one RTT, was two.', { w: 195, title: '3 · Speed' }),
        ),
        { client: 'success', server: 'success', cert: 'success', ca: 'success' },
      ),
      codeRef: { file: 'tls-handshake.sh', highlightLines: [9, 10, 12] },
    },
  ],
};

/* ── s-ht-5: HTTP/2 streams ─────────────────────────────────────────────── */

const h2Client = node('user', 'client', 30, 290, 'client', { sublabel: 'browser' });
const h2Server = node('rect', 'server', 610, 150, 'server', { w: 120, sublabel: 'origin' });
const h2Html = node('doc', 'r-html', 150, 40, 'page.html', { w: 110, h: 44 });
const h2Css = node('doc', 'r-css', 150, 115, 'app.css', { w: 110, h: 44 });
const h2Js = node('doc', 'r-js', 150, 190, 'app.js', { w: 110, h: 44 });
const h2EH1 = edge('e-h1', 'client', 'server', { label: 'HTTP/1.1: one at a time', curve: 0.2 });
const h2EZone = zone('z-pipe', 340, 35, 250, 250, 'ONE CONNECTION · H2');
const h2EH2 = edge('e-h2', 'client', 'server', { label: 'HTTP/2 frames', curve: -0.2 });
const h2EH2r = edge('e-h2r', 'server', 'client', { label: 'frames back', curve: -0.45 });

const h2Lesson: Lesson = {
  id: 's-ht-5',
  title: 'HTTP/2 streams',
  minutes: 5,
  summary:
    'HTTP/2 splits requests and responses into framed streams that interleave on one connection, killing the protocol-level queue — but a single lost TCP packet still stalls every stream, which is what HTTP/3 fixes.',
  code: [{ file: 'http2.sh', lang: 'bash', source: H2_SH }],
  sources: [
    { title: 'RFC 9113: HTTP/2', url: 'https://www.rfc-editor.org/rfc/rfc9113' },
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Streams', cost: 'Connections' },
  steps: [
    {
      id: 'h2-1',
      beat: 'problem',
      label: 'Thirty files, one lane',
      description:
        'The page needs dozens of files, but HTTP/1.1 allows exactly one in-flight request per connection. The browser opens about six connections and still queues.',
      metrics: { context: 'h1', cost: '6 connections' },
      scene: withStates(
        scene(h2Client, h2Server, h2Html, h2Css, h2Js, h2EH1, token('t-h', 'html', { on: 'e-h1', t: 0.4 }, { state: 'accent' })),
        { client: 'active', 'e-h1': 'active', 'r-html': 'accent' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [7, 8] },
    },
    {
      id: 'h2-2',
      beat: 'technique',
      label: 'Queueing, visible',
      description:
        'The css request cannot start until the html response finishes. Six parallel lanes only soften the queue; they do not remove it.',
      metrics: { context: 'h1', cost: '6 connections' },
      scene: withStates(
        scene(h2Client, h2Server, h2Html, h2Css, h2Js, h2EH1, token('t-h', 'html', { at: 'server' }, { state: 'success' }), token('t-c', 'css', { on: 'e-h1', t: 0.35 }, { state: 'active' }), token('t-j', 'js', { at: 'client' }, { state: 'idle' })),
        { 'r-html': 'success', 'r-css': 'active', 'r-js': 'idle', 'e-h1': 'active' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [14, 15, 16, 17] },
    },
    {
      id: 'h2-3',
      beat: 'technique',
      label: 'The hacks it forced',
      description:
        'Domain sharding spread assets across fake hostnames; sprite sheets merged images; everything got inlined. Decades of workarounds for one protocol limit.',
      metrics: { context: 'h1 hacks', cost: '6 connections' },
      scene: withStates(
        scene(h2Client, h2Server, h2Html, h2Css, h2Js, h2EH1, note('n0', 420, 320, 'Sharding and sprites existed to dodge the six-connection limit. HTTP/2 made them anti-patterns.', { w: 230, state: 'accent', title: 'Why those existed' })),
        { 'e-h1': 'accent' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [2, 14, 15, 16, 17] },
    },
    {
      id: 'h2-4',
      beat: 'technique',
      label: 'One connection, many streams',
      description:
        'HTTP/2 chops each message into binary frames tagged with a stream id. One TCP connection now carries every request and response at once.',
      metrics: { context: 'h2', cost: '1 connection' },
      scene: withStates(
        scene(h2Client, h2Server, h2EZone, h2EH2, note('n1', 420, 320, 'Frames are the unit now: small enough to interleave, tagged enough to reassemble.', { w: 220, state: 'accent', title: 'Framing' })),
        { 'z-pipe': 'accent', 'e-h2': 'accent' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [4, 5, 16] },
    },
    {
      id: 'h2-5',
      beat: 'technique',
      label: 'Streams interleave',
      description:
        'Three streams leave the browser at once: html, css, js on the same pipe, distinguished by their stream ids. Nothing waits for anything.',
      metrics: { context: '3 streams', cost: '1 connection' },
      scene: withStates(
        scene(h2Client, h2EZone, h2EH2, badge(h2Server, 'server', '3 streams'), token('t-s1', 's1 html', { on: 'e-h2', t: 0.25 }, { state: 'accent' }), token('t-s2', 's2 css', { on: 'e-h2', t: 0.5 }, { state: 'accent' }), token('t-s3', 's3 js', { on: 'e-h2', t: 0.75 }, { state: 'accent' })),
        { 'e-h2': 'active', client: 'active', server: 'active' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [4, 5, 16] },
    },
    {
      id: 'h2-6',
      beat: 'technique',
      label: 'Responses interleave too',
      description:
        'The small css response finishes first and comes home through the big html frames. Order on the wire no longer decides order of arrival.',
      metrics: { context: '3 streams', cost: '1 connection' },
      scene: withStates(
        scene(h2Client, h2EZone, h2EH2, h2EH2r, badge(h2Server, 'server', '2 open'), token('t-back', 's2 css', { on: 'e-h2r', t: 0.5 }, { state: 'success' })),
        { 'e-h2r': 'active', client: 'success', 'r-css': 'success' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [5, 16] },
    },
    {
      id: 'h2-7',
      beat: 'technique',
      label: 'Priority and header compression',
      description:
        'Stream weights hint the server to send css before js; HPACK compresses the header blocks that repeat on every request.',
      metrics: { context: '3 streams', cost: '1 connection' },
      scene: withStates(
        scene(h2Client, h2EZone, h2EH2, badge(h2Server, 'server', 'HPACK'), note('n2', 420, 320, 'Weights are hints, not promises. HPACK tables make the 40th request\'s headers tiny.', { w: 220, state: 'accent', title: 'Efficiency' })),
        { 'e-h2': 'accent', 'z-pipe': 'accent' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [4, 5] },
    },
    {
      id: 'h2-8',
      beat: 'insight',
      label: 'Queueing solved, at one layer',
      description:
        'The HTTP-level head-of-line queue is gone, and one handshake is now amortized across every request on the page.',
      metrics: { context: 'multiplexed', cost: '1 connection' },
      scene: withStates(
        scene(h2Client, h2Server, h2EZone, h2EH2, h2EH2r, note('n3', 420, 320, 'One connection, no HTTP queue, one handshake. The story stops here — for one layer.', { w: 220, state: 'accent', title: 'Progress' })),
        { 'z-pipe': 'success', 'e-h2': 'success', 'e-h2r': 'success' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [5] },
    },
    {
      id: 'h2-9',
      beat: 'case',
      label: 'TCP still blocks everyone',
      description:
        'One packet lost on the wifi holds every stream back until retransmission — head-of-line blocking moved from HTTP into TCP. HTTP/3 moves the streams onto QUIC over UDP to fix it.',
      metrics: { context: 'loss', cost: 'all streams stall' },
      scene: withStates(
        scene(h2Client, h2Server, h2EZone, h2EH2, token('t-loss', 'loss!', { on: 'e-h2', t: 0.45 }, { state: 'error' }), token('t-s1', 's1 html', { at: 'client' }, { state: 'error' }), token('t-s2', 's2 css', { at: 'client' }, { state: 'error' }), note('n4', 420, 320, 'All streams share one TCP sequence space. One hole stalls the pipe — see alt-svc: h3.', { w: 220, state: 'error', title: 'The next fix' })),
        { 'e-h2': 'error', client: 'error', server: 'error' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [10, 11, 12] },
    },
    {
      id: 'h2-10',
      beat: 'technique',
      label: 'Flow control keeps it fair',
      description:
        'SETTINGS cap concurrent streams and per-stream windows stop one huge download from starving the connection\'s other users.',
      metrics: { context: 'bounded', cost: '1 connection' },
      scene: withStates(
        scene(h2Client, h2EZone, h2EH2, badge(h2Server, 'server', 'max 100'), note('n5', 420, 320, 'Unbounded streams would let one client own the server. Windows and caps are the manners.', { w: 220, state: 'accent', title: 'Manners' })),
        { server: 'accent', 'z-pipe': 'accent' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [4, 16] },
    },
    {
      id: 'h2-11',
      beat: 'recap',
      label: 'Frames on one pipe',
      description:
        'Binary frames, stream ids, one connection: HTTP/2 removed the queue HTTP created. Its ceiling is TCP itself, which is where HTTP/3 takes over.',
      metrics: { context: 'multiplexed', cost: '1 connection' },
      scene: withStates(
        scene(
          h2Client,
          h2Server,
          h2Html,
          h2Css,
          h2Js,
          h2EZone,
          h2EH1,
          h2EH2,
          h2EH2r,
          note('r1', 60, 330, 'h1: one request per connection.', { w: 195, title: '1 · The queue' }),
          note('r2', 275, 345, 'h2: streams interleave by id.', { w: 200, title: '2 · Multiplex' }),
          note('r3', 495, 330, 'TCP loss still blocks; h3 next.', { w: 200, title: '3 · The limit' }),
        ),
        { 'z-pipe': 'success', 'e-h2': 'success', 'r-html': 'dim', 'r-css': 'dim', 'r-js': 'dim' },
      ),
      codeRef: { file: 'http2.sh', highlightLines: [4, 5, 12] },
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-wire',
  title: 'TCP & TLS',
  blurb: 'Two handshakes to build a private pipe, and the streams that finally share it fairly.',
  lessons: [handshakeLesson, tlsLesson, h2Lesson],
};
