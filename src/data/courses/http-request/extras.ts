/**
 * Practice data for the http-request course: use cases, quiz, incident
 * drills, glossary, starter projects, current notes, a lab and a kata.
 */
import type { Exercise } from '../../exercises';
import type { Lab } from '../../labs';

// uses: REALISTIC, specific use cases — who uses this mechanism, doing what.
export const uses: string[] = [
  'Web performance: cut time to first paint by fixing the critical rendering path',
  'Debugging: read status codes and response headers instead of guessing',
  'Security: terminate TLS at a proxy and keep private pages out of every cache',
  'SRE on-call: explain a suddenly slow first byte with handshake and RTT math',
  'Mobile teams: budget requests against high-RTT cellular links',
  'API design: choose honest status codes and add Retry-After for rate limits',
  'Frontend: batch layout reads to stop jank on low-end devices',
  'Platform teams: set cache-control and validators for fingerprinted assets',
  'QA: verify with curl exactly what the wire carries on each request',
  'Architecture reviews: pick between HTTP/2 and HTTP/3 for a global CDN',
  'Analytics: explain why FCP and TTI differ on server-rendered pages',
  'Interview prep: walk the full journey of one click without hand-waving',
];

// quiz: 'question|correct|wrong|wrong' — answers verifiable from the lessons.
export const quiz: string[] = [
  'Which URL part is never sent to the server?|The fragment|The query|The path',
  'What does cache-control: max-age=600 mean?|The stored copy is fresh for 600 seconds|The response is capped at 600 kilobytes|Retry after 600 errors',
  'A 304 response means…|Reuse your stored copy; no body follows|The server crashed|The content moved permanently',
  'How many round trips does the TCP handshake take?|One|Two|Zero',
  'The TCP SYN carries…|A starting sequence number|The full page HTML|A TLS certificate',
  'Compared with TLS 1.2, TLS 1.3…|Authenticates and encrypts in one round trip|Skips certificates entirely|Runs over UDP instead of TCP',
  'Why do browsers refuse expired certificates with no click-through?|The identity claim failed|They prefer HTTP|To save battery',
  'HTTP/2 reduces head-of-line blocking by…|Multiplexing framed streams on one connection|Opening fifty connections|Disabling TCP',
  'What can still stall every HTTP/2 stream at once?|A lost TCP packet|A long URL|A small browser cache',
  'A reverse proxy typically…|Terminates TLS and routes to app servers|Runs inside the browser|Replaces DNS',
  'Which header is spoofable and trusted only from your own proxy IPs?|X-Forwarded-For|Content-Type|ETag',
  '429 and 503 responses should include…|Retry-After|A new URL|Set-Cookie',
  'What does the browser combine to build the render tree?|DOM and CSSOM|Network and GPU|HTML and TLS keys',
  'Why is CSS render-blocking?|Unstyled HTML would paint wrong|CSS files are always large|The DOM needs CSS to parse',
  'Hydration is…|Attaching event handlers to server-rendered HTML|Downloading images early|Renewing certificates',
  'A hydration mismatch causes…|The client to discard the markup and re-render|A DNS lookup|A new TCP handshake',
];

// challenges: incident-style drill pairs [symptom, smallest safe fix].
export const challenges: [string, string][] = [
  ['Users on a shared kiosk see the previous user\'s account page', 'Serve every per-user response with cache-control: private, no-store and audit the CDN rules for that path'],
  ['New asset deployed, but half the users still see the old one', 'Give fingerprinted files a long max-age under a new URL each release and keep HTML at max-age=0'],
  ['Page load stalls for about a second before the first request even appears', 'Check for lost SYNs and TLS retries on high-RTT links; enable TLS 1.3 and connection reuse'],
  ['Every asset opens its own connection and pages feel slow on poor networks', 'Serve HTTP/2 or HTTP/3 so streams multiplex over one connection'],
  ['App servers keep crashing and users mostly see errors anyway', 'Put a reverse proxy in front of the farm to end TLS, run health checks and fail over'],
  ['The page paints but buttons do nothing for several seconds', 'Shrink and defer the bundle, hydrate only interactive islands, and measure TTI'],
];

// glossary: [term, one-line definition]
export const glossary: [string, string][] = [
  ['origin', 'The server that actually owns the content a URL names'],
  ['round trip (RTT)', 'One message to a peer plus its answer back; the atomic unit of network latency'],
  ['ETag', 'A fingerprint a server stamps on a response so clients can ask whether anything changed'],
  ['304 Not Modified', 'The answer to a successful revalidation: keep your stored copy, no body follows'],
  ['TLS handshake', 'The exchange that verifies the server\'s identity and derives encryption keys'],
  ['ECDHE', 'Key exchange that derives a shared secret without transmitting it, giving forward secrecy'],
  ['multiplexing', 'Interleaving many requests and responses over one connection, tagged by stream id'],
  ['head-of-line blocking', 'One stalled item holding back everything behind it in the same queue'],
  ['reverse proxy', 'A server in front of the app farm that ends TLS, routes, balances and absorbs failures'],
  ['critical rendering path', 'The ordered pipeline from HTML and CSS bytes to first painted pixels'],
  ['hydration', 'Attaching event handlers and state to server-rendered HTML so it becomes interactive'],
  ['TTI', 'Time to Interactive: when the page both paints and responds to input'],
];

// project: [goal, step, step, step, step, doneWhen]
export const project: string[] = [
  'Build a request-tracer page that shows every stage of one click',
  'Parse a URL into scheme, host, path, query and fragment with the URL API',
  'Fetch the page with fetch() and display the status plus selected response headers',
  'Cache every response in a Map, revalidate stale entries, and time long tasks with PerformanceObserver',
  'Done when: a second visit to the same URL shows hits, revalidations and zero avoidable round trips',
];

// builder: same shape, harder.
export const builder: string[] = [
  'Turn the tracer into a waterfall view for thirty assets',
  'Model the six-connection HTTP/1.1 limit and an HTTP/2 multiplexed mode side by side',
  'Show TCP plus TLS setup cost per connection and highlight every reused one',
  'Add packet-loss simulation that stalls all HTTP/2 streams at once',
  'Done when: switching protocols visibly changes the waterfall for the same asset list',
];

// stretch: same shape, hardest.
export const stretch: string[] = [
  'Simulate a CDN edge in front of your tracer',
  'Fake a TLS session as state: identity, verified chain, derived key — no real crypto',
  'Serve stale-while-revalidate and count the background refreshes',
  'Break hydration deliberately with a server/client mismatch and log the re-render',
  'Done when: the trace explains which layer absorbed or caused each measured delay',
];

// current: researched, dated notes [headline, what changed & why it matters, source title, url].
export const current: [string, string, string, string][] = [
  [
    'HTTP/3 now carries a large share of web traffic',
    'RFC 9114 finalized HTTP/3 over QUIC in 2022 and adoption has grown steadily as CDNs enable it. It exists because of the exact limit this course ends on: one lost TCP packet stalling every HTTP/2 stream.',
    'RFC 9114: HTTP/3',
    'https://www.rfc-editor.org/rfc/rfc9114',
  ],
  [
    'TLS certificate lifetimes are shrinking toward weeks',
    'Let\'s Encrypt now offers six-day certificates alongside its 90-day default, and browser/CA policy is pushing maximum lifetimes down. The TLS verify step in this course never changes; what changes is that renewal must be fully automated.',
    'Let\'s Encrypt — Certificate Lifetime Rationale and Plans',
    'https://letsencrypt.org/docs/cert-lifetimes',
  ],
  [
    'immutable caching changed the 304 story for hashed assets',
    'Fingerprinted files pair cache-control: immutable with a new URL per release, so browsers skip revalidation entirely. The conditional-request 304 path from the cache lesson is now mostly an HTML-and-API concern.',
    'MDN Web Docs — HTTP caching',
    'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching',
  ],
];

// labs: one slider simulator per course (merged into the shared registry).
export const labs: Lab[] = [
  {
    title: 'Cache-hit waterfall',
    inputs: [
      ['Assets', 5, 60, 30],
      ['Cache hit rate (%)', 0, 100, 50, 5],
      ['RTT per fetch (ms)', 10, 400, 80, 10],
    ],
    run: ([assets = 30, hit = 50, rtt = 80]) => {
      const misses = Math.round(assets * (1 - hit / 100));
      const batches = Math.ceil(misses / 6);
      const networkMs = batches * rtt;
      const diskMs = assets * 5;
      return {
        rows: [
          ['Cache misses', misses],
          ['Parallel batches (6 conns)', batches],
          ['Total page time', networkMs + diskMs, 'ms'],
        ],
        note:
          hit >= 95
            ? 'Near 100% the cliff disappears: one asset leaving the network often no longer removes a whole batch, so extra hits stop paying.'
            : 'Misses share six connections, so total time falls in whole-RTT steps, not smoothly — the tipping points are the batch boundaries.',
      };
    },
  },
];

// exercises: one in-browser JS kata per course (merged into the shared registry).
export const exercises: Exercise[] = [
  {
    task: 'Parse a URL string into its scheme, host and path — the way the browser splits it before the request line is written.',
    starter: `function parseUrl(url) {\n  // your code here\n}`,
    solution: `function parseUrl(url) {\n  const noHash = url.split("#")[0];\n  const schemeEnd = noHash.indexOf("://");\n  const scheme = noHash.slice(0, schemeEnd);\n  const rest = noHash.slice(schemeEnd + 3);\n  const slash = rest.indexOf("/");\n  const host = slash === -1 ? rest : rest.slice(0, slash);\n  const path = slash === -1 ? "/" : rest.slice(slash);\n  return { scheme, host, path };\n}`,
    tests: [
      ['parseUrl("https://blog.example.com/posts/42?lang=en#comments")', { scheme: 'https', host: 'blog.example.com', path: '/posts/42?lang=en' }],
      ['parseUrl("http://x.com")', { scheme: 'http', host: 'x.com', path: '/' }],
      ['parseUrl("https://a.b/c/d")', { scheme: 'https', host: 'a.b', path: '/c/d' }],
    ],
  },
];
