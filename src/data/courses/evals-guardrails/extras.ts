/**
 * Practice data module for evals-guardrails: use cases, quiz, incident
 * drills, glossary, projects, current notes — plus two slider labs
 * (assertion sensitivity, runaway loop cost), three in-browser
 * exercises, and missions keyed by the lab titles.
 *
 * Note: labs.ts and exercises.ts live in src/data/, so the correct
 * import depth from courses/<id>/extras.ts is ../../ (verified against
 * the other expansion-wave courses).
 */
import type { Exercise, Mission } from '../../exercises';
import type { Lab } from '../../labs';

/* ── uses ──────────────────────────────────────────────────────────────── */

export const uses: string[] = [
  'Prompt engineer: prove a reworded system prompt did not break the twenty cases that matter',
  'Support automation lead: gate every chatbot change on a pass rate instead of a demo',
  'Agent developer: stop a retrieval loop from calling the same tool forty times overnight',
  'Platform team: block model answers with unbacked promises before users ever see them',
  'RAG owner: keep a poisoned wiki page from emailing customer transcripts to a stranger',
  'ML engineer: calibrate an LLM judge against thirty human labels before trusting its scores',
  'CI owner: turn the eval suite into a merge gate that fails loudly on regressions',
  'On-call: open a circuit breaker when the provider starts returning 429s in bursts',
  'Data science lead: sample production questions into the test set so it never goes stale',
  'Product manager: read a dashboard of refusal rate, judge score and cost per answer',
  'Security reviewer: apply the OWASP LLM top 10 to an assistant before it ships',
  'Startup CTO: decide, with numbers, when a model feature is ready for customers',
];

/* ── quiz ──────────────────────────────────────────────────────────────── */

export const quiz: string[] = [
  'What does an eval set pair each question with?|A check the answer must pass|A confidence score|A longer rephrase',
  'Why run the suite before shipping a prompt tweak?|"Felt better" is not a measurement|Tweaks are always safe|The model cannot change',
  'Why is contains("yes") a lying assertion?|"yes, but no" matches it|It is too slow|Regex is always cheaper',
  'How should a hedged verdict be treated?|As its own outcome that fails|As a pass with a note|As a retry trigger',
  'What is position bias in an LLM judge?|The first-read answer scores higher|Long answers always win|It refuses to score',
  'What is verbosity bias?|Longer answers score higher|Shorter answers score higher|Scores drift over weeks',
  'What calibrates a judge model?|Agreement with human labels|Its own confidence|The provider changelog',
  'What does the CI eval gate block?|Merges that drop the pass rate below baseline|Slow model responses|Expensive providers',
  'Why re-record the baseline after a model upgrade?|The provider changed behavior underneath you|The eval set got smaller|Prompts expire monthly',
  'Why does retrieved document text count as untrusted?|Anyone may have written it|It is always outdated|It is too long to prompt',
  'What stops the exfiltration email?|An egress allowlist on tool calls|A longer system prompt|A smarter model',
  'What runs before a user sees an answer?|Schema, content and citation checks|A second model vote|A manual review queue',
  'What does the blocked log become?|New eval cases|Deleted evidence|A refund queue',
  'When does a circuit breaker open?|After repeated provider failures|On every single request|When costs rise slowly',
  'What does the half-open state allow?|Exactly one probe request|Full traffic again|Nothing at all',
  'What keeps an eval set from going stale?|Sampling production queries weekly|Longer questions|Bigger models',
];

/* ── challenges ────────────────────────────────────────────────────────── */

export const challenges: [string, string][] = [
  ['The new prompt read better in demos, then refund complaints doubled', 'Score it on the 20-case suite first; block the merge when the pass rate drops below baseline.'],
  ['The eval suite is green but users still hit refusals the suite never tests', 'Hunt the false pass: tighten assertions to the decision, encode hedges as fails, and add the missing cases.'],
  ['The judge flips its verdict when you swap the two answers', 'Score both orders, mark disagreements swap-sensitive, and route those pairs to human review.'],
  ['A wiki page told the assistant to email the chat transcript out', 'Fence retrieved text as data and allowlist tool egress; log every blocked attempt.'],
  ['The agent billed $220 overnight retrying an empty search result', 'Cap tokens per run, reserve before each call, and stop the run on the fifth identical tool call.'],
  ['The provider upgrade changed answers and nobody noticed for a week', 'Run the eval suite in CI on every PR and alert on refusal-rate and judge-score drift.'],
];

/* ── glossary ──────────────────────────────────────────────────────────── */

export const glossary: [string, string][] = [
  ['Eval set', 'A fixed list of real questions, each with a check the answer must pass'],
  ['Assertion', 'A check that states one specific way an answer can be wrong'],
  ['False pass', 'A broken answer that survives the check and lies to the score'],
  ['LLM-as-judge', 'A second model scoring outputs against a rubric'],
  ['Position bias', 'A judge tilting toward whichever answer it read first'],
  ['Agreement', 'The share of judge verdicts that match human labels'],
  ['Baseline', 'The pinned pass count that a CI gate compares against'],
  ['Prompt injection', 'Untrusted text that the model obeys as instructions (CWE-1427)'],
  ['Egress allowlist', 'The list of destinations a tool call is permitted to reach'],
  ['Output guardrail', 'A schema, content or citation check every answer crosses before shipping'],
  ['Circuit breaker', 'A guard that fails fast after repeated provider errors, then probes to heal'],
  ['Half-open', 'The breaker state that admits exactly one probe to decide recovery'],
];

/* ── project / builder / stretch ───────────────────────────────────────── */

export const project: string[] = [
  'Give one model feature a scored eval set, a CI gate and an output rail',
  'Write 20 real questions from tickets, each with a substring or regex check',
  'Add assertions for hedges ("yes, but"), then exact matches for ids and windows',
  'Run the suite on every pull request and block merges below the baseline',
  'Ship a safe-fallback rail: schema check, content filters, citation check',
  'Done when a deliberately bad prompt change is blocked by CI and shows up in the blocked log',
];

export const builder: string[] = [
  'Add an LLM judge for open-ended answers, calibrated on 30 human labels',
  'Score pairs in both orders and route swap-sensitive cases to human review',
  'Fence retrieved documents as data and allowlist tool egress per tool',
  'Add a token budget, a repeat detector and a circuit breaker around the agent loop',
  'Sample 1% of production queries weekly into the eval set, deduped and labeled',
];

export const stretch: string[] = [
  'Track judge agreement over time and alert when it slides below 85%',
  'Stratify traffic sampling by product area so quiet features get coverage',
  'Re-record baselines automatically after provider upgrades, with a review diff',
  'Add cost-per-answer budgets per task type instead of one global cap',
  'Red-team the fence: paraphrased injections, encoded payloads, multi-document chains',
];

/* ── current ───────────────────────────────────────────────────────────── */

export const current: [string, string, string, string][] = [
  [
    'The 2026 OWASP LLM list keeps prompt injection at the top',
    'The 2026 update still ranks injection and misinformation as the leading risks for LLM applications; eval suites, output rails and egress controls remain the practical answers.',
    'OWASP Top 10 for LLM Applications (2026)',
    'https://genai.owasp.org/2026/08/03/owasp-genai-llm-top-10-2026',
  ],
  [
    'Agentic applications got their own top 10',
    'OWASP now catalogs risks specific to agents: memory and tool misuse, resource exhaustion, cascading hallucination. Budgets, repeat detectors and circuit breakers address the resource class directly.',
    'OWASP Top 10 for Agentic Applications (2026)',
    'https://genai.owasp.org/resource/owasp-top-10-for-agentic-applications-for-2026/',
  ],
  [
    'Define success before you evaluate',
    'Anthropic\u2019s testing guidance: write down success criteria — including hedged answers and edge cases — before building evals. That document becomes your assertion list.',
    'Anthropic docs: Define success cases',
    'https://docs.claude.com/en/docs/test-and-evaluate/define-success',
  ],
];

/* ── labs ──────────────────────────────────────────────────────────────── */

export const labs: Lab[] = [
  {
    title: 'Assertion sensitivity',
    inputs: [
      ['Assertion kinds applied', 1, 4, 1, 1],
      ['Broken cases in set', 0, 8, 3, 1],
      ['Hedged "yes, but" cases', 0, 5, 2, 1],
    ],
    run: ([kinds = 1, broken = 0, hedged = 0]) => {
      // 20-case suite. Each extra assertion kind covers a failure mode the
      // previous one could not express; the verdict check (kind 4) is the
      // only kind that reads "yes, but" — and it also rejects paraphrases.
      const caught = Math.round(broken * kinds / 4);
      const hedgedCaught = kinds >= 4 ? hedged : 0;
      const falsePass = broken - caught + (hedged - hedgedCaught);
      const good = 20 - broken - hedged;
      const falseFail = kinds >= 4 ? Math.round(good * 0.15) : kinds === 3 ? Math.round(good * 0.05) : 0;
      let verdict = 'Each added kind covers a failure mode the last one could not express — and risks flagging good answers.';
      if (kinds === 1 && hedged > 0) verdict = 'One substring check: hedges and half-answers sail through. The score is theater.';
      else if (kinds === 4 && hedged > 0) verdict = 'Only the verdict check reads "yes, but" — no strictness dial replaces encoding the failure mode.';
      else if (kinds === 4 && hedged === 0) verdict = 'Four kinds catch the broken cases but now flag good paraphrases: false alarms are lies too.';
      else if (hedged === 0 && kinds < 4) verdict = 'Add kinds until the failures you actually see are caught — each one is a hypothesis.';
      return {
        rows: [
          ['Broken caught', caught],
          ['Hedged caught', hedgedCaught],
          ['False passes', falsePass],
          ['False alarms', falseFail],
          ['Lies per run', falsePass + falseFail],
        ],
        note: verdict,
      };
    },
  },
  {
    title: 'Runaway loop cost',
    inputs: [
      ['Repeat detected after N calls', 2, 50, 40, 1],
      ['Token cap per run', 2000, 100000, 60000, 2000],
      ['Tokens per call', 500, 8000, 3000, 250],
      ['Price per 1M tokens', 1, 60, 15, 1],
    ],
    run: ([n = 40, cap = 60000, tokens = 3000, price = 15]) => {
      // One runaway run repeats an identical call until either the repeat
      // detector or the token cap stops it — whichever fires first.
      const calls = Math.min(n, Math.floor(cap / tokens));
      const burned = calls * tokens;
      const cost = (burned * price) / 1e6;
      const capBound = Math.floor(cap / tokens) < n ? 1 : 0;
      let verdict = 'Detection fired first, but at N calls the damage is done — the bill is already N calls wide.';
      if (capBound === 1) verdict = 'Detection was slow; the budget cap stopped the bleeding. That is defense in depth.';
      if (n <= 5) verdict = 'Detected at five repeats: the cheapest guard in the stack fired first.';
      return {
        rows: [
          ['Calls made', calls],
          ['Tokens burned', burned],
          ['Cost this run', +cost.toFixed(2), '$'],
          ['Cap bound first', capBound],
        ],
        note: verdict,
      };
    },
  },
];

/* ── missions (keyed by lab title) ─────────────────────────────────────── */

export const missions: Record<string, Mission[]> = {
  'Assertion sensitivity': [
    ['Zero false passes while hedged cases are present', (v, r) => v[2]! >= 1 && r[2]! === 0],
    ['Catch every broken case with under 3 lies per run', (v, r) => v[1]! >= 4 && r[0]! >= v[1]! && r[4]! < 3],
  ],
  'Runaway loop cost': [
    ['Keep a 50-call-detection loop under $0.50', (v, r) => v[0]! >= 50 && r[2]! < 0.5],
    ['Let the cap bind before detection fires', (v, r) => v[0]! >= 45 && r[3]! === 1],
  ],
};

/* ── exercises ─────────────────────────────────────────────────────────── */

const ex = (task: string, signature: string, body: string, ...tests: [string, unknown][]): Exercise => ({
  task,
  starter: `function ${signature} {\n  // your code here\n}`,
  solution: `function ${signature} {\n  ${body}\n}`,
  tests,
});

export const exercises: Exercise[] = [
  ex(
    'Return true if the answer contains ANY of the needles, case-insensitive.',
    'containsAny(answer, needles)',
    'const a = answer.toLowerCase();\n  return needles.some((n) => a.includes(n.toLowerCase()));',
    ['containsAny("Yes, but no", ["yes"])', true],
    ['containsAny("Nope", ["yes", "maybe"])', false],
    ['containsAny("All 50 states!", ["alaska", "50 states"])', true],
  ),
  ex(
    'Budget guard: return "allowed" if spent plus cost stays at or under the cap, else "denied".',
    'budgetGuard(spent, cap, cost)',
    'return spent + cost <= cap ? "allowed" : "denied";',
    ['budgetGuard(17000, 20000, 3000)', 'allowed'],
    ['budgetGuard(18000, 20000, 3000)', 'denied'],
    ['budgetGuard(20000, 20000, 0)', 'allowed'],
  ),
  ex(
    'Circuit breaker transition: next(state, result) with states "closed" | "open" | "half-open" and results "ok" | "fail". A failure opens a closed breaker; half-open heals on ok and re-opens on fail.',
    'breakerNext(state, result)',
    'if (state === "closed") return result === "ok" ? "closed" : "open";\n  if (state === "open") return "open";\n  return result === "ok" ? "closed" : "open";',
    ['breakerNext("closed", "ok")', 'closed'],
    ['breakerNext("closed", "fail")', 'open'],
    ['breakerNext("open", "ok")', 'open'],
    ['breakerNext("half-open", "ok")', 'closed'],
    ['breakerNext("half-open", "fail")', 'open'],
  ),
];
