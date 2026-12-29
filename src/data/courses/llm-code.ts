/** Standalone Python (standard library only) for each llm-internals lesson. */
export const llmCode: Record<string, string> = {
  's-tok-1': `word = "strawberry"
tokens = ["straw", "berry"]  # an illustrative split
print("model sees", len(tokens), "tokens")
print("code counts", word.count("r"), "r's")`,
  's-tok-2': `from collections import Counter
ids = list(b"low lower lowest")
for new_id in range(256, 260):
    pair = Counter(zip(ids, ids[1:])).most_common(1)[0][0]
    out, i = [], 0
    while i < len(ids):
        hit = tuple(ids[i:i + 2]) == pair
        out.append(new_id if hit else ids[i])
        i += 2 if hit else 1
    ids = out
    print(pair, "->", new_id, "length", len(ids))`,
  's-tok-3': `for vocab in (1_000, 50_000, 200_000):
    params = vocab * 768  # one 768-number vector per token
    print(f"{vocab:>7} tokens -> {params:,} embedding values")`,
  's-emb-1': `table = {"king": [0.9, 0.8], "queen": [0.85, 0.82], "apple": [0.1, -0.7]}  # toy values
for word, vector in table.items():
    print(word, vector)`,
  's-emb-2': `from math import hypot
def cosine(a, b):
    return sum(x * y for x, y in zip(a, b)) / (hypot(*a) * hypot(*b))
print(cosine((1, 0), (2, 0)), cosine((1, 0), (0, 1)))`,
  's-emb-3': `from math import dist
docs = {"refunds": (0.9, 0.1), "shipping": (0.2, 0.9), "returns": (0.8, 0.3)}
query = (1.0, 0.1)
print(sorted(docs, key=lambda d: dist(docs[d], query))[:2])  # exact search`,
  's-attn-1': `query = [1, 0]
keys = {"trophy": [2, 0], "suitcase": [0, 2]}
for word, key in keys.items():
    print(word, sum(q * k for q, k in zip(query, key)))`,
  's-attn-2': `from math import exp
scores, values = [3.0, 1.0, 2.0], [10, 20, 30]
total = sum(map(exp, scores))
weights = [exp(s) / total for s in scores]
print(weights, sum(w * v for w, v in zip(weights, values)))`,
  's-attn-3': `from math import exp
for distractors in (1, 10, 100, 1000):
    weight = exp(5) / (exp(5) + distractors * exp(1))
    print(distractors, "distractors -> weight on the fact", round(weight, 3))`,
  's-attn-4': `from math import sin, cos
def position(p, size=4):
    return [round((sin if i % 2 == 0 else cos)(p / 10000 ** (i // 2 * 2 / size)), 3) for i in range(size)]
for p in range(3):
    print(p, position(p))`,
  's-smp-1': `from math import exp
for t in (0.2, 1.0, 2.0):
    e = [exp(x / t) for x in (3, 2, 1)]
    print(t, [round(v / sum(e), 2) for v in e])`,
  's-smp-2': `probs, p = [("mat", .5), ("sofa", .3), ("roof", .15), ("moon", .05)], 0.8
kept, total = [], 0
for word, q in probs:
    kept.append(word)
    total += q
    if total >= p - 1e-9:
        break
print(kept)`,
  's-smp-3': `history = ["the", "end", "the", "end"]
logits = {"the": 2.0, "end": 1.8, "story": 1.5}
penalized = {w: s - 0.5 * history.count(w) for w, s in logits.items()}
print(max(logits, key=logits.get), "->", max(penalized, key=penalized.get))`,
};
