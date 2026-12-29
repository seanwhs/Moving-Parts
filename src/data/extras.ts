/** Per course: use cases ("who: what"), then questions ("question|correct|wrong|wrong"). */
export const extras: Record<string, { uses: string[]; quiz: string[] }> = {
  'agent-loop': {
    uses: ['Support desk: look up an order, then draft a reply for approval', 'Software teams: read a failing test, edit code, rerun', 'Operations: gather logs and summarize a likely cause'],
    quiz: ['Who actually runs a tool?|Your program|The model itself|The tokenizer', 'What should happen when a tool fails?|Return the error to the model|Hide it|Delete the history', 'What stops a runaway loop?|A hard step or budget limit|A longer prompt|A higher temperature', 'What does compaction do?|Summarizes history to free space|Retrains the model|Compresses the network traffic'],
  },
  'llm-internals': {
    uses: ['Cost planning: estimate token counts before launch', 'Search: find related support tickets by embedding', 'Writing tools: tune temperature for drafts or strict extraction'],
    quiz: ['What does a model read?|Token ids|Single letters only|Audio of words', 'What does cosine similarity compare?|Direction of vectors|Length of texts|Number of tokens', 'What turns attention scores into weights?|Softmax|BPE|Hashing', 'Lowering temperature makes output…|More predictable|More random|Longer'],
  },
  'rag-grounding': {
    uses: ['HR: answer policy questions with citations', 'Legal: find relevant contract clauses', 'Product support: answer from current manuals'],
    quiz: ['Why retrieve documents?|To supply facts the model may lack|To retrain it|To shrink the model', 'Where should access control apply?|In retrieval|Only in the prompt|In the browser cache', 'What does a reranker do?|Rescores a short candidate list|Splits documents|Creates citations', 'A document changed. What next?|Re-index it|Raise temperature|Nothing, ever'],
  },
  'db-row': {
    uses: ['Online shops: find one customer by email', 'Dashboards: list recent orders per account', 'On-call: explain a suddenly slow query'],
    quiz: ['Who chooses the access path?|The planner|The client driver|The disk', 'Without a useful index the database often…|Scans the table|Refuses the query|Creates one itself', 'Why keep a B-tree balanced?|Lookups stay a few pages deep|To encrypt rows|To avoid all writes', 'What shows the chosen plan?|EXPLAIN|DESCRIBE USER|COMMIT'],
  },
  'load-balancer': {
    uses: ['Ticket sales: absorb a launch spike', 'APIs: replace servers without downtime', 'SaaS: route around a failed zone'],
    quiz: ['Round robin assumes…|Similar servers and requests|Sticky users|One server', 'Which suits uneven request times?|Least connections|IP hash|Alphabetical order', 'What removes a dead server?|Health checks|DNS comments|Cookies', 'What frees users from one server?|A shared session store|A longer timeout|More memory on one box'],
  },
  'http-request': {
    uses: ['Web performance: cut time to first paint', 'Debugging: read status codes and headers', 'Security: terminate TLS at a proxy'],
    quiz: ['What comes before TLS over TCP?|The TCP handshake|Rendering|Hydration', 'What does a 304 mean?|Reuse the cached copy|Server crashed|Page moved', 'What does HTTP/2 add?|Multiplexed streams|A new URL format|Built-in databases', 'What is hydration?|Attaching behavior to server HTML|Compressing images|Renewing certificates'],
  },
  dns: {
    uses: ['Migrations: lower TTLs ahead of a move', 'Email: publish mail and verification records', 'Incidents: trace why a name resolves wrongly'],
    quiz: ['Who holds the final answer?|The authoritative server|The browser tab|The root alone', 'What does TTL control?|How long to cache|Packet size|Password age', 'Why can a new record seem missing?|A cached negative answer|TLS expiry|A full disk', 'What detects forged records?|DNSSEC validation|Round robin|A shorter name'],
  },
  'git-internals': {
    uses: ['Recovery: bring back a commit after a bad reset', 'Review: keep history readable', 'Releases: tag the exact snapshot shipped'],
    quiz: ['A branch is…|A movable pointer to a commit|A copy of all files|A server', 'What stores filenames?|Trees|Blobs|Hashes alone', 'Rebase does what?|Replays commits on a new base|Deletes the remote|Only downloads', 'Which helps recover lost work?|reflog|gitignore|fetch --help'],
  },
  caching: {
    uses: ['News sites: serve a viral page from the edge', 'Shops: cache product details', 'Code tuning: access memory in order'],
    quiz: ['The main risk of caching is…|Stale data|Too much accuracy|No network', 'On a miss, what happens?|Fetch from the source|Return nothing forever|Drop the user', 'After a database write you should…|Invalidate the cached key|Raise the TTL|Restart the CPU', 'What does a TTL do?|Expires an entry by time|Encrypts it|Counts users'],
  },
  queues: {
    uses: ['Media: transcode uploads in the background', 'Shops: send receipts after checkout', 'Billing: retry failed webhooks safely'],
    quiz: ['A queue best absorbs…|Short bursts|Permanent overload|Syntax errors', 'At-least-once delivery means…|Duplicates can happen|Never any duplicates|Messages may not be resent', 'What makes retries safe?|Idempotency|Bigger messages|No acknowledgments', 'Where do repeatedly failing messages go?|A dead-letter queue|The first position|The DNS cache'],
  },
  replication: {
    uses: ['Banking: fail over without losing confirmed writes', 'Global apps: read from a nearby copy', 'Analytics: move heavy reads to a replica'],
    quiz: ['Synchronous replication trades…|Latency for less loss risk|Disk for color|Reads for DNS', 'Why might a user see old data?|Replica lag|Too many indexes|A short URL', 'Is a replica a backup?|No, mistakes replicate too|Yes, always|Only on weekends', 'Who elects a leader?|A majority|Any single node|The client'],
  },
  containers: {
    uses: ['CI: build and test in a clean environment', 'Platforms: run many services on shared hosts', 'Releases: ship the same image to every stage'],
    quiz: ['Containers on one host share…|The kernel|One process tree view|One writable layer', 'What caps memory use?|cgroups|Namespaces|Image tags', 'What speeds rebuilds?|Cached unchanged layers|One giant step|Deleting the cache', 'Who places a pod on a node?|The scheduler|The image|The end user'],
  },
};
