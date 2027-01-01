/** Missions are goals for the sliders; `v` = slider values, `r` = result values. */
export type Mission = [string, (v: number[], r: number[]) => boolean];

export const missions: Record<string, Mission[]> = {
  'Cache economics': [
    ['With 20+ turns, save 70% or more', (v, r) => v[0]! >= 20 && r[2]! >= 70],
    ['Make the savings vanish', (v, r) => v[2]! === 0 && r[2]! < 10],
  ],
  'Index vs scan crossover': [
    ['Make the seq scan cheaper than the index', (_, r) => r[2]! === 0],
    ['At 1M rows, keep the index 100x cheaper', (v, r) => v[0]! === 1 && r[0]! >= 100 * r[1]!],
  ],
  'Temperature and top-p': [['Make “mat” at least 90% likely', (_, r) => r[0]! >= 90], ['Give “moon” at least a 5% chance', (_, r) => r[4]! >= 5]],
  'Attention: who does “it” look at?': [['Give “big” more than 60% of the attention', (_, r) => r[2]! > 60], ['Split attention evenly three ways', (v) => v[0] === v[1] && v[1] === v[2]]],
  'Context budget': [['Reach a context of exactly 100,000 tokens', (_, r) => r[0] === 100000], ['Run 20 or more turns with under 100,000 billed', (v, r) => v[0]! >= 20 && r[1]! < 100000]],
  'Chunk count': [['Fit 8,000 or more tokens into at most 10 chunks', (v, r) => v[0]! >= 8000 && r[0]! <= 10], ['Embed no duplicate text', (v) => v[2] === 0]],
  'Scan or B-tree?': [['Make an index lookup need 6 or more pages', (_, r) => r[1]! >= 6], ['Search 1 billion rows in 5 pages or fewer', (v, r) => v[0] === 1000 && r[1]! <= 5]],
  'Round robin vs least loaded': [['Make both strategies tie', (_, r) => r[0] === r[1]], ['With slow cost 10+, get round robin below 200', (v, r) => v[2]! >= 10 && r[0]! < 200]],
  'Where the time goes': [['Get a new connection under 100 ms', (_, r) => r[0]! < 100], ['With 200+ ms of server work, keep reuse under 250 ms', (v, r) => v[1]! >= 200 && r[2]! < 250]],
  'TTL trade-off': [['Need fewer than 100 refreshes a day', (_, r) => r[1]! < 100], ['Keep staleness to 2 minutes or less', (v) => v[0]! <= 120]],
  'Snapshot sharing': [['Make Git need 40 times fewer blobs', (_, r) => r[0]! >= 40 * r[1]!], ['Shrink the saving to under 5 times', (_, r) => r[0]! < 5 * r[1]!]],
  'LRU cache': [['Drive the hit rate to 0%', (_, r) => r[0] === 0], ['With 8+ hot keys, reach a 70% hit rate', (v, r) => v[1]! >= 8 && r[0]! >= 70]],
  'Arrivals vs workers': [['Handle 50 per second with no spare capacity', (_, r) => r[0] === 50 && r[1] === 0], ['Build a backlog of 5,000 jobs', (_, r) => r[1]! >= 5000]],
  'Quorum overlap': [['With N=5 and R=1, still guarantee overlap', (v, r) => v[0] === 5 && v[2] === 1 && r[0]! > 0], ['With N=5, lose the overlap', (v, r) => v[0] === 5 && r[0] === 0]],
  'Layer cache': [['Rebuild only one step', (_, r) => r[1] === 1], ['Simulate a changed base image', (v) => v[0] === 1]],
};

for (const [labTitle, ms] of Object.entries(structuredoutputMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(transactionsMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(evalsguardrailsMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(ratelimitingMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(cachingMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(queuesMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(replicationMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}
for (const [labTitle, ms] of Object.entries(containersMissions)) {
  missions[labTitle] = [...(missions[labTitle] ?? []), ...ms];
}

export interface Exercise {
  task: string;
  starter: string;
  solution: string;
  /** [expression, expected value] */
  tests: [string, unknown][];
}
const ex = (task: string, signature: string, body: string, ...tests: [string, unknown][]): Exercise => ({
  task,
  starter: `function ${signature} {\n  // your code here\n}`,
  solution: `function ${signature} {\n  ${body}\n}`,
  tests,
});

// Expansion-wave course modules merge in here (see src/data/courses/*/extras.ts).
import { exercises as ragExercises } from './courses/rag-grounding/extras';
import { exercises as loadbalancerExercises } from './courses/load-balancer/extras';
import { exercises as dnsExercises } from './courses/dns/extras';
import { exercises as httprequestExercises } from './courses/http-request/extras';
import { exercises as gitinternalsExercises } from './courses/git-internals/extras';
import { exercises as llminternalsExercises } from './courses/llm-internals/extras';
import { exercises as structuredoutputExercises, missions as structuredoutputMissions } from './courses/structured-output/extras';
import { exercises as transactionsExercises, missions as transactionsMissions } from './courses/transactions/extras';
import { exercises as evalsguardrailsExercises, missions as evalsguardrailsMissions } from './courses/evals-guardrails/extras';
import { exercises as ratelimitingExercises, missions as ratelimitingMissions } from './courses/rate-limiting/extras';
import { exercises as cachingExercises, missions as cachingMissions } from './courses/caching/extras';
import { exercises as queuesExercises, missions as queuesMissions } from './courses/queues/extras';
import { exercises as replicationExercises, missions as replicationMissions } from './courses/replication/extras';
import { exercises as containersExercises, missions as containersMissions } from './courses/containers/extras';

export const exercises: Record<string, Exercise[]> = {
  'agent-loop': [
    ex('Run the named tool, or return "unknown tool".', 'runTool(tools, name, input)', 'return name in tools ? tools[name](input) : "unknown tool";', ['runTool({ double: (n) => n * 2 }, "double", 4)', 8], ['runTool({}, "x", 1)', 'unknown tool']),
    ex('Stop when the model is done or the turn limit is reached.', 'shouldStop(stopReason, turn, maxTurns)', 'return stopReason !== "tool_use" || turn >= maxTurns;', ['shouldStop("end_turn", 1, 5)', true], ['shouldStop("tool_use", 1, 5)', false], ['shouldStop("tool_use", 5, 5)', true]),
    ex('Did every tool_use get its tool_result?', 'allAnswered(uses, results)', 'const ids = new Set(results.map((r) => r.tool_use_id));\n  return uses.every((u) => ids.has(u.id));', ['allAnswered([{id:"a"}],[{tool_use_id:"a"}])', true], ['allAnswered([{id:"a"},{id:"b"}],[{tool_use_id:"a"}])', false]),
  ],
  'llm-internals': [
    ex('Return the cosine similarity of two 2D vectors.', 'cosine(a, b)', 'return (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(...a) * Math.hypot(...b));', ['cosine([1, 0], [2, 0])', 1], ['cosine([1, 0], [0, 3])', 0]),
    ex('Return the index of the largest score (greedy decoding).', 'greedy(scores)', 'return scores.indexOf(Math.max(...scores));', ['greedy([1, 5, 2])', 1], ['greedy([-3, -9])', 0]),
  ],
  'rag-grounding': [
    ex('Split a word list into chunks of `size` with `overlap` words shared.', 'chunk(words, size, overlap)', 'const out = [];\n  for (let i = 0; i < words.length; i += size - overlap) {\n    out.push(words.slice(i, i + size));\n    if (i + size >= words.length) break;\n  }\n  return out;', ['chunk([1,2,3,4,5], 3, 1)', [[1, 2, 3], [3, 4, 5]]], ['chunk([1,2], 3, 1)', [[1, 2]]]),
    ex('Return true if the right id is in the top k results.', 'hit(results, rightId, k)', 'return results.slice(0, k).includes(rightId);', ['hit(["a","b","c"], "b", 2)', true], ['hit(["a","b","c"], "c", 2)', false]),
  ],
  'db-row': [
    ex('Return the index of target in a sorted array, or -1. Use binary search.', 'search(keys, target)', 'let lo = 0, hi = keys.length - 1;\n  while (lo <= hi) {\n    const mid = (lo + hi) >> 1;\n    if (keys[mid] === target) return mid;\n    if (keys[mid] < target) lo = mid + 1; else hi = mid - 1;\n  }\n  return -1;', ['search([2,5,8,13], 8)', 2], ['search([2,5,8], 3)', -1]),
    ex('Build an index object mapping each email to its row number.', 'buildIndex(rows)', 'return Object.fromEntries(rows.map((r, i) => [r.email, i]));', ['buildIndex([{email:"a"},{email:"b"}])', { a: 0, b: 1 }]),
    ex('Estimate B-tree depth for n keys at f keys per page.', 'depth(n, f)', 'return Math.ceil(Math.log(Math.max(n, 1)) / Math.log(f));', ['depth(1000000, 200)', 3], ['depth(10, 200)', 1]),
  ],
  'load-balancer': [
    ex('Pick a server for request number i, round robin.', 'roundRobin(servers, i)', 'return servers[i % servers.length];', ['roundRobin(["a","b"], 0)', 'a'], ['roundRobin(["a","b"], 3)', 'b']),
    ex('Return the name of the server with the fewest connections.', 'leastBusy(load)', 'return Object.keys(load).sort((a, b) => load[a] - load[b])[0];', ['leastBusy({ a: 4, b: 1, c: 2 })', 'b']),
  ],
  'http-request': [
    ex('Classify a status code: "ok", "redirect", "client" or "server".', 'classify(status)', 'return status >= 500 ? "server" : status >= 400 ? "client" : status >= 300 ? "redirect" : "ok";', ['classify(200)', 'ok'], ['classify(301)', 'redirect'], ['classify(404)', 'client'], ['classify(503)', 'server']),
    ex('Is a cached response still fresh?', 'isFresh(ageSeconds, maxAge)', 'return ageSeconds < maxAge;', ['isFresh(10, 60)', true], ['isFresh(60, 60)', false]),
  ],
  dns: [
    ex('List the zones asked about, from the top: "a.b.com" gives ["com","b.com","a.b.com"].', 'chain(name)', 'const p = name.split(".");\n  return p.map((_, i) => p.slice(p.length - 1 - i).join("."));', ['chain("a.b.com")', ['com', 'b.com', 'a.b.com']]),
    ex('Return the cached address if it has not expired, else null.', 'lookup(entry, now)', 'return entry && now < entry.expires ? entry.ip : null;', ['lookup({ ip: "1.2.3.4", expires: 10 }, 5)', '1.2.3.4'], ['lookup({ ip: "1.2.3.4", expires: 10 }, 10)', null]),
  ],
  'git-internals': [
    ex('Follow HEAD to a commit id.', 'resolve(head, branches)', 'return branches[head] ?? head;', ['resolve("main", { main: "abc" })', 'abc'], ['resolve("def", {})', 'def']),
    ex('Walk parent links and list commit ids, newest first.', 'log(parents, id)', 'const out = [];\n  for (; id; id = parents[id]) out.push(id);\n  return out;', ['log({ c: "b", b: "a" }, "c")', ['c', 'b', 'a']]),
  ],
  caching: [
    ex('Return the cached value, or load it once and store it.', 'get(cache, key, load)', 'if (!(key in cache)) cache[key] = load(key);\n  return cache[key];', ['get({ a: 1 }, "a", () => 9)', 1], ['get({}, "b", () => 9)', 9]),
    ex('Move key to the front of an LRU list and trim it to size.', 'touch(list, key, size)', 'return [key, ...list.filter((k) => k !== key)].slice(0, size);', ['touch(["a","b"], "b", 2)', ['b', 'a']], ['touch(["a","b"], "c", 2)', ['c', 'a']]),
  ],
  queues: [
    ex('Add a job unless the queue is full. Return true if accepted.', 'offer(queue, job, limit)', 'if (queue.length >= limit) return false;\n  queue.push(job);\n  return true;', ['offer([], 1, 2)', true], ['offer([1, 2], 3, 2)', false]),
    ex('Return ids with duplicates removed, keeping order.', 'dedupe(ids)', 'return [...new Set(ids)];', ['dedupe([1,2,1,3,2])', [1, 2, 3]]),
  ],
  replication: [
    ex('Do the read and write quorums always overlap?', 'overlaps(n, w, r)', 'return w + r > n;', ['overlaps(3, 2, 2)', true], ['overlaps(3, 1, 2)', false]),
    ex('Return the value with the highest version.', 'latest(replies)', 'return replies.reduce((a, b) => (b.version > a.version ? b : a)).value;', ['latest([{version:1,value:"old"},{version:3,value:"new"}])', 'new']),
  ],
  containers: [
    ex('Count the layers reused before the first changed step.', 'reused(before, after)', 'let i = 0;\n  while (i < after.length && before[i] === after[i]) i++;\n  return i;', ['reused(["a","b","c"], ["a","x","c"])', 1], ['reused(["a"], ["a"])', 1]),
    ex('Return the first node with enough free memory, or null.', 'schedule(nodes, need)', 'return nodes.find((n) => n.free >= need)?.name ?? null;', ['schedule([{name:"n1",free:1},{name:"n2",free:4}], 2)', 'n2'], ['schedule([], 1)', null]),
  ],

};

for (const [id, extra] of Object.entries({
  'rag-grounding': ragExercises,
  'load-balancer': loadbalancerExercises,
  'dns': dnsExercises,
  'http-request': httprequestExercises,
  'git-internals': gitinternalsExercises,
  'llm-internals': llminternalsExercises,
  'structured-output': structuredoutputExercises,
  transactions: transactionsExercises,
  'evals-guardrails': evalsguardrailsExercises,
  'rate-limiting': ratelimitingExercises,
  caching: cachingExercises,
  queues: queuesExercises,
  replication: replicationExercises,
  containers: containersExercises
})) {
  exercises[id] = [...(exercises[id] ?? []), ...extra];
}
