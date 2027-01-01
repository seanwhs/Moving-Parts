/**
 * Chapter 4 — Evaluation & Drift. Grade the retriever without a model
 * call, then keep the index honest while the corpus keeps moving: drift
 * is a diff, and the eval suite is the drift detector.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── s-evl-1: Hit-rate testing ─────────────────────────────────────────── */

const EVAL_HITRATE = `# eval_hitrate.py -- grade the retriever, not the model. Each test
# knows which chunk SHOULD come back; hit-rate@k is the fraction of
# tests where it did. No LLM calls: deterministic and instant.

TESTS = [
    # (query, expected_chunk, retrieved_ranking)
    ("refund window?",      "c1", ["c1", "c3", "c9"]),
    ("where is my refund?", "c1", ["c3", "c1", "c9"]),
    ("office hours?",       "c7", ["c2", "c4", "c5"]),   # a miss
    ("gift card refund?",   "c5", ["c5", "c8", "c1"]),
]

def hit_rate_at_k(tests, k=2):
    hits = sum(1 for _, expected, ranked in tests if expected in ranked[:k])
    return hits / len(tests)

def mrr(tests, k=3):
    total = 0.0
    for _, expected, ranked in tests:
        top = ranked[:k]
        total += 1 / (top.index(expected) + 1) if expected in top else 0.0
    return total / len(tests)

print(f"hit@2 = {hit_rate_at_k(TESTS):.2f}   mrr@3 = {mrr(TESTS):.2f}")
`;

const vt = node('list', 'tests', 40, 60, 'test set', { badge: '20 Q' });
const vret = node('pill', 'ret', 250, 70, 'retriever', { w: 110 });
const vchk = node('diamond', 'chk', 430, 55, 'in top-k?', { w: 112, h: 80 });
const vscore = node('doc', 'score', 620, 55, 'hit@5', { w: 100, h: 80, sublabel: '0.85' });
const vvdb = node('db', 'vdb', 250, 220, 'vector index');
const vlog = node('list', 'log', 430, 200, 'per-question', { w: 140, badge: '17/20' });
const ve1 = edge('e-1', 'tests', 'ret', { label: 'each query' });
const ve2 = edge('e-2', 'ret', 'chk', { label: 'ranking' });
const ve3 = edge('e-3', 'chk', 'score', { label: 'fraction' });
const ve4 = edge('e-4', 'ret', 'vdb', { label: 'search', dashed: true, curve: 0.25 });
const ve5 = edge('e-5', 'chk', 'log', { label: 'record', dashed: true });

const hitrateLesson: Lesson = {
  id: 's-evl-1',
  title: 'Hit-rate testing',
  minutes: 6,
  summary:
    'Hit-rate@k grades the retriever without a model call: label what must return, measure how often it does, and gate changes on the number.',
  code: [{ file: 'eval_hitrate.py', lang: 'python', source: EVAL_HITRATE }],
  sources: [
    { title: 'LlamaIndex: Production RAG practices', url: 'https://docs.llamaindex.ai/en/stable/optimizing/production_rag/' },
    { title: 'Anthropic docs: Retrieval-augmented generation', url: 'https://docs.claude.com/en/docs/build-with-claude/retrieval-augmented-generation' },
  ],
  metricLabels: { turn: null, toolCalls: 'Test Qs', context: null, cost: 'hit@5' },
  steps: [
    {
      id: 'vh-1',
      beat: 'problem',
      label: 'Feels fine is not a metric',
      description:
        'You changed the chunker last night and retrieval "looks fine". Nobody can say whether it got better or worse — so nobody can say anything.',
      metrics: { toolCalls: '0 tests', cost: 'hit@5 ?' },
      scene: withStates(
        scene(vret, vvdb, note('n1', 440, 320, 'No baseline means every change is a gamble nobody can see.', { w: 200, state: 'error', title: 'Blind' })),
        { ret: 'error', vdb: 'error' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'vh-2',
      beat: 'technique',
      label: 'A test set is pairs',
      description:
        'Twenty real questions, each labeled with the chunk that MUST come back. Written once, reused forever, owned like code.',
      metrics: { toolCalls: '0 tests', cost: 'hit@5 ?' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, note('n2', 440, 320, 'Question plus expected chunk id. That is the whole format.', { w: 200, state: 'accent', title: 'The label' })),
        { tests: 'accent' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [5, 6, 7, 8, 9, 10, 11] },
    },
    {
      id: 'vh-3',
      beat: 'technique',
      label: 'Run retrieval, not the model',
      description:
        'Each test question runs through the retriever alone. No LLM in the loop: free, deterministic, and finished in milliseconds.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 ?' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, token('t-q', 'query 1', { on: 'e-1', t: 0.5 }, { state: 'accent' }), note('n3', 440, 320, 'Zero model calls. The suite runs on every commit.', { w: 200, state: 'accent', title: 'Fast loop' })),
        { tests: 'active', ret: 'active', 'e-1': 'active', vdb: 'accent', 'e-4': 'active' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [13, 14, 15] },
    },
    {
      id: 'vh-4',
      beat: 'technique',
      label: 'hit-rate@k',
      description:
        'For each question: is the expected chunk inside the top k? Hit-rate@k is the fraction that made it — seventeen out of twenty is 0.85.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, ve1, ve2, ve3, ve4, ve5, badge(vlog, 'log', '17/20'), token('t-c', 'c1 in top?', { on: 'e-2', t: 0.5 }, { state: 'accent' }), note('n4', 440, 320, 'The check is one line: expected id in ranked[:k].', { w: 200, state: 'accent', title: 'The metric' })),
        { ret: 'active', chk: 'accent', log: 'accent', 'e-2': 'active', 'e-5': 'active' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [13, 14, 15] },
    },
    {
      id: 'vh-5',
      beat: 'technique',
      label: 'MRR: how high it ranks',
      description:
        'Rank 1 and rank 5 both count as hits, but only one reads naturally. MRR rewards comfortable placement, not just presence.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, note('n5', 440, 320, 'Mean reciprocal rank: a hit at position 1 counts 1.0, at 5 counts 0.2.', { w: 200, state: 'accent', title: 'Placement' })),
        { chk: 'active', log: 'active' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [17, 18, 19, 20, 21, 22] },
    },
    {
      id: 'vh-6',
      beat: 'technique',
      label: 'The number becomes a gate',
      description:
        'Pin hit-rate@k in CI. A chunking change that drops the number fails the build before users ever see it.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vlog, ve1, ve2, ve3, ve4, ve5, badge(vscore, 'score', 'gate'), note('n6', 440, 320, 'Below 0.80, the merge is blocked. Retrieval has a contract now.', { w: 200, state: 'success', title: 'CI gate' })),
        { chk: 'success', 'e-3': 'active', score: 'success' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [13, 15, 24] },
    },
    {
      id: 'vh-7',
      beat: 'insight',
      label: 'Retrieval fails alone',
      description:
        'Most "the model is wrong" is really "the model never saw it". Grade the retriever first — it is the cheaper suspect and the easier fix.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, note('n7', 60, 300, 'Fix retrieval before blaming the model. It is usually guilty.', { w: 160, state: 'accent', title: 'Suspect 1' })),
        { ret: 'accent', vdb: 'accent', score: 'dim' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [1, 2] },
    },
    {
      id: 'vh-8',
      beat: 'case',
      label: 'The chunker change, caught',
      description:
        'New overlap setting, one commit, and hit-rate@5 drops from 0.85 to 0.60. The eval turned a silent regression into a red build.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.60' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, ve1, ve2, ve3, ve4, ve5, badge(vscore, 'score', '0.60'), badge(vlog, 'log', '12/20'), note('n8', 440, 320, 'The regression was invisible in the demo. The number saw it.', { w: 200, state: 'error', title: 'Regression' })),
        { score: 'error', log: 'error', vdb: 'error' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [14, 15] },
    },
    {
      id: 'vh-9',
      beat: 'case',
      label: 'A stale test set lies',
      description:
        'Tests scraped from one busy week overfit to that week\'s phrasing. The metric stays high while real users drift away from it.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, badge(vt, 'tests', '1 week old'), note('n9', 60, 300, 'Refresh the set from live queries, or it measures the past.', { w: 160, state: 'error', title: 'Set rot' })),
        { tests: 'error', score: 'error' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [5, 6, 7, 8, 9, 10, 11] },
    },
    {
      id: 'vh-10',
      beat: 'insight',
      label: 'Cheap evals run always',
      description:
        'Because there are no model calls, the suite costs nothing to run. That is exactly why it should run on every commit, not on release day.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, note('n10', 60, 300, 'Free metrics get run. Expensive metrics get skipped.', { w: 160, state: 'accent', title: 'Cadence' })),
        { tests: 'success', ret: 'success', score: 'success' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [3] },
    },
    {
      id: 'vh-11',
      beat: 'recap',
      label: 'Count before you tune',
      description:
        'Label what must return, measure hit-rate@k and MRR, gate changes on the number. Tuning without counting is just rearranging furniture.',
      metrics: { toolCalls: '20 tests', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(vret, vvdb, vt, vchk, vscore, vlog, ve1, ve2, ve3, ve4, ve5, note('r1', 60, 300, 'Label the expected chunk.', { w: 160, title: '1' }), note('r2', 440, 320, 'Measure hit-rate@k + MRR.', { w: 200, title: '2' }), note('r3', 620, 160, 'Gate every change on it.', { w: 130, state: 'accent', title: '3' })),
        { tests: 'success', chk: 'success', score: 'success', log: 'success' },
      ),
      codeRef: { file: 'eval_hitrate.py', highlightLines: [13, 15, 24] },
    },
  ],
};

/* ── s-evl-2: Corpus drift ─────────────────────────────────────────────── */

const REINDEX = `# reindex.py -- drift is a diff, so compute the diff. Compare each
# doc's content hash against the manifest the index was built from,
# then do the smallest safe thing: re-embed changes, purge ghosts.

import hashlib

def digest(text):
    return hashlib.sha256(text.encode()).hexdigest()[:12]

DOCS = {                          # the source of truth, right now
    "policy": "v2 of the refund policy ...",
    "faq": "unchanged faq text ...",
}
INDEX_MANIFEST = {                # what the index was built from
    "policy": "will-not-match",   # hash of v1 -- deliberately stale
    "faq": digest(DOCS["faq"]),   # matches: no work needed
    "old-memo": "0a1b2c3d4e5f",   # deleted from the store: a ghost
}

def reindex_plan(docs, manifest):
    plan = []
    for doc_id, text in docs.items():
        if doc_id not in manifest:
            plan.append(("add", doc_id))
        elif manifest[doc_id] != digest(text):
            plan.append(("re-embed", doc_id))   # text changed under us
    for doc_id in manifest:
        if doc_id not in docs:
            plan.append(("purge", doc_id))
    return plan

for action, doc_id in reindex_plan(DOCS, INDEX_MANIFEST):
    print(action, doc_id)
`;

const ddocs = node('list', 'docs', 40, 60, 'doc store', { badge: '12 live' });
const didx = node('db', 'idx', 280, 55, 'vector index', { badge: '12' });
const dre = node('pill', 're', 470, 55, 're-index', { w: 110, sublabel: 'diff + fix' });
const dev = node('list', 'ev', 470, 180, 'eval suite', { badge: 'hit 0.85' });
const dv1 = node('doc', 'v1', 290, 185, 'policy v1', { w: 96, h: 76, sublabel: 'retired' });
const dv2 = node('doc', 'v2', 40, 200, 'policy v2', { w: 96, h: 76, sublabel: 'current' });
const ddi = edge('e-di', 'docs', 'idx', { label: 'embed on write', dashed: true });
const dv2i = edge('e-v2', 'v2', 'idx', { label: 'new vector', curve: -0.2 });
const ddr = edge('e-dr', 'docs', 're', { label: 'diff manifests' });
const dri = edge('e-ri', 're', 'idx', { label: 'replace' });
const dree = edge('e-ree', 're', 'ev', { label: 're-run', dashed: true, curve: 0.25 });
const dg = edge('e-g', 'idx', 'v1', { label: 'still indexed', dashed: true, curve: 0.2 });

const driftLesson: Lesson = {
  id: 's-evl-2',
  title: 'Corpus drift',
  minutes: 5,
  summary:
    'The index is a projection of the corpus, and drift is a diff: re-embed changes, purge ghosts, and re-run the evals until the metric agrees.',
  code: [{ file: 'reindex.py', lang: 'python', source: REINDEX }],
  sources: [
    { title: 'LlamaIndex: Production RAG practices', url: 'https://docs.llamaindex.ai/en/stable/optimizing/production_rag/' },
    { title: 'pgvector — open-source vector similarity search for Postgres', url: 'https://github.com/pgvector/pgvector' },
  ],
  metricLabels: { turn: null, toolCalls: 'Docs', context: null, cost: 'Index lag' },
  steps: [
    {
      id: 'vd-1',
      beat: 'problem',
      label: 'The policy changed Monday',
      description:
        'Policy v2 replaced v1 in the doc store on Monday. The index still holds v1 — and the bot has quoted the superseded policy all week.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 5d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, ddi, dv2i, dg, note('n1', 620, 60, 'The store moved on. The index did not. Users pay for the gap.', { w: 130, state: 'accent', title: 'The gap' })),
        { v2: 'accent', idx: 'dim', v1: 'dim' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [10, 11, 12] },
    },
    {
      id: 'vd-2',
      beat: 'problem',
      label: 'The ghost answers loudest',
      description:
        'A deleted or superseded doc still in the index is worse than a missing one: it answers with authority and even cites itself.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 5d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, ddi, dv2i, dg, note('n2', 620, 220, 'v1 should not exist — yet it ranks first, every time.', { w: 130, state: 'error', title: 'Ghost' })),
        { v1: 'error', idx: 'error', 'e-g': 'error' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [14, 15, 16, 17] },
    },
    {
      id: 'vd-3',
      beat: 'technique',
      label: 'The index is a projection',
      description:
        'Every vector describes text as it was at embed time — never as it is. The index must mirror the store, and the mirror needs maintenance.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 5d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, ddi, dv2i, dg, note('n3', 620, 60, 'Index = the corpus, as seen at embed time. A projection, not a copy.', { w: 130, state: 'accent', title: 'Projection' })),
        { idx: 'accent', docs: 'accent' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'vd-4',
      beat: 'technique',
      label: 'Drift is a diff',
      description:
        'Store a manifest of doc id to content hash. Re-indexing starts by diffing the store against that manifest — no guessing, no full rebuild.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 5d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, dv2i, ddi, ddr, dri, dg, badge(dre, 're', '1 stale'), token('t-df', 'diff', { on: 'e-dr', t: 0.5 }, { state: 'accent' }), note('n4', 620, 60, 'The manifest turns drift into a computable diff.', { w: 130, state: 'accent', title: 'Manifest' })),
        { re: 'accent', 'e-dr': 'active' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [14, 15, 16, 17] },
    },
    {
      id: 'vd-5',
      beat: 'technique',
      label: 'Re-embed what changed',
      description:
        'Changed text gets a new vector, ideally in the same commit path as the write — not a nightly job that leaves a five-day hole.',
      metrics: { toolCalls: '13 docs', cost: 'Index lag 0d' },
      scene: withStates(
        scene(ddocs, dv1, dv2, dre, dv2i, ddi, ddr, dri, dg, token('t-em', 'v2 vector', { on: 'e-v2', t: 0.5 }, { state: 'accent' }), badge(didx, 'idx', '13'), note('n5', 620, 220, 'Embed on write. The lag metric drops to zero.', { w: 130, state: 'accent', title: 'Fresh' })),
        { v2: 'active', 'e-v2': 'active', idx: 'accent' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [22, 23, 24, 25, 26] },
    },
    {
      id: 'vd-6',
      beat: 'technique',
      label: 'Purge what died',
      description:
        'Deletion is part of indexing, not an afterthought. Remove the vector and its metadata in the same operation that removes the doc.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 0d' },
      scene: withStates(
        scene(ddocs, dv1, dv2, dre, dv2i, ddi, ddr, dri, dg, badge(didx, 'idx', '12'), token('t-pg', 'purge', { on: 'e-g', t: 0.5 }, { state: 'accent' }), note('n6', 620, 220, 'v1 leaves the index with the same ceremony it entered.', { w: 130, state: 'success', title: 'Purged' })),
        { v1: 'dim', 'e-g': 'active', idx: 'success' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [27, 28, 29] },
    },
    {
      id: 'vd-7',
      beat: 'technique',
      label: 'Re-run the evals',
      description:
        'A drift fix is not done until hit-rate@k agrees. The eval suite doubles as the drift detector — run it after every re-index.',
      metrics: { toolCalls: '12 docs', cost: 'hit@5 0.85' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, dre, dev, dv2i, ddi, ddr, dri, dree, dg, token('t-ev', 're-run', { on: 'e-ree', t: 0.5 }, { state: 'accent' }), note('n7', 620, 320, 'The metric is the proof. Green means the fix landed.', { w: 130, state: 'accent', title: 'Verify' })),
        { ev: 'accent', 'e-ree': 'active' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [30, 32, 33] },
    },
    {
      id: 'vd-8',
      beat: 'case',
      label: 'The silent failed embed',
      description:
        'The write landed; the embedding job failed quietly. The doc exists and the vector does not — and nothing complained. Monitor the counts.',
      metrics: { toolCalls: '11 docs', cost: 'Index lag 2d' },
      scene: withStates(
        scene(ddocs, dv1, dre, dv2i, ddi, ddr, dri, dg, badge(didx, 'idx', '11/12'), badge(dv2, 'v2', 'no vector'), note('n8', 620, 60, 'Doc count 12, index count 11. Alert on any gap.', { w: 130, state: 'error', title: 'Silent gap' })),
        { idx: 'error', v2: 'error', 'e-v2': 'error' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [20, 21, 22] },
    },
    {
      id: 'vd-9',
      beat: 'case',
      label: 'Metadata drift leaks',
      description:
        'The doc moved teams and its filter field did not follow. Re-indexing must carry metadata as well as vectors, or the ACL quietly rots.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 3d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dre, dv2i, ddi, ddr, dri, dg, badge(dv2, 'v2', 'team stale'), note('n9', 620, 220, 'Wrong team field means the wrong users retrieve the doc.', { w: 130, state: 'error', title: 'ACL rot' })),
        { v2: 'error', idx: 'error' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [24, 25, 26] },
    },
    {
      id: 'vd-10',
      beat: 'insight',
      label: 'Make drift boring',
      description:
        'Scheduled diff, re-embed, purge, eval — in CI. Drift becomes a build step, not an incident review with a postmortem.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 0d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, dre, dev, dv2i, ddi, ddr, dri, dree, dg, note('n10', 620, 320, 'Same pipeline every time. Nobody gets paged for a Tuesday edit.', { w: 130, state: 'accent', title: 'Routine' })),
        { re: 'success', ev: 'success', idx: 'success', docs: 'success' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [1, 2, 3] },
    },
    {
      id: 'vd-11',
      beat: 'recap',
      label: 'Keep the index honest',
      description:
        'Manifest of hashes, embed on write, purge on delete, evals to confirm. The index stays a faithful projection — and the answers stay grounded.',
      metrics: { toolCalls: '12 docs', cost: 'Index lag 0d' },
      scene: withStates(
        scene(ddocs, didx, dv1, dv2, dre, dev, dv2i, ddi, ddr, dri, dree, dg, note('r1', 250, 330, 'Manifest of content hashes.', { w: 200, title: '1' }), note('r2', 620, 60, 'Embed on write, purge on delete.', { w: 130, title: '2' }), note('r3', 620, 320, 'Evals confirm every fix.', { w: 130, state: 'accent', title: '3' })),
        { docs: 'success', idx: 'success', ev: 'success', v2: 'success' },
      ),
      codeRef: { file: 'reindex.py', highlightLines: [14, 20, 27, 32] },
    },
  ],
};

export const ch4: Chapter = {
  id: 'ch-eval',
  title: 'Evaluation & Drift',
  blurb: 'Measure the retriever, then keep the index honest while the corpus moves.',
  lessons: [hitrateLesson, driftLesson],
};
