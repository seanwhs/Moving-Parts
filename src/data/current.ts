/** Research notes, checked 29 December 2026 and 1 January 2027. Each: [headline, note, source title, url]. */
const owasp: string[] = ['Agent and LLM security lists', 'OWASP published a 2026 Top 10 for LLM applications, with prompt injection still first. Autonomous agents have a separate Top 10. Try it: put a hostile instruction in a tool result or document and see what your app does.', 'OWASP LLM Top 10 (2026)', 'https://genai.owasp.org/2026/08/03/owasp-genai-llm-top-10-2026'];
const agentic: string[] = ['Threats specific to agents', 'Tools, memory and multi-step actions add risks. Limit permissions and require approval for actions that are hard to undo.', 'OWASP Top 10 for Agentic Applications', 'https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/'];

// New courses carry their researched notes in their extras modules.
import { current as structuredoutputCurrent } from './courses/structured-output/extras';
import { current as transactionsCurrent } from './courses/transactions/extras';
import { current as evalsguardrailsCurrent } from './courses/evals-guardrails/extras';
import { current as ratelimitingCurrent } from './courses/rate-limiting/extras';
import { current as cachingCurrent } from './courses/caching/extras';
import { current as queuesCurrent } from './courses/queues/extras';
import { current as replicationCurrent } from './courses/replication/extras';
import { current as containersCurrent } from './courses/containers/extras';

export const current: Record<string, string[][]> = {
  'agent-loop': [
    owasp,
    agentic,
    ['Prompt-caching pricing moves', 'Providers now discount cached reads roughly 90% versus base input pricing and bill a smaller premium on cache writes. Check the current price sheet before modeling agent costs — the lesson lab uses 10% as the read price.', 'Anthropic docs: Prompt caching', 'https://docs.claude.com/en/docs/build-with-claude/prompt-caching'],
  ],
  'llm-internals': [
    owasp,
    ['BPE is the dominant tokenizer family', 'The Sennrich et al. approach — start from bytes, merge the most frequent adjacent pair, repeat — underlies GPT-family tokenizers. Vocabulary size is a training-time choice, not a natural constant.', 'BPE paper (Sennrich et al.)', 'https://arxiv.org/abs/1508.07909'],
    ['Attention weights are not explanations', 'The Illustrated Transformer popularized reading attention maps, but follow-up research warns that high weights do not prove a causal attribution. Treat them as a hint, not an explanation.', 'The Illustrated Transformer', 'https://jalammar.github.io/illustrated-transformer/'],
  ],
  'rag-grounding': [
    owasp,
    ['RAG is a shape, not a product', 'The Lewis et al. paper framed generation as two steps: retrieve, then read. Modern assistants keep that shape — chunk size, k and reranking are where implementations actually differ.', 'Retrieval-Augmented Generation paper (Lewis et al.)', 'https://arxiv.org/abs/2005.11401'],
    ['Rerank quality beats index size', "Cohere's rerank guide documents the two-stage pattern: a fast retriever proposes candidates, a cross-encoder rescores them. Teams report better answers from 50 well-reranked candidates than from 10 raw nearest neighbors.", 'Cohere: Rerank guide', 'https://docs.cohere.com/docs/rerank-guide'],
    ['Production RAG is an operations problem', "LlamaIndex's production guidance centers on ingestion quality, metadata and evaluation loops — the failures are operational (stale indexes, unmonitored drift), not architectural.", 'LlamaIndex: Production RAG practices', 'https://docs.llamaindex.ai/en/stable/optimizing/production_rag/'],
  ],
  'db-row': [
    ['PostgreSQL 18 skip scan', 'A multicolumn B-tree can now serve more queries that lack an equality condition on a leading column. It is a planner choice, so compare plans on your version.', 'PostgreSQL 18 release notes', 'https://www.postgresql.org/docs/release/18/'],
    ['uuidv7 lands in PostgreSQL 18', 'Time-ordered UUIDs append into B-trees instead of scattering inserts across pages — a real write-amplification win for index-heavy tables.', 'PostgreSQL 18 release notes', 'https://www.postgresql.org/docs/release/18/'],
  ],
  'load-balancer': [
    ['Know which health checks you have', 'NGINX Open Source offers passive checks, which judge servers by real traffic. Its periodic active probes are an NGINX Plus feature. Check this before the health check project.', 'NGINX: active or passive health checks', 'https://www.f5.com/company/blog/nginx/active-or-passive-health-checks-which-is-right-for-you.html'],
    ['QUIC changes what the balancer sees', 'HTTP/3 rides on QUIC over UDP, so connection state lives inside the encryption instead of a TCP socket. Load balancers need QUIC-aware passthrough or termination, and connection draining works differently.', 'RFC 9114: HTTP/3', 'https://www.rfc-editor.org/rfc/rfc9114'],
    ['Least-outstanding-requests', 'AWS added least-outstanding-requests routing, which counts in-flight requests per target rather than open connections — closer to real load for mixed-speed traffic.', 'AWS: Application Load Balancer', 'https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html'],
  ],
  'http-request': [
    ['HTTP/3 runs on QUIC', "HTTP/3 (RFC 9114) uses QUIC over UDP, which combines the transport and TLS 1.3 handshakes. A new connection saves a round trip, and one stream's lost packet need not stall the others.", 'RFC 9114: HTTP/3', 'https://www.rfc-editor.org/rfc/rfc9114'],
    ['Certificate lifetimes are shrinking', "Let's Encrypt is shortening default certificate lifetimes toward 6 days with automation-first issuance. Renewal must be a cron job, never a calendar reminder.", "Let's Encrypt: Certificate Lifetime Rationale and Plans", 'https://letsencrypt.org/docs/cert-lifetimes'],
    ['Immutable caching wins builds', 'Content-hashed asset filenames plus Cache-Control: immutable keep caches correct without revalidation round trips — the pattern behind instant multi-second savings on repeat visits.', 'MDN: HTTP caching', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching'],
  ],
  dns: [
    ['HTTPS records arrive (RFC 9460)', 'SVCB/HTTPS record types let a domain advertise alternative endpoints and transport hints in DNS itself, enabling faster connection setup and better failover.', 'RFC 9460: Service Binding and Parameter Specification', 'https://www.rfc-editor.org/rfc/rfc9460'],
    ['Negative caching is standardized behavior', "RFC 2308 defines how resolvers cache NXDOMAIN answers using the SOA minimum field. A missing record really does 'stick' — plan record creation ahead of traffic.", 'RFC 2308: Negative Caching of DNS Queries', 'https://www.rfc-editor.org/rfc/rfc2308'],
    ['DNS over HTTPS spreads', 'DoH and DoT encrypt resolver traffic, changing what middleboxes can see — and moving the trust point from the network path to the resolver you configure.', 'Cloudflare: What is DNS?', 'https://www.cloudflare.com/learning/dns/what-is-dns/'],
  ],
  'git-internals': [
    ['SHA-256 is planned, with a catch', 'Git 3.0 is planned to use SHA-256 for new repositories, but had no confirmed release date when checked. Avoid code that assumes hashes are 40 characters.', 'Git 3.0 status', 'https://www.deployhq.com/blog/git-3-0-on-the-horizon-what-git-users-need-to-know-about-the-next-major-release'],
    ['Objects are forever', 'Pro Git documents that objects are immutable and content-addressed: fixing a leaked secret means rewriting history, not deleting a file. Rotate first, clean after.', 'Pro Git: Git Objects', 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects'],
    ['Refs are cheap, history is policy', 'Branches are 41-byte files; protection comes from server-side rules, not from git itself. Design branch policy around the DAG, not around filenames.', 'Pro Git: Git References', 'https://git-scm.com/book/en/v2/Git-Internals-Git-References'],
  ],
  containers: [['Resize pods in place', 'Kubernetes 1.35 made in-place CPU and memory resizing stable, often without restarting the container.', 'Kubernetes blog', 'https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/']],

};

for (const [id, extra] of Object.entries({
  'structured-output': structuredoutputCurrent,
  transactions: transactionsCurrent,
  'evals-guardrails': evalsguardrailsCurrent,
  'rate-limiting': ratelimitingCurrent,
  caching: cachingCurrent,
  queues: queuesCurrent,
  replication: replicationCurrent,
  containers: containersCurrent,
})) {
  current[id] = extra.map(([a, b, c, d]) => [a, b, c, d] as string[]);
}
