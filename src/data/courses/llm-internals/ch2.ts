/**
 * Chapter 2 — Embeddings & Vectors. Rows become vectors, vectors become
 * geometry you can compare and search.
 */
import { badge, edge, node, note, patch, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code files ─────────────────────────────────────────────────────────── */

const VECTORS = `# vectors.py -- ids become rows; rows become geometry
TABLE = {
    314: ("bank", [0.90, 0.30]),     # toy 2D embeddings
    1027: ("queen", [0.70, 0.55]),   # similar direction to bank
    2048: ("banana", [0.10, -0.95]), # nearly the opposite direction
}

for tid, (word, vec) in TABLE.items():
    print(f"id {tid:>4} -> {word:<7} {vec}")

def scale(vec, k):
    return [x * k for x in vec]      # longer arrow, same direction

bank = TABLE[314][1]
print("bank    :", bank)
print("bank x3 :", scale(bank, 3), "# same direction, bigger length")
print("cosine between scaled copies is 1.0 (next lesson)")
`;

const COSINE = `# cosine.py -- compare directions, not lengths
from math import sqrt

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))        # alignment: how much arrows agree
    na = sqrt(sum(x * x for x in a))              # length of a
    nb = sqrt(sum(x * x for x in b))              # length of b
    return dot / (na * nb)                        # always lands in [-1, 1]

bank, queen, banana = [0.9, 0.3], [0.7, 0.55], [0.1, -0.95]
print("bank/queen :", round(cosine(bank, queen), 3))   # similar sentences
print("bank/banana:", round(cosine(bank, banana), 3))  # different sentences

# length carries no meaning: doubling a vector keeps cosine at 1.0
print("bank / bank x2:", round(cosine(bank, [2 * x for x in bank]), 3))
`;

const VECTOR_SEARCH = `# vector_search.py -- from exact scan to ANN
from math import sqrt

def cosine(a, b):
    return sum(x * y for x, y in zip(a, b)) / (
        sqrt(sum(x * x for x in a)) * sqrt(sum(x * x for x in b)))

TICKETS = {                      # a toy corpus; real ones hold millions
    "t-101": "refund for double charge",
    "t-102": "package arrived crushed",
    "t-103": "change my shipping address",
}
VECTORS = {                      # pretend 2D embeddings so we can plot
    "t-101": [0.9, 0.2],
    "t-102": [0.6, 0.8],
    "t-103": [0.2, 0.9],
}

def exact_search(query_vec, k=2):
    scored = [(cosine(query_vec, v), tid) for tid, v in VECTORS.items()]
    return sorted(scored, reverse=True)[:k]     # touches EVERY vector

q = [0.85, 0.3]                 # embed("I want my money back")
print(exact_search(q))
# exact scan: perfect recall, O(n) work per query.
# ANN (pgvector's hnsw / ivfflat) visits only promising regions:
# near-instant answers, slightly imperfect recall.
# CREATE INDEX ON tickets USING hnsw (embedding vector_cosine_ops);
`;

/* ── s-emb-1: Meaning as direction ──────────────────────────────────────── */

const mTok = node('pill', 'tok', 30, 60, 'id 1027', { w: 120, h: 44, sublabel: 'from tokenizer' });
const mTable = node('db', 'table', 200, 40, 'embedding table', { w: 190, h: 130, sublabel: 'row = vector' });
const mTableB = node('db', 'tableB', 200, 220, 'model B table', { w: 190, h: 90, sublabel: 'different space' });
const eLu = edge('e-lu', 'tok', 'table', { label: 'look up' });
const eTq = edge('e-tq', 'table', 'w-queen', { label: 'row 1027', curve: 0.25, dashed: true });
const zSpace = zone('z-space', 430, 20, 310, 390, 'MEANING SPACE (TOY 2D)');
const wBank = node('circle', 'w-bank', 500, 120, 'bank', { w: 72, h: 72 });
const wQueen = node('circle', 'w-queen', 590, 170, 'queen', { w: 72, h: 72 });
const wBanana = node('circle', 'w-banana', 620, 300, 'banana', { w: 72, h: 72 });
const wHot = node('circle', 'w-hot', 480, 250, 'hot', { w: 52, h: 52 });
const wCold = node('circle', 'w-cold', 535, 290, 'cold', { w: 52, h: 52 });
const eBq = edge('e-bq', 'w-bank', 'w-queen', { label: 'cos 0.94', curve: -0.25 });
const eBb = edge('e-bb', 'w-bank', 'w-banana', { label: 'cos -0.22', curve: -0.35, dashed: true });
const eHc = edge('e-hc', 'w-hot', 'w-cold', { label: 'cos 0.93' });

const emb1: Lesson = {
  id: 's-emb-1',
  title: 'Meaning as direction',
  minutes: 6,
  summary:
    'A token id looks up a learned vector, and meaning lives in where that vector points: words used in similar sentences end up with similar directions.',
  code: [{ file: 'vectors.py', lang: 'python', source: VECTORS }],
  sources: [
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Dims', cost: 'cos' },
  steps: [
    {
      id: 'e1-1',
      beat: 'problem',
      label: 'An id is not a meaning',
      description:
        'The tokenizer hands the model id 1027. As a bare number it is nothing: queen and banana are equally unrelated digits until something supplies meaning.',
      metrics: { context: '—', cost: '—' },
      codeRef: { file: 'vectors.py', highlightLines: [2, 4] },
      scene: withStates(
        scene(mTok, mTable, eLu, token('t-id', '1027', { at: 'tok', state: 'accent' }), note('n1', 30, 220, 'Id 1027 is a bare row number. Nothing about the digits says queen.', { w: 200, title: 'The problem', state: 'accent' })),
        { tok: 'active', table: 'dim' },
      ),
    },
    {
      id: 'e1-2',
      beat: 'technique',
      label: 'Look up the row',
      description:
        'The id indexes a table: row 1027 is a list of numbers, one row per token in the vocabulary. That row is the token\'s vector.',
      metrics: { context: 2, cost: '—' },
      codeRef: { file: 'vectors.py', highlightLines: [2, 8] },
      scene: withStates(
        scene(badge(mTable, 'table', '50k rows'), mTok, eLu, token('t-vec', 'row 1027', { at: 'table', state: 'accent' }), note('n2', 30, 220, 'The id picks one learned row out of the table. Real models use hundreds to thousands of numbers; our toy uses 2.', { w: 200, title: 'The lookup', state: 'accent' })),
        { tok: 'active', 'e-lu': 'active', table: 'accent' },
      ),
    },
    {
      id: 'e1-3',
      beat: 'technique',
      label: 'The row is learned',
      description:
        'Nobody wrote these numbers. During training, each row moved until it helped predict typical contexts for that token. The table is compressed experience.',
      metrics: { context: 2, cost: '—' },
      codeRef: { file: 'vectors.py', highlightLines: [2, 3] },
      scene: withStates(
        scene(mTok, badge(mTable, 'table', '50k rows'), token('t-vec', 'row 1027', { at: 'table' }), note('n3', 30, 220, 'Training nudged every row until it predicted typical sentences. The table is compressed experience.', { w: 200, title: 'Learned', state: 'accent' })),
        { table: 'accent' },
      ),
    },
    {
      id: 'e1-4',
      beat: 'technique',
      label: 'Vectors have direction',
      description:
        'Plot the toy rows as arrows and geometry appears: bank and queen point nearly the same way -- cosine 0.94 -- while banana points elsewhere.',
      metrics: { context: 2, cost: '0.94' },
      codeRef: { file: 'vectors.py', highlightLines: [3, 4] },
      scene: withStates(
        scene(mTok, mTable, eLu, eTq, zSpace, wBank, wQueen, eBq, token('t-vec', 'row 1027', { at: 'w-queen', state: 'accent' }), note('n4', 30, 220, 'Similar words point similar ways: bank and queen nearly share a direction.', { w: 200, title: 'Geometry', state: 'accent' })),
        { table: 'active', 'e-tq': 'active', wQueen: 'accent', wBank: 'accent', 'e-bq': 'accent' },
      ),
    },
    {
      id: 'e1-5',
      beat: 'technique',
      label: 'Usage shapes direction',
      description:
        'Why do bank and queen align? They fill the same sentence slots -- "the ___ was crowned", "paid into the ___". Training nudges interchangeable words together.',
      metrics: { context: 2, cost: '0.94' },
      codeRef: { file: 'vectors.py', highlightLines: [4] },
      scene: withStates(
        scene(mTable, zSpace, wBank, wQueen, eBq, note('n5', 30, 220, 'Words that fill the same sentences get nudged together during training.', { w: 200, title: 'Why aligned', state: 'accent' })),
        { wBank: 'active', wQueen: 'active', 'e-bq': 'active' },
      ),
    },
    {
      id: 'e1-6',
      beat: 'technique',
      label: 'banana points away',
      description:
        'Banana fills different sentences -- "ate a ___" -- so its row drifted the other way. Against bank the cosine is negative: -0.22.',
      metrics: { context: 2, cost: '-0.22' },
      codeRef: { file: 'vectors.py', highlightLines: [5] },
      scene: withStates(
        scene(mTable, zSpace, wBank, wQueen, wBanana, eBq, eBb, note('n6', 30, 220, 'Different sentence slots, different direction: bank versus banana scores -0.22.', { w: 200, title: 'Away', state: 'accent' })),
        { wBanana: 'accent', 'e-bb': 'accent', wBank: 'active' },
      ),
    },
    {
      id: 'e1-7',
      beat: 'insight',
      label: 'Length is not meaning',
      description:
        'Multiply bank\'s row by 3 and the arrow gets longer but points the same way. Meaning survives magnitude -- which is why the next lesson compares directions, not distances.',
      metrics: { context: 2, cost: '1.00' },
      codeRef: { file: 'vectors.py', highlightLines: [11, 12, 16] },
      scene: withStates(
        scene(mTable, zSpace, wBank, wQueen, eBq, token('t-x3', 'bank x3', { at: 'w-bank', state: 'accent' }), note('n7', 30, 220, 'Scale the row, keep the direction: cosine with a scaled copy is 1.0.', { w: 200, title: 'Scale test', state: 'accent' })),
        { wBank: 'accent' },
      ),
    },
    {
      id: 'e1-8',
      beat: 'insight',
      label: 'Relationships become geometry',
      description:
        'Some relations show up as consistent directions: the famous demos subtract rows -- king minus man plus woman lands near queen. Imperfect, but useful enough to build on.',
      metrics: { context: 2, cost: '0.94' },
      codeRef: { file: 'vectors.py', highlightLines: [3, 4] },
      scene: withStates(
        scene(mTable, zSpace, wBank, wQueen, wBanana, eBq, eBb, note('n8', 30, 220, 'Relationships live as directions: arithmetic on rows approximates analogies.', { w: 200, title: 'Direction = relation', state: 'accent' })),
        { wBank: 'accent', wQueen: 'accent', wBanana: 'accent' },
      ),
    },
    {
      id: 'e1-9',
      beat: 'case',
      label: 'Closeness is not sameness',
      description:
        'Hot and cold land near each other -- they appear in the same kinds of sentences. Similarity means used alike, not means the same. Opposites can sit close.',
      metrics: { context: 2, cost: '0.93' },
      codeRef: { file: 'vectors.py', highlightLines: [1] },
      scene: withStates(
        scene(mTable, zSpace, wHot, wCold, eHc, note('n9', 30, 220, 'hot and cold fill similar sentences, so cosine says 0.93. Similar use, not same meaning.', { w: 200, title: 'The trap', state: 'error' })),
        { wHot: 'error', wCold: 'error', 'e-hc': 'error' },
      ),
    },
    {
      id: 'e1-10',
      beat: 'case',
      label: 'Two models, two spaces',
      description:
        'Rows from a different model live in a different space with different geometry. Distances across tables are noise -- never compare vectors from different embedders.',
      metrics: { context: '2 vs 3', cost: 'n/a' },
      codeRef: { file: 'vectors.py', highlightLines: [1] },
      scene: withStates(
        scene(mTok, mTable, mTableB, eLu, zSpace, wBank, wQueen, eBq, token('t-mix', 'mixing?', { at: 'tableB', state: 'error' }), note('n10', 30, 340, 'Two tables, two geometries. Cross-model cosine is meaningless noise.', { w: 200, title: 'One space only', state: 'error' })),
        { tableB: 'error', table: 'dim', wBank: 'dim', wQueen: 'dim' },
      ),
    },
    {
      id: 'e1-11',
      beat: 'recap',
      label: 'Ids become geometry',
      description:
        'Three takeaways: an id looks up a learned row, direction carries the meaning, and comparisons are only valid inside one model\'s space.',
      metrics: { context: 2, cost: '0.94' },
      codeRef: { file: 'vectors.py', highlightLines: [1, 17] },
      scene: withStates(
        scene(mTok, mTable, eLu, zSpace, wBank, wQueen, wBanana, eBq, eBb,
          note('r1', 30, 215, 'Id -> learned row (vector).', { w: 190, title: '1 · Lookup' }),
          note('r2', 30, 285, 'Similar use -> similar direction.', { w: 190, title: '2 · Direction' }),
          note('r3', 30, 355, 'Compare only within one model.', { w: 190, title: '3 · One space' }),
        ),
        { table: 'success', wBank: 'success', wQueen: 'success' },
      ),
    },
  ],
};

/* ── s-emb-2: Cosine similarity ─────────────────────────────────────────── */

const cVa = node('doc', 'va', 30, 50, 'bank', { w: 130, h: 80, sublabel: '[0.90, 0.30]' });
const cVb = node('doc', 'vb', 30, 160, 'queen', { w: 130, h: 80, sublabel: '[0.70, 0.55]' });
const cVc = node('doc', 'vc', 30, 270, 'banana', { w: 130, h: 80, sublabel: '[0.10, -0.95]' });
const cVx2 = node('doc', 'vbx2', 170, 40, 'bank x2', { w: 110, h: 60, sublabel: '[1.8, 0.6]' });
const cDot = node('pill', 'dot', 250, 110, 'dot product', { w: 130, h: 44, sublabel: 'sum of x*y' });
const cNorm = node('pill', 'norm', 250, 210, 'normalize', { w: 130, h: 44, sublabel: 'divide by |a||b|' });
const cScore = node('pill', 'score', 250, 310, 'cosine', { w: 130, h: 44, sublabel: 'in [-1, 1]' });
const cAd = edge('e-ad', 'va', 'dot');
const cBd = edge('e-bd', 'vb', 'dot');
const cXd = edge('e-xd', 'vbx2', 'dot', { label: 'the trap', dashed: true });
const cDn = edge('e-dn', 'dot', 'norm');
const cNs = edge('e-ns', 'norm', 'score');
const cZone = zone('z-plane', 430, 20, 320, 400, 'THE PLANE (ARROWS FROM A SHARED ORIGIN)');
const cOrg = node('circle', 'org', 458, 288, '', { w: 24, h: 24 });
const cGBank = node('circle', 'gbank', 538, 258, 'bank', { w: 56, h: 56 });
const cGQueen = node('circle', 'gqueen', 499, 204, 'queen', { w: 56, h: 56 });
const cGBanana = node('circle', 'gbanana', 452, 367, 'banana', { w: 56, h: 56 });
const cGB2 = node('circle', 'gb2', 605, 248, 'bank x2', { w: 56, h: 56 });
const cOb = edge('e-ob', 'org', 'gbank');
const cOq = edge('e-oq', 'org', 'gqueen');
const cObn = edge('e-obn', 'org', 'gbanana', { dashed: true });
const cBq = edge('e-bq2', 'gbank', 'gqueen', { label: 'cos 0.94', curve: -0.25 });
const cBb = edge('e-bb2', 'gbank', 'gbanana', { label: 'cos -0.22', dashed: true });
const cB2 = edge('e-b22', 'gbank', 'gb2', { label: 'cos 1.00' });

const emb2: Lesson = {
  id: 's-emb-2',
  title: 'Cosine similarity',
  minutes: 5,
  summary:
    'Dot product alone rewards long arrows; dividing by both lengths turns it into cosine, a pure direction score from -1 to 1 that length cannot game.',
  code: [{ file: 'cosine.py', lang: 'python', source: COSINE }],
  sources: [
    { title: 'pgvector', url: 'https://github.com/pgvector/pgvector' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Vector', cost: 'cos' },
  steps: [
    {
      id: 'e2-1',
      beat: 'problem',
      label: 'Which pair is closer?',
      description:
        'Three rows of numbers sit in the table. By eye, [0.90, 0.30] against [0.70, 0.55] or [0.10, -0.95] answers nothing. Search needs one comparable score.',
      metrics: { context: 'bank vs queen', cost: '—' },
      codeRef: { file: 'cosine.py', highlightLines: [10] },
      scene: withStates(
        scene(cVa, cVb, cDot, cNorm, cScore, cAd, cBd, cDn, cNs, note('n1', 445, 30, 'Raw rows do not answer "how alike?" on their own. Search needs one score.', { w: 280, title: 'The question', state: 'accent' })),
        { va: 'active', vb: 'active', dot: 'dim', score: 'dim' },
      ),
    },
    {
      id: 'e2-2',
      beat: 'technique',
      label: 'Step 1: the dot product',
      description:
        'Multiply matching components and add: 0.63 + 0.165 = 0.795 for bank and queen. Alignment captured -- but is 0.795 big? The next step breaks it.',
      metrics: { context: 'bank · queen', cost: '0.795' },
      codeRef: { file: 'cosine.py', highlightLines: [4, 5] },
      scene: withStates(
        scene(cVa, cVb, badge(cDot, 'dot', '0.795'), cNorm, cScore, cAd, cBd, cDn, cNs, token('t-res', '0.795', { at: 'dot', state: 'accent' }), note('n2', 445, 30, 'Dot product: multiply matching components, add. bank and queen: 0.795.', { w: 280, title: 'Alignment', state: 'accent' })),
        { dot: 'accent', va: 'active', vb: 'active', 'e-ad': 'active', 'e-bd': 'active' },
      ),
    },
    {
      id: 'e2-3',
      beat: 'technique',
      label: 'Length games the score',
      description:
        'Compare bank with bank doubled: the dot is 1.80 -- bigger than 0.795 -- yet the direction is identical. Long arrows inflate the dot without meaning anything.',
      metrics: { context: 'bank · bank x2', cost: '1.80' },
      codeRef: { file: 'cosine.py', highlightLines: [14, 15] },
      scene: withStates(
        scene(cVa, cVb, cVx2, badge(cDot, 'dot', '1.80'), cNorm, cScore, cAd, cBd, cXd, cDn, cNs, note('n3', 445, 30, 'bank against bank x2 scores 1.80 -- "more similar" than queen. Length is gaming it.', { w: 280, title: 'The trap', state: 'error' })),
        { vbx2: 'error', 'e-xd': 'error', dot: 'error' },
      ),
    },
    {
      id: 'e2-4',
      beat: 'technique',
      label: 'Step 2: divide by lengths',
      description:
        'Normalize: divide the dot by the product of both lengths. bank against bank x2 becomes 1.80 divided by 1.80 -- exactly 1.0. Length cancels out completely.',
      metrics: { context: 'bank · bank x2', cost: '1.00' },
      codeRef: { file: 'cosine.py', highlightLines: [6, 7, 8] },
      scene: withStates(
        scene(cVa, cVb, cVx2, cDot, badge(cNorm, 'norm', 'div 1.80'), cScore, cAd, cBd, cXd, cDn, cNs, token('t-res', '1.00', { on: 'e-dn', t: 0.5 }), note('n4', 445, 30, 'Divide by |a| times |b|: scaled copies score 1.0. Length cancels.', { w: 280, title: 'Normalize', state: 'accent' })),
        { norm: 'accent', 'e-dn': 'active', dot: 'dim' },
      ),
    },
    {
      id: 'e2-5',
      beat: 'technique',
      label: 'The score now tells the truth',
      description:
        'With normalization, bank and queen score 0.94 -- near the top -- while the scaled copy scores exactly 1.0 as it should. Ranking survives scaling.',
      metrics: { context: 'bank · queen', cost: '0.94' },
      codeRef: { file: 'cosine.py', highlightLines: [11] },
      scene: withStates(
        scene(cVa, cVb, cVx2, cDot, cNorm, badge(cScore, 'score', '0.94'), cAd, cBd, cXd, cDn, cNs, token('t-res', '0.94', { on: 'e-ns', t: 0.5 }, { state: 'success' }), note('n5', 445, 30, 'bank-queen: 0.94. Identical direction: 1.00. The ranking is now honest.', { w: 280, title: 'Honest score', state: 'success' })),
        { score: 'success', 'e-ns': 'active', va: 'success', vb: 'success' },
      ),
    },
    {
      id: 'e2-6',
      beat: 'technique',
      label: 'banana: negative territory',
      description:
        'Bring in banana: against bank the cosine is -0.22. Negative means the arrows point away from each other -- related to how the words are used, in the opposite direction.',
      metrics: { context: 'bank · banana', cost: '-0.22' },
      codeRef: { file: 'cosine.py', highlightLines: [12] },
      scene: withStates(
        scene(cVa, cVb, cVc, cDot, cNorm, badge(cScore, 'score', '-0.22'), cAd, cBd, cNs, cZone, cOrg, cGBank, cGQueen, cGBanana, cOb, cOq, cObn, cBq, cBb, note('n6', 610, 30, 'Negative cosine: arrows point away from each other.', { w: 135, title: 'banana', state: 'accent' })),
        { vc: 'accent', score: 'active', gbanana: 'accent', 'e-obn': 'active', 'e-bb2': 'accent' },
      ),
    },
    {
      id: 'e2-7',
      beat: 'insight',
      label: 'Cosine is an angle',
      description:
        'The normalized score is really an angle: identical direction scores 1.0, perpendicular scores 0, opposite scores -1. One number, whole geometry.',
      metrics: { context: 'angle', cost: '0.94' },
      codeRef: { file: 'cosine.py', highlightLines: [8] },
      scene: withStates(
        scene(cVa, cVb, cVc, cScore, cZone, cOrg, cGBank, cGQueen, cGBanana, cGB2, cOb, cOq, cObn, cBq, cBb, cB2, note('n7', 610, 30, '1.0 = 0 degrees apart, 0 = perpendicular, -1 = opposite.', { w: 135, title: 'It is an angle', state: 'accent' })),
        { gbank: 'accent', gqueen: 'accent', gb2: 'accent', 'e-b22': 'accent' },
      ),
    },
    {
      id: 'e2-8',
      beat: 'insight',
      label: 'Normalize once, reuse forever',
      description:
        'Vector stores keep every vector at unit length, so the divide step is free and cosine collapses into a plain dot product -- one multiply-add pass at query time.',
      metrics: { context: 'unit length', cost: '0.94' },
      codeRef: { file: 'cosine.py', highlightLines: [6, 7, 8] },
      scene: withStates(
        scene(cVa, cVb, cDot, cNorm, cScore, cAd, cBd, cDn, cNs, note('n8', 445, 30, 'Pre-normalized vectors turn cosine into a plain dot: cheaper at query time.', { w: 280, title: 'The optimization', state: 'accent' })),
        { norm: 'accent', score: 'accent' },
      ),
    },
    {
      id: 'e2-9',
      beat: 'case',
      label: 'Thresholds are model-specific',
      description:
        'In real embedding spaces, unrelated pairs often score 0.3 to 0.6 -- far from zero. A "0.8 means similar" rule from one model misfires on another. Tune cut-offs on your data.',
      metrics: { context: 'unrelated pair', cost: '0.55' },
      codeRef: { file: 'cosine.py', highlightLines: [11, 12] },
      scene: withStates(
        scene(cVa, cVb, cVc, cDot, cNorm, badge(cScore, 'score', '0.55'), cAd, cBd, cNs, cZone, cOrg, cGBank, cGQueen, cGBanana, cOb, cOq, cObn, cBq, cBb, note('n9', 610, 30, 'Real spaces crowd near 0.3-0.6. Calibrate cut-offs on your corpus.', { w: 135, title: 'Calibrate', state: 'accent' })),
        { score: 'active', dot: 'dim', norm: 'dim' },
      ),
    },
    {
      id: 'e2-10',
      beat: 'recap',
      label: 'Direction over length',
      description:
        'Dot first, divide by both lengths, read the score as an angle -- and remember the scale is per-model. That is cosine, the workhorse score of vector search.',
      metrics: { context: 'bank · queen', cost: '0.94' },
      codeRef: { file: 'cosine.py', highlightLines: [1] },
      scene: withStates(
        scene(cVa, cVb, cVc, cDot, cNorm, cScore, cAd, cBd, cDn, cNs, cZone, cOrg, cGBank, cGQueen, cGBanana, cOb, cOq, cObn, cBq, cBb,
          note('r1', 30, 360, 'Dot product, then divide by both lengths.', { w: 190, title: '1 · Score' }),
          note('r2', 240, 360, 'Length cancels; the score is an angle.', { w: 180, title: '2 · Direction' }),
          note('r3', 610, 100, 'Cut-offs and spaces are per-model.', { w: 135, title: '3 · Calibrate' }),
        ),
        { score: 'success', gbank: 'success', gqueen: 'success' },
      ),
    },
  ],
};

/* ── s-emb-3: Vector search ─────────────────────────────────────────────── */

const sQ = node('rect', 'q', 30, 180, 'query', { w: 120, h: 54, sublabel: 'money back' });
const sEmbed = node('pill', 'embed', 200, 187, 'embed', { w: 110, h: 44, sublabel: 'same model' });
const sPg = node('db', 'pg', 30, 340, 'pgvector', { w: 170, h: 80, sublabel: 'hnsw index' });
const sRes = node('list', 'res', 210, 300, 'top-2 results', { w: 170, h: 90, sublabel: '—' });
const sZone = zone('z-plane2', 420, 20, 320, 390, 'TICKET VECTORS');
const sRegion = zone('z-region', 440, 40, 180, 230, 'NEAR q');
const sQv = node('circle', 'qv', 470, 110, 'q', { w: 56, h: 56 });
const sV1 = node('circle', 'v101', 560, 62, 't-101', { w: 56, h: 56 });
const sV2 = node('circle', 'v102', 650, 170, 't-102', { w: 56, h: 56 });
const sV3 = node('circle', 'v103', 560, 260, 't-103', { w: 56, h: 56 });
const sMore = node('rect', 'more', 650, 320, 'x 10M', { w: 90, h: 44, sublabel: 'more vectors', state: 'dim' });
const sQe = edge('e-qe', 'q', 'embed', { label: 'text' });
const sEs = edge('e-es', 'embed', 'qv', { label: 'q vector' });
const sE1 = edge('e-1', 'qv', 'v101', { label: 'cos 0.99' });
const sE2 = edge('e-2', 'qv', 'v102', { label: 'cos 0.83', dashed: true });
const sE3 = edge('e-3', 'qv', 'v103', { label: 'cos 0.53', dashed: true });
const sWin = edge('e-win', 'v101', 'res', { label: 'top-1', curve: -0.3 });

const emb3: Lesson = {
  id: 's-emb-3',
  title: 'Vector search',
  minutes: 6,
  summary:
    'Exact cosine search touches every vector, which dies at scale; approximate indexes like pgvector\'s HNSW pre-organize the space so only promising regions are compared, trading a little recall for orders of magnitude of speed.',
  code: [{ file: 'vector_search.py', lang: 'python', source: VECTOR_SEARCH }],
  sources: [
    { title: 'pgvector', url: 'https://github.com/pgvector/pgvector' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: 'Candidates', context: 'Corpus', cost: 'Search' },
  steps: [
    {
      id: 'e3-1',
      beat: 'problem',
      label: 'One query, a million vectors',
      description:
        'The user asks for help with a charge. To find similar tickets by cosine, exact search compares the query with every stored vector -- ten million comparisons per query.',
      metrics: { toolCalls: '10,000,000', context: '10M docs', cost: '900ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [19, 21] },
      scene: withStates(
        scene(sQ, sEmbed, sZone, sQv, sV1, sV2, sV3, sMore, sE1, sE2, sE3, sQe, sEs, note('n1', 445, 345, 'Every vector gets compared: perfect recall, linear cost. Users notice at millions.', { w: 190, title: 'The wall', state: 'error' })),
        { q: 'active', qv: 'active', more: 'error', 'e-1': 'active', 'e-2': 'active', 'e-3': 'active' },
      ),
    },
    {
      id: 'e3-2',
      beat: 'technique',
      label: 'Embed the corpus once',
      description:
        'At write time, each ticket is embedded and stored with its vector. That cost is paid once; the search pays only at query time.',
      metrics: { toolCalls: 0, context: '10M docs', cost: '—' },
      codeRef: { file: 'vector_search.py', highlightLines: [8, 13] },
      scene: withStates(
        scene(sQ, sEmbed, badge(sPg, 'pg', '10M'), sZone, sQv, sV1, sV2, sV3, sMore, sQe, sEs, note('n2', 30, 250, 'Embed once at write time. The store holds one vector per ticket.', { w: 170, title: 'Ingest', state: 'accent' })),
        { pg: 'accent', v101: 'accent', v102: 'accent', v103: 'accent' },
      ),
    },
    {
      id: 'e3-3',
      beat: 'technique',
      label: 'The query embeds too',
      description:
        '"I want my money back" is embedded with the same model and lands in the same space -- near the refund tickets, far from the address-change ones.',
      metrics: { toolCalls: 0, context: '10M docs', cost: '—' },
      codeRef: { file: 'vector_search.py', highlightLines: [23] },
      scene: withStates(
        scene(sQ, sEmbed, sPg, sZone, sQv, sV1, sV2, sV3, sMore, sQe, sEs, token('t-q', 'q vec', { on: 'e-es', t: 0.5 }), note('n3', 30, 250, 'Queries and documents must share the embedding model, or the geometry does not line up.', { w: 170, title: 'Same model', state: 'accent' })),
        { embed: 'accent', 'e-es': 'active', qv: 'accent' },
      ),
    },
    {
      id: 'e3-4',
      beat: 'technique',
      label: 'Exact search: cosine everyone',
      description:
        'Exact search scores every vector by cosine and sorts: t-101 at 0.99, t-102 at 0.83, t-103 at 0.53. The refund ticket wins -- after touching all of them.',
      metrics: { toolCalls: '10,000,000', context: '10M docs', cost: '900ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [19, 20, 21] },
      scene: withStates(
        patch(
          scene(sQ, sEmbed, sPg, sZone, sQv, sV1, sV2, sV3, sMore, sRes, sE1, sE2, sE3, sWin, sQe, sEs,
            note('n4', 445, 345, 'Every vector scored and sorted. Perfect answer, linear bill.', { w: 190, title: 'Exact', state: 'accent' })),
          'res',
          { sublabel: '1. t-101 0.99', state: 'accent' },
        ),
        { qv: 'active', v101: 'success', 'e-1': 'active', 'e-win': 'active' },
      ),
    },
    {
      id: 'e3-5',
      beat: 'technique',
      label: 'The wall is linear',
      description:
        'Double the corpus and the latency doubles. Ten million rows means ten million cosine evaluations per query -- the approach cannot grow with the data.',
      metrics: { toolCalls: '10,000,000', context: '10M docs', cost: '900ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [25] },
      scene: withStates(
        scene(sQ, sEmbed, sPg, sZone, sQv, sV1, sV2, sV3, badge(sMore, 'more', 'x20M'), sE1, sE2, sE3, sQe, sEs, note('n5', 30, 250, 'Cost grows in step with the corpus. Scaling data means scaling pain.', { w: 170, title: 'O(n)', state: 'error' })),
        { more: 'error', 'e-1': 'dim', 'e-2': 'dim', 'e-3': 'dim' },
      ),
    },
    {
      id: 'e3-6',
      beat: 'technique',
      label: 'Organize the space first',
      description:
        'Approximate indexes pre-arrange vectors into navigable structures -- graphs of neighbors or clusters -- so a query can start near where the answer lives.',
      metrics: { toolCalls: 0, context: '10M docs', cost: 'built once' },
      codeRef: { file: 'vector_search.py', highlightLines: [26, 27] },
      scene: withStates(
        scene(sQ, sEmbed, { ...sPg, sublabel: 'hnsw graph' }, sZone, sRegion, sQv, sV1, sV2, sV3, sMore, sQe, sEs, note('n6', 445, 345, 'Vectors are pre-linked into a graph. The index is built once, queried millions of times.', { w: 190, title: 'ANN', state: 'accent' })),
        { region: 'accent', pg: 'accent', qv: 'accent' },
      ),
    },
    {
      id: 'e3-7',
      beat: 'technique',
      label: 'Search only the neighborhood',
      description:
        'The graph walk hops toward the query, comparing only around twenty candidates. The same answer -- t-101 -- comes back in milliseconds.',
      metrics: { toolCalls: 20, context: '10M docs', cost: '2.1ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [26] },
      scene: withStates(
        patch(
          scene(sQ, sEmbed, sPg, sZone, sRegion, sQv, sV1, sV2, sV3, sMore, sRes, sE1, sWin, sQe, sEs,
            note('n7', 445, 345, 'About 20 candidates compared, not 10 million. Same winner, 400 times faster.', { w: 190, title: 'The hop', state: 'success' })),
          'res',
          { sublabel: '1. t-101 0.99', state: 'success' },
        ),
        { region: 'success', qv: 'active', v101: 'success', 'e-1': 'active', 'e-win': 'active' },
      ),
    },
    {
      id: 'e3-8',
      beat: 'technique',
      label: 'pgvector: one line of SQL',
      description:
        'In Postgres this whole mechanism is one statement: create the hnsw index with cosine ops, then order by embedding distance. The math is the same as this lesson.',
      metrics: { toolCalls: 20, context: '10M docs', cost: '2.1ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [28] },
      scene: withStates(
        scene(sQ, sEmbed, badge(sPg, 'pg', '10M'), sZone, sRegion, sQv, sV1, sV2, sV3, sMore, sE1, sQe, sEs, note('n9', 30, 250, 'CREATE INDEX ... USING hnsw (embedding vector_cosine_ops) -- cosine distance built in.', { w: 170, title: 'In Postgres', state: 'success' })),
        { pg: 'success', region: 'success' },
      ),
    },
    {
      id: 'e3-9',
      beat: 'insight',
      label: 'Recall trades for speed',
      description:
        'Approximate means approximate: the true nearest is missed occasionally. Recall at k is the number to watch -- around 99 percent is usually a bargain.',
      metrics: { toolCalls: 20, context: '10M docs', cost: '2.1ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [25, 26, 27] },
      scene: withStates(
        scene(sQ, sEmbed, sPg, sZone, sRegion, sQv, sV1, sV2, sV3, sMore, sE1, sE2, sQe, sEs, note('n8', 445, 345, 'Measure recall@k on labeled queries. ~99 percent recall at 400x speed is usually worth it.', { w: 190, title: 'The trade', state: 'accent' })),
        { region: 'accent', qv: 'accent' },
      ),
    },
    {
      id: 'e3-10',
      beat: 'case',
      label: 'When ANN misses',
      description:
        'The corpus drifted and the true answer now sits in a region the walk never enters: the search returns related-but-wrong tickets. Watch recall on live queries; rebuild when it sags.',
      metrics: { toolCalls: 20, context: '10M docs', cost: '2.1ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [27] },
      scene: withStates(
        scene(sQ, sEmbed, sPg, sZone, sRegion, sQv, sV1, sV2, sV3, sMore, sE2, sE3, sQe, sEs, note('n10', 445, 345, 'The right answer was outside the visited region. Drifted corpora hollow out indexes.', { w: 190, title: 'The miss', state: 'error' })),
        { v103: 'error', 'e-3': 'error', region: 'error' },
      ),
    },
    {
      id: 'e3-11',
      beat: 'case',
      label: 'Filter before you search',
      description:
        'Metadata filters -- tenant, date, permissions -- narrow the candidate set before or alongside the ANN walk. Access control belongs in the query, not in the prompt.',
      metrics: { toolCalls: 14, context: '10M docs', cost: '1.9ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [28] },
      scene: withStates(
        scene(badge(sQ, 'q', 'tenant=42'), sEmbed, badge(sPg, 'pg', '10M'), sZone, sRegion, sQv, sV1, sV2, sV3, sMore, sE1, sQe, sEs, note('n11', 30, 250, 'Filters cut the space first: fewer candidates, faster walks, enforced permissions.', { w: 170, title: 'Filtered', state: 'accent' })),
        { q: 'accent', pg: 'accent' },
      ),
    },
    {
      id: 'e3-12',
      beat: 'recap',
      label: 'Embed once, search many',
      description:
        'Embed corpus and queries with one model, let an ANN index hop to the neighborhood, measure recall, and filter by metadata. That is vector search in production.',
      metrics: { toolCalls: 20, context: '10M docs', cost: '2.1ms' },
      codeRef: { file: 'vector_search.py', highlightLines: [1] },
      scene: withStates(
        patch(
          scene(sQ, sEmbed, sPg, sZone, sRegion, sQv, sV1, sV2, sV3, sRes, sE1, sQe, sEs,
            note('r1', 30, 250, 'One embedding model for queries and docs.', { w: 170, title: '1 · Same space' }),
            note('r2', 445, 345, 'ANN trades a little recall for speed.', { w: 190, title: '2 · ANN' }),
            note('r3', 30, 90, 'Measure recall@k; filter by metadata.', { w: 170, title: '3 · Measure' }),
          ),
          'res',
          { sublabel: '1. t-101 0.99', state: 'success' },
        ),
        { pg: 'success', qv: 'success', v101: 'success' },
      ),
    },
  ],
};

export const ch2: Chapter = {
  id: 'ch-embed',
  title: 'Embeddings & Vectors',
  blurb: 'Rows become vectors, vectors become geometry you can compare and search.',
  lessons: [emb1, emb2, emb3],
};
