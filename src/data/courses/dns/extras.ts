/**
 * Practice data for "DNS: The Internet's Directory": use cases, quiz,
 * incident drills, glossary, projects, current notes, one lab and one
 * in-browser exercise. Verified against the lesson content of this folder.
 */
import type { Lab } from '../../labs';
import type { Exercise } from '../../exercises';

export const uses: string[] = [
  'Migration team: repoint a domain without hours of confusion',
  'On-call: prove why a new record is visible in one office but not another',
  'Email ops: keep SPF, DKIM and DMARC lookups correct and cached sanely',
  'Platform: make service-discovery lookups fast enough to matter',
  'Security: stop a phishing domain from resolving into your brand',
  'SRE: size resolvers for a launch-day query spike',
  'Web performance: shave first-byte latency by shortening CNAME chains',
  'Registrar admins: protect the zone with locks, 2FA and DNSSEC',
  'API owners: publish records clients can cache safely',
  'SRE: tune negative TTLs for churn-heavy subdomains',
  'Compliance: prove regulated names validate under DNSSEC',
  'Frontend: explain why a cold DNS lookup delays time-to-first-byte',
];

export const quiz: string[] = [
  'Who gives the final answer for a name?|The authoritative nameserver|The root|Your browser',
  'What does the recursive resolver do?|Walks the chain on your behalf and caches|Only caches, never queries|Signs the records',
  'What does a root server answer with?|A referral to the TLD servers|The IP of example.com|The web page itself',
  'TTL controls…|How long an answer may be cached|Query packet size|How long the record exists in the zone',
  'A cache hit means…|The resolver holds an unexpired answer|The site is offline|DNSSEC validated',
  'Negative caching stores…|NXDOMAIN answers for the negative TTL|Only successful answers|Registrar credentials',
  'A new subdomain seems missing. Most likely cause?|A cached NXDOMAIN that has not expired|The domain expired|TLS broke',
  '"DNS propagation" really means…|Each cache waiting out its own TTL|Servers pushing updates worldwide|The registry re-registering the domain',
  'Before a planned migration you should…|Lower TTLs a day ahead|Delete the zone|Disable all caching forever',
  'dig @1.1.1.1 example.com does what?|Queries that specific resolver|Downloads the zone file|Skips DNSSEC checks',
  'DNSSEC protects against…|Forged or tampered answers|Slow queries|Expired certificates',
  'What vouches for a .com zone’s signing key?|The TLD, via a DS record|Your registrar|The browser vendor',
  'An expired RRSIG causes…|SERVFAIL for validating resolvers|Faster lookups|Automatic re-signing',
  'NXDOMAIN means…|The name does not exist|The server is slow|The record is encrypted',
  'Cache hit versus miss latency:…|Hits answer in ~1-5ms, misses run the chain|They are identical|Misses are always faster',
  'A hijacked registrar account is stopped by…|Registrar locks and 2FA — not DNSSEC|Longer TTLs|A bigger resolver',
];

export const challenges: [string, string][] = [
  ['A new subdomain resolves for some staff and NXDOMAINs for others', 'A negative cache is still alive: find the longest negative TTL, wait it out, and lower the SOA minimum for next time'],
  ['After a provider migration, half the internet still hits the old IPs', 'Cached answers: verify per-resolver with dig, confirm the TTL you published, wait it out, and lower TTLs before the next change'],
  ['Resolver CPU spikes whenever marketing launches campaign subdomains', 'Churn-heavy negative lookups: shorten the negative TTL and pre-create wildcard or explicit records'],
  ['Users on one ISP see a phishing copy of your login page', 'Check DNSSEC validation on that path, rotate keys if compromised, report to the resolver operator, and enforce HSTS'],
  ['Your signed zone SERVFAILs for strict resolvers after a zone edit', 'Signature or DS mismatch: re-sign, verify RRSIG validity windows and the parent DS before publishing'],
  ['The first request to your API costs 300ms extra in some regions', 'Cold chain or deep CNAMEs: shorten the chain, tune TTLs, or move resolution closer with an anycast resolver'],
];

export const glossary: [string, string][] = [
  ['Stub resolver', 'The minimal DNS client in your OS; forwards questions to a recursive resolver'],
  ['Recursive resolver', 'Walks root, TLD, authoritative on the client’s behalf and caches answers'],
  ['Authoritative server', 'The nameserver holding the zone; the final word for its names'],
  ['Root servers', 'Thirteen anycast services that refer queries to the TLD layer'],
  ['TLD', 'Top-level domain registry (.com, .org) delegating to zone nameservers'],
  ['Referral', 'An NS answer that points one layer down instead of resolving'],
  ['TTL', 'Seconds a cached answer may be reused before it must be re-fetched'],
  ['Negative caching', 'Caching NXDOMAIN and NODATA answers for the SOA minimum interval'],
  ['NXDOMAIN', 'Authoritative statement that the name does not exist'],
  ['NODATA', 'The name exists but the requested record type has no value'],
  ['SOA minimum', 'The SOA field that sets how long negative answers may be cached'],
  ['DNSSEC', 'Cryptographic signing of DNS data so resolvers can detect forgery'],
  ['Chain of trust', 'Root signs TLD keys via DS, TLD signs the zone key, the zone signs records'],
];

export const project: string[] = [
  'Take one domain through a safe cutover, in a test zone',
  'Publish a record with TTL 3600 and watch the dig countdown decrease',
  'Lower the TTL to 300, wait out the old TTL once, then repoint the record',
  'Verify answers from three public resolvers, then enable DNSSEC and confirm the ad flag',
  'Done when zero resolvers serve a stale answer longer than one old-TTL interval',
];

export const builder: string[] = [
  'Trace a cold lookup with dig +trace and note every referral',
  'Measure resolver latency at TTL expiry versus mid-TTL',
  'Set a deliberate negative TTL on a test zone',
  'Create a record right after an NXDOMAIN and time how long the lie survives',
  'Done when you can predict, within seconds, when every cache will agree',
];

export const stretch: string[] = [
  'Simulate an on-path liar answering faster than the authority',
  'Observe a non-validating resolver accept the forgery',
  'Enable DNSSEC and watch the forged answer get rejected',
  'Expire a signature on purpose and document the SERVFAIL blast radius',
  'Done when you can explain why DNSSEC protects the directory and TLS still protects the endpoint',
];

export const current: [string, string, string, string][] = [
  [
    'SVCB and HTTPS records are now a published standard',
    'RFC 9460 lets a name advertise alternate endpoints and transport facts (HTTP/3, encrypted hello) directly in DNS, so browsers can skip round trips. Worth knowing before you design yet another lookup hop.',
    'RFC 9460: DNS SVCB and HTTPS Resource Records',
    'https://www.rfc-editor.org/rfc/rfc9460',
  ],
  [
    'Negative caching has a spec of its own',
    'RFC 2308 defines how long resolvers may cache NXDOMAIN and NODATA via the SOA minimum. Short negative TTLs are the sanctioned way to make newly created records appear fast.',
    'RFC 2308: Negative Caching of DNS Queries',
    'https://www.rfc-editor.org/rfc/rfc2308',
  ],
  [
    'Encrypted DNS is a browser default, not an opt-in',
    'DNS-over-HTTPS moves resolver traffic inside TLS, shrinking the on-path spoofing surface from the hijacking lesson — and hiding resolution from local network policy. Plan resolver choice and monitoring for it.',
    'Cloudflare Learning: What is DNS-over-HTTPS?',
    'https://www.cloudflare.com/learning/dns/dns-over-https/',
  ],
];

export const labs: Lab[] = [
  {
    title: 'The negative caching trap',
    inputs: [
      ['Positive TTL (s)', 60, 3600, 3600, 60],
      ['Negative TTL (s)', 60, 3600, 1800, 60],
      ['Queries per second', 1, 500, 50, 10],
    ],
    run: ([pos = 3600, neg = 1800, qps = 50]) => ({
      rows: [
        ['Worst NXDOMAIN window', neg, 's'],
        ['Resolver walks per day (missing name)', Math.round((qps * 86400) / neg)],
        ['Resolver walks per day (existing name)', Math.round((qps * 86400) / pos)],
      ],
      note: neg > 600
        ? 'Trap sprung: after you create the record, resolvers keep answering NXDOMAIN until the negative TTL expires — hours of a "missing" subdomain.'
        : 'Negative TTL under ten minutes: mistakes heal in minutes and new records appear fast. Watch the walk count climb as it shrinks.',
    }),
  },
];

export const exercises: Exercise[] = [
  {
    task: 'Resolver cache with negative answers: entries are { value, expires } for records and { neg: true, expires } for cached NXDOMAIN. Return the value, the string "NXDOMAIN" for a fresh negative entry, or undefined when nothing is cached or the entry has expired.',
    starter: 'function get(cache, name, now) {\n  // your code here\n}',
    solution: 'function get(cache, name, now) {\n  const e = cache[name];\n  if (!e || now >= e.expires) return undefined;\n  return e.neg ? "NXDOMAIN" : e.value;\n}',
    tests: [
      ['get({shop:{value:"1.2.3.4",expires:100}}, "shop", 50)', '1.2.3.4'],
      ['get({shop:{neg:true,expires:100}}, "shop", 50)', 'NXDOMAIN'],
      ['get({shop:{value:"1.2.3.4",expires:100}}, "shop", 100)', undefined],
      ['get({}, "shop", 10)', undefined],
    ],
  },
];
