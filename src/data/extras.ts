/** Per course: use cases ("who: what"), then questions ("question|correct|wrong|wrong"). */
// Expansion-wave course modules merge in here (see src/data/courses/*/extras.ts).
import { uses as ragUses, quiz as ragQuiz } from './courses/rag-grounding/extras';
import { uses as loadbalancerUses, quiz as loadbalancerQuiz } from './courses/load-balancer/extras';
import { uses as dnsUses, quiz as dnsQuiz } from './courses/dns/extras';
import { uses as httprequestUses, quiz as httprequestQuiz } from './courses/http-request/extras';
import { uses as llminternalsUses, quiz as llminternalsQuiz } from './courses/llm-internals/extras';
import { uses as structuredoutputUses, quiz as structuredoutputQuiz } from './courses/structured-output/extras';
import { uses as transactionsUses, quiz as transactionsQuiz } from './courses/transactions/extras';
import { uses as evalsguardrailsUses, quiz as evalsguardrailsQuiz } from './courses/evals-guardrails/extras';
import { uses as ratelimitingUses, quiz as ratelimitingQuiz } from './courses/rate-limiting/extras';
import { uses as cachingUses, quiz as cachingQuiz } from './courses/caching/extras';
import { uses as replicationUses, quiz as replicationQuiz } from './courses/replication/extras';
import { uses as containersUses, quiz as containersQuiz } from './courses/containers/extras';
import { uses as queuesUses, quiz as queuesQuiz } from './courses/queues/extras';
import { uses as gitinternalsUses, quiz as gitinternalsQuiz } from './courses/git-internals/extras';

const builtIn: Record<string, { uses: string[]; quiz: string[] }> = {
  'agent-loop': {
    uses: [
      'Support desk: look up an order, then draft a reply for approval',
      'Software teams: read a failing test, edit code, rerun',
      'Operations: gather logs and summarize a likely cause',
      'Data cleanup: dedupe and merge CRM records, with approval before each write',
      'QA: reproduce a bug report by reading the issue, checking out the commit, running the test',
      'Finance ops: reconcile invoices against a ledger and flag mismatches for a human',
      'DevEx: a migration agent that edits code, runs the suite, and rolls back on failure',
      'Security triage: sweep dependency advisories, propose pinned upgrades, open review PRs',
      'Research: gather sources with a web tool, summarize with citations, save notes to a file',
      'IT helpdesk: check device inventory, draft a step-by-step fix, apply it after sign-off',
    ],
    quiz: ['Who actually runs a tool?|Your program|The model itself|The tokenizer', 'What should happen when a tool fails?|Return the error to the model|Hide it|Delete the history', 'What stops a runaway loop?|A hard step or budget limit|A longer prompt|A higher temperature', 'What does compaction do?|Summarizes history to free space|Retrains the model|Compresses the network traffic', 'What does a tool schema tell the model?|Which inputs a tool accepts|How to train|Your password', 'When can tools run in parallel?|When they do not depend on each other|Always|Never', 'What reduces confident errors?|Checking claims against tool results|Longer answers|Removing tools', 'What drives agent cost?|Tokens sent over repeated turns|Screen size|File names',
      'Where does agent state live between model calls?|In your messages array|In the model weights|In the tokenizer cache',
      'What makes a tool description good?|Precise when-to-use notes and input schema|A very long name|An emoji list',
      'Why cap max_turns?|A lost loop burns money without progress|The API requires it|Context shrinks instead',
      'What should a tool return on partial success?|A structured, honest status the model can act on|An empty string|A raised exception only',
      'Parallel tool calls require that tools...|Have independent side effects|Share one name|Wait for each other',
      'Prompt caching works because...|The unchanged prefix is reused across calls|The model memorizes traffic|Context is free',
      'A model invents a tool name. You should...|Return a clear unknown-tool error into context|Silently ignore it|Retrain the model',
      'A multi-agent handoff should pass...|A compressed summary of the task state|The full raw history always|Nothing at all'],
  },
  'llm-internals': {
    uses: ['Cost planning: estimate token counts before launch', 'Search: find related support tickets by embedding', 'Writing tools: tune temperature for drafts or strict extraction'],
    quiz: ['What does a model read?|Token ids|Single letters only|Audio of words', 'What does cosine similarity compare?|Direction of vectors|Length of texts|Number of tokens', 'What turns attention scores into weights?|Softmax|BPE|Hashing', 'Lowering temperature makes output…|More predictable|More random|Longer', 'BPE builds its vocabulary by…|Merging frequent adjacent pairs|Sorting words|Random choice', 'What does top-p keep?|The smallest top set reaching p|Exactly p tokens|The least likely tokens', 'Why add position information?|To represent word order|To save memory|To tokenize', 'Approximate search trades…|Some recall for speed|Speed for spelling|Tokens for letters'],
  },
  'rag-grounding': {
    uses: ['HR: answer policy questions with citations', 'Legal: find relevant contract clauses', 'Product support: answer from current manuals'],
    quiz: ['Why retrieve documents?|To supply facts the model may lack|To retrain it|To shrink the model', 'Where should access control apply?|In retrieval|Only in the prompt|In the browser cache', 'What does a reranker do?|Rescores a short candidate list|Splits documents|Creates citations', 'A document changed. What next?|Re-index it|Raise temperature|Nothing, ever', 'Why overlap chunks?|To keep context across boundaries|To hide text|To skip embedding', 'What does hit rate measure?|Whether the right chunk is retrieved|Writing style|Server uptime', 'Queries and chunks need…|The same embedding model|The same length|The same author', 'Does a citation prove a claim?|No, check the source|Yes, always|Only if numbered'],
  },
  'db-row': {
    uses: [
      'Online shops: find one customer by email at login without a full scan',
      'Feeds: keyset-paginate a timeline by (created_at, id)',
      'Multi-tenancy: filter by org_id first so a composite index leads',
      'On-call: read EXPLAIN output and name the missing index',
      'Reporting: cover a dashboard query with an INCLUDE index',
      'Migrations: predict which queries a new index will and will not help',
      'Capacity: estimate table and index size from row counts',
      'Audits: prove a point lookup stays three page reads as the table grows',
    ],
    quiz: ['Who chooses the access path?|The planner|The client driver|The disk', 'Without a useful index the database often…|Scans the table|Refuses the query|Creates one itself', 'Why keep a B-tree balanced?|Lookups stay a few pages deep|To encrypt rows|To avoid all writes', 'What shows the chosen plan?|EXPLAIN|DESCRIBE USER|COMMIT', 'What do planner statistics estimate?|How many rows match|Network speed|User intent', 'A composite index is most useful when…|The leading column is filtered|Columns are reversed at random|The table is dropped', 'What does an index cost?|Extra space and slower writes|Nothing|Lost rows', 'What can an index-only scan avoid?|Some table page reads|Parsing SQL|Permissions',
      'Why do planner statistics go stale?|Data changes; ANALYZE runs on a schedule or by hand|The disk wears out|Indexes compress themselves',
      'What does CLUSTER do?|Physically reorder the table by an index|Drop indexes|Replicate rows',
      'A partial index fits best when...|Most queries share one filter value|Rows are tiny|Writes dominate',
      'Index-only scans still need...|A visibility check on recently changed pages|No pages at all|Full table locks',
      'Why does LIKE \'%term\' avoid the B-tree?|The pattern has no prefix to seek|Text is shorter|Collation changes',
      'What marks a covering index?|INCLUDE columns let the query skip the heap|It lives in memory|It is unique',
      'Fillfactor controls...|How packed pages are, leaving room for updates|Query timeout|Replica count',
      'BRIN indexes suit columns that are...|Naturally ordered, like timestamps|Random UUIDs|Very small'],
  },
  'load-balancer': {
    uses: ['Ticket sales: absorb a launch spike', 'APIs: replace servers without downtime', 'SaaS: route around a failed zone'],
    quiz: ['Round robin assumes…|Similar servers and requests|Sticky users|One server', 'Which suits uneven request times?|Least connections|IP hash|Alphabetical order', 'What removes a dead server?|Health checks|DNS comments|Cookies', 'What frees users from one server?|A shared session store|A longer timeout|More memory on one box', 'What grows as load nears capacity?|Queueing delay|Disk size|TTL', 'IP hash aims to…|Send a client to the same server|Encrypt traffic|Count cores', 'A risk of retries is…|Repeating a side effect|Shorter URLs|Fewer logs', 'Is one balancer enough?|No, it can fail too|Yes, always|Only at night'],
  },
  'http-request': {
    uses: ['Web performance: cut time to first paint', 'Debugging: read status codes and headers', 'Security: terminate TLS at a proxy'],
    quiz: ['What comes before TLS over TCP?|The TCP handshake|Rendering|Hydration', 'What does a 304 mean?|Reuse the cached copy|Server crashed|Page moved', 'What does HTTP/2 add?|Multiplexed streams|A new URL format|Built-in databases', 'What is hydration?|Attaching behavior to server HTML|Compressing images|Renewing certificates', 'Which part is not sent to the server?|The fragment|The path|The query', 'A reverse proxy sits…|In front of app servers|Inside the CSS|In the DNS root', '404 means…|Not found|Success|Server overload', 'What can delay first paint?|Blocking CSS|A cached logo|A short hostname'],
  },
  dns: {
    uses: ['Migrations: lower TTLs ahead of a move', 'Email: publish mail and verification records', 'Incidents: trace why a name resolves wrongly'],
    quiz: ['Who holds the final answer?|The authoritative server|The browser tab|The root alone', 'What does TTL control?|How long to cache|Packet size|Password age', 'Why can a new record seem missing?|A cached negative answer|TLS expiry|A full disk', 'What detects forged records?|DNSSEC validation|Round robin|A shorter name', 'A resolver usually asks the root for…|A referral onward|The web page|A password', 'NXDOMAIN means…|The name does not exist|The server is slow|TLS failed', 'Before a migration you should…|Lower the TTL early|Delete the zone|Disable caching everywhere', 'DNSSEC provides…|Authenticity of records|Query privacy|Load balancing'],
  },
  'git-internals': {
    uses: ['Recovery: bring back a commit after a bad reset', 'Review: keep history readable', 'Releases: tag the exact snapshot shipped'],
    quiz: ['A branch is…|A movable pointer to a commit|A copy of all files|A server', 'What stores filenames?|Trees|Blobs|Hashes alone', 'Rebase does what?|Replays commits on a new base|Deletes the remote|Only downloads', 'Which helps recover lost work?|reflog|gitignore|fetch --help', 'A commit points to…|A tree and parent commits|Only a filename|A branch list', 'Identical file content is…|Stored as one blob|Always copied|Rejected', 'git fetch changes your working files?|No|Yes, always|Only on Fridays', 'Risk of rebasing shared commits?|Others have diverging history|The disk is erased|Blobs become trees'],
  },
  caching: {
    uses: ['News sites: serve a viral page from the edge', 'Shops: cache product details', 'Code tuning: access memory in order'],
    quiz: ['The main risk of caching is…|Stale data|Too much accuracy|No network', 'On a miss, what happens?|Fetch from the source|Return nothing forever|Drop the user', 'After a database write you should…|Invalidate the cached key|Raise the TTL|Restart the CPU', 'What does a TTL do?|Expires an entry by time|Encrypts it|Counts users', 'Hit rate is…|Share of requests served by the cache|Cache size|Latency of a miss', 'A stampede is…|Many misses hitting the source together|A full disk|A DNS error', 'Which should not be shared publicly?|A private account page|A logo|A public stylesheet', 'CPU caches reward…|Data locality|Random access|Longer names'],
  },
  queues: {
    uses: ['Media: transcode uploads in the background', 'Shops: send receipts after checkout', 'Billing: retry failed webhooks safely'],
    quiz: ['A queue best absorbs…|Short bursts|Permanent overload|Syntax errors', 'At-least-once delivery means…|Duplicates can happen|Never any duplicates|Messages may not be resent', 'What makes retries safe?|Idempotency|Bigger messages|No acknowledgments', 'Where do repeatedly failing messages go?|A dead-letter queue|The first position|The DNS cache', 'Backpressure means…|Slowing or refusing producers|Deleting consumers|Encrypting messages', 'Acknowledge a message…|After its work is safely done|Before reading it|Never', 'Can a queue fix sustained overload?|No|Yes|Only with longer names', 'A rising oldest-message age means…|Consumers are falling behind|The queue is empty|Faster processing'],
  },
  replication: {
    uses: ['Banking: fail over without losing confirmed writes', 'Global apps: read from a nearby copy', 'Analytics: move heavy reads to a replica'],
    quiz: ['Synchronous replication trades…|Latency for less loss risk|Disk for color|Reads for DNS', 'Why might a user see old data?|Replica lag|Too many indexes|A short URL', 'Is a replica a backup?|No, mistakes replicate too|Yes, always|Only on weekends', 'Who elects a leader?|A majority|Any single node|The client', 'Async replication risks…|Losing recent writes on failover|Slower every write|No reads', 'With N=3, which overlaps?|W=2 and R=2|W=1 and R=1|W=1 and R=2', 'Fencing is used to…|Stop an old leader writing|Compress logs|Add indexes', 'Read-your-writes means…|You see your own update|Nobody else can read|Writes are optional'],
  },
  containers: {
    uses: ['CI: build and test in a clean environment', 'Platforms: run many services on shared hosts', 'Releases: ship the same image to every stage'],
    quiz: ['Containers on one host share…|The kernel|One process tree view|One writable layer', 'What caps memory use?|cgroups|Namespaces|Image tags', 'What speeds rebuilds?|Cached unchanged layers|One giant step|Deleting the cache', 'Who places a pod on a node?|The scheduler|The image|The end user', 'A namespace provides…|An isolated view|A memory cap|A faster CPU', 'An image is built from…|Layers|Virtual disks only|DNS records', 'Copy dependency files first to…|Reuse the install layer|Hide source code|Raise memory limits', 'A probe checks…|Container health|Image price|DNS TTL'],
  },

}

export const extras: Record<string, { uses: string[]; quiz: string[] }> = {
  ...builtIn,
  'rag-grounding': { uses: ragUses, quiz: ragQuiz },
  'load-balancer': { uses: loadbalancerUses, quiz: loadbalancerQuiz },
  'dns': { uses: dnsUses, quiz: dnsQuiz },
  'http-request': { uses: httprequestUses, quiz: httprequestQuiz },
  'git-internals': { uses: gitinternalsUses, quiz: gitinternalsQuiz },
  'llm-internals': { uses: llminternalsUses, quiz: llminternalsQuiz },
  'structured-output': { uses: structuredoutputUses, quiz: structuredoutputQuiz },
  transactions: { uses: transactionsUses, quiz: transactionsQuiz },
  'evals-guardrails': { uses: evalsguardrailsUses, quiz: evalsguardrailsQuiz },
  'rate-limiting': { uses: ratelimitingUses, quiz: ratelimitingQuiz },
  caching: { uses: cachingUses, quiz: cachingQuiz },
  queues: { uses: queuesUses, quiz: queuesQuiz },
  replication: { uses: replicationUses, quiz: replicationQuiz },
  containers: { uses: containersUses, quiz: containersQuiz },
};
