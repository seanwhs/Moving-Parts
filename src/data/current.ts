/** Research notes, checked 29 December 2026. Each: [headline, note, source title, url]. */
const owasp: string[] = ['Agent and LLM security lists', 'OWASP published a 2026 Top 10 for LLM applications, with prompt injection still first. Autonomous agents have a separate Top 10. Try it: put a hostile instruction in a tool result or document and see what your app does.', 'OWASP LLM Top 10 (2026)', 'https://genai.owasp.org/2026/08/03/owasp-genai-llm-top-10-2026'];
const agentic: string[] = ['Threats specific to agents', 'Tools, memory and multi-step actions add risks. Limit permissions and require approval for actions that are hard to undo.', 'OWASP Top 10 for Agentic Applications', 'https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/'];

export const current: Record<string, string[][]> = {
  'agent-loop': [owasp, agentic],
  'llm-internals': [owasp],
  'rag-grounding': [owasp],
  'db-row': [['PostgreSQL 18 skip scan', 'A multicolumn B-tree can now serve more queries that lack an equality condition on a leading column. It is a planner choice, so compare plans on your version.', 'PostgreSQL 18 release notes', 'https://www.postgresql.org/docs/release/18/']],
  'load-balancer': [['Know which health checks you have', 'NGINX Open Source offers passive checks, which judge servers by real traffic. Its periodic active probes are an NGINX Plus feature. Check this before the health check project.', 'NGINX: active or passive health checks', 'https://www.f5.com/company/blog/nginx/active-or-passive-health-checks-which-is-right-for-you.html']],
  'http-request': [['HTTP/3 runs on QUIC', 'HTTP/3 (RFC 9114) uses QUIC over UDP, which combines the transport and TLS 1.3 handshakes. A new connection saves a round trip, and one stream’s lost packet need not stall the others.', 'HTTP/3 overview', 'https://http.dev/3']],
  'git-internals': [['SHA-256 is planned, with a catch', 'Git 3.0 is planned to use SHA-256 for new repositories, but had no confirmed release date when checked. Avoid code that assumes hashes are 40 characters.', 'Git 3.0 status', 'https://www.deployhq.com/blog/git-3-0-on-the-horizon-what-git-users-need-to-know-about-the-next-major-release']],
  containers: [['Resize pods in place', 'Kubernetes 1.35 made in-place CPU and memory resizing stable, often without restarting the container.', 'Kubernetes blog', 'https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/']],
};
