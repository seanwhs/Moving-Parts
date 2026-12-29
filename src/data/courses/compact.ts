/** Compact courses: one line per lesson = id|node>node>node|problem|technique|insight */
import { findCourse } from '../catalog';
import { edge, node, scene, token } from '../scene-kit';
import { llmCode } from './llm-code';
import type { Beat, CourseFull, Lesson } from '../types';

const PACKS: Record<string, [string, string, string]> = {
'llm-internals': ['Attention Is All You Need', 'https://arxiv.org/abs/1706.03762', `
s-tok-1|text>tokenizer>token ids>model|The model sees token ids, not letters, so counting letters is awkward.|A tokenizer splits words into chunks such as “straw” and “berry”.|To count characters reliably, have code do it.
s-tok-2|bytes>pair counts>merge rule>vocabulary|A fixed word list cannot cover every possible string.|BPE starts from bytes and repeatedly merges the most frequent adjacent pair.|Common text becomes few tokens; rare text becomes many.
s-tok-3|vocab size>token count>memory|Small vocabularies make long sequences.|Large vocabularies shorten text but need bigger embedding tables.|Vocabulary size trades sequence length against model size.
s-emb-1|token id>embedding>direction|An id number carries no meaning.|Each id looks up a learned vector.|Related uses end up pointing in related directions.
s-emb-2|vector A>dot product>normalize>similarity|We need to score how alike two vectors are.|Divide their dot product by both lengths.|Cosine compares direction and ignores length.
s-emb-3|query>embed>index>neighbors|Comparing a query with every vector is slow at scale.|An approximate index searches only promising regions.|You trade a little recall for a lot of speed.
s-attn-1|token>query>keys>values|A word’s meaning depends on its neighbors.|Its query is scored against every key.|The scores decide how much of each value to mix in.
s-attn-2|scores>softmax>weights>weighted sum|Raw scores are not proportions.|Softmax turns them into weights that sum to one.|The output is a blend dominated by high-weight tokens.
s-attn-3|long input>many keys>spread weight>blur|More tokens compete for the same attention.|Relevant facts can get diluted among distractors.|Put important material where it is easy to find, and trim the rest.
s-attn-4|token>position signal>attention|Attention alone does not know word order.|Position information is added or rotated into the vectors.|Now “dog bites man” differs from “man bites dog”.
s-smp-1|logits>temperature>softmax>sample|Always picking the top token can be dull.|Divide logits by the temperature before softmax.|Low values sharpen the odds; high values flatten them.
s-smp-2|probabilities>sort>cumulative p>sample|The long tail holds many poor choices.|Keep the smallest top set whose total reaches p.|The cutoff adapts to how confident the model is.
s-smp-3|output>context>same pattern>loop|Repeated text makes more repetition likely.|Penalties and sampling lower the odds of recent tokens.|Stop limits are still needed as a backstop.`],
'rag-grounding': ['Retrieval-Augmented Generation paper', 'https://arxiv.org/abs/2005.11401', `
s-for-1|training>cutoff>new facts|A model cannot learn events after training from its weights.|Supply newer documents in the prompt.|Fresh context beats stale memory.
s-for-2|question>documents>model>answer|Memorized answers are hard to check.|Ask the model to answer from supplied passages.|Grounded answers can be traced, though they still need checking.
s-chk-1|document>split>overlap>chunks|Whole documents are too coarse to retrieve.|Split on headings or paragraphs, with a little overlap.|A good chunk makes sense on its own.
s-chk-2|chunks>embedder>vector store|Keyword match misses paraphrases.|Embed each chunk once and store the vector.|Queries must use the same embedding model.
s-chk-3|query>filter>vector search>results|Similar text may be outdated or off limits.|Filter by date, source or permissions alongside search.|Access control belongs in retrieval, not in the prompt.
s-ret-1|question>retrieve>prompt>model|The model has not seen your data.|Fetch the closest chunks and place them in the prompt.|If retrieval misses, the answer usually does too.
s-ret-2|candidates>reranker>top few|Fast search ranks only roughly.|A slower model rescores a short list against the query.|Retrieve wide, then keep narrow.
s-ret-3|chunk ids>answer>citation>check|A citation can be invented.|Pass ids with chunks and require them back.|Verify each id exists and supports the claim.
s-evl-1|test questions>retriever>hit rate|Without measurement, tuning is guesswork.|Label the right chunk per question and count hits in the top k.|Test retrieval separately from generation.
s-evl-2|sources change>stale index>re-embed|Documents move on while the index stays put.|Track hashes and re-index what changed or was deleted.|An index needs maintenance.`],
'load-balancer': ['NGINX load balancing guide', 'https://docs.nginx.com/nginx/admin-guide/load-balancer/http-load-balancer/', `
s-lb-1|users>one server>queue>timeouts|One server has finite capacity.|As arrivals approach that limit, queues grow sharply.|Latency climbs before outright failure.
s-lb-2|users>balancer>server A>server B|A bigger machine only goes so far.|A balancer spreads requests across two servers.|The balancer itself also needs redundancy.
s-lb-3|balancer>A>B>C|Requests need a fair default.|Round robin sends them to each server in turn.|It assumes similar servers and similar requests.
s-lb-4|request>compare load>idlest server|Some requests take far longer than others.|Pick the server with the fewest open connections.|It adapts to uneven work.
s-lb-5|client IP>hash>same server|Some apps expect a returning client.|Hash the client address to choose a server.|Shared addresses can skew the load.
s-lb-6|balancer>probe>server>pool|A dead server still gets traffic.|Probe servers and remove failing ones.|Check real readiness, not just an open port.
s-lb-7|failure>detect>reroute>recover|Detection takes time, so some requests fail.|Reroute to healthy servers and retry safe requests.|Keep spare capacity for the survivors.
s-lb-8|cookie>one server>shared store|Sessions kept in memory tie users to a server.|Stickiness pins them; a shared store frees them.|Stateless servers are easier to replace.
s-lb-9|balancer>port open>app broken|A balancer only sees what it measures.|Slow dependencies can pass a shallow check.|Watch errors and latency end to end.`],
'http-request': ['MDN: Overview of HTTP', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview', `
s-ht-1|scheme>host>path>query|One string must say how and where to fetch.|The URL splits into scheme, host, path and query.|The fragment stays in the browser.
s-ht-2|browser>cache>network|Refetching unchanged files wastes time.|The browser checks freshness, then may revalidate.|A 304 reuses the stored copy.
s-ht-3|SYN>SYN-ACK>ACK|Both ends must agree before TCP sends data.|They exchange starting sequence numbers in three messages.|This costs a round trip.
s-ht-4|client hello>certificate>shared key|Plain connections can be read or altered.|TLS authenticates the server and agrees on keys.|TLS 1.3 usually needs one round trip.
s-ht-5|one connection>stream 1>stream 2|HTTP/1.1 requests queue on a connection.|HTTP/2 interleaves many streams on one.|TCP packet loss can still stall all of them.
s-ht-6|client>reverse proxy>app server|App servers should not face everything directly.|A proxy terminates TLS, routes and caches.|One front door, many services.
s-ht-7|status>headers>body|The client needs to know what happened.|The server returns a status, headers and a body.|Headers control type and caching.
s-ht-8|HTML>DOM + CSSOM>layout>paint|Bytes are not yet pixels.|The browser builds trees, lays out, then paints.|Blocking CSS and scripts delay the first paint.
s-ht-9|server HTML>load JS>attach events|Server-rendered pages can look ready too early.|Hydration attaches behavior to existing markup.|Less JavaScript means sooner interaction.`],
'dns': ['RFC 1034: Domain names', 'https://www.rfc-editor.org/rfc/rfc1034', `
s-dns-1|app>stub>resolver>answer|Networks route to addresses, not names.|Your device asks a resolver, which does the lookup.|Caches answer most queries early.
s-dns-2|resolver>root>TLD>authoritative|No single server knows every name.|Each level refers the resolver to the next.|Authority is delegated down a tree.
s-dns-3|record>TTL>cache>expiry|Caching and fast change conflict.|The TTL says how long an answer may be reused.|Lower it well before a migration.
s-dns-4|missing name>NXDOMAIN>cache|Repeated lookups for missing names waste work.|Resolvers cache the negative answer too.|A new record may seem absent for a while.
s-dns-5|change>old cache>expiry>new answer|A change seems to spread slowly.|Nothing is pushed; old cached entries simply expire.|Propagation is mostly waiting for TTLs.
s-dns-6|query>forged answer>wrong server|A false answer sends users elsewhere.|DNSSEC signs records so validators can detect forgery.|Protect registrar accounts too.`],
'git-internals': ['Pro Git: Git internals', 'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects', `
s-git-1|file>hash>blob|Git must identify content reliably.|It hashes the content and stores it as a blob.|Identical content is stored once.
s-git-2|commit>tree>blobs|A blob has no filename.|Trees name blobs; a commit points to a tree and parents.|A commit is a snapshot.
s-git-3|commit A>commit B>merge|History can fork and rejoin.|Parent links form a directed acyclic graph.|Changing a commit creates a new hash.
s-git-4|HEAD>branch>commit|Copying files to branch would be costly.|A branch is a movable reference to a commit.|Creating one is cheap.
s-git-5|diverged>merge or rebase>result|Two lines of work must combine.|Merge joins them; rebase replays commits on a new base.|Avoid rebasing shared history without agreement.
s-git-6|local>push>remote>fetch|Clones drift apart.|Fetch downloads objects and refs; push sends them.|Fetching does not change your working files.
s-git-7|reset>lost commit>reflog>restore|A reset can hide work.|The reflog records where local refs have been.|Recover soon, before entries expire.`],
'caching': ['MDN: HTTP caching', 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching', `
s-ca-1|request>cache>slow source|Fetching the same data repeatedly is wasteful.|Keep a copy closer to the reader.|Speed is bought with possible staleness.
s-ca-2|requests>hot keys>hits|A cache cannot hold everything.|Access is often skewed toward a few hot items.|Measure the hit rate on real traffic.
s-ca-3|core>L1>L2>RAM|Processors are much faster than main memory.|Layers of small fast caches hold nearby data.|Sequential access is kinder to them.
s-ca-4|user>edge>origin|Distance adds latency.|CDN edges serve copies near users.|Misses still travel to the origin.
s-ca-5|app>cache>database|Expensive queries repeat.|Read the cache first, fill it on a miss.|Plan for many misses at once.
s-ca-6|write>database>delete key|A cached copy can outlive the truth.|Delete or version the key after a write.|Races still need thought.
s-ca-7|entry>TTL or event>refresh|When should a copy die?|TTL expires by time; events expire on change.|Using both limits damage from a lost event.`],
'queues': ['RabbitMQ documentation', 'https://www.rabbitmq.com/docs', `
s-qu-1|caller>service>slow dependency|Synchronous calls wait on the slowest part.|Waiting requests tie up resources.|One slowdown can cascade.
s-qu-2|producers>queue>consumer|Traffic arrives in bursts.|A queue holds work until consumers catch up.|It cannot fix a permanent overload.
s-qu-3|producer>bounded queue>full|An endless queue hides trouble.|Set a maximum length.|A full queue is a signal to push back.
s-qu-4|full queue>drop>or block|Something must give under overload.|Drop disposable work or make producers wait.|Choose by the cost of losing a message.
s-qu-5|queue>consumer>ack>redeliver|Consumers can crash mid-task.|Unacknowledged messages are delivered again.|Expect duplicates.
s-qu-6|message id>seen?>apply once|Duplicates can charge someone twice.|Record ids together with the effect.|Repeating an operation becomes harmless.
s-qu-7|message>retries>dead letters|A bad message can fail forever.|After a retry limit, move it aside.|Monitor and replay that queue.`],
'replication': ['PostgreSQL: High availability and replication', 'https://www.postgresql.org/docs/current/high-availability.html', `
s-rp-1|client>primary>replica|One copy is one point of failure.|Keep replicas for failover and reads.|Replication is not a backup.
s-rp-2|write>primary>replica>ack|When is a write safe?|Sync waits for a replica; async does not.|Latency trades against possible loss.
s-rp-3|write>lagging replica>old read|Users may not see their own change.|Read from the primary or wait for the replica to catch up.|Consistency is a per-read choice.
s-rp-4|primary position>replica position>lag|Lag is invisible until it hurts.|Compare log positions and replay time.|Alert before failover becomes risky.
s-rp-5|write W>N copies>read R|Some copies may be unreachable.|With R + W > N, read and write sets overlap.|Overlap alone does not guarantee linearizability.
s-rp-6|leader lost>vote>new leader|Two leaders can diverge the data.|A majority elects one leader per term.|Fencing keeps an old leader out.`],
'containers': ['Docker overview', 'https://docs.docker.com/get-started/docker-overview/', `
s-cn-1|process>namespaces>own view|Processes on one host see each other.|Namespaces give separate process, network and mount views.|A container shares the host kernel.
s-cn-2|process>cgroup>limits|One process can starve the rest.|Control groups cap CPU and memory.|Exceeding a memory limit can get it killed.
s-cn-3|base>dependencies>app>writable|Shipping whole disks is wasteful.|Images stack read-only layers.|A running container adds a writable layer.
s-cn-4|instruction>unchanged?>cache hit|Rebuilding everything is slow.|Unchanged steps reuse cached layers.|Copy dependency files before source code.
s-cn-5|pod>scheduler>node|Someone must decide where work runs.|The scheduler filters and scores nodes.|Resource requests guide placement.
s-cn-6|pending>running>succeeded or failed|Pods are temporary.|They move through phases while probes check health.|Controllers create replacements.`],
};

// id (without s-)|in practice|watch out
const EXTRA = new Map(`
tok-1|“unbelievable” may arrive as a few chunks, not twelve letters.|Token splits differ between models.
tok-2|Frequent words like “the” are usually one token.|Rare names and some languages cost more tokens.
tok-3|Code tokenizers often give indentation its own tokens.|You cannot swap tokenizers without retraining.
emb-1|“refund” and “money back” can land close together.|Closeness means related use, not agreement: opposites can be near.
emb-2|Vectors (1,0) and (2,0) score 1.|Never compare vectors from different embedding models.
emb-3|A help desk finds similar past tickets in milliseconds.|Approximate search can miss the true nearest item.
attn-1|In “the trophy didn’t fit because it was big”, “it” must find “trophy”.|This is an analogy, not a literal database lookup.
attn-2|Several heads can each follow a different relationship.|Attention weights alone do not explain an answer.
attn-3|A key clause buried in a long contract can be missed.|A large window does not guarantee good recall.
attn-4|Swapping “Ana paid Ben” changes who received money.|Schemes differ in how well they handle long inputs.
smp-1|Use a low value to extract invoice fields.|Temperature zero does not make an answer correct.
smp-2|With p = 0.9, unlikely words are excluded before sampling.|Change temperature or top-p deliberately, one at a time.
smp-3|A list keeps emitting the same bullet.|Strong penalties can block words you need.
for-1|Today’s price list must be supplied to the model.|A model may answer confidently from old knowledge.
for-2|An HR bot quotes the current leave policy.|Passages can be wrong or irrelevant.
chk-1|Split a manual by its section headings.|Tiny chunks lose context; huge ones add noise.
chk-2|Ten thousand pages are embedded once, then searched often.|A new embedding model means re-embedding everything.
chk-3|Show only documents the signed-in user may read.|Filtering after retrieval can leave too few results.
ret-1|“How do I reset it?” retrieves the reset procedure.|Follow-up questions may need rewriting first.
ret-2|Retrieve fifty chunks and keep the best five.|Reranking cannot recover a chunk never retrieved.
ret-3|The answer links each claim to a policy section.|A real id can still fail to support the claim.
evl-1|Fifty real questions make a useful first test set.|Questions copied from the documents flatter the score.
evl-2|A retired policy must leave the index.|Deletions are easy to forget.
lb-1|A ticket release multiplies traffic in seconds.|Averages hide slow tail requests.
lb-2|Two web servers sit behind one address.|A shared database can remain the bottleneck.
lb-3|Three identical servers take requests A, B, C, A.|Weights are needed for unequal machines.
lb-4|A server busy with exports receives less new work.|A fast-failing server can look idle.
lb-5|A cart service keeps a shopper on one node.|Changing the server list can remap many clients.
lb-6|A /health endpoint reports readiness.|Overly strict checks can empty the whole pool.
lb-7|A crashed node is removed within several probes.|Retrying a payment can charge twice.
lb-8|Logins survive a restart when stored centrally.|The session store needs redundancy too.
lb-9|The port is open while every query fails.|Green checks do not prove users are happy.
ht-1|In /search?q=cats, q is a query parameter.|URLs get logged, so keep secrets out.
ht-2|A logo with a long max-age loads from disk.|Change the filename when the file changes.
ht-3|A distant server makes each new connection slow.|Reuse connections where possible.
ht-4|The browser checks the certificate matches the host.|An expired certificate blocks visitors.
ht-5|Many icons download over one connection.|Old bundling tricks may no longer help.
ht-6|/api goes to one service and /images to another.|Trust forwarded headers only from your proxy.
ht-7|404 means missing; 500 means the server failed.|Returning 200 for errors confuses clients.
ht-8|A deferred script lets HTML parse first.|Images without dimensions cause layout shifts.
ht-9|A button appears, then starts responding.|Server and client markup must match.
dns-1|The second visit is answered from cache.|Several caches may hold old answers.
dns-2|A lookup walks from root to com to the domain.|Broken delegation hides a healthy server.
dns-3|Drop a TTL to 300 seconds before moving hosts.|The old TTL must expire first.
dns-4|A typo returns “no such domain”.|Query too early and you cache the absence.
dns-5|Two offices see different addresses for a while.|Changing again does not clear old caches.
dns-6|A hijacked record points to a fake login page.|DNSSEC does not encrypt lookups.
git-1|Two identical files share one blob.|Secrets stay in history after deleting the file.
git-2|Renaming a file changes the tree, not the blob.|Commits are snapshots, not stored patches.
git-3|A merge commit has two parents.|Unreferenced commits can eventually be pruned.
git-4|Create a feature branch to try an idea.|A detached HEAD makes new commits easy to lose.
git-5|Rebase your own branch before review.|Conflicts still need testing after resolution.
git-6|Fetch, inspect, then merge.|A force push can overwrite others’ work.
git-7|Restore a branch to its position before a reset.|Uncommitted edits are not in the reflog.
ca-1|A product page is kept for sixty seconds.|Cache keys must separate different users.
ca-2|A few popular videos draw many views.|A high hit rate can hide slow misses.
ca-3|Scanning an array row by row runs faster.|Cores writing nearby data can contend.
ca-4|A viewer in Asia gets an image from a nearby edge.|Never cache private pages publicly.
ca-5|A profile is read from memory on repeat visits.|Popular keys expiring can stampede the database.
ca-6|Editing a price deletes its cached entry.|A slow reader can refill the old value.
ca-7|A publish event purges an article.|Events can be delayed or lost.
qu-1|Checkout hangs because the email service is slow.|Set timeouts on remote calls.
qu-2|Uploads queue up while workers make thumbnails.|Watch the age of the oldest message.
qu-3|A limit of 10,000 jobs triggers rejection.|Bigger queues mean longer waits.
qu-4|Drop old metrics samples, but keep orders.|Blocking can spread upstream.
qu-5|A worker dies and another takes the job.|Acknowledge only after the work is saved.
qu-6|A payment key stops a second charge.|Check and write must be atomic.
qu-7|A malformed invoice is set aside.|An ignored dead-letter queue is silent loss.
rp-1|A replica takes over when a disk dies.|Accidental deletes replicate too.
rp-2|A bank waits for a second copy to confirm.|A slow replica can stall writes.
rp-3|A user saves a profile and sees the old name.|Read routing needs to respect recent writes.
rp-4|A bulk import leaves replicas minutes behind.|Idle systems can make time-based lag misleading.
rp-5|With N=3, W=2 and R=2 overlap.|Concurrent writes still need ordering.
rp-6|Three of five nodes can elect a leader.|A minority side must not accept writes.
cn-1|Two containers can each listen on port 80 internally.|Isolation is weaker than a separate machine.
cn-2|A service is capped at 512 MB.|CPU limits can throttle and add latency.
cn-3|Ten services share one base layer.|Deleting a file later does not erase it from earlier layers.
cn-4|A code edit skips reinstalling packages.|Cached layers can hold outdated packages.
cn-5|A large job waits for a node with room.|Unrealistic requests waste or overload nodes.
cn-6|A failing pod is replaced by its controller.|Data on a pod’s own disk can disappear.`.trim().split('\n').map((r) => [`s-${r.split('|')[0]}`, r.split('|').slice(1)]));

const STEPS: [Beat, string][] = [['problem', 'The problem'], ['technique', 'How it works'], ['insight', 'Takeaway'], ['case', 'In practice'], ['recap', 'Watch out']];

function build(id: string): CourseFull {
  const [title, url, data] = PACKS[id]!;
  const rows = new Map(data.trim().split('\n').map((r) => [r.split('|')[0], r.split('|')]));
  const chapters = findCourse(id)!.chapters.map((ch) => ({
    ...ch,
    lessons: ch.lessons.map((meta): Lesson => {
      const [, chain = '', ...core] = rows.get(meta.id)!;
      const text = [...core, ...EXTRA.get(meta.id)!];
      const names = chain.split('>');
      const gap = 740 / names.length;
      return {
        ...meta,
        summary: text[2],
        metricLabels: { turn: null, toolCalls: null, context: null, cost: null },
        sources: [{ title, url }],
        code: llmCode[meta.id] ? [{ file: 'demo.py', lang: 'python', source: llmCode[meta.id]! }] : [{ file: 'flow.txt', lang: 'bash', source: names.map((n, i) => `${i + 1}. ${n}`).join('\n') }],
        steps: STEPS.map(([beat, label], s) => {
          const on = Math.round((Math.min(s, 2) * (names.length - 1)) / 2);
          return {
            id: `${meta.id}-${s + 1}`,
            beat,
            label,
            description: text[s]!,
            codeRef: { file: 'flow.txt', highlightLines: [on + 1] },
            scene: scene(
              ...names.slice(1).map((_, i) => edge(`e${i}`, `n${i}`, `n${i + 1}`, { state: i < on ? 'active' : 'idle' })),
              ...names.map((n, i) => node('rect', `n${i}`, 20 + i * gap, 180, n, { w: gap - 40, state: i === on ? 'active' : 'idle' })),
              token('t', String(s + 1), { at: `n${on}`, state: 'accent' }),
            ),
          };
        }),
      };
    }),
  }));
  return { id, chapters };
}

export const compactLoaders = Object.fromEntries(
  Object.keys(PACKS).map((id) => [id, async () => ({ course: build(id) })]),
);
