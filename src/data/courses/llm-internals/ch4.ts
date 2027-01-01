/**
 * Chapter 4 — Sampling. Odds to words: the dials that decide how a model
 * commits to what it says next.
 */
import { badge, edge, node, note, patch, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

/* ── code files ─────────────────────────────────────────────────────────── */

const TEMPERATURE = `# temperature.py -- one dial, very different dice
from math import exp

LOGITS = {"mat": 3.0, "sofa": 2.0, "roof": 1.0}   # raw scores from the model

def sample_weights(logits, t):
    exps = {w: exp(x / t) for w, x in logits.items()}
    total = sum(exps.values())
    return {w: e / total for w, e in exps.items()}

for t in (2.0, 1.0, 0.5):
    w = sample_weights(LOGITS, t)
    pretty = {k: round(v, 2) for k, v in w.items()}
    print(f"t={t}: {pretty}")

# t -> 0 approaches greedy decoding: always the top token.
# high t flattens the odds: more variety, more mistakes.
# extraction wants low t; brainstorming can afford higher t.
`;

const NUCLEUS = `# nucleus.py -- top-p keeps the adaptive head of the distribution
from math import exp

LOGITS = {"mat": 3.0, "sofa": 2.0, "roof": 1.0, "moon": 0.0, "hat": -1.0}

def softmax(xs):
    m = max(xs)
    exps = [exp(x - m) for x in xs]
    total = sum(exps)
    return [e / total for e in exps]

def top_p(logits, p):
    words = sorted(logits, key=logits.get, reverse=True)
    weights = softmax([logits[w] for w in words])
    kept, total = [], 0.0
    for w, q in zip(words, weights):
        kept.append(w)                # keep taking tokens...
        total += q
        if total >= p:                # ...until the mass reaches p
            break
    return kept, total

def top_k(logits, k):
    words = sorted(logits, key=logits.get, reverse=True)
    return words[:k]                  # fixed count, whatever the odds say

for p in (0.9, 0.99):
    kept, mass = top_p(LOGITS, p)
    print(f"p={p}: keep {kept} (mass {mass:.2f})")
print("top-k=3 keeps 3 no matter what:", top_k(LOGITS, 3))
`;

const REPETITION = `# repetition.py -- generation feeds on its own output
from math import exp

BASE = {"the": 2.0, "end": 1.8, "plot": 1.5, "twist": 0.9}

def pick(mode, recent):
    scores = {}
    for w, s in BASE.items():
        self_boost = 1.2 * recent.count(w)    # every reuse makes reuse likelier
        penalty = 2.4 * recent.count(w) if mode == "penalty" else 0.0
        scores[w] = s + self_boost - penalty
    m = max(scores.values())
    exps = {w: exp(v - m) for w, v in scores.items()}
    total = sum(exps.values())
    weights = {w: e / total for w, e in exps.items()}
    return max(weights, key=weights.get)      # greedy pick for clarity

for mode in ("plain", "penalty"):
    recent = []
    for step in range(4):
        recent.append(pick(mode, recent))
    print(f"{mode:>7} greedy: {' '.join(recent)}")
`;

/* ── s-smp-1: Temperature: flattening the dice ──────────────────────────── */

const d1 = node('pill', 'd-mat', 40, 60, 'mat', { w: 150, h: 40, sublabel: 'logit 3.0' });
const d2 = node('pill', 'd-sofa', 40, 120, 'sofa', { w: 150, h: 40, sublabel: 'logit 2.0' });
const d3 = node('pill', 'd-roof', 40, 180, 'roof', { w: 150, h: 40, sublabel: 'logit 1.0' });
const dTemp = node('pill', 'd-temp', 280, 110, 'temperature', { w: 140, h: 44, sublabel: 'divide by t' });
const dSoft = node('pill', 'd-soft', 470, 110, 'softmax', { w: 130, h: 44 });
const dP1 = node('pill', 'd-p1', 640, 60, 'mat', { w: 100, h: 40, sublabel: 'p = 0.67' });
const dP2 = node('pill', 'd-p2', 640, 120, 'sofa', { w: 100, h: 40, sublabel: 'p = 0.24' });
const dP3 = node('pill', 'd-p3', 640, 180, 'roof', { w: 100, h: 40, sublabel: 'p = 0.09' });
const dOut = node('doc', 'd-out', 640, 260, 'pick', { w: 100, h: 80, sublabel: 'one token' });
const dE1 = edge('d-e1', 'd-mat', 'd-temp');
const dE2 = edge('d-e2', 'd-sofa', 'd-temp');
const dE3 = edge('d-e3', 'd-roof', 'd-temp');
const dEt = edge('d-et', 'd-temp', 'd-soft', { label: 'logits / t' });
const dS1 = edge('d-s1', 'd-soft', 'd-p1');
const dS2 = edge('d-s2', 'd-soft', 'd-p2');
const dS3 = edge('d-s3', 'd-soft', 'd-p3');

const smp1: Lesson = {
  id: 's-smp-1',
  title: 'Temperature: flattening the dice',
  minutes: 5,
  summary:
    'Temperature divides the logits before softmax: low values sharpen the odds toward the top token, high values flatten them -- the model\'s knowledge never changes, only how it commits.',
  code: [{ file: 'temperature.py', lang: 'python', source: TEMPERATURE }],
  sources: [
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Candidates', cost: 'Temperature' },
  steps: [
    {
      id: 's1-1',
      beat: 'problem',
      label: 'The model ends at logits',
      description:
        'After all the attention layers, the model scores every possible next token. Those scores are logits -- and words only appear once something turns them into a choice.',
      metrics: { context: 3, cost: '—' },
      codeRef: { file: 'temperature.py', highlightLines: [1, 4] },
      scene: withStates(
        scene(d1, d2, d3, note('n1', 280, 220, 'Before any word appears, the model has scored every possible next token.', { w: 250, title: 'The logits', state: 'accent' })),
        { 'd-mat': 'accent', 'd-sofa': 'accent', 'd-roof': 'accent' },
      ),
    },
    {
      id: 's1-2',
      beat: 'technique',
      label: 'Softmax at t=1',
      description:
        'Softmax exponentiates and normalizes: exp(3) over the sum gives mat 0.67, sofa 0.24, roof 0.09. Odds -- but still not words.',
      metrics: { context: 3, cost: 't=1.0' },
      codeRef: { file: 'temperature.py', highlightLines: [6, 7, 8, 9] },
      scene: withStates(
        scene(d1, d2, d3, dSoft, dP1, dP2, dP3, dS1, dS2, dS3, note('n2', 280, 220, 'exp(3)/sum: mat 0.67, sofa 0.24, roof 0.09. Odds, not words.', { w: 250, title: 'The odds', state: 'accent' })),
        { 'd-soft': 'accent', 'd-p1': 'accent', 'd-p2': 'accent', 'd-p3': 'accent' },
      ),
    },
    {
      id: 's1-3',
      beat: 'technique',
      label: 'Enter temperature',
      description:
        'Temperature sits before the softmax: every logit is divided by t first. Same scores, reshaped odds -- the dial the API exposes.',
      metrics: { context: 3, cost: 't=1.0' },
      codeRef: { file: 'temperature.py', highlightLines: [7] },
      scene: withStates(
        scene(d1, d2, d3, dTemp, dSoft, dP1, dP2, dP3, dE1, dE2, dE3, dEt, dS1, dS2, dS3, note('n3', 280, 220, 'Divide every logit by t BEFORE the softmax. One dial, reshaped dice.', { w: 250, title: 'The dial', state: 'accent' })),
        { 'd-temp': 'accent', 'd-e1': 'active', 'd-e2': 'active', 'd-e3': 'active', 'd-et': 'active' },
      ),
    },
    {
      id: 's1-4',
      beat: 'technique',
      label: 'Low t sharpens',
      description:
        'At t=0.5 the gaps double before exponentiation: mat jumps to 0.87, sofa falls to 0.12, roof to 0.02. The rich get richer.',
      metrics: { context: 3, cost: 't=0.5' },
      codeRef: { file: 'temperature.py', highlightLines: [11, 13, 14] },
      scene: withStates(
        patch(
          patch(
            patch(
              patch(
                scene(d1, d2, d3, badge(dTemp, 'd-temp', 't=0.5'), dSoft, dP1, dP2, dP3, dE1, dE2, dE3, dEt, dS1, dS2, dS3, note('n4', 280, 220, 't=0.5: mat 0.87. The top token crowds out the rest.', { w: 250, title: 'Sharp', state: 'accent' })),
                'd-p1',
                { sublabel: 'p = 0.87' },
              ),
              'd-p2',
              { sublabel: 'p = 0.12' },
            ),
            'd-p3',
            { sublabel: 'p = 0.02' },
          ),
          'd-mat',
          { sublabel: 'logit / 0.5 = 6.0' },
        ),
        { 'd-temp': 'active', 'd-p1': 'accent' },
      ),
    },
    {
      id: 's1-5',
      beat: 'technique',
      label: 't to 0 is greedy',
      description:
        'As t approaches zero, the softmax collapses onto the top token: always mat, every time. Deterministic, dull, and confidently repeatable -- including its mistakes.',
      metrics: { context: 3, cost: 't=0' },
      codeRef: { file: 'temperature.py', highlightLines: [16] },
      scene: withStates(
        patch(
          patch(
            patch(
              patch(
                scene(d1, d2, d3, badge(dTemp, 'd-temp', 't->0'), dSoft, dP1, dP2, dP3, dE1, dE2, dE3, dEt, dS1, dS2, dS3, note('n5', 280, 220, 't=0 means argmax in practice: 1.00, 0.00, 0.00. Deterministic.', { w: 250, title: 'Greedy', state: 'accent' })),
                'd-p1',
                { sublabel: 'p = 1.00' },
              ),
              'd-p2',
              { sublabel: 'p = 0.00' },
            ),
            'd-p3',
            { sublabel: 'p = 0.00' },
          ),
          'd-sofa',
          { state: 'dim' },
        ),
        { 'd-temp': 'active', 'd-p1': 'success', 'd-p2': 'dim', 'd-p3': 'dim' },
      ),
    },
    {
      id: 's1-6',
      beat: 'technique',
      label: 'High t flattens',
      description:
        'At t=2 the gaps halve: mat 0.51, sofa 0.31, roof 0.19. The tail gains real weight -- more variety, and more chances at nonsense.',
      metrics: { context: 3, cost: 't=2.0' },
      codeRef: { file: 'temperature.py', highlightLines: [11, 14] },
      scene: withStates(
        patch(
          patch(
            patch(
              patch(
                scene(d1, d2, d3, badge(dTemp, 'd-temp', 't=2.0'), dSoft, dP1, dP2, dP3, dE1, dE2, dE3, dEt, dS1, dS2, dS3, note('n6', 280, 220, 't=2: 0.51 / 0.31 / 0.19. Variety rises -- and so does nonsense.', { w: 250, title: 'Flat', state: 'accent' })),
                'd-p1',
                { sublabel: 'p = 0.51' },
              ),
              'd-p2',
              { sublabel: 'p = 0.31', state: 'accent' },
            ),
            'd-p3',
            { sublabel: 'p = 0.19', state: 'accent' },
          ),
          'd-roof',
          { state: 'accent' },
        ),
        { 'd-temp': 'active', 'd-p2': 'accent', 'd-p3': 'accent' },
      ),
    },
    {
      id: 's1-7',
      beat: 'insight',
      label: 'The dice, not the knowledge',
      description:
        'Temperature never touches the logits -- the model knows exactly the same things at t=0 and t=2. The dial changes commitment, not intelligence.',
      metrics: { context: 3, cost: 't=1.0' },
      codeRef: { file: 'temperature.py', highlightLines: [6, 7] },
      scene: withStates(
        scene(d1, d2, d3, dTemp, dSoft, dP1, dP2, dP3, dE1, dE2, dE3, dEt, dS1, dS2, dS3, note('n7', 280, 220, 'Same logits, different dice: the dial reshapes commitment, not knowledge.', { w: 250, title: 'The insight', state: 'accent' })),
        { 'd-temp': 'accent', 'd-soft': 'accent' },
      ),
    },
    {
      id: 's1-8',
      beat: 'insight',
      label: 'Match t to the task',
      description:
        'Extraction and tool calls want low t for stability; brainstorming and drafts can spend higher t for range. Decide per task, not by habit.',
      metrics: { context: 3, cost: 'per task' },
      codeRef: { file: 'temperature.py', highlightLines: [16, 17, 18] },
      scene: withStates(
        scene(d1, d2, d3, dTemp, dSoft, dP1, dP2, dP3, dE1, dE2, dE3, dEt, dS1, dS2, dS3, note('n8', 280, 220, 'Extraction: low. Drafts: higher. Tool calls: low. Set it on purpose.', { w: 250, title: 'Per task', state: 'accent' })),
        { 'd-temp': 'accent', 'd-out': 'accent' },
      ),
    },
    {
      id: 's1-9',
      beat: 'case',
      label: 'Greedy is confidently dull',
      description:
        'Ask the same question three times at t=0 and you get three identical answers -- including identical mistakes. No diversity, no self-correction by chance.',
      metrics: { context: 3, cost: 't=0' },
      codeRef: { file: 'temperature.py', highlightLines: [16] },
      scene: withStates(
        scene(d1, d2, d3, dTemp, dSoft, dP1, dP2, dP3, badge(dOut, 'd-out', 'x3 same'), dEt, dS1, dS2, dS3, token('t-same', 'mat', { at: 'd-out', state: 'accent' }), note('n9', 280, 220, 'Three runs, one answer. Any error repeats three times too.', { w: 250, title: 'Stuck', state: 'error' })),
        { 'd-out': 'error', 'd-temp': 'dim' },
      ),
    },
    {
      id: 's1-10',
      beat: 'case',
      label: 'Hot dice produce salad',
      description:
        'Push t past 1.5 and unlikely tokens start winning: coherent grammar decays into word salad within a sentence or two.',
      metrics: { context: 3, cost: 't=1.5' },
      codeRef: { file: 'temperature.py', highlightLines: [17] },
      scene: withStates(
        patch(
          scene(d1, d2, d3, badge(dTemp, 'd-temp', 't=1.5'), dSoft, dP1, dP2, dP3, dOut, dEt, dS1, dS2, dS3, token('t-salad', 'qzx!', { at: 'd-out', state: 'error' }), note('n10', 280, 220, 'Past t=1.5, tail tokens win often enough to shred the text.', { w: 250, title: 'Word salad', state: 'error' })),
          'd-out',
          { label: 'pick', state: 'error' },
        ),
        { 'd-out': 'error' },
      ),
    },
    {
      id: 's1-11',
      beat: 'recap',
      label: 'One dial: commitment',
      description:
        'Divide the logits by t, watch the dice reshape: sharp at low t, flat at high t. The model stays the same -- what changes is how boldly it picks.',
      metrics: { context: 3, cost: 't=1.0' },
      codeRef: { file: 'temperature.py', highlightLines: [1] },
      scene: withStates(
        scene(d1, d2, d3, dTemp, dSoft, dP1, dP2, dP3, dOut, dE1, dE2, dE3, dEt, dS1, dS2, dS3,
          note('r1', 40, 260, 'Divide logits by t before softmax.', { w: 190, title: '1 · Reshape' }),
          note('r2', 280, 320, 'Low t sharpens; high t flattens.', { w: 220, title: '2 · Commitment' }),
          note('r3', 530, 330, 'Match t to the task, on purpose.', { w: 200, title: '3 · Choose' }),
        ),
        { 'd-temp': 'success', 'd-soft': 'success', 'd-p1': 'success' },
      ),
    },
  ],
};

/* ── s-smp-2: Top-p: cutting the tail ───────────────────────────────────── */

const n1 = node('pill', 'n-mat', 40, 60, 'mat', { w: 150, h: 40, sublabel: 'p = 0.64' });
const n2 = node('pill', 'n-sofa', 40, 120, 'sofa', { w: 150, h: 40, sublabel: 'p = 0.23' });
const n3 = node('pill', 'n-roof', 40, 180, 'roof', { w: 150, h: 40, sublabel: 'p = 0.09' });
const n4 = node('pill', 'n-moon', 40, 240, 'moon', { w: 150, h: 40, sublabel: 'p = 0.03' });
const n5 = node('pill', 'n-hat', 40, 300, 'hat', { w: 150, h: 40, sublabel: 'p = 0.01' });
const nDiamond = node('diamond', 'n-gate', 300, 150, 'reached p?', { w: 150, h: 100, sublabel: 'cumulative' });
const nRenorm = node('pill', 'n-renorm', 520, 100, 'renormalize', { w: 130, h: 44, sublabel: 'inside nucleus' });
const nSample = node('pill', 'n-sample', 520, 200, 'sample', { w: 130, h: 44 });
const nOut = node('doc', 'n-out', 520, 290, 'pick one', { w: 130, h: 80 });
const nZone = zone('n-znuc', 20, 40, 190, 320, 'NUCLEUS (p=0.9)');
const nK1 = edge('n-k1', 'n-mat', 'n-renorm', { label: 'kept' });
const nK2 = edge('n-k2', 'n-sofa', 'n-renorm', { label: 'kept' });
const nK3 = edge('n-k3', 'n-roof', 'n-renorm', { label: 'kept' });
const nGd = edge('n-gd', 'n-mat', 'n-gate', { label: 'by p, descending', dashed: true });
const nDr = edge('n-dr', 'n-gate', 'n-renorm', { label: 'the kept set' });
const nRs = edge('n-rs', 'n-renorm', 'n-sample', { label: 'odds again' });
const nSo = edge('n-so', 'n-sample', 'n-out', { label: 'roll' });

const smp2: Lesson = {
  id: 's-smp-2',
  title: 'Top-p: cutting the tail',
  minutes: 5,
  summary:
    'Top-p sorts candidates by probability, keeps the smallest set whose mass reaches p, renormalizes, and samples inside only that nucleus -- a cutoff that adapts to how confident the model is.',
  code: [{ file: 'nucleus.py', lang: 'python', source: NUCLEUS }],
  sources: [
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Candidates', cost: 'top-p' },
  steps: [
    {
      id: 's2-1',
      beat: 'problem',
      label: 'The tail is toxic',
      description:
        'Temperature alone still lets tail tokens win: hat has one percent -- across a 500-token answer, that is about five bad picks. Quality noise you did not ask for.',
      metrics: { context: 5, cost: '—' },
      codeRef: { file: 'nucleus.py', highlightLines: [4] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, note('n1', 300, 290, 'Tail tokens occasionally win and poison the output. Something must cut them.', { w: 210, title: 'The tail', state: 'error' })),
        { 'n-moon': 'error', 'n-hat': 'error' },
      ),
    },
    {
      id: 's2-2',
      beat: 'technique',
      label: 'Sort by probability',
      description:
        'Rank the candidates: mat 0.64, sofa 0.23, roof 0.09, moon 0.03, hat 0.01. Order matters -- the cut will sweep from the top.',
      metrics: { context: 5, cost: 'p=0.9' },
      codeRef: { file: 'nucleus.py', highlightLines: [13] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nGd, note('n2', 300, 290, 'Sorted from most to least likely; the cut will start at the top.', { w: 210, title: 'Ranked', state: 'accent' })),
        { 'n-gate': 'accent', 'n-mat': 'accent', 'n-sofa': 'accent', 'n-roof': 'accent', 'n-moon': 'accent', 'n-hat': 'accent' },
      ),
    },
    {
      id: 's2-3',
      beat: 'technique',
      label: 'Accumulate to p',
      description:
        'Walk down the list adding probabilities: 0.64, then 0.87, then 0.96. The cumulative mass crosses p=0.9 at the third token -- stop there.',
      metrics: { context: 5, cost: 'sum 0.96' },
      codeRef: { file: 'nucleus.py', highlightLines: [15, 16, 17, 18, 19] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, badge(nDiamond, 'n-gate', 'sum 0.96'), nGd, note('n3', 300, 290, '0.64 -> 0.87 -> 0.96. Crossed p=0.9: include roof, stop.', { w: 210, title: 'Accumulate', state: 'accent' })),
        { 'n-gate': 'active', 'n-mat': 'active', 'n-sofa': 'active', 'n-roof': 'active' },
      ),
    },
    {
      id: 's2-4',
      beat: 'technique',
      label: 'Cut the tail, renormalize',
      description:
        'moon and hat are out. The kept 0.96 of mass rescales to 1.0 inside the nucleus -- the dice are re-poured without the tail.',
      metrics: { context: 3, cost: 'p=0.9' },
      codeRef: { file: 'nucleus.py', highlightLines: [20, 21] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nK1, nK2, nK3, nDr, nZone, note('n4', 300, 290, 'Cut tokens keep their chips -- but the surviving mass rescales to 1.0.', { w: 210, title: 'Nucleus', state: 'accent' })),
        { 'n-znuc': 'accent', 'n-renorm': 'accent', 'n-mat': 'success', 'n-sofa': 'success', 'n-roof': 'success', 'n-moon': 'dim', 'n-hat': 'dim', 'n-k1': 'active', 'n-k2': 'active', 'n-k3': 'active' },
      ),
    },
    {
      id: 's2-5',
      beat: 'technique',
      label: 'Sample inside only',
      description:
        'The dice roll among survivors only: mat 0.67 of the nucleus, sofa 0.24, roof 0.09. The tail can no longer win, whatever the temperature does.',
      metrics: { context: 3, cost: 'p=0.9' },
      codeRef: { file: 'nucleus.py', highlightLines: [22] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nSample, nOut, nK1, nK2, nK3, nDr, nRs, nSo, nZone, token('t-roll', 'roll', { on: 'n-so', t: 0.5 }), note('n5', 300, 290, 'Roll among survivors only: the tail is structurally excluded.', { w: 210, title: 'The roll', state: 'accent' })),
        { 'n-gate': 'dim', 'n-sample': 'active', 'n-out': 'accent', 'n-so': 'active' },
      ),
    },
    {
      id: 's2-6',
      beat: 'technique',
      label: 'The cut adapts',
      description:
        'On a confident step the top token holds 99 percent -- the nucleus is a single token. On an uncertain step, many tokens share the mass and the nucleus grows. That adaptivity is the point.',
      metrics: { context: '1-5', cost: 'adaptive' },
      codeRef: { file: 'nucleus.py', highlightLines: [16, 19] },
      scene: withStates(
        patch(
          patch(
            patch(
              scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nK1, nDr, nZone, note('n6', 300, 290, 'Confident step: one token already crosses p=0.9. The nucleus shrinks to one.', { w: 210, title: 'Adaptive', state: 'accent' })),
              'n-mat',
              { sublabel: 'p = 0.99', state: 'success' },
            ),
            'n-gate',
            { badge: 'sum 0.99' },
          ),
          'n-sofa',
          { state: 'dim' },
        ),
        { 'n-mat': 'success', 'n-sofa': 'dim', 'n-roof': 'dim', 'n-moon': 'dim', 'n-hat': 'dim', 'n-gate': 'active' },
      ),
    },
    {
      id: 's2-7',
      beat: 'insight',
      label: 'top-p versus top-k',
      description:
        'top-k keeps a fixed count: over-cutting when the model is confident, under-cutting when it is unsure. top-p keeps a fixed mass instead -- the cut moves with the distribution.',
      metrics: { context: 3, cost: 'k=3 fixed' },
      codeRef: { file: 'nucleus.py', highlightLines: [23, 25] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nK1, nK2, nK3, nDr, nZone, note('n7', 300, 290, 'k counts tokens; p counts probability. Only one adapts to confidence.', { w: 210, title: 'p vs k', state: 'accent' })),
        { 'n-renorm': 'accent', 'n-znuc': 'accent' },
      ),
    },
    {
      id: 's2-8',
      beat: 'insight',
      label: 'Compose with temperature',
      description:
        'Temperature reshapes the odds first; top-p then trims the reshaped distribution. Change one dial at a time -- they interact through the same softmax.',
      metrics: { context: 3, cost: 'p=0.9' },
      codeRef: { file: 'nucleus.py', highlightLines: [12, 13, 14] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nSample, nK1, nK2, nK3, nDr, nRs, nZone, note('n8', 300, 290, 'Temperature reshapes, top-p trims. Tune one, measure, then the other.', { w: 210, title: 'Two dials', state: 'accent' })),
        { 'n-renorm': 'accent', 'n-sample': 'accent' },
      ),
    },
    {
      id: 's2-9',
      beat: 'case',
      label: 'Cut too little',
      description:
        'At p=0.995 with a hot temperature, the tail sneaks back into the nucleus and the sludge returns -- the cut exists to be meaningful.',
      metrics: { context: 5, cost: 'p=0.995' },
      codeRef: { file: 'nucleus.py', highlightLines: [27, 28, 29] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nSample, nOut, nK1, nK2, nK3, nSo, note('n9', 300, 290, 'p=0.995 keeps everything: the tail is back in the game.', { w: 210, title: 'Too wide', state: 'error' })),
        { 'n-renorm': 'dim', 'n-moon': 'error', 'n-hat': 'error', 'n-out': 'error' },
      ),
    },
    {
      id: 's2-10',
      beat: 'case',
      label: 'Cut too much',
      description:
        'At p=0.3 the nucleus is nearly greedy: variety collapses, and the same phrase starts returning -- a preview of the repetition loop in the next lesson.',
      metrics: { context: 1, cost: 'p=0.3' },
      codeRef: { file: 'nucleus.py', highlightLines: [27, 30] },
      scene: withStates(
        patch(
          patch(
            scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nSample, nOut, nK1, nSo, note('n10', 300, 290, 'p=0.3: almost always mat. Variety collapses into sameness.', { w: 210, title: 'Too tight', state: 'error' })),
            'n-mat',
            { sublabel: 'p = 0.90 (renorm)' },
          ),
          'n-znuc',
          { label: 'NUCLEUS (p=0.3)' },
        ),
        { 'n-renorm': 'dim', 'n-mat': 'error', 'n-sofa': 'dim', 'n-roof': 'dim', 'n-moon': 'dim', 'n-hat': 'dim', 'n-out': 'error' },
      ),
    },
    {
      id: 's2-11',
      beat: 'recap',
      label: 'Trim, then roll',
      description:
        'Sort, accumulate to p, cut, renormalize, roll. The nucleus is a moving window that widens when the model is unsure and snaps shut when it is not.',
      metrics: { context: 3, cost: 'p=0.9' },
      codeRef: { file: 'nucleus.py', highlightLines: [12] },
      scene: withStates(
        scene(n1, n2, n3, n4, n5, nDiamond, nRenorm, nSample, nOut, nK1, nK2, nK3, nZone,
          note('r1', 300, 290, 'Sort, accumulate, cut at p.', { w: 200, title: '1 · The cut' }),
          note('r2', 40, 360, 'The cut adapts to confidence.', { w: 190, title: '2 · Adaptive' }),
          note('r3', 250, 358, 'Pair with temperature deliberately.', { w: 220, title: '3 · Compose' }),
        ),
        { 'n-mat': 'success', 'n-sofa': 'success', 'n-roof': 'success', 'n-renorm': 'success' },
      ),
    },
  ],
};

/* ── s-smp-3: Why models get stuck repeating ────────────────────────────── */

const rpWin = node('doc', 'r-win', 40, 80, 'recent output', { w: 170, h: 110, sublabel: '"the end." x3' });
const rpModel = node('rect', 'r-model', 300, 80, 'the model', { w: 150, h: 60, sublabel: 'next-token odds' });
const rpSample = node('pill', 'r-sample', 300, 200, 'sample', { w: 130, h: 44 });
const rpGate = node('diamond', 'r-gate', 500, 120, 'same n-gram?', { w: 130, h: 90 });
const rpPen = node('pill', 'r-pen', 500, 260, 'penalize', { w: 130, h: 44, sublabel: 'frequency' });
const rpStop = node('pill', 'r-stop', 670, 260, 'stop seq', { w: 80, h: 44 });
const rpEwm = edge('r-ewm', 'r-win', 'r-model', { label: 'condition on self' });
const rpEms = edge('r-ems', 'r-model', 'r-sample', { label: 'odds' });
const rpEsw = edge('r-esw', 'r-sample', 'r-win', { label: 'append', curve: 0.4, dashed: true });
const rpEsd = edge('r-esd', 'r-sample', 'r-gate', { label: 'check' });
const rEdp = edge('r-edp', 'r-gate', 'r-pen', { label: 'yes' });
const rEds = edge('r-eds', 'r-gate', 'r-stop', { label: 'cap it', dashed: true });

const smp3: Lesson = {
  id: 's-smp-3',
  title: 'Why models get stuck repeating',
  minutes: 5,
  summary:
    'Generation is a feedback loop: each sampled token re-enters the window and raises its own odds, so patterns self-reinforce -- bend that with penalties, and bound it with stops and caps.',
  code: [{ file: 'repetition.py', lang: 'python', source: REPETITION }],
  sources: [
    { title: 'The Illustrated Transformer', url: 'https://jalammar.github.io/illustrated-transformer/' },
    { title: 'Attention Is All You Need (Vaswani et al., 2017)', url: 'https://arxiv.org/abs/1706.03762' },
  ],
  metricLabels: { turn: null, toolCalls: 'Repeats', context: 'Window', cost: 'Penalty' },
  steps: [
    {
      id: 's3-1',
      beat: 'problem',
      label: 'The summary that never ends',
      description:
        'The output ends "the end." -- then ends it again, and again. It is not a bug in your code: the model is completing the pattern it just started.',
      metrics: { toolCalls: 4, context: '12 tok', cost: 'off' },
      codeRef: { file: 'repetition.py', highlightLines: [1, 4] },
      scene: withStates(
        scene(rpModel, rpSample, rpEwm, rpEms, rpEsw, badge(rpWin, 'r-win', 'x3'), token('t-loop', 'the end.', { on: 'r-esw', t: 0.5 }, { state: 'error' }), note('n1', 40, 240, 'The same sentence four times over. The loop is inside the generation process.', { w: 220, title: 'The loop', state: 'error' })),
        { 'r-win': 'error', 'r-esw': 'error' },
      ),
    },
    {
      id: 's3-2',
      beat: 'technique',
      label: 'Generation is a feedback loop',
      description:
        'Every sampled token is appended to the window and conditions the next call. The model reads its own output as input -- autoregression in one edge.',
      metrics: { toolCalls: 4, context: '12 tok', cost: 'off' },
      codeRef: { file: 'repetition.py', highlightLines: [20, 21] },
      scene: withStates(
        scene(rpWin, rpModel, rpSample, rpEwm, rpEms, rpEsw, token('t-app', 'append', { on: 'r-esw', t: 0.5 }, { state: 'accent' }), note('n2', 40, 240, 'Output feeds back as input. That loop is where repetition is born.', { w: 220, title: 'Autoregression', state: 'accent' })),
        { 'r-esw': 'accent', 'r-model': 'active', 'r-win': 'active' },
      ),
    },
    {
      id: 's3-3',
      beat: 'technique',
      label: 'Repetition self-reinforces',
      description:
        'Once "the end" appears twice, the in-context pattern makes a third occurrence MORE likely -- each reuse raises the reuse odds, and the loop digs itself in.',
      metrics: { toolCalls: 5, context: '15 tok', cost: 'off' },
      codeRef: { file: 'repetition.py', highlightLines: [9] },
      scene: withStates(
        scene(rpModel, rpSample, rpEwm, rpEms, rpEsw, badge(rpWin, 'r-win', 'x4'), token('t-boost', 'boost', { on: 'r-ewm', t: 0.6 }, { state: 'error' }), note('n3', 40, 240, 'Each reuse lifts the reuse odds: self_boost in the model. The loop compounds.', { w: 220, title: 'Digs in', state: 'error' })),
        { 'r-win': 'error', 'r-model': 'error', 'r-ewm': 'error' },
      ),
    },
    {
      id: 's3-4',
      beat: 'technique',
      label: 'Penalties push back',
      description:
        'A frequency penalty subtracts from the scores of already-used tokens -- 2.4 per prior use in our toy. The reinforced pattern meets a counter-force.',
      metrics: { toolCalls: 5, context: '15 tok', cost: '2.4' },
      codeRef: { file: 'repetition.py', highlightLines: [10, 11] },
      scene: withStates(
        scene(rpWin, rpModel, rpSample, rpGate, rpEwm, rpEms, rpEsw, rpEsd, rEdp, badge(rpPen, 'r-pen', '2.4'), note('n4', 40, 240, 'Penalty subtracts per prior use: repetition loses odds each time it fires.', { w: 220, title: 'Counter-force', state: 'accent' })),
        { 'r-gate': 'accent', 'r-pen': 'accent', 'r-edp': 'active' },
      ),
    },
    {
      id: 's3-5',
      beat: 'technique',
      label: 'Compare: plain vs penalized',
      description:
        'Greedy without a penalty walks straight into "the the the the". With the penalty, the same greedy walk produces "the end plot twist". One knob, different worlds.',
      metrics: { toolCalls: 4, context: '15 tok', cost: '2.4' },
      codeRef: { file: 'repetition.py', highlightLines: [18, 19, 22] },
      scene: withStates(
        patch(
          scene(rpWin, rpModel, rpSample, rpPen, rpEwm, rpEms, rpEsw, note('n5', 40, 240, 'plain: the the the the. penalized: the end plot twist. Same model, same picks rule.', { w: 220, title: 'The contrast', state: 'success' })),
          'r-win',
          { sublabel: 'the end plot twist', state: 'success' },
        ),
        { 'r-win': 'success', 'r-pen': 'success' },
      ),
    },
    {
      id: 's3-6',
      beat: 'technique',
      label: 'Penalties can overcorrect',
      description:
        'Crank the penalty and ordinary words become unutterable -- "the" vanishes and grammar shatters. Penalties bend the odds; they must not be allowed to break them.',
      metrics: { toolCalls: 0, context: '15 tok', cost: '4.0' },
      codeRef: { file: 'repetition.py', highlightLines: [10] },
      scene: withStates(
        patch(
          scene(rpWin, rpModel, rpSample, rpPen, rpEwm, rpEms, rpEsw, token('t-broken', 'end plot twist end??', { on: 'r-esw', t: 0.5 }, { state: 'error' }), note('n6', 40, 240, 'Penalty 4.0: "the" is effectively banned. Grammar falls apart.', { w: 220, title: 'Overcorrected', state: 'error' })),
          'r-pen',
          { badge: '4.0', state: 'error' },
        ),
        { 'r-pen': 'error', 'r-esw': 'error' },
      ),
    },
    {
      id: 's3-7',
      beat: 'technique',
      label: 'Hard stops as backstop',
      description:
        'Whatever the odds say, deterministic guards end the loop: stop sequences match "the end." and cut, max_tokens bounds the damage. Soft knobs first, hard caps underneath.',
      metrics: { toolCalls: 0, context: '15 tok', cost: 'stop' },
      codeRef: { file: 'repetition.py', highlightLines: [18, 21, 22] },
      scene: withStates(
        scene(rpWin, rpModel, rpSample, rpGate, rpStop, rpEwm, rpEms, rpEsw, rpEsd, rEds, note('n7', 40, 240, 'Stop sequences and token caps end loops deterministically.', { w: 220, title: 'The backstop', state: 'success' })),
        { 'r-stop': 'success', 'r-gate': 'active', 'r-eds': 'active' },
      ),
    },
    {
      id: 's3-8',
      beat: 'insight',
      label: 'Conditioning, not malfunction',
      description:
        'The model does pattern completion, and a repeated pattern is a strong pattern. Nothing is broken -- you are managing a feedback system, not fixing a bug.',
      metrics: { toolCalls: 0, context: '15 tok', cost: 'stop' },
      codeRef: { file: 'repetition.py', highlightLines: [9, 10] },
      scene: withStates(
        scene(rpWin, rpModel, rpSample, rpEwm, rpEsw, note('n8', 40, 240, 'The model completes patterns. Repeated text is simply a strong pattern.', { w: 220, title: 'The reframe', state: 'accent' })),
        { 'r-sample': 'dim', 'r-model': 'accent', 'r-esw': 'accent' },
      ),
    },
    {
      id: 's3-9',
      beat: 'insight',
      label: 'Soft knobs, hard guards',
      description:
        'Sampling knobs shape the odds; stop sequences and caps bound the behavior. Good generation hygiene is both, layered -- probabilities managed, edges fenced.',
      metrics: { toolCalls: 0, context: '15 tok', cost: 'stop' },
      codeRef: { file: 'repetition.py', highlightLines: [18, 19] },
      scene: withStates(
        scene(rpWin, rpModel, rpSample, rpGate, rpPen, rpStop, rpEwm, rpEms, rpEsw, rpEsd, rEdp, rEds, note('n9', 40, 240, 'Penalties bend; stops bound. Layer soft knobs over hard caps.', { w: 220, title: 'Both layers', state: 'accent' })),
        { 'r-pen': 'accent', 'r-stop': 'accent', 'r-gate': 'accent' },
      ),
    },
    {
      id: 's3-10',
      beat: 'case',
      label: 'Agents doom-loop too',
      description:
        'Give the loop tools and the same mechanism bites harder: identical failing calls, nine turns in a row. Cap turns, detect repeated identical calls, escalate.',
      metrics: { toolCalls: 9, context: '2.1k tok', cost: 'cap' },
      codeRef: { file: 'repetition.py', highlightLines: [21] },
      scene: withStates(
        scene(rpWin, rpSample, rpGate, rpPen, rpEwm, rpEms, rpEsw, rpEsd, rEdp, badge(rpModel, 'r-model', '9 calls'), token('t-doom', 'same call', { on: 'r-ewm', t: 0.6 }, { state: 'error' }), note('n10', 40, 240, 'The doom loop: same tool, same arguments, every turn. Cap and detect.', { w: 220, title: 'Higher stakes', state: 'error' })),
        { 'r-model': 'error', 'r-ewm': 'error' },
      ),
    },
    {
      id: 's3-11',
      beat: 'recap',
      label: 'Break the feedback',
      description:
        'Generation feeds on itself; repetition is the loop reinforcing itself. Penalize gently, cap deterministically, and monitor for n-gram repetition in production.',
      metrics: { toolCalls: 9, context: '2.1k tok', cost: 'cap' },
      codeRef: { file: 'repetition.py', highlightLines: [1] },
      scene: withStates(
        scene(rpWin, rpModel, rpSample, rpGate, rpPen, rpStop, rpEwm, rpEms, rpEsw, rpEsd, rEdp, rEds,
          note('r1', 40, 240, 'Output feeds back as input: the loop engine.', { w: 220, title: '1 · The loop' }),
          note('r2', 290, 320, 'Penalize repeats gently; never ban common words.', { w: 220, title: '2 · Bend' }),
          note('r3', 500, 330, 'Stops and caps bound what tuning cannot.', { w: 220, title: '3 · Bound' }),
        ),
        { 'r-pen': 'success', 'r-stop': 'success', 'r-gate': 'success' },
      ),
    },
  ],
};

export const ch4: Chapter = {
  id: 'ch-sampling',
  title: 'Sampling',
  blurb: 'Odds to words: the dials that decide how a model commits to what it says next.',
  lessons: [smp1, smp2, smp3],
};
