// Expansion-wave course modules merge in here (see src/data/courses/*/extras.ts).
import { challenges as ragCh, glossary as ragGl, project as ragPr } from './courses/rag-grounding/extras';
import { challenges as loadbalancerCh, glossary as loadbalancerGl, project as loadbalancerPr } from './courses/load-balancer/extras';
import { challenges as dnsCh, glossary as dnsGl, project as dnsPr } from './courses/dns/extras';
import { challenges as httprequestCh, glossary as httprequestGl, project as httprequestPr } from './courses/http-request/extras';
import { challenges as llminternalsCh, glossary as llminternalsGl, project as llminternalsPr } from './courses/llm-internals/extras';
import { challenges as structuredoutputCh, glossary as structuredoutputGl, project as structuredoutputPr } from './courses/structured-output/extras';
import { challenges as evalsguardrailsCh, glossary as evalsguardrailsGl, project as evalsguardrailsPr } from './courses/evals-guardrails/extras';
import { challenges as ratelimitingCh, glossary as ratelimitingGl, project as ratelimitingPr } from './courses/rate-limiting/extras';
import { challenges as cachingCh, glossary as cachingGl, project as cachingPr } from './courses/caching/extras';
import { challenges as queuesCh, glossary as queuesGl, project as queuesPr } from './courses/queues/extras';
import { challenges as replicationCh, glossary as replicationGl, project as replicationPr } from './courses/replication/extras';
import { challenges as containersCh, glossary as containersGl, project as containersPr } from './courses/containers/extras';
import { challenges as gitinternalsCh, glossary as gitinternalsGl, project as gitinternalsPr } from './courses/git-internals/extras';

const builtIn: Record<string, { challenges: string[][]; project: string[]; glossary: string[][] }> = {
 "agent-loop": {
  "challenges": [
   [
    "The agent calls one tool repeatedly",
    "Add a step limit, detect repeats and return a clearer tool error."
   ],
   [
    "It reports success but nothing changed",
    "Verify with a follow-up read; never trust the claim alone."
   ],
   [
    "Long sessions forget the first instruction",
    "Keep key instructions in a stable prefix and compact the rest."
   ],
   [
    "The agent reports success but the file was never saved",
    "Make write tools return a verifiable receipt, then confirm with a read-back step."
   ],
   [
    "Two agents overwrite each other's edits",
    "Serialize access per resource, or give each agent its own workspace and merge deliberately."
   ]
  ],
  "project": [
   "Build a to-do agent",
   "Define two tools",
   "Write the loop with a step cap",
   "Log every call",
   "Test a failing tool"
  ],
  "glossary": [
   [
    "Tool",
    "A function your program offers the model"
   ],
   [
    "Agent loop",
    "Call, act, observe, repeat"
   ],
   [
    "Context",
    "Everything the model sees in one request"
   ],
   [
    "Compaction",
    "Replacing history with a summary"
   ],
   [
    "Guardrail",
    "A limit enforced by code"
   ],
   [
    "stop_reason",
    "Why the model stopped: tool_use, end_turn, or a limit"
   ],
   [
    "tool_use",
    "The model's structured request to run one of your tools"
   ],
   [
    "tool_result",
    "Your function's output fed back into the conversation"
   ],
   [
    "Prompt caching",
    "Reusing the billed prefix of unchanged context"
   ],
   [
    "Handoff",
    "One agent passing the task to another with a summary"
   ]
  ]
 },
 "llm-internals": {
  "challenges": [
   [
    "Token costs are far above the estimate",
    "Count tokens on real samples, including history and formatting."
   ],
   [
    "Extraction gives different answers each run",
    "Lower temperature and validate the output."
   ],
   [
    "Search returns related but wrong items",
    "Test the embedding model on your own queries and add filters."
   ]
  ],
  "project": [
   "Build a tiny text search",
   "Embed twenty sentences",
   "Rank by cosine similarity",
   "Add ten test queries",
   "Record the misses"
  ],
  "glossary": [
   [
    "Token",
    "A chunk of text with an id"
   ],
   [
    "Embedding",
    "A vector representing an item"
   ],
   [
    "Attention",
    "Weighted mixing of information"
   ],
   [
    "Logit",
    "A raw score before softmax"
   ],
   [
    "Temperature",
    "A control on how peaked the odds are"
   ]
  ]
 },
 "rag-grounding": {
  "challenges": [
   [
    "The right document exists but is never found",
    "Check chunking and search results before touching the prompt."
   ],
   [
    "Answers cite outdated policy",
    "Re-index changes and remove retired documents."
   ],
   [
    "A user sees another team’s data",
    "Enforce permissions in the retrieval query."
   ]
  ],
  "project": [
   "Answer questions over your notes",
   "Split notes into chunks",
   "Index them",
   "Require cited ids",
   "Measure hit rate"
  ],
  "glossary": [
   [
    "Chunk",
    "A retrievable piece of a document"
   ],
   [
    "Grounding",
    "Basing answers on supplied sources"
   ],
   [
    "Reranker",
    "A second, finer ordering"
   ],
   [
    "Hit rate",
    "How often the right chunk appears"
   ],
   [
    "Drift",
    "The index falling behind its sources"
   ]
  ]
 },
 "db-row": {
  "challenges": [
   [
    "A query slowed as the table grew",
    "Run EXPLAIN and look for a scan that needs an index."
   ],
   [
    "An index exists but is ignored",
    "Check selectivity, column order, statistics and expressions."
   ],
   [
    "Writes slowed after adding many indexes",
    "Drop unused ones after checking real usage."
   ],
   [
    "The planner picked the index but the query got slower",
    "Compare plans with EXPLAIN (ANALYZE, BUFFERS); the lookup may be fine while the sort or heap fetches dominate."
   ],
   [
    "An index on lower(email) is never used",
    "Either index the expression or rewrite the predicate to the bare column."
   ]
  ],
  "project": [
   "Tune one query",
   "Load sample rows",
   "Record the plan",
   "Add an index",
   "Compare the plans"
  ],
  "glossary": [
   [
    "Plan",
    "The chosen steps for a query"
   ],
   [
    "Sequential scan",
    "Reading the whole table"
   ],
   [
    "B-tree",
    "A balanced search tree of pages"
   ],
   [
    "Selectivity",
    "The share of rows matched"
   ],
   [
    "Composite index",
    "An index on several columns"
   ],
   [
    "EXPLAIN",
    "The planner's chosen steps, printed"
   ],
   [
    "Page",
    "An 8 kB unit of table or index storage"
   ],
   [
    "Heap",
    "The table storage that indexes point into"
   ],
   [
    "Fillfactor",
    "How packed pages are, leaving update room"
   ],
   [
    "Selectivity",
    "The share of rows a predicate matches"
   ]
  ]
 },
 "load-balancer": {
  "challenges": [
   [
    "One server is hot while others idle",
    "Look for stickiness or uneven request cost."
   ],
   [
    "All servers were removed at once",
    "The health check may depend on a shared failing service."
   ],
   [
    "Errors spike during deploys",
    "Drain connections before stopping a server."
   ]
  ],
  "project": [
   "Balance two local servers",
   "Run two copies of a web app",
   "Add a proxy",
   "Stop one server",
   "Watch the failover"
  ],
  "glossary": [
   [
    "Upstream",
    "A server behind the balancer"
   ],
   [
    "Health check",
    "A probe of readiness"
   ],
   [
    "Affinity",
    "Keeping a client on one server"
   ],
   [
    "Draining",
    "Finishing work before removal"
   ],
   [
    "Failover",
    "Moving traffic off a failure"
   ]
  ]
 },
 "http-request": {
  "challenges": [
   [
    "A page is blank for seconds",
    "Inspect the waterfall for slow HTML and blocking assets."
   ],
   [
    "Users see an old script after release",
    "Use versioned filenames and revalidate the HTML."
   ],
   [
    "A browser reports a certificate error",
    "Check expiry, host name and the certificate chain."
   ]
  ],
  "project": [
   "Profile one page",
   "Record a waterfall",
   "Find the slowest request",
   "Improve it",
   "Measure again"
  ],
  "glossary": [
   [
    "URL",
    "The address of a resource"
   ],
   [
    "TLS",
    "Encryption and server authentication"
   ],
   [
    "Status code",
    "The outcome of a request"
   ],
   [
    "Proxy",
    "An intermediary server"
   ],
   [
    "Hydration",
    "Making server HTML interactive"
   ]
  ]
 },
 "dns": {
  "challenges": [
   [
    "A new subdomain fails for some users",
    "Check for cached negative answers and their lifetime."
   ],
   [
    "Mail goes missing after a move",
    "Verify MX and related records at the new provider."
   ],
   [
    "A site resolves differently in two places",
    "Compare authoritative answers, then cache ages."
   ]
  ],
  "project": [
   "Map a domain’s records",
   "Query address records",
   "Find the name servers",
   "Read the TTLs",
   "Draw the chain"
  ],
  "glossary": [
   [
    "Resolver",
    "The server that looks names up for you"
   ],
   [
    "Zone",
    "A managed part of the name tree"
   ],
   [
    "TTL",
    "How long a record may be cached"
   ],
   [
    "Authoritative",
    "The source of a zone’s records"
   ],
   [
    "DNSSEC",
    "Signatures that validate records"
   ]
  ]
 },
 "git-internals": {
  "challenges": [
   [
    "Commits vanished after a reset",
    "Find them in the reflog and create a branch there."
   ],
   [
    "A password was committed",
    "Rotate it first, then clean the history."
   ],
   [
    "A push is rejected",
    "Fetch and integrate the remote work before pushing."
   ]
  ],
  "project": [
   "Explore a repository",
   "Make two commits",
   "Inspect objects with cat-file",
   "Branch and merge",
   "Recover with reflog"
  ],
  "glossary": [
   [
    "Blob",
    "Stored file content"
   ],
   [
    "Tree",
    "A directory listing of names and ids"
   ],
   [
    "Commit",
    "A snapshot with parents"
   ],
   [
    "Ref",
    "A name pointing to an object"
   ],
   [
    "HEAD",
    "What is checked out now"
   ]
  ]
 },
 "caching": {
  "challenges": [
   [
    "Users see each other’s data",
    "Stop shared caching and include identity in the key."
   ],
   [
    "The database collapses when a key expires",
    "Coalesce misses and stagger expiry."
   ],
   [
    "Edits take an hour to appear",
    "Invalidate on write or shorten the TTL."
   ]
  ],
  "project": [
   "Add a cache to a slow call",
   "Time the call",
   "Cache the result",
   "Add expiry",
   "Test invalidation"
  ],
  "glossary": [
   [
    "Hit",
    "A request served from cache"
   ],
   [
    "Miss",
    "A request sent to the source"
   ],
   [
    "Eviction",
    "Removing an entry to make room"
   ],
   [
    "Invalidation",
    "Marking a copy unusable"
   ],
   [
    "Stampede",
    "Many simultaneous misses"
   ]
  ]
 },
 "queues": {
  "challenges": [
   [
    "The backlog grows every afternoon",
    "Compare arrival and processing rates, then add capacity or throttle."
   ],
   [
    "Customers get two emails",
    "Make the consumer idempotent."
   ],
   [
    "One message blocks the line",
    "Cap retries and dead-letter it."
   ]
  ],
  "project": [
   "Send jobs to a worker",
   "Publish ten jobs",
   "Kill the worker midway",
   "Verify redelivery",
   "Deduplicate"
  ],
  "glossary": [
   [
    "Producer",
    "The sender of messages"
   ],
   [
    "Consumer",
    "The processor of messages"
   ],
   [
    "Ack",
    "Confirmation that work is done"
   ],
   [
    "Backpressure",
    "Pushing overload upstream"
   ],
   [
    "Dead letter",
    "A message set aside after failures"
   ]
  ]
 },
 "replication": {
  "challenges": [
   [
    "A saved change disappears on refresh",
    "Route that read to the primary or a caught-up replica."
   ],
   [
    "Two nodes both accept writes",
    "Fence the old leader and reconcile carefully."
   ],
   [
    "Replica lag keeps growing",
    "Check replay capacity, long queries and the network."
   ]
  ],
  "project": [
   "Rehearse a failover",
   "Start a primary and replica",
   "Write rows",
   "Promote the replica",
   "Note what was lost"
  ],
  "glossary": [
   [
    "Primary",
    "The node accepting writes"
   ],
   [
    "Replica",
    "A node copying changes"
   ],
   [
    "Lag",
    "How far a replica trails"
   ],
   [
    "Quorum",
    "The votes or copies required"
   ],
   [
    "Failover",
    "Promoting a replacement"
   ]
  ]
 },
 "containers": {
  "challenges": [
   [
    "A container exits immediately",
    "Read its logs and check the main process."
   ],
   [
    "It is killed under load",
    "Check memory limits and actual usage."
   ],
   [
    "Builds take ten minutes",
    "Order steps so dependencies stay cached."
   ]
  ],
  "project": [
   "Containerize a small app",
   "Write an image recipe",
   "Build twice",
   "Set limits",
   "Add a health probe"
  ],
  "glossary": [
   [
    "Image",
    "A read-only package of layers"
   ],
   [
    "Container",
    "A running isolated process"
   ],
   [
    "cgroup",
    "A resource control group"
   ],
   [
    "Namespace",
    "An isolated view of the system"
   ],
   [
    "Pod",
    "One or more containers scheduled together"
   ]
  ]
 }

}

export const practice: Record<string, { challenges: string[][]; project: string[]; glossary: string[][] }> = {
  ...builtIn,
  'rag-grounding': {
    challenges: [
      ...builtIn['rag-grounding']!.challenges,
      ...ragCh.map(([a, b]) => [a, b] as string[]),
    ],
    project: [...ragPr],
    glossary: [
      ...builtIn['rag-grounding']!.glossary,
      ...ragGl.map(([t, m]) => [t, m] as string[]),
    ],
  },
  'load-balancer': {
    challenges: [...builtIn['load-balancer']!.challenges, ...loadbalancerCh.map(([a, b]) => [a, b] as string[])],
    project: [...loadbalancerPr],
    glossary: [...builtIn['load-balancer']!.glossary, ...loadbalancerGl.map(([t, m]) => [t, m] as string[])],
  },
  'dns': {
    challenges: [...builtIn['dns']!.challenges, ...dnsCh.map(([a, b]) => [a, b] as string[])],
    project: [...dnsPr],
    glossary: [...builtIn['dns']!.glossary, ...dnsGl.map(([t, m]) => [t, m] as string[])],
  },
  'http-request': {
    challenges: [...builtIn['http-request']!.challenges, ...httprequestCh.map(([a, b]) => [a, b] as string[])],
    project: [...httprequestPr],
    glossary: [...builtIn['http-request']!.glossary, ...httprequestGl.map(([t, m]) => [t, m] as string[])],
  },
  'llm-internals': {
    challenges: [...builtIn['llm-internals']!.challenges, ...llminternalsCh.map(([a, b]) => [a, b] as string[])],
    project: [...llminternalsPr],
    glossary: [...builtIn['llm-internals']!.glossary, ...llminternalsGl.map(([t, m]) => [t, m] as string[])],
  },
  'structured-output': {
    challenges: structuredoutputCh.map(([a, b]) => [a, b] as string[]),
    project: [...structuredoutputPr],
    glossary: structuredoutputGl.map(([t, m]) => [t, m] as string[]),
  },
  'evals-guardrails': {
    challenges: evalsguardrailsCh.map(([a, b]) => [a, b] as string[]),
    project: [...evalsguardrailsPr],
    glossary: evalsguardrailsGl.map(([t, m]) => [t, m] as string[]),
  },
  'rate-limiting': {
    challenges: ratelimitingCh.map(([a, b]) => [a, b] as string[]),
    project: [...ratelimitingPr],
    glossary: ratelimitingGl.map(([t, m]) => [t, m] as string[]),
  },
  caching: {
    challenges: [...builtIn['caching']!.challenges, ...cachingCh.map(([a, b]) => [a, b] as string[])],
    project: [...cachingPr],
    glossary: [...builtIn['caching']!.glossary, ...cachingGl.map(([t, m]) => [t, m] as string[])],
  },
  queues: {
    challenges: [...builtIn['queues']!.challenges, ...queuesCh.map(([a, b]) => [a, b] as string[])],
    project: [...queuesPr],
    glossary: [...builtIn['queues']!.glossary, ...queuesGl.map(([t, m]) => [t, m] as string[])],
  },
  replication: {
    challenges: [...builtIn['replication']!.challenges, ...replicationCh.map(([a, b]) => [a, b] as string[])],
    project: [...replicationPr],
    glossary: [...builtIn['replication']!.glossary, ...replicationGl.map(([t, m]) => [t, m] as string[])],
  },
  containers: {
    challenges: [...builtIn['containers']!.challenges, ...containersCh.map(([a, b]) => [a, b] as string[])],
    project: [...containersPr],
    glossary: [...builtIn['containers']!.glossary, ...containersGl.map(([t, m]) => [t, m] as string[])],
  },
  'git-internals': {
    challenges: [...builtIn['git-internals']!.challenges, ...gitinternalsCh.map(([a, b]) => [a, b] as string[])],
    project: [...gitinternalsPr],
    glossary: [...builtIn['git-internals']!.glossary, ...gitinternalsGl.map(([t, m]) => [t, m] as string[])],
  }
};
