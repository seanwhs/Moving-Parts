/** Slider-driven simulators: [label, min, max, start, step?] in, bars [label, value, unit?] out. */
export interface Lab {
  title: string;
  inputs: [string, number, number, number, number?][];
  run: (v: number[]) => { rows: [string, number, string?][]; note: string };
}

const softmax = (xs: number[], t = 1) => {
  const e = xs.map((x) => Math.exp((x - Math.max(...xs)) / t));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
};
const pct = (names: string[], ps: number[]): [string, number, string][] => names.map((n, i) => [n, +(ps[i]! * 100).toFixed(1), '%']);
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

// Expansion-wave course modules merge in here (see src/data/courses/*/extras.ts).
import { labs as ragLabs } from './courses/rag-grounding/extras';
import { labs as loadbalancerLabs } from './courses/load-balancer/extras';
import { labs as dnsLabs } from './courses/dns/extras';
import { labs as httprequestLabs } from './courses/http-request/extras';
import { labs as gitinternalsLabs } from './courses/git-internals/extras';
import { labs as llminternalsLabs } from './courses/llm-internals/extras';
import { labs as structuredoutputLabs } from './courses/structured-output/extras';
import { labs as transactionsLabs } from './courses/transactions/extras';
import { labs as evalsguardrailsLabs } from './courses/evals-guardrails/extras';
import { labs as ratelimitingLabs } from './courses/rate-limiting/extras';
import { labs as cachingLabs } from './courses/caching/extras';
import { labs as queuesLabs } from './courses/queues/extras';
import { labs as replicationLabs } from './courses/replication/extras';
import { labs as containersLabs } from './courses/containers/extras';

export const labs: Record<string, Lab[]> = {
  'llm-internals': [
    {
      title: 'Temperature and top-p',
      inputs: [['Temperature', 0.1, 2, 1, 0.1], ['Top-p', 0.1, 1, 1, 0.05]],
      run: ([t = 1, p = 1]) => {
        let total = 0;
        const kept = softmax([3, 2, 1.2, 0.3, -0.5], t).map((q) => { const keep = total < p; total += q; return keep ? q : 0; });
        const sum = kept.reduce((a, b) => a + b, 0);
        return { rows: pct(['mat', 'sofa', 'floor', 'roof', 'moon'], kept.map((q) => q / sum)), note: 'Next word after “The cat sat on the…” with made-up scores.' };
      },
    },
    {
      title: 'Attention: who does “it” look at?',
      inputs: [['Score for trophy', 0, 5, 3, 0.5], ['Score for suitcase', 0, 5, 1, 0.5], ['Score for big', 0, 5, 2, 0.5]],
      run: (v) => ({ rows: pct(['trophy', 'suitcase', 'big'], softmax(v)), note: 'Softmax turns scores into weights that total 100%.' }),
    },
  ],
  'agent-loop': [{
    title: 'Context budget',
    inputs: [['Turns', 1, 40, 10], ['Tokens added per turn', 100, 5000, 1000, 100]],
    run: ([n = 1, k = 100]) => ({ rows: [['Context now', n * k, 'tokens'], ['Total input billed', (k * n * (n + 1)) / 2, 'tokens']], note: 'Without caching or compaction, resent history makes the total grow quadratically.' }),
  }, {
    title: 'Cache economics',
    inputs: [['Turns', 1, 40, 12], ['New tokens per turn', 100, 3000, 800, 50], ['Stable prefix (tokens)', 0, 20000, 4000, 500]],
    run: ([n = 1, k = 100, pre = 0]) => {
      let plain = 0, cached = 0;
      for (let i = 1; i <= n; i++) {
        plain += pre + (i - 1) * k;
        cached += pre * 0.1 + (i - 1) * k * 0.1 + k; // cached reads at 10% price, fresh tail at full price
      }
      const save = plain > 0 ? Math.round(((plain - cached) / plain) * 100) : 0;
      return { rows: [['Billed without cache', Math.round(plain), 'tokens'], ['Billed with cache', Math.round(cached), 'tokens'], ['Saved', save, '%']], note: 'Assumes a perfect cache hit on the unchanged prefix and a 90% read discount. A drifting prefix breaks the whole saving.' };
    },
  }],
  'rag-grounding': [{
    title: 'Chunk count',
    inputs: [['Document tokens', 1000, 20000, 8000, 500], ['Chunk size', 200, 1000, 500, 50], ['Overlap', 0, 150, 50, 10]],
    run: ([d = 0, s = 500, o = 0]) => { const n = Math.ceil((d - o) / (s - o)); return { rows: [['Chunks', n], ['Tokens embedded', d + (n - 1) * o, 'tokens']], note: 'More overlap keeps context but embeds more text.' }; },
  }],
  'db-row': [{
    title: 'Scan or B-tree?',
    inputs: [['Rows (millions)', 1, 1000, 1], ['Keys per index page', 50, 500, 200, 10]],
    run: ([m = 1, f = 200]) => ({ rows: [['Full scan, 100 rows per page', m * 10000, 'pages'], ['Index lookup', Math.ceil(Math.log(m * 1e6) / Math.log(f)) + 1, 'pages']], note: 'A simplified model: tree levels plus one table page.' }),
  }, {
    title: 'Index vs scan crossover',
    inputs: [['Rows (millions)', 1, 1000, 1], ['Selectivity (matched %)', 0.001, 100, 1, 0.001]],
    run: ([m = 1, sel = 1]) => {
      const seq = m * 10000; // 100 rows per page
      const matched = Math.max(1, Math.round((m * 1e6 * sel) / 100));
      const levels = Math.ceil(Math.log(m * 1e6) / Math.log(200)) + 1;
      const idx = levels + matched; // descent plus one heap page per matched row
      return { rows: [['Seq scan pages', seq], ['Index + heap pages', idx], ['Index advantage', Math.max(0, seq - idx), 'pages']], note: sel > 5 ? 'Past a few percent selectivity the heap fetches pile up and the scan starts winning — exactly why the planner ignores indexes for broad queries.' : 'Point reads win big: three levels plus a handful of heap pages beats reading the whole table.' };
    },
  }],
  'load-balancer': [{
    title: 'Round robin vs least loaded',
    inputs: [['Servers', 2, 8, 3], ['Every Nth request is slow', 2, 9, 3], ['Slow request cost', 1, 20, 10]],
    run: ([s = 2, nth = 3, cost = 1]) => {
      const rr = Array<number>(s).fill(0), least = Array<number>(s).fill(0);
      for (const i of range(120)) {
        const c = i % nth === 0 ? cost : 1;
        rr[i % s]! += c;
        least[least.indexOf(Math.min(...least))]! += c;
      }
      return { rows: [['Busiest, round robin', Math.max(...rr)], ['Busiest, least loaded', Math.max(...least)]], note: '120 requests. Work units on the busiest server.' };
    },
  }],
  'http-request': [{
    title: 'Where the time goes',
    inputs: [['Round trip (ms)', 5, 300, 80, 5], ['Server work (ms)', 0, 500, 50, 10]],
    run: ([r = 0, w = 0]) => ({ rows: [['New TCP + TLS 1.3 connection', 3 * r + w, 'ms'], ['New HTTP/3 connection', 2 * r + w, 'ms'], ['Reused connection', r + w, 'ms']], note: 'Time to first byte, ignoring DNS and transfer time.' }),
  }],
  dns: [{
    title: 'TTL trade-off',
    inputs: [['TTL (seconds)', 60, 3600, 300, 60]],
    run: ([t = 60]) => ({ rows: [['Worst-case stale time', t, 's'], ['Refreshes per busy resolver per day', 86400 / t]], note: 'Short TTLs change faster but cause more lookups.' }),
  }],
  'git-internals': [{
    title: 'Snapshot sharing',
    inputs: [['Files', 10, 1000, 100, 10], ['Commits', 1, 100, 20], ['Files changed per commit', 1, 10, 2]],
    run: ([f = 0, c = 1, d = 0]) => ({ rows: [['Blobs if every commit copied all', f * c], ['Blobs Git needs', f + (c - 1) * d]], note: 'Assumes each change produces new content.' }),
  }],
  caching: [{
    title: 'LRU cache',
    inputs: [['Cache slots', 1, 10, 4], ['Hot keys', 1, 10, 3]],
    run: ([size = 1, hot = 1]) => {
      let cache: string[] = [], hits = 0;
      for (const i of range(300)) {
        const key = i % 4 === 3 ? `cold${i}` : `hot${i % hot}`;
        if (cache.includes(key)) hits++;
        cache = [key, ...cache.filter((k) => k !== key)].slice(0, size);
      }
      return { rows: [['Hit rate', Math.round(hits / 3), '%']], note: '300 requests; one in four is for a key never seen again.' };
    },
  }],
  queues: [{
    title: 'Arrivals vs workers',
    inputs: [['Arrivals per second', 1, 100, 50], ['Workers', 1, 20, 4], ['Jobs per worker per second', 1, 20, 10]],
    run: ([a = 0, w = 1, r = 1]) => ({ rows: [['Capacity', w * r, 'jobs/s'], ['Backlog after 60 s', Math.max(0, a - w * r) * 60, 'jobs']], note: a > w * r ? 'Overloaded: the backlog grows until you add capacity or push back.' : 'Keeping up on average.' }),
  }],
  replication: [{
    title: 'Quorum overlap',
    inputs: [['Copies (N)', 1, 7, 3], ['Write quorum (W)', 1, 7, 2], ['Read quorum (R)', 1, 7, 2]],
    run: ([n = 1, w = 1, r = 1]) => ({ rows: [['Guaranteed overlap', Math.max(0, Math.min(w, n) + Math.min(r, n) - n), 'copies']], note: Math.min(w, n) + Math.min(r, n) > n ? 'Every read set meets every write set.' : 'A read can miss the latest write.' }),
  }],
  containers: [{
    title: 'Layer cache',
    inputs: [['First changed step', 1, 5, 4]],
    run: ([s = 1]) => ({ rows: [['Steps reused', s - 1], ['Steps rebuilt', 6 - s]], note: 'A five-step build: everything from the first change onward reruns.' }),
  }],

};

for (const [id, extra] of Object.entries({
  'rag-grounding': ragLabs,
  'load-balancer': loadbalancerLabs,
  'dns': dnsLabs,
  'http-request': httprequestLabs,
  'git-internals': gitinternalsLabs,
  'llm-internals': llminternalsLabs,
  'structured-output': structuredoutputLabs,
  transactions: transactionsLabs,
  'evals-guardrails': evalsguardrailsLabs,
  'rate-limiting': ratelimitingLabs,
  caching: cachingLabs,
  queues: queuesLabs,
  replication: replicationLabs,
  containers: containersLabs
})) {
  labs[id] = [...(labs[id] ?? []), ...extra];
}
