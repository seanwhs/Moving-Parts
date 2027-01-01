/**
 * Chapter 3 — Attention. How every token decides which other tokens matter,
 * what the weights mean, and where the mechanism blurs.
 */
import { badge, edge, node, note, patch, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code files ─────────────────────────────────────────────────────────── */

const QKV = `# qkv.py -- queries, keys and values on a toy sentence
SENTENCE = "The trophy didn't fit because it was too big"
QUERY = [1.0, 0.0]                 # what "it" is looking for: a noun to refer to
KEYS = {                           # what each candidate advertises
    "trophy": [2.0, 0.15],         # "object noun" -- matches the query strongly
    "didn't": [0.1, 0.7],          # verb-ish -- weak match
    "fit": [0.6, 0.8],             # somewhere between
}

for word, key in KEYS.items():
    score = sum(q * k for q, k in zip(QUERY, key))   # one dot product per pair
    print(f"query . key({word:<7}) = {score:.2f}")

# highest score = strongest match: "it" should attend to "trophy".
# raw scores are not weights yet -- softmax normalizes them (next lesson).
`;

const ATT_WEIGHTS = `# attention_weights.py -- scores become weights, weights blend values
from math import exp

words = ["trophy", "didn't", "fit"]            # candidates for "it"
scores = [2.0, 0.1, 0.6]                       # this head's query . key scores
values = [[1.0, 0.0], [0.0, 1.0], [0.5, 0.5]]  # what each token contributes

def softmax(xs):
    top = max(xs)                              # subtract max for numerical safety
    exps = [exp(x - top) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]

weights = softmax(scores)
for word, s, w in zip(words, scores, weights):
    print(f"{word:<7} score {s:>4}  ->  weight {w:.2f}")
print("sum of weights:", round(sum(weights), 3))

out = [sum(w * v for w, v in zip(weights, col)) for col in zip(*values)]
print("output for 'it':", [round(x, 2) for x in out])
`;

const DILUTION = `# dilution.py -- why a needle gets hard to find in long context
from math import exp

KEY_SCORE = 5.0       # the one fact your query actually needs
NOISE_SCORE = 1.0     # everything else looks roughly this relevant

def weight_on_fact(distractors):
    hit = exp(KEY_SCORE)
    noise = distractors * exp(NOISE_SCORE)
    return hit / (hit + noise)

for n in (1, 10, 100, 1000, 10000):
    print(f"{n:>6} distractors -> weight on the fact {weight_on_fact(n):.3f}")

# softmax normalizes to a TOTAL of 1.0: every extra key
# splits the same weight mass. The fact never disappears --
# its share of attention does. Fixes: trim context, retrieve
# the right chunk, and put critical facts at the start or end.
`;

const POSITION = `# position.py -- telling attention about order
from math import sin, cos

def position_vector(pos, dims=8):
    # classic sinusoidal encoding (Vaswani et al., 2017)
    out = []
    for i in range(0, dims, 2):
        freq = 1 / (10000 ** (i / dims))    # low dims rotate fast,
        out.append(sin(pos * freq))         # high dims rotate slowly
        out.append(cos(pos * freq))
    return out

for pos in (0, 1, 2):
    v = position_vector(pos)
    print(f"pos {pos}: {[round(x, 2) for x in v]}")

# attention is order-blind: it sees a SET of tokens.
# the fix: add (or rotate in) a position vector before attention,
# so "dog bites man" and "man bites dog" stop looking identical.
`;

/* ── shared token row (both qkv and weights lessons) ────────────────────── */

const rowOf = (p: string) => ({
  the: node('pill', `${p}-the`, 30, 110, 'The', { w: 70, h: 36 }),
  trophy: node('pill', `${p}-trophy`, 108, 110, 'trophy', { w: 70, h: 36 }),
  didnt: node('pill', `${p}-didnt`, 186, 110, "didn't", { w: 70, h: 36 }),
  fit: node('pill', `${p}-fit`, 264, 110, 'fit', { w: 70, h: 36 }),
  because: node('pill', `${p}-because`, 342, 110, 'because', { w: 70, h: 36 }),
  it: node('pill', `${p}-it`, 420, 110, 'it', { w: 70, h: 36 }),
  was: node('pill', `${p}-was`, 498, 110, 'was', { w: 70, h: 36 }),
  too: node('pill', `${p}-too`, 576, 110, 'too', { w: 70, h: 36 }),
  big: node('pill', `${p}-big`, 654, 110, 'big', { w: 70, h: 36 }),
});

/* ── s-attn-1: Queries, keys, values ────────────────────────────────────── */

const r1 = rowOf('a1');
const a1Q = node('doc', 'a1-qdoc', 400, 200, 'query of it', { w: 120, h: 80, sublabel: 'who is "it"?' });
const a1K = node('doc', 'a1-kdoc', 70, 200, 'key of trophy', { w: 120, h: 80, sublabel: 'noun, object' });
const a1V = node('doc', 'a1-vdoc', 240, 310, 'value of trophy', { w: 130, h: 80, sublabel: 'what it contributes' });
const a1Eq = edge('a1-eq', 'a1-it', 'a1-qdoc', { label: 'asks' });
const a1Ek = edge('a1-ek', 'a1-trophy', 'a1-kdoc', { label: 'advertises' });
const a1Ev = edge('a1-ev', 'a1-trophy', 'a1-vdoc', { label: 'contributes' });
const a1S1 = edge('a1-s1', 'a1-it', 'a1-trophy', { label: 'q·k 2.0', curve: -0.4 });
const a1S2 = edge('a1-s2', 'a1-it', 'a1-didnt', { label: '0.1', curve: -0.35 });
const a1S3 = edge('a1-s3', 'a1-it', 'a1-fit', { label: '0.6' });
const a1H2 = edge('a1-h2', 'a1-it', 'a1-big', { label: 'tracks size', curve: -0.3 });
const a1ZH2 = zone('a1-zh2', 540, 170, 200, 180, 'HEAD 2');

const attn1: Lesson = {
  id: 's-attn-1',
  title: 'Queries, keys, values',
  minutes: 6,
  summary:
    'Every token projects itself three ways: a query asking a question, a key advertising what it offers, and a value holding what it contributes -- dot products between queries and keys decide who talks to whom.',
  code: [{ file: 'qkv.py', lang: 'python', source: QKV }],
  sources: [
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Tokens', cost: 'Score' },
  steps: [
    {
      id: 'a1-1',
      beat: 'problem',
      label: '"it" is ambiguous',
      description:
        'The trophy did not fit because it was too big. What does "it" point at? Swapping in suitcase changes the answer, so the model must resolve reference word by word.',
      metrics: { context: 9, cost: '—' },
      codeRef: { file: 'qkv.py', highlightLines: [2] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, note('n1', 200, 30, 'it could mean trophy or the situation. Every word needs a way to consult its neighbors.', { w: 300, title: 'The ambiguity', state: 'accent' })),
        { 'a1-it': 'accent' },
      ),
    },
    {
      id: 'a1-2',
      beat: 'technique',
      label: 'Every token asks',
      description:
        'Each token gets a query vector: a learned question about what it needs. Here "it" asks -- which earlier noun should I refer to?',
      metrics: { context: 9, cost: 'q ready' },
      codeRef: { file: 'qkv.py', highlightLines: [3] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1Q, a1Eq, note('n2', 200, 30, 'A query is a learned question. it asks: which noun do I refer to?', { w: 300, title: 'The query', state: 'accent' })),
        { 'a1-it': 'active', 'a1-eq': 'active', 'a1-qdoc': 'accent' },
      ),
    },
    {
      id: 'a1-3',
      beat: 'technique',
      label: 'Every token advertises',
      description:
        'Every token also carries a key vector: what it offers to matching queries. trophy advertises "object noun". Queries meet keys and compare.',
      metrics: { context: 9, cost: 'k ready' },
      codeRef: { file: 'qkv.py', highlightLines: [4, 5] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1Q, a1K, a1Eq, a1Ek, note('n3', 200, 30, 'Keys are learned advertisements. trophy says: object noun, singular, earlier.', { w: 300, title: 'The key', state: 'accent' })),
        { 'a1-trophy': 'accent', 'a1-ek': 'active', 'a1-kdoc': 'accent', 'a1-qdoc': 'active' },
      ),
    },
    {
      id: 'a1-4',
      beat: 'technique',
      label: 'Score with a dot product',
      description:
        'The query dots against every key: trophy scores 2.0, fit 0.6, did not 0.1. One dot product per token -- cheap, parallel, comparable.',
      metrics: { context: 9, cost: '2.0' },
      codeRef: { file: 'qkv.py', highlightLines: [10, 11, 12] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1S1, a1S2, a1S3, note('n4', 200, 30, 'Query dotted with every key: trophy 2.0, fit 0.6, did not 0.1.', { w: 300, title: 'Scoring', state: 'accent' })),
        { 'a1-it': 'active', 'a1-s1': 'active', 'a1-s2': 'active', 'a1-s3': 'active' },
      ),
    },
    {
      id: 'a1-5',
      beat: 'technique',
      label: 'Keys compete',
      description:
        'All keys compete for the same query at once. trophy wins this round by a wide margin -- the competition is what makes attention selective.',
      metrics: { context: 9, cost: '2.0' },
      codeRef: { file: 'qkv.py', highlightLines: [14] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1S1, a1S2, a1S3, note('n5', 200, 30, 'One query, many keys: the strongest match will dominate, the rest still count.', { w: 300, title: 'The contest', state: 'accent' })),
        { 'a1-trophy': 'accent', 'a1-s1': 'accent', 'a1-s2': 'dim', 'a1-s3': 'dim' },
      ),
    },
    {
      id: 'a1-6',
      beat: 'technique',
      label: 'Each also carries a value',
      description:
        'A third projection: the value vector, the content a token contributes if attended to. The next lesson\'s weights will decide how much of each value gets blended in.',
      metrics: { context: 9, cost: '2.0' },
      codeRef: { file: 'qkv.py', highlightLines: [14, 15] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1V, a1Ev, note('n6', 200, 30, 'The value is what gets blended. Weights, coming next, set the amounts.', { w: 300, title: 'The payload', state: 'accent' })),
        { 'a1-trophy': 'active', 'a1-ev': 'active', 'a1-vdoc': 'accent' },
      ),
    },
    {
      id: 'a1-7',
      beat: 'technique',
      label: 'Everyone queries everyone',
      description:
        'Nothing is special about "it": every token runs the same loop in parallel. Nine tokens mean nine queries against nine keys -- 81 scores, the raw attention map.',
      metrics: { context: '9 x 9', cost: '81' },
      codeRef: { file: 'qkv.py', highlightLines: [3, 10, 11] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1S1, a1S2, a1S3, a1H2, note('n7', 200, 30, 'too queries degree, big queries what grew, it queries nouns: all rows at once.', { w: 300, title: 'N x N', state: 'accent' })),
        { 'a1-it': 'active', 'a1-big': 'active', 'a1-s1': 'dim', 'a1-h2': 'accent' },
      ),
    },
    {
      id: 'a1-8',
      beat: 'insight',
      label: 'A soft lookup',
      description:
        'Attention is a lookup, but a soft one: instead of copying one winning token, the output will blend many values. Soft blending is what makes the whole thing trainable.',
      metrics: { context: '9 x 9', cost: '81' },
      codeRef: { file: 'qkv.py', highlightLines: [14, 15] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1S1, a1S3, note('n8', 200, 30, 'Blend, do not copy: every key contributes a little, winners contribute most.', { w: 300, title: 'Soft, not hard', state: 'accent' })),
        { 'a1-trophy': 'accent', 'a1-s1': 'accent', 'a1-s3': 'accent' },
      ),
    },
    {
      id: 'a1-9',
      beat: 'insight',
      label: 'Three learned projections',
      description:
        'The same token vector feeds three learned matrices: Wq makes queries, Wk makes keys, Wv makes values. That is why trophy can both ask and answer.',
      metrics: { context: '9 x 9', cost: '81' },
      codeRef: { file: 'qkv.py', highlightLines: [3, 4, 14] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1Q, a1K, a1V, a1Eq, a1Ek, a1Ev, note('n9', 200, 30, 'One vector in, three learned projections out: Wq, Wk, Wv.', { w: 300, title: 'The trio', state: 'accent' })),
        { 'a1-qdoc': 'accent', 'a1-kdoc': 'accent', 'a1-vdoc': 'accent' },
      ),
    },
    {
      id: 'a1-10',
      beat: 'case',
      label: 'Why not nearest-neighbor?',
      description:
        'Hard lookup -- copy only the single best key -- is brittle with ties and blocks gradients, because argmax has no slope. Soft blending keeps every path alive.',
      metrics: { context: '9 x 9', cost: '81' },
      codeRef: { file: 'qkv.py', highlightLines: [14] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big,
          node('diamond', 'a1-argmax', 560, 210, 'pick 1 best?', { w: 120, h: 80, state: 'error' }),
          note('n10', 560, 320, 'argmax has no gradient: nothing learns. Soft weights keep all paths alive.', { w: 180, title: 'Why soft', state: 'accent' })),
        { 'a1-argmax': 'error', 'a1-trophy': 'dim' },
      ),
    },
    {
      id: 'a1-11',
      beat: 'case',
      label: 'Many heads, many relations',
      description:
        'One head chases one kind of relation. Head 1 resolves reference; head 2 tracks size -- "it" attending to "big". Heads specialize, then their outputs are concatenated.',
      metrics: { context: '2 heads', cost: '81' },
      codeRef: { file: 'qkv.py', highlightLines: [3] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1H2, a1ZH2, note('n11', 560, 320, 'Each head learns its own queries and keys. Their outputs concatenate.', { w: 180, title: 'Head 2', state: 'accent' })),
        { 'a1-zh2': 'accent', 'a1-h2': 'active', 'a1-big': 'accent', 'a1-it': 'active' },
      ),
    },
    {
      id: 'a1-12',
      beat: 'recap',
      label: 'Ask, advertise, blend',
      description:
        'Queries ask, keys advertise, values deliver, and dot products decide. Every token does it simultaneously, in every head, in every layer.',
      metrics: { context: '2 heads', cost: '81' },
      codeRef: { file: 'qkv.py', highlightLines: [3, 4, 14] },
      scene: withStates(
        scene(r1.the, r1.trophy, r1.didnt, r1.fit, r1.because, r1.it, r1.was, r1.too, r1.big, a1Q, a1K, a1V,
          note('r1', 30, 30, 'Queries ask what a token needs.', { w: 200, title: '1 · Queries' }),
          note('r2', 250, 30, 'Keys advertise; dot products rank them.', { w: 220, title: '2 · Keys' }),
          note('r3', 490, 30, 'Values get blended by the weights.', { w: 220, title: '3 · Values' }),
        ),
        { 'a1-qdoc': 'accent', 'a1-kdoc': 'accent', 'a1-vdoc': 'accent' },
      ),
    },
  ],
};

/* ── s-attn-2: Attention weights in action ──────────────────────────────── */

const r2 = rowOf('a2');
const a2Soft = node('pill', 'a2-soft', 420, 190, 'softmax', { w: 120, h: 44, sublabel: 'scores -> weights' });
const a2Out = node('doc', 'a2-out', 430, 290, 'output for it', { w: 130, h: 80, sublabel: '[0.80, 0.20]' });
const a2Est = edge('a2-st', 'a2-it', 'a2-soft', { label: 'scores' });
const a2Eso = edge('a2-so', 'a2-soft', 'a2-out', { label: 'weights x values' });
const a2S1 = edge('a2-s1', 'a2-it', 'a2-trophy', { label: '2.0', curve: -0.4 });
const a2S2 = edge('a2-s2', 'a2-it', 'a2-didnt', { label: '0.1', curve: -0.35 });
const a2S3 = edge('a2-s3', 'a2-it', 'a2-fit', { label: '0.6' });
const a2Zone = zone('a2-zh1', 20, 95, 710, 170, 'HEAD 1 · ONE ROW OF THE MAP');

const attn2: Lesson = {
  id: 's-attn-2',
  title: 'Attention weights in action',
  minutes: 6,
  summary:
    'Softmax turns raw scores into weights that sum to one, and the output for a token is the weighted sum of everyone\'s values -- mostly the winner, but never only the winner.',
  code: [{ file: 'attention_weights.py', lang: 'python', source: ATT_WEIGHTS }],
  sources: [
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Window', cost: 'Weights' },
  steps: [
    {
      id: 'a2-1',
      beat: 'problem',
      label: 'Scores are not shares',
      description:
        'The raw scores are 2.0, 0.1 and 0.6. They rank candidates but are not proportions -- you cannot blend values with numbers that do not sum to anything in particular.',
      metrics: { context: 9, cost: 'raw' },
      codeRef: { file: 'attention_weights.py', highlightLines: [4, 5] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Zone, note('n1', 30, 30, '2.0, 0.1, 0.6: rankings, not percentages. Blending needs shares of one.', { w: 260, title: 'Raw scores', state: 'accent' })),
        { 'a2-it': 'active', 'a2-s1': 'active', 'a2-s2': 'active', 'a2-s3': 'active' },
      ),
    },
    {
      id: 'a2-2',
      beat: 'technique',
      label: 'Exponentiate the gaps',
      description:
        'Softmax first exponentiates: e to the 2.0 is 7.39, against 1.11 and 1.82. Exponentiation exaggerates gaps -- big scores pull far ahead.',
      metrics: { context: 9, cost: 'exp' },
      codeRef: { file: 'attention_weights.py', highlightLines: [9, 10] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Est, a2Zone, badge(a2Soft, 'a2-soft', 'e^2 7.39'), note('n2', 30, 30, 'e^score stretches the spread: 7.39 vs 1.11 vs 1.82.', { w: 260, title: 'Exponentiate', state: 'accent' })),
        { 'a2-soft': 'accent', 'a2-st': 'active', 'a2-it': 'active' },
      ),
    },
    {
      id: 'a2-3',
      beat: 'technique',
      label: 'Normalize to one',
      description:
        'Divide by the total: 0.72, 0.11, 0.18 -- weights that sum to exactly 1. Now they are shares, ready to size a blend.',
      metrics: { context: 9, cost: '1.00' },
      codeRef: { file: 'attention_weights.py', highlightLines: [11, 12, 14, 15, 16] },
      scene: withStates(
        patch(
          patch(
            patch(
              scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Est, a2Zone, badge(a2Soft, 'a2-soft', 'sum 1.00'), note('n3', 30, 30, 'Divide by the sum: 0.72 + 0.11 + 0.18 = 1.00. Shares, not scores.', { w: 260, title: 'Weights', state: 'accent' })),
              'a2-s1',
              { label: 'w 0.72', state: 'accent' },
            ),
            'a2-s2',
            { label: 'w 0.11' },
          ),
          'a2-s3',
          { label: 'w 0.18' },
        ),
        { 'a2-soft': 'active', 'a2-s1': 'accent' },
      ),
    },
    {
      id: 'a2-4',
      beat: 'technique',
      label: 'Blend the values',
      description:
        'The output for "it" is the weighted sum of values: 0.72 of trophy plus 0.11 of did not plus 0.18 of fit -- [0.80, 0.20] in our toy vectors.',
      metrics: { context: 9, cost: 'w 0.72' },
      codeRef: { file: 'attention_weights.py', highlightLines: [6, 19, 20] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Soft, a2Out, a2Est, a2Eso, a2Zone, token('t-blend', 'blend', { on: 'a2-so', t: 0.5 }, { state: 'accent' }), note('n4', 30, 30, 'Output = 0.72 x trophy + 0.11 x did not + 0.18 x fit. Mostly trophy.', { w: 260, title: 'The blend', state: 'accent' })),
        { 'a2-out': 'accent', 'a2-so': 'active', 'a2-soft': 'active' },
      ),
    },
    {
      id: 'a2-5',
      beat: 'technique',
      label: 'Winner dominates, all contribute',
      description:
        'The blend leans hard toward trophy but keeps traces of everything else. Soft selection means the model hedges by construction -- no token is ever fully ignored.',
      metrics: { context: 9, cost: 'w 0.72' },
      codeRef: { file: 'attention_weights.py', highlightLines: [17] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Out, a2Zone, note('n5', 580, 250, 'Winner takes most; the long tail still leaves a trace.', { w: 160, title: 'Hedged', state: 'accent' })),
        { 'a2-out': 'success', 'a2-trophy': 'success', 'a2-s1': 'success', 'a2-s2': 'dim', 'a2-s3': 'dim' },
      ),
    },
    {
      id: 'a2-6',
      beat: 'technique',
      label: 'Every row, all at once',
      description:
        '"it" is one row of nine: every token computes its own weights over all the others in parallel. The full picture is a 9 by 9 map.',
      metrics: { context: '9 x 9', cost: '1.00' },
      codeRef: { file: 'attention_weights.py', highlightLines: [14] },
      scene: withStates(
        patch(
          scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Soft, a2Out, a2Est, a2Eso, a2Zone, note('n6', 580, 250, 'One row shown; every token computes its own row simultaneously.', { w: 160, title: 'The map', state: 'accent' })),
          'a2-zh1',
          { label: 'HEAD 1 · 9 ROWS OF 9' },
        ),
        { 'a2-zh1': 'accent', 'a2-it': 'active', 'a2-big': 'dim' },
      ),
    },
    {
      id: 'a2-7',
      beat: 'technique',
      label: 'Layer on layer',
      description:
        'This was one head in one layer. Real models stack dozens of layers and many heads; later rows attend over outputs that are already blends, refining as they go.',
      metrics: { context: 'L12 x H', cost: '1.00' },
      codeRef: { file: 'attention_weights.py', highlightLines: [8] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2Soft, a2Out, a2Est, a2Eso, a2Zone, note('n7', 30, 30, 'Stacked layers re-attend over blended outputs: composition, not one lookup.', { w: 260, title: 'Depth', state: 'accent' })),
        { 'a2-zh1': 'dim', 'a2-soft': 'accent' },
      ),
    },
    {
      id: 'a2-8',
      beat: 'insight',
      label: 'The map is readable-ish',
      description:
        'Attention weights show where each word looked -- genuinely useful evidence for debugging prompts and behavior. Useful evidence, though, is not proof.',
      metrics: { context: '9 x 9', cost: 'w 0.72' },
      codeRef: { file: 'attention_weights.py', highlightLines: [16] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Out, a2Zone, note('n8', 580, 250, 'Weights are evidence of focus -- read them as a clue, not a verdict.', { w: 160, title: 'Readable', state: 'accent' })),
        { 'a2-s1': 'accent', 'a2-out': 'accent' },
      ),
    },
    {
      id: 'a2-9',
      beat: 'insight',
      label: 'Soft means trainable',
      description:
        'Because weights are smooth, gradients flow to every token -- the model learns from all of them at once. An argmax lookup would block learning entirely.',
      metrics: { context: '9 x 9', cost: 'w 0.72' },
      codeRef: { file: 'attention_weights.py', highlightLines: [12] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Zone, note('n9', 30, 30, 'Smooth weights, flowing gradients: the softness is the learning mechanism.', { w: 260, title: 'Why soft', state: 'accent' })),
        { 'a2-s1': 'accent', 'a2-s2': 'accent', 'a2-s3': 'accent' },
      ),
    },
    {
      id: 'a2-10',
      beat: 'case',
      label: 'A distractor grabs weight',
      description:
        'Thin context lets a near-miss candidate take a big share: with "suitcase" instead of trophy, the weights shift and the blend smears across two nouns.',
      metrics: { context: 9, cost: 'w 0.55' },
      codeRef: { file: 'attention_weights.py', highlightLines: [5] },
      scene: withStates(
        patch(
          patch(
            patch(
              scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Out, a2Zone, note('n10', 580, 250, 'Ambiguity spreads weight: the blend smears across near-miss candidates.', { w: 160, title: 'The smear', state: 'error' })),
              'a2-s1',
              { label: 'w 0.55', state: 'error' },
            ),
            'a2-s3',
            { label: 'w 0.38', state: 'error' },
          ),
          'a2-out',
          { sublabel: '[0.74, 0.26]', state: 'error' },
        ),
        { 'a2-s1': 'error', 'a2-s3': 'error', 'a2-out': 'error' },
      ),
    },
    {
      id: 'a2-11',
      beat: 'case',
      label: 'Weights are not explanations',
      description:
        'A high weight does not prove the model used that token that way: dozens of heads and layers entangle, and information can move through low-weight paths too.',
      metrics: { context: '9 x 9', cost: 'w 0.72' },
      codeRef: { file: 'attention_weights.py', highlightLines: [19, 20] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2S1, a2S2, a2S3, a2Out, a2Zone, note('n11', 580, 250, 'High weight is not causation. Many heads confound the map.', { w: 160, title: 'Do not over-read', state: 'error' })),
        { 'a2-out': 'error', 'a2-s1': 'dim' },
      ),
    },
    {
      id: 'a2-12',
      beat: 'recap',
      label: 'Softmax, blend, focus',
      description:
        'Exponentiate, normalize to one, blend the values. The weights are the model\'s focus made visible -- helpful evidence, never a full explanation.',
      metrics: { context: '9 x 9', cost: 'w 0.72' },
      codeRef: { file: 'attention_weights.py', highlightLines: [8, 19, 20] },
      scene: withStates(
        scene(r2.the, r2.trophy, r2.didnt, r2.fit, r2.because, r2.it, r2.was, r2.too, r2.big, a2Soft, a2Out, a2Est, a2Eso, a2Zone,
          note('r1', 30, 30, 'Exponentiate, then normalize to 1.', { w: 200, title: '1 · Softmax' }),
          note('r2', 250, 30, 'Output = weighted sum of values.', { w: 210, title: '2 · Blend' }),
          note('r3', 480, 30, 'The map is evidence, not proof.', { w: 210, title: '3 · Read carefully' }),
        ),
        { 'a2-soft': 'success', 'a2-out': 'success' },
      ),
    },
  ],
};

/* ── s-attn-3: Why long context blurs ───────────────────────────────────── */

const bQ = node('doc', 'b-q', 30, 180, 'query', { w: 140, h: 90, sublabel: 'what is the cap?' });
const bFact = node('pill', 'b-fact', 350, 80, 'liability cap', { w: 170, h: 44, sublabel: 'the needed fact' });
const bD1 = node('pill', 'b-d1', 350, 180, 'clause 3', { w: 110, h: 40 });
const bD2 = node('pill', 'b-d2', 490, 180, 'clause 4', { w: 110, h: 40 });
const bD3 = node('pill', 'b-d3', 630, 180, 'clause 5', { w: 100, h: 40 });
const bDm = node('pill', 'b-dm', 350, 250, '... 999 more clauses', { w: 380, h: 44, state: 'dim' });
const bPages = node('list', 'b-pages', 350, 60, 'contract', { w: 180, h: 300, sublabel: '60 pages' });
const bRule = node('pill', 'b-rule', 350, 60, 'critical rule', { w: 170, h: 44, sublabel: 'stated once, top' });
const bRuleEnd = node('pill', 'b-rule2', 350, 320, 'restated at end', { w: 170, h: 44 });
const bRecall = node('diamond', 'b-recall', 560, 200, 'recall?', { w: 120, h: 80 });
const bFq = edge('b-fq', 'b-fact', 'b-q', { label: 'w 0.98' });
const bD1E = edge('b-e1', 'b-d1', 'b-q', { dashed: true });
const bD2E = edge('b-e2', 'b-d2', 'b-q', { dashed: true });
const bD3E = edge('b-e3', 'b-d3', 'b-q', { dashed: true });
const bDmE = edge('b-em', 'b-dm', 'b-q', { dashed: true });

const attn3: Lesson = {
  id: 's-attn-3',
  title: 'Why long context blurs',
  minutes: 5,
  summary:
    'Softmax splits one unit of attention across every key, so each added distractor thins the weight on the fact you need -- trim context, retrieve instead of stuffing, and restate what matters.',
  code: [{ file: 'dilution.py', lang: 'python', source: DILUTION }],
  sources: [
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: 'Keys', context: 'Window', cost: 'w on fact' },
  steps: [
    {
      id: 'a3-1',
      beat: 'problem',
      label: 'The buried clause',
      description:
        'A 60-page contract is pasted into the prompt. The liability cap sits on page 41 -- and the model\'s answer ignores it. Nothing is missing; it is drowning.',
      metrics: { toolCalls: '50,000', context: '60 pages', cost: '—' },
      codeRef: { file: 'dilution.py', highlightLines: [1, 4, 5] },
      scene: withStates(
        scene(bQ, bFact, bD1, bD2, bD3, bDm, bFq, bD1E, bD2E, bD3E, bDmE, note('n1', 30, 320, 'The fact is in the window -- one competitor among fifty thousand keys.', { w: 240, title: 'Buried', state: 'error' })),
        { 'b-q': 'active', 'b-fact': 'dim', 'b-dm': 'dim' },
      ),
    },
    {
      id: 'a3-2',
      beat: 'technique',
      label: 'Softmax splits one mass',
      description:
        'Weights sum to 1 across all keys: hit divided by hit plus noise. With one rival the fact keeps 0.98 of the attention -- trivia barely dents it.',
      metrics: { toolCalls: 2, context: 'toy', cost: '0.98' },
      codeRef: { file: 'dilution.py', highlightLines: [7, 8, 9, 10] },
      scene: withStates(
        patch(
          scene(bQ, bFact, badge(bDm, 'b-dm', 'x1'), bFq, bDmE, note('n2', 30, 320, 'hit / (hit + noise): one rival takes 2 percent. The fact holds 0.98.', { w: 240, title: 'The math', state: 'accent' })),
          'b-dm',
          { label: '... 1 rival clause' },
        ),
        { 'b-fact': 'active', 'b-fq': 'active' },
      ),
    },
    {
      id: 'a3-3',
      beat: 'technique',
      label: 'Ten rivals: 0.85',
      description:
        'Ten average-looking clauses each take a share. The fact still leads with 0.85 -- noticeable loss, but the needle is visible.',
      metrics: { toolCalls: 11, context: 'toy', cost: '0.85' },
      codeRef: { file: 'dilution.py', highlightLines: [12, 13] },
      scene: withStates(
        patch(
          scene(bQ, bFact, bD1, bD2, bD3, bDm, bFq, bD1E, bD2E, bD3E, bDmE, note('n3', 560, 310, 'Ten rivals: 0.85 on the fact. Still leading, starting to leak.', { w: 180, title: 'Ten', state: 'accent' })),
          'b-fq',
          { label: 'w 0.85' },
        ),
        { 'b-fact': 'active', 'b-fq': 'active', 'b-dm': 'dim' },
      ),
    },
    {
      id: 'a3-4',
      beat: 'technique',
      label: 'A hundred: 0.35',
      description:
        'A hundred rivals: the fact holds under half the mass. It is still the highest single weight -- but "highest" and "enough" are different things.',
      metrics: { toolCalls: 101, context: 'toy', cost: '0.35' },
      codeRef: { file: 'dilution.py', highlightLines: [12, 13] },
      scene: withStates(
        patch(
          patch(
            scene(bQ, bFact, bD1, bD2, bD3, bDm, bFq, bD1E, bD2E, bD3E, bDmE, note('n4', 560, 310, 'A hundred rivals: 0.35. Highest single weight, but half the mass is gone.', { w: 180, title: 'A hundred', state: 'accent' })),
            'b-fq',
            { label: 'w 0.35' },
          ),
          'b-dm',
          { badge: 'x100' },
        ),
        { 'b-fact': 'active', 'b-fq': 'dim' },
      ),
    },
    {
      id: 'a3-5',
      beat: 'technique',
      label: 'A thousand: 0.05',
      description:
        'A thousand rivals and the fact gets one-twentieth of the attention -- functionally invisible. The fact never disappeared; its share did.',
      metrics: { toolCalls: 1001, context: 'toy', cost: '0.05' },
      codeRef: { file: 'dilution.py', highlightLines: [13] },
      scene: withStates(
        patch(
          patch(
            scene(bQ, bFact, bD1, bD2, bD3, bDm, bFq, bD1E, bD2E, bD3E, bDmE, note('n5', 560, 310, 'A thousand rivals: 0.05. The needle is technically present, practically gone.', { w: 180, title: 'A thousand', state: 'error' })),
            'b-fq',
            { label: 'w 0.05', state: 'error' },
          ),
          'b-dm',
          { badge: 'x1000' },
        ),
        { 'b-fact': 'error', 'b-fq': 'error' },
      ),
    },
    {
      id: 'a3-6',
      beat: 'technique',
      label: 'Middle children suffer most',
      description:
        'Position compounds the dilution: empirically, items in the middle of long inputs get less attention than the start or the end. Page 41 is the worst place to be.',
      metrics: { toolCalls: 1001, context: 'toy', cost: '0.03' },
      codeRef: { file: 'dilution.py', highlightLines: [17, 18] },
      scene: withStates(
        scene(bQ, bPages, note('n6', 30, 320, 'Lost-in-the-middle: start and end positions draw more attention than the middle.', { w: 240, title: 'Position tax', state: 'error' })),
        { 'b-pages': 'error' },
      ),
    },
    {
      id: 'a3-7',
      beat: 'insight',
      label: 'The window is not memory',
      description:
        'A bigger window spreads the same 1.0 across more keys. Capacity to accept text is not the same as ability to use it -- precision beats volume.',
      metrics: { toolCalls: 1001, context: '60 pages', cost: '0.05' },
      codeRef: { file: 'dilution.py', highlightLines: [15, 16] },
      scene: withStates(
        scene(bQ, badge(bPages, 'b-pages', '200k tokens'), note('n7', 30, 320, 'Bigger windows spread the same mass thinner. Capacity is not recall.', { w: 240, title: 'The insight', state: 'accent' })),
        { 'b-pages': 'accent' },
      ),
    },
    {
      id: 'a3-8',
      beat: 'insight',
      label: 'Retrieve, do not stuff',
      description:
        'Five relevant chunks beat sixty pages: fewer rivals means sharper weights. Retrieval is attention hygiene -- curate the competitor list.',
      metrics: { toolCalls: 6, context: '5 chunks', cost: '0.91' },
      codeRef: { file: 'dilution.py', highlightLines: [17, 18] },
      scene: withStates(
        patch(
          scene(bQ, bFact, bD1, bFq, bD1E, note('n8', 560, 310, 'Five relevant chunks: the fact holds 0.91. Curate the competitors.', { w: 180, title: 'Retrieved', state: 'success' })),
          'b-fq',
          { label: 'w 0.91', state: 'success' },
        ),
        { 'b-fact': 'success', 'b-fq': 'success' },
      ),
    },
    {
      id: 'a3-9',
      beat: 'case',
      label: 'Instructions drown too',
      description:
        'The same dilution hits your instructions: a rule stated once at the top fades under fifty pages of content. Restating critical constraints near the end keeps them weighted.',
      metrics: { toolCalls: 1001, context: '60 pages', cost: '0.05' },
      codeRef: { file: 'dilution.py', highlightLines: [18] },
      scene: withStates(
        scene(bQ, bRule, bRuleEnd, note('n9', 560, 310, 'State it at the top, restate it at the end: the model re-finds it late.', { w: 180, title: 'Restate', state: 'accent' })),
        { 'b-rule': 'dim', 'b-rule2': 'accent' },
      ),
    },
    {
      id: 'a3-10',
      beat: 'case',
      label: 'Test recall on your docs',
      description:
        'Do not assume the demo worked: run needle-in-a-haystack checks on your own documents and real questions. Measure where recall breaks; design for that point.',
      metrics: { toolCalls: 1001, context: '60 pages', cost: '0.05' },
      codeRef: { file: 'dilution.py', highlightLines: [12, 13] },
      scene: withStates(
        scene(bQ, bFact, bRecall, bFq, token('t-needle', 'needle', { at: 'b-recall', state: 'accent' }), note('n10', 30, 320, 'Hide known facts at known positions; measure what the model actually retrieves.', { w: 240, title: 'The test', state: 'accent' })),
        { 'b-recall': 'accent', 'b-fact': 'accent' },
      ),
    },
    {
      id: 'a3-11',
      beat: 'recap',
      label: 'Context is a budget',
      description:
        'One mass of attention, split every way you make it. Trim what does not compete, retrieve what does, restate what must survive -- and test with needles, not vibes.',
      metrics: { toolCalls: 6, context: '5 chunks', cost: '0.91' },
      codeRef: { file: 'dilution.py', highlightLines: [1] },
      scene: withStates(
        scene(bQ, bFact, bPages,
          note('r1', 30, 30, 'Softmax splits 1.0 over all keys.', { w: 210, title: '1 · One mass' }),
          note('r2', 260, 30, 'Trim or retrieve; fewer rivals, sharper focus.', { w: 230, title: '2 · Curate' }),
          note('r3', 510, 30, 'Restate critical rules; test recall.', { w: 220, title: '3 · Verify' }),
        ),
        { 'b-fact': 'success', 'b-fq': 'success' },
      ),
    },
  ],
};

/* ── s-attn-4: Position without a number line ───────────────────────────── */

const cDogA = node('pill', 'c-dogA', 30, 120, 'dog', { w: 64, h: 34 });
const cBitesA = node('pill', 'c-bitesA', 104, 120, 'bites', { w: 72, h: 34 });
const cManA = node('pill', 'c-manA', 186, 120, 'man', { w: 64, h: 34 });
const cManB = node('pill', 'c-manB', 30, 240, 'man', { w: 64, h: 34 });
const cBitesB = node('pill', 'c-bitesB', 104, 240, 'bites', { w: 72, h: 34 });
const cDogB = node('pill', 'c-dogB', 186, 240, 'dog', { w: 64, h: 34 });
const cRot = node('pill', 'c-rot', 300, 175, 'add pos vector', { w: 140, h: 44, sublabel: 'or rotate (RoPE)' });
const cDocA = node('doc', 'c-docA', 500, 110, 'dog bites man', { w: 140, h: 80, sublabel: 'vector A' });
const cDocB = node('doc', 'c-docB', 500, 240, 'man bites dog', { w: 140, h: 80, sublabel: 'vector B' });
const cAr = edge('c-ar', 'c-bitesA', 'c-rot', { curve: 0.3 });
const cBr = edge('c-br', 'c-bitesB', 'c-rot', { curve: -0.3 });
const cOa = edge('c-oa', 'c-rot', 'c-docA', { label: 'row A' });
const cOb = edge('c-ob', 'c-rot', 'c-docB', { label: 'row B' });
const cOrdA = node('doc', 'c-ordA', 30, 320, 'facts: A, B', { w: 160, h: 60 });
const cOrdB = node('doc', 'c-ordB', 210, 320, 'facts: B, A', { w: 160, h: 60 });

const attn4: Lesson = {
  id: 's-attn-4',
  title: 'Position without a number line',
  minutes: 4,
  summary:
    'Attention sees an unordered set, so position must be injected -- added as vectors in the 2017 paper, rotated in today (RoPE) -- and it changes what models do with the order you choose.',
  code: [{ file: 'position.py', lang: 'python', source: POSITION }],
  sources: [
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Tokens', cost: 'Pos' },
  steps: [
    {
      id: 'a4-1',
      beat: 'problem',
      label: 'Order-blind attention',
      description:
        'Attention scores tokens against each other with no built-in order: shuffle the input and every dot product stays the same. But "dog bites man" and "man bites dog" are different news.',
      metrics: { context: '3 + 3', cost: 'none' },
      codeRef: { file: 'position.py', highlightLines: [17, 18] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cOa, cOb, note('n1', 270, 30, 'Same set of tokens, same weights: attention cannot tell the rows apart yet.', { w: 230, title: 'Identical so far', state: 'error' })),
        { 'c-rot': 'dim', 'c-docA': 'error', 'c-docB': 'error', 'c-oa': 'error', 'c-ob': 'error' },
      ),
    },
    {
      id: 'a4-2',
      beat: 'technique',
      label: 'Add a position vector',
      description:
        'The 2017 fix: give every slot a position vector and add it to the token embedding before attention. Same word, different position, different input.',
      metrics: { context: '3 + 3', cost: 'pos 0-2' },
      codeRef: { file: 'position.py', highlightLines: [13, 15] },
      scene: withStates(
        scene(
          badge(cDogA, 'c-dogA', 'p0'), badge(cBitesA, 'c-bitesA', 'p1'), badge(cManA, 'c-manA', 'p2'),
          badge(cManB, 'c-manB', 'p0'), badge(cBitesB, 'c-bitesB', 'p1'), badge(cDogB, 'c-dogB', 'p2'),
          cRot, cDocA, cDocB, cAr, cBr, cOa, cOb,
          note('n2', 270, 30, 'Each slot gets a position vector, added to the token embedding.', { w: 230, title: 'Position in', state: 'accent' }),
        ),
        { 'c-dogA': 'accent', 'c-manB': 'accent', 'c-rot': 'accent' },
      ),
    },
    {
      id: 'a4-3',
      beat: 'technique',
      label: 'Fast and slow dials',
      description:
        'The vector is built from sines and cosines at many frequencies: low dimensions spin fast for fine distinctions, high ones drift slowly for coarse position -- clock hands.',
      metrics: { context: '8 dims', cost: 'pos 0-2' },
      codeRef: { file: 'position.py', highlightLines: [7, 8, 9] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cAr, cBr, cOa, cOb, note('n3', 270, 30, 'Fast dims act like second hands, slow dims like hour hands: position at every scale.', { w: 230, title: 'The dials', state: 'accent' })),
        { 'c-rot': 'active' },
      ),
    },
    {
      id: 'a4-4',
      beat: 'technique',
      label: 'Now the rows differ',
      description:
        'With position mixed in, dog at slot 0 and dog at slot 2 carry different vectors. The two sentences produce different attention -- meaning recovered.',
      metrics: { context: '8 dims', cost: 'differs' },
      codeRef: { file: 'position.py', highlightLines: [17, 19] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cAr, cBr, cOa, cOb, note('n4', 270, 30, 'Position 0 dog and position 2 dog are different inputs: the rows diverge.', { w: 230, title: 'Diverged', state: 'success' })),
        { 'c-docA': 'success', 'c-docB': 'success', 'c-oa': 'success', 'c-ob': 'success' },
      ),
    },
    {
      id: 'a4-5',
      beat: 'technique',
      label: 'RoPE: rotate, do not add',
      description:
        'Modern models usually rotate query and key pairs by an angle proportional to position. The dot product then depends on relative distance, not absolute slots.',
      metrics: { context: '8 dims', cost: 'rope' },
      codeRef: { file: 'position.py', highlightLines: [8] },
      scene: withStates(
        patch(
          scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cAr, cBr, cOa, cOb, note('n5', 270, 30, 'Rotating q and k by position makes their dot product a function of distance.', { w: 230, title: 'RoPE', state: 'accent' })),
          'c-rot',
          { label: 'rotate (RoPE)' },
        ),
        { 'c-rot': 'accent' },
      ),
    },
    {
      id: 'a4-6',
      beat: 'technique',
      label: 'Relative beats absolute',
      description:
        'Because scores depend on distance, attention generalizes across lengths: the relation between slots 3 and 5 is the same as between 3003 and 3005.',
      metrics: { context: '8 dims', cost: 'relative' },
      codeRef: { file: 'position.py', highlightLines: [7] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cAr, cBr, cOa, cOb, note('n6', 270, 30, 'Distance-based scores transfer to longer inputs than training saw.', { w: 230, title: 'Relative', state: 'accent' })),
        { 'c-rot': 'active', 'c-oa': 'accent', 'c-ob': 'accent' },
      ),
    },
    {
      id: 'a4-7',
      beat: 'insight',
      label: 'Order as geometry',
      description:
        'Position becomes geometry like meaning does: another direction folded into the same vectors. The model reads order the same way it reads words.',
      metrics: { context: '8 dims', cost: 'relative' },
      codeRef: { file: 'position.py', highlightLines: [1] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cAr, cBr, cOa, cOb, note('n7', 270, 30, 'Order and meaning share one geometric space after the encoding.', { w: 230, title: 'Unified', state: 'accent' })),
        { 'c-rot': 'success', 'c-docA': 'success', 'c-docB': 'success' },
      ),
    },
    {
      id: 'a4-8',
      beat: 'case',
      label: 'Prompt order changes answers',
      description:
        'Since position is real information, reordering context documents changes the output even when no fact changed. Order the prompt deliberately.',
      metrics: { context: 'two docs', cost: 'order' },
      codeRef: { file: 'position.py', highlightLines: [17] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cOrdA, cOrdB, note('n8', 480, 340, 'A, B and B, A are different prompts once position exists. Choose an order.', { w: 250, title: 'Deliberate order', state: 'accent' })),
        { 'c-ordA': 'accent', 'c-ordB': 'accent' },
      ),
    },
    {
      id: 'a4-9',
      beat: 'case',
      label: 'Past the trained length',
      description:
        'Positions beyond training degrade -- the dials reach angles the model never saw. Context extensions rescale the frequencies to stretch the trained range.',
      metrics: { context: '> trained', cost: 'drift' },
      codeRef: { file: 'position.py', highlightLines: [7, 8] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB, cAr, cBr, cOa, cOb, token('t-far', 'pos 4096+', { at: 'c-rot', state: 'error' }), note('n9', 480, 340, 'Unseen positions degrade gently, then badly. Extensions rescale the dials.', { w: 250, title: 'The frontier', state: 'error' })),
        { 'c-rot': 'error', 'c-oa': 'error', 'c-ob': 'error' },
      ),
    },
    {
      id: 'a4-10',
      beat: 'recap',
      label: 'No order, no meaning',
      description:
        'Attention sees sets, position makes sequences: added in 2017, rotated today. It also means your prompt\'s order is information -- treat it that way.',
      metrics: { context: '3 + 3', cost: 'pos 0-2' },
      codeRef: { file: 'position.py', highlightLines: [1, 17] },
      scene: withStates(
        scene(cDogA, cBitesA, cManA, cManB, cBitesB, cDogB, cRot, cDocA, cDocB,
          note('r1', 30, 30, 'Attention sees sets, not sequences.', { w: 200, title: '1 · Sets' }),
          note('r2', 250, 30, 'Position vectors: added or rotated in.', { w: 220, title: '2 · Injected' }),
          note('r3', 490, 30, 'Relative schemes generalize further.', { w: 220, title: '3 · Relative' }),
        ),
        { 'c-rot': 'success', 'c-docA': 'success', 'c-docB': 'success' },
      ),
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-attn',
  title: 'Attention',
  blurb: 'How every token decides which other tokens matter -- and what that focus costs.',
  lessons: [attn1, attn2, attn3, attn4],
};
