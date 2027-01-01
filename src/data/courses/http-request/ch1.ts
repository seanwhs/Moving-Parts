/**
 * Chapter 1 — The Click. Where the URL comes from, what each part of it is
 * for, and why most page loads never reach the network at all.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── s-ht-1 code samples ────────────────────────────────────────────────── */

const URL_SH = `#!/usr/bin/env bash
# every piece of a URL has one job
#   scheme    host              path       query     fragment
#   https://  blog.example.com  /posts/42  ?lang=en  #comments

URL="https://blog.example.com/posts/42?lang=en#comments"

# curl receives scheme + host + path + query, nothing else
curl -sS -o /dev/null -w "%{http_code} %{url_effective}\\n" "$URL"
# 200 https://blog.example.com/posts/42?lang=en

# watch the actual request line on the wire (verbose output):
curl -sv "$URL" -o /dev/null 2>&1 | grep "^> "
# > GET /posts/42?lang=en HTTP/1.1
# > Host: blog.example.com
# > User-Agent: curl/8.4.0
# > Accept: */*

# the fragment (#comments) is nowhere in that output:
# it never leaves the browser. it names an element for the
# page to scroll to AFTER the document arrives.
`;

const URL_TS = `// the URL class parses the string the same way the browser does
const url = new URL("https://blog.example.com:443/posts/42?lang=en#comments");

url.protocol;                 // "https:"           -> protocol + default port 443
url.host;                     // "blog.example.com" -> which machine; DNS finds it
url.pathname;                 // "/posts/42"        -> which resource on that machine
url.searchParams;             // URLSearchParams    -> the query: key=value pairs
url.searchParams.get("lang"); // "en"
url.hash;                     // "#comments"        -> client-side anchor, never sent

// the request the server actually receives is only:
// GET /posts/42?lang=en HTTP/1.1
// Host: blog.example.com

// decode before use: query values are percent-encoded bytes
new URL("https://x.example.com/find?q=hello%20world").searchParams.get("q");
// "hello world"  <- %20 was a space on the wire
`;

/* ── s-ht-2 code sample ─────────────────────────────────────────────────── */

const CACHE_SH = `#!/usr/bin/env bash
# freshness vs revalidation, on the wire

# 1) first response hands us the rules:
curl -sS -D - -o /dev/null https://blog.example.com/app.js
# HTTP/2 200
# cache-control: public, max-age=600
# etag: "a3f9c2e"
# age: 0

# 2) within 600s the copy is FRESH: no network at all
#    (the browser serves from disk, without asking anyone)

# 3) after max-age the copy is STALE, so revalidate cheaply:
curl -sS -D - -o /dev/null \\
     -H 'If-None-Match: "a3f9c2e"' \\
     https://blog.example.com/app.js
# HTTP/2 304                  <- no body, ~200 bytes instead of 400kB
# etag: "a3f9c2e"
# cache-control: public, max-age=600

# never cache a private page:
# cache-control: private, no-store
`;

/* ── s-ht-1: Anatomy of a URL ───────────────────────────────────────────── */

const br = node('user', 'browser', 28, 230, 'browser', { sublabel: 'one click' });
const urlDoc = node('doc', 'url', 150, 25, 'blog.example.com/posts/42?lang=en#comments', {
  w: 320,
  h: 62,
  sublabel: 'the address bar',
});
const scheme = node('pill', 'seg-scheme', 90, 150, 'https', { w: 92, sublabel: 'scheme' });
const host = node('pill', 'seg-host', 200, 150, 'blog.example.com', { w: 170, sublabel: 'host' });
const path = node('pill', 'seg-path', 390, 150, '/posts/42', { w: 110, sublabel: 'path' });
const query = node('pill', 'seg-query', 515, 150, '?lang=en', { w: 100, sublabel: 'query' });
const frag = node('pill', 'seg-frag', 630, 150, '#comments', { w: 112, sublabel: 'fragment' });
const server = node('cloud', 'server', 600, 285, 'origin server', { w: 130, sublabel: 'waits for requests' });
const eWire = edge('e-wire', 'browser', 'server', { label: 'the wire' });

const urlLesson: Lesson = {
  id: 's-ht-1',
  title: 'Anatomy of a URL',
  minutes: 5,
  summary:
    'A URL is one string with five jobs: scheme picks the protocol, host names the machine, path selects the resource, query carries parameters — and the fragment never leaves the browser.',
  code: [
    { file: 'url-anatomy.sh', lang: 'bash', source: URL_SH },
    { file: 'url-parts.ts', lang: 'ts', source: URL_TS },
  ],
  sources: [
    { title: 'MDN Web Docs — An overview of HTTP', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview' },
    { title: 'RFC 9112: HTTP/1.1 (request line and Host header)', url: 'https://www.rfc-editor.org/rfc/rfc9112' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Segments', cost: 'Bytes sent' },
  steps: [
    {
      id: 'hu-1',
      beat: 'problem',
      label: 'One string, not a page',
      description:
        'A click hands the browser exactly one string. Everything the page could be, and everything the server will be told, is encoded in it.',
      metrics: { context: '1 URL', cost: '0 sent' },
      scene: withStates(
        scene(br, urlDoc, note('n0', 430, 230, 'One click, one string. Five pieces of information are packed into it.', { w: 215, state: 'accent', title: 'The click' })),
        { browser: 'accent', url: 'accent' },
      ),
      codeRef: { file: 'url-anatomy.sh', highlightLines: [2, 3, 4, 6] },
    },
    {
      id: 'hu-2',
      beat: 'technique',
      label: 'Scheme picks the protocol',
      description:
        'https before the colon selects the protocol and implies the default port 443. Plain http here would mean port 80 and no encryption.',
      metrics: { context: '2 parts', cost: '0 sent' },
      scene: withStates(
        scene(br, urlDoc, scheme, token('t-scheme', 'https', { at: 'seg-scheme' }, { state: 'accent' })),
        { 'seg-scheme': 'accent', url: 'dim' },
      ),
      codeRef: { file: 'url-parts.ts', highlightLines: [1, 4] },
    },
    {
      id: 'hu-3',
      beat: 'technique',
      label: 'Host names the machine',
      description:
        'blog.example.com identifies which server on the internet. A resolver turns this name into an IP address before any bytes can move.',
      metrics: { context: '3 parts', cost: '0 sent' },
      scene: withStates(
        scene(br, urlDoc, scheme, host, note('n1', 100, 300, 'DNS turns the host into an IP address — a lookup worth caching.', { w: 215, state: 'accent', title: 'Who?' })),
        { 'seg-scheme': 'dim', 'seg-host': 'accent' },
      ),
      codeRef: { file: 'url-parts.ts', highlightLines: [5] },
    },
    {
      id: 'hu-4',
      beat: 'technique',
      label: 'Path selects the resource',
      description:
        'The path /posts/42 says which resource on that server. It looks like folders but it is only a convention the server is free to interpret.',
      metrics: { context: '4 parts', cost: '0 sent' },
      scene: withStates(scene(br, urlDoc, scheme, host, path), {
        'seg-host': 'dim',
        'seg-path': 'accent',
      }),
      codeRef: { file: 'url-parts.ts', highlightLines: [6] },
    },
    {
      id: 'hu-5',
      beat: 'technique',
      label: 'Query carries parameters',
      description:
        'After the first question mark, key=value pairs ride along: lang=en. An ampersand separates pairs, and values are percent-encoded on the wire.',
      metrics: { context: '5 parts', cost: '0 sent' },
      scene: withStates(
        scene(br, urlDoc, scheme, host, path, query, token('t-q', 'lang=en', { at: 'seg-query' }, { state: 'accent' })),
        { 'seg-path': 'dim', 'seg-query': 'accent' },
      ),
      codeRef: { file: 'url-parts.ts', highlightLines: [7, 8, 15, 16, 17] },
    },
    {
      id: 'hu-6',
      beat: 'technique',
      label: 'Fragment never travels',
      description:
        'The fragment after the hash names something inside the page, an anchor to scroll to. It is for the browser alone and is never sent to the server.',
      metrics: { context: '5 parts', cost: '0 sent' },
      scene: withStates(
        scene(br, urlDoc, scheme, host, path, query, frag, token('t-frag', '#comments', { at: 'seg-frag' }, { state: 'accent' })),
        { 'seg-query': 'dim', 'seg-frag': 'accent' },
      ),
      codeRef: { file: 'url-anatomy.sh', highlightLines: [19, 20, 21] },
    },
    {
      id: 'hu-7',
      beat: 'technique',
      label: 'What goes on the wire',
      description:
        'The request line carries the method, path and query; a Host header carries the machine name. The scheme became the port; the fragment stayed home.',
      metrics: { context: 'sent', cost: '~120 bytes' },
      scene: withStates(
        scene(br, urlDoc, scheme, host, path, query, frag, server, eWire, token('t-send', 'GET /posts/42?lang=en', { on: 'e-wire', t: 0.5 }, { state: 'accent' })),
        { 'seg-frag': 'dim', 'e-wire': 'active', browser: 'active' },
      ),
      codeRef: { file: 'url-anatomy.sh', highlightLines: [12, 13, 14, 15, 16] },
    },
    {
      id: 'hu-8',
      beat: 'insight',
      label: 'The server saw four of five',
      description:
        'From the origin\'s point of view the URL is a path, a query and a Host header. The scheme is implied by the port; the fragment does not exist yet.',
      metrics: { context: 'delivered', cost: '~120 bytes' },
      scene: withStates(
        scene(br, urlDoc, scheme, host, path, query, frag, server, eWire, token('t-send', 'GET /posts/42?lang=en', { at: 'server' }, { state: 'success' })),
        { server: 'success', 'seg-host': 'success', 'seg-path': 'success', 'seg-query': 'success', 'seg-scheme': 'success' },
      ),
      codeRef: { file: 'url-parts.ts', highlightLines: [11, 12, 13] },
    },
    {
      id: 'hu-9',
      beat: 'case',
      label: 'The missing fragment bug',
      description:
        'A teammate wants the server to know which tab is open and encodes it after the hash. The server logs stay empty, because the fragment never arrives. It belongs in the query.',
      metrics: { context: 'misused', cost: '0 bytes' },
      scene: withStates(
        scene(br, urlDoc, scheme, host, path, query, frag, server, eWire, note('n2', 380, 330, 'Server logs never contain #comments. Client-only state goes in the fragment or not at all.', { w: 230, state: 'error', title: 'Broken idea' })),
        { 'seg-frag': 'error', server: 'dim' },
      ),
      codeRef: { file: 'url-anatomy.sh', highlightLines: [19, 21] },
    },
    {
      id: 'hu-10',
      beat: 'recap',
      label: 'Five parts, one wire',
      description:
        'Scheme, host, path and query cross the network; the fragment stays local. Read a URL like a sentence: who, what, and with what options.',
      metrics: { context: '5 parts', cost: '~120 bytes' },
      scene: withStates(
        scene(
          br,
          urlDoc,
          scheme,
          host,
          path,
          query,
          frag,
          server,
          eWire,
          note('r1', 60, 330, 'scheme = protocol, host = machine.', { w: 195, title: '1 · Address' }),
          note('r2', 270, 345, 'path + query = the request line.', { w: 205, title: '2 · Request' }),
          note('r3', 480, 330, 'fragment = browser-only anchor.', { w: 200, title: '3 · Local' }),
        ),
        { 'seg-scheme': 'success', 'seg-host': 'success', 'seg-path': 'success', 'seg-query': 'success', 'seg-frag': 'accent' },
      ),
      codeRef: { file: 'url-anatomy.sh', highlightLines: [2, 3] },
    },
  ],
};

/* ── s-ht-2: The browser's cache check ──────────────────────────────────── */

const br2 = node('user', 'browser', 28, 200, 'browser', { sublabel: 'wants app.js' });
const cache = node('db', 'cache', 210, 80, 'HTTP cache', { w: 140, sublabel: 'on disk' });
const origin = node('cloud', 'origin', 600, 200, 'origin server', { w: 130, sublabel: 'serves app.js' });
const eCheck = edge('e-check', 'browser', 'cache', { label: 'have it?', curve: -0.25 });
const eReuse = edge('e-reuse', 'cache', 'browser', { label: 'reuse', dashed: true, curve: -0.25 });
const eNet = edge('e-net', 'browser', 'origin', { label: 'GET' });
const eResp = edge('e-resp', 'origin', 'browser', { label: 'response', curve: 0.25 });

const cacheLesson: Lesson = {
  id: 's-ht-2',
  title: "The browser's cache check",
  minutes: 5,
  summary:
    'Before any request leaves, the browser checks its cache: fresh copies are reused with zero network, stale ones are revalidated with a cheap 304, and the rules for all of it arrived in the original response headers.',
  code: [{ file: 'cache-check.sh', lang: 'bash', source: CACHE_SH }],
  sources: [
    { title: 'MDN Web Docs — HTTP caching', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Cache state', cost: 'Net RTTs' },
  steps: [
    {
      id: 'hc-1',
      beat: 'problem',
      label: 'Second visit, first instinct',
      description:
        'The user opens the page for the second time today. The naive path fetches every file again — a round trip per request for bytes that never changed.',
      metrics: { context: 'empty', cost: '2 RTT' },
      scene: withStates(
        scene(br2, origin, eNet, eResp, token('t-get', 'GET app.js', { on: 'e-net', t: 0.5 }, { state: 'accent' })),
        { browser: 'accent', 'e-net': 'active', origin: 'accent' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [4, 5, 6, 7, 8, 9] },
    },
    {
      id: 'hc-2',
      beat: 'technique',
      label: 'The cache check comes first',
      description:
        'Before a single byte leaves, the browser looks in its HTTP cache. Every response it has stored is a candidate answer.',
      metrics: { context: 'checking', cost: 'pending' },
      scene: withStates(
        scene(br2, cache, origin, eCheck, eNet, eResp, token('t-look', 'app.js?', { on: 'e-check', t: 0.5 }, { state: 'accent' })),
        { cache: 'accent', 'e-check': 'active' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [4, 5] },
    },
    {
      id: 'hc-3',
      beat: 'technique',
      label: 'The rules rode along',
      description:
        'Freshness is not a guess: the first response carried Cache-Control with a max-age, and an ETag fingerprint of the body.',
      metrics: { context: 'stored', cost: '2 RTT' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'max-age 600')),
        { cache: 'accent', 'e-reuse': 'accent' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [6, 7, 8] },
    },
    {
      id: 'hc-4',
      beat: 'technique',
      label: 'Fresh: zero network',
      description:
        'Within max-age the stored copy is fresh. The browser serves it from disk, and the origin never hears about this request at all.',
      metrics: { context: 'fresh', cost: '0 RTT' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'max-age 600'), token('t-reuse', 'cached copy', { on: 'e-reuse', t: 0.5 }, { state: 'success' })),
        { cache: 'success', browser: 'success', 'e-reuse': 'active' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [11, 12] },
    },
    {
      id: 'hc-5',
      beat: 'technique',
      label: 'Ten minutes pass',
      description:
        'Six hundred seconds later the entry is stale. The browser still has the bytes, but it is no longer allowed to trust them silently.',
      metrics: { context: 'stale', cost: 'pending' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'age 700s')),
        { cache: 'error', 'e-reuse': 'error' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [14] },
    },
    {
      id: 'hc-6',
      beat: 'technique',
      label: 'Revalidate, do not redownload',
      description:
        'Stale is not dead: the browser sends a conditional GET carrying If-None-Match with the stored ETag. Small request, small answer, whichever way it goes.',
      metrics: { context: 'stale', cost: '1 RTT queued' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'age 700s'), token('t-cond', 'If-None-Match', { on: 'e-net', t: 0.5 }, { state: 'accent' })),
        { cache: 'active', 'e-net': 'active', origin: 'active' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [14, 15, 16, 17] },
    },
    {
      id: 'hc-7',
      beat: 'technique',
      label: 'The 304 short-circuit',
      description:
        'The ETag still matches, so the origin answers 304 Not Modified: no body, a couple hundred bytes. The cache refreshes its age and serves the stored copy.',
      metrics: { context: 'revalidated', cost: '1 RTT, 0.2kB' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'age 0s'), token('t-304', '304', { on: 'e-resp', t: 0.5 }, { state: 'success' })),
        { origin: 'success', 'e-resp': 'active', cache: 'success' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [18, 19, 20] },
    },
    {
      id: 'hc-8',
      beat: 'insight',
      label: 'Caching is the protocol',
      description:
        'Freshness lifetimes, validators and 304s are part of HTTP itself, negotiated by headers on both sides. Caching is not a browser trick the server can ignore.',
      metrics: { context: 'protocol', cost: '1 RTT, 0.2kB' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'age 0s'), note('n1', 380, 320, 'Headers set the rules; browser and origin both obey them. The HTTP cache is part of the protocol.', { w: 235, state: 'accent', title: 'By design' })),
        { cache: 'accent', origin: 'accent' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [6, 7, 8, 18] },
    },
    {
      id: 'hc-9',
      beat: 'case',
      label: 'A private page, cached publicly',
      description:
        'An account page went out with cache-control: public, max-age=3600. A shared machine served the next user the previous user\'s data from disk. Per-user responses must say no-store.',
      metrics: { context: 'poisoned', cost: '0 RTT' },
      scene: withStates(
        scene(br2, origin, eCheck, eReuse, eNet, eResp, badge(cache, 'cache', 'wrong!'), note('n2', 380, 320, 'Anything per-user needs cache-control: private or no-store. The default is more aggressive than you think.', { w: 230, state: 'error', title: 'Incident' })),
        { cache: 'error', origin: 'error' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [22, 23] },
    },
    {
      id: 'hc-10',
      beat: 'case',
      label: 'Invalidation is the hard part',
      description:
        'max-age=0 with must-revalidate is always correct and always slow. Choosing a TTL is choosing how stale you are willing to be, and that trade-off never disappears.',
      metrics: { context: 'trade-off', cost: '1 RTT always' },
      scene: withStates(
        scene(br2, cache, origin, eCheck, eReuse, eNet, eResp, note('n3', 380, 320, 'Correctness or speed: every caching decision buys one with the other.', { w: 220, state: 'accent', title: 'No free lunch' })),
        { cache: 'accent' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [7, 14] },
    },
    {
      id: 'hc-11',
      beat: 'recap',
      label: 'Check, reuse, revalidate',
      description:
        'The full flow: check the cache; fresh means reuse with zero network; stale means revalidate — a 304 refreshes the copy, a 200 replaces it.',
      metrics: { context: 'fresh', cost: '0 RTT' },
      scene: withStates(
        scene(
          br2,
          origin,
          eCheck,
          eReuse,
          eNet,
          eResp,
          badge(cache, 'cache', 'age 0s'),
          note('r1', 60, 320, 'Fresh copy: serve from disk, no network.', { w: 210, title: '1 · Hit' }),
          note('r2', 290, 335, 'Stale copy: conditional GET + 304.', { w: 210, title: '2 · Revalidate' }),
          note('r3', 505, 320, 'Per-user pages: no-store, always.', { w: 200, title: '3 · Guard' }),
        ),
        { cache: 'success', 'e-reuse': 'success' },
      ),
      codeRef: { file: 'cache-check.sh', highlightLines: [11, 18] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-click',
  title: 'The Click',
  blurb: 'One string in the address bar, and the cache that usually makes the network optional.',
  lessons: [urlLesson, cacheLesson],
};
