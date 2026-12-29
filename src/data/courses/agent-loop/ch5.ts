/**
 * Chapter 5 — Where It Breaks. Push the loop until it fails, then teach it
 * to recover: doom loops, hallucinated arguments, runaway cost — and the
 * full mental model to take home.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';
import { AGENT_TS } from './ch2';

const DOOM_TS = `// guards.ts — the loop with a seatbelt
const MAX_TURNS = 25;
const recentCalls: string[] = [];

while (true) {
  if (turnCount >= MAX_TURNS) {
    return { status: "budget_exhausted", messages };
  }
  const res = await client.messages.create({ tools, messages });

  const key = JSON.stringify(res.content);      // repeat detector:
  if (recentCalls.slice(-3).includes(key)) {    // same 3 responses in a row
    return { status: "suspected_loop", messages };
  }
  recentCalls.push(key);

  // …execute tools, append results, loop…
}
`;

const VALIDATE_TS = `// validate.ts — hallucinated args die at the door
import { z } from "zod";

const argsSchema = z.object({
  city: z.string().min(1),
  date: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/),
});

const parsed = argsSchema.safeParse(block.input);
if (!parsed.success) {
  // return the validation error AS tool_result — the model
  // can fix its own arguments next turn
  return toolResult(block.id, {
    is_error: true,
    content: z.prettifyError(parsed.error),
  });
}
return toolResult(block.id, await getWeather(parsed.data));
`;

const COST_TS = `// cached.ts — the loop that re-bills less
const res = await client.messages.create({
  model: "claude-sonnet-4-5",
  max_tokens: 1024,
  tools: [
    { ...getWeather, cache_control: { type: "ephemeral" } },
  ],
  system: [
    {
      type: "text",
      text: SYSTEM_PROMPT,
      cache_control: { type: "ephemeral" },   // mark the stable prefix
    },
  ],
  messages,
});
// turns 2+: the cached prefix is read at ~10% of the input price
`;

/* ── l-doom ────────────────────────────────────────────────────────────── */

const wu = node('user', 'user', 30, 185, 'You');
const wag = node('rect', 'agent', 145, 195, 'agent.ts');
const wmo = node('cloud', 'model', 380, 60, 'Claude');
const wtl = node('rect', 'tool', 590, 205, 'get_weather', { sublabel: 'always 500s' });
const weUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const weAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const weMA = edge('e-ma', 'model', 'agent', { label: 'tool_use', curve: -0.16 });
const weAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const weTA = edge('e-ta', 'tool', 'agent', { label: '500', curve: 0.3, state: 'error' });
const weLoop = edge('e-loop', 'agent', 'agent', { label: 'while true', curve: 1 });
const wz = zone('z-loop', 105, 25, 300, 340, 'THE AGENT LOOP');

const doomLesson: Lesson = {
  id: 'l-doom',
  title: 'The doom loop',
  minutes: 6,
  summary:
    'A tool that always fails plus a model that always retries equals an infinite loop with an API bill. Detect repetition, cap turns, and exit with the partial work intact.',
  code: [{ file: 'guards.ts', lang: 'ts', source: DOOM_TS }],
  sources: [
    { title: 'Claude Platform Docs — Tool use: how it works (max_iterations pattern)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'ld-1',
      beat: 'problem',
      label: 'The tool that always fails',
      description:
        'The weather API is down — every call returns 500. The model, told errors are context, does exactly what you trained it to do: try again.',
      metrics: { turn: 4, toolCalls: 4, context: '612 tok', cost: '$0.004' },
      scene: withStates(
        scene(wu, wag, wmo, wtl, weUA, weAM, weMA, weAT, weTA, weLoop, wz),
        { wtl: 'error', 'e-ta': 'error' },
      ),
      codeRef: { file: 'guards.ts', highlightLines: [1, 2] },
    },
    {
      id: 'ld-2',
      beat: 'problem',
      label: 'And again. And again.',
      description:
        'Turn 8: identical arguments, identical failure, identical retry. Each cycle is billed, takes seconds, and changes nothing.',
      metrics: { turn: 8, toolCalls: 8, context: '1.9k tok', cost: '$0.013' },
      scene: withStates(
        scene(
          wu,
          badge(wag, 'agent', '8'),
          wmo,
          badge(wtl, 'tool', '×8'),
          weUA,
          weAM,
          weMA,
          weAT,
          weTA,
          weLoop,
          wz,
          token('t-spin', 'retry', { on: 'e-at', t: 0.5 }, { state: 'error' }),
        ),
        { wag: 'error', 'e-at': 'error', 'e-loop': 'error' },
      ),
      codeRef: { file: 'guards.ts', highlightLines: [8, 9, 10, 11] },
    },
    {
      id: 'ld-3',
      beat: 'case',
      label: 'The bill for going nowhere',
      description:
        'Turn 22: $0.06 spent, zero progress, and the context is 8k tokens of repeated errors. A doom loop is a for-credit DoS on yourself.',
      metrics: { turn: 22, toolCalls: 22, context: '8.4k tok', cost: '$0.06' },
      scene: withStates(
        scene(
          wu,
          badge(wag, 'agent', '22'),
          wmo,
          badge(wtl, 'tool', '×22'),
          weUA,
          weAM,
          weMA,
          weAT,
          weTA,
          weLoop,
          wz,
          note('n1', 450, 290, 'Repetition is visible in the metrics: flat progress, linear cost.', {
            w: 225,
            state: 'error',
            title: 'Diagnose',
          }),
        ),
        { wag: 'error', wtl: 'error', 'e-loop': 'error' },
      ),
      codeRef: { file: 'guards.ts', highlightLines: [8, 9] },
    },
    {
      id: 'ld-4',
      beat: 'technique',
      label: 'Guard 1: a turn budget',
      description:
        'Cap the loop at MAX_TURNS and exit with status "budget_exhausted" — returning partial work, not an exception. Bounded failure beats unbounded nothing.',
      metrics: { turn: 25, toolCalls: 25, context: '9.1k tok', cost: '$0.07' },
      scene: withStates(
        scene(
          wu,
          badge(wag, 'agent', '25/25'),
          wmo,
          badge(wtl, 'tool', '×25'),
          weUA,
          weAM,
          weMA,
          weAT,
          weTA,
          weLoop,
          wz,
          note('n2', 450, 290, 'Hard ceiling: the loop must be able to say “I stopped here”.', {
            w: 220,
            state: 'accent',
            title: 'Budget',
          }),
        ),
        { wag: 'accent', 'e-loop': 'accent' },
      ),
      codeRef: { file: 'guards.ts', highlightLines: [1, 4, 5, 6, 7] },
    },
    {
      id: 'ld-5',
      beat: 'technique',
      label: 'Guard 2: a repeat detector',
      description:
        'Hash the last few responses; identical hashes in a row mean the model is stuck. Exit early with "suspected_loop" and let a human — or a bigger model — take over.',
      metrics: { turn: 26, toolCalls: 25, context: '9.3k tok', cost: '$0.07' },
      scene: withStates(
        scene(
          wu,
          badge(wag, 'agent', '26'),
          wmo,
          badge(wtl, 'tool', '×25'),
          weUA,
          weAM,
          weMA,
          weAT,
          weTA,
          weLoop,
          wz,
          token('t-hash', 'same hash', { at: 'agent', state: 'accent' }),
          note('n3', 450, 285, 'Three identical responses = stuck. Exit and escalate.', {
            w: 215,
            state: 'accent',
            title: 'Detect',
          }),
        ),
        { wag: 'accent', 'e-loop': 'accent' },
      ),
      codeRef: { file: 'guards.ts', highlightLines: [8, 9, 10, 11, 12, 13, 14] },
    },
    {
      id: 'ld-6',
      beat: 'recap',
      label: 'Bound everything',
      description:
        'Every loop gets a budget and a repeat detector; every exit returns the partial state. Agents are most useful exactly when they are least able to run forever.',
      metrics: { turn: 26, toolCalls: 25, context: '9.3k tok', cost: '$0.07' },
      scene: withStates(
        scene(
          wu,
          wag,
          wmo,
          wtl,
          weUA,
          weAM,
          weMA,
          weAT,
          weTA,
          weLoop,
          wz,
          note('r1', 95, 300, 'MAX_TURNS on every loop.', { w: 190, title: '1 · Budget' }),
          note('r2', 295, 315, 'Detect identical responses.', { w: 200, title: '2 · Detect' }),
          note('r3', 500, 300, 'Exit with partial work.', { w: 190, title: '3 · Degrade' }),
        ),
        { wag: 'accent' },
      ),
      codeRef: { file: 'guards.ts', highlightLines: [1, 4, 8] },
    },
  ],
};

/* ── l-hallucinate ─────────────────────────────────────────────────────── */

const vu = node('user', 'user', 30, 185, 'You');
const vag = node('rect', 'agent', 145, 195, 'agent.ts', { sublabel: 'validate first' });
const vmo = node('cloud', 'model', 380, 60, 'Claude');
const vtl = node('rect', 'tool', 590, 205, 'get_weather');
const veUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const veAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const veMA = edge('e-ma', 'model', 'agent', { label: 'tool_use', curve: -0.16 });
const veAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const veTA = edge('e-ta', 'tool', 'agent', { label: 'result', curve: 0.3 });
const vz = zone('z-loop', 105, 25, 300, 340, 'THE AGENT LOOP');
const vzod = zone('z-val', 415, 140, 120, 170, 'SCHEMA GATE');

const hallucinateLesson: Lesson = {
  id: 'l-hallucinate',
  title: 'Confidently wrong',
  minutes: 6,
  summary:
    'Models invent tool names, argument formats, and dates with equal confidence. Validation at the boundary converts hallucination into a recoverable error — silently-valid garbage is the one you must catch.',
  code: [{ file: 'validate.ts', lang: 'ts', source: VALIDATE_TS }],
  sources: [
    { title: 'Claude Platform Docs — Tool use overview (input_schema)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview' },
  ],
  steps: [
    {
      id: 'lv-1',
      beat: 'problem',
      label: 'A tool that does not exist',
      description:
        'The model calls get_weather_forecast — a tool you never defined. Nothing matches; a naive dispatcher throws, the loop dies.',
      metrics: { turn: 2, toolCalls: 1, context: '186 tok', cost: '$0.0011' },
      scene: withStates(
        scene(
          vu,
          vag,
          vmo,
          vtl,
          veUA,
          veAM,
          veMA,
          veAT,
          veTA,
          vz,
          token('t-fake', 'get_weather_forecast', { on: 'e-ma', t: 0.5 }, { state: 'error' }),
        ),
        { 'e-ma': 'error', vag: 'error' },
      ),
      codeRef: { file: 'validate.ts', highlightLines: [1, 2] },
    },
    {
      id: 'lv-2',
      beat: 'problem',
      label: 'Right tool, invented format',
      description:
        'Worse: get_weather with date "03/14" — your ISO parser throws, or silently reads March 14th of the wrong year. Valid-looking, wrong.',
      metrics: { turn: 3, toolCalls: 2, context: '271 tok', cost: '$0.0017' },
      scene: withStates(
        scene(
          vu,
          vag,
          vmo,
          vtl,
          veUA,
          veAM,
          veMA,
          veAT,
          veTA,
          vz,
          token('t-bad', 'date: "03/14"', { on: 'e-ma', t: 0.5 }, { state: 'error' }),
          note('n1', 450, 290, 'The dangerous failures pass shape checks and fail meaning checks.', {
            w: 225,
            state: 'error',
            title: 'Silent corruption',
          }),
        ),
        { 'e-ma': 'error' },
      ),
      codeRef: { file: 'validate.ts', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lv-3',
      beat: 'technique',
      label: 'Validate at the boundary',
      description:
        'Parse every tool_use block against its schema before executing. Unknown tool: return an error result. Bad args: return the validation message.',
      metrics: { turn: 4, toolCalls: 3, context: '312 tok', cost: '$0.002' },
      scene: withStates(
        scene(
          vu,
          vag,
          vmo,
          vtl,
          veUA,
          veAM,
          veMA,
          veAT,
          veTA,
          vz,
          vzod,
          token('t-gate', 'safeParse', { at: 'agent', state: 'accent' }),
        ),
        { vag: 'accent', vzod: 'accent' },
      ),
      codeRef: { file: 'validate.ts', highlightLines: [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18] },
    },
    {
      id: 'lv-4',
      beat: 'technique',
      label: 'Feed the error back',
      description:
        'The model reads the validation error in context and self-corrects: right tool name, ISO date, correct city. One turn to recover.',
      metrics: { turn: 5, toolCalls: 4, context: '389 tok', cost: '$0.0026' },
      scene: withStates(
        scene(
          vu,
          vag,
          vmo,
          vtl,
          veUA,
          veAM,
          veMA,
          veAT,
          veTA,
          vz,
          vzod,
          token('t-fix', 'fixed args', { on: 'e-ma', t: 0.5 }, { state: 'success' }),
          token('t-ok', 'result', { on: 'e-ta', t: 0.5 }, { state: 'success' }),
        ),
        { vmo: 'active', 'e-ma': 'accent', vtl: 'success', 'e-ta': 'active' },
      ),
      codeRef: { file: 'validate.ts', highlightLines: [10, 11, 12, 13, 14, 15, 16] },
    },
    {
      id: 'lv-5',
      beat: 'insight',
      label: 'Schemas are seatbelts, not cages',
      description:
        'Validation does not make the model dumber — it makes failures cheap, typed, and visible. The schema you already declared is the validator you forgot to run.',
      metrics: { turn: 5, toolCalls: 4, context: '389 tok', cost: '$0.0026' },
      scene: withStates(
        scene(
          vu,
          vag,
          vmo,
          vtl,
          veUA,
          veAM,
          veMA,
          veAT,
          veTA,
          vz,
          vzod,
          note('n2', 450, 285, 'Same schema, two jobs: instructing the model and guarding the door.', {
            w: 230,
            state: 'accent',
            title: 'One object, two jobs',
          }),
        ),
        { vzod: 'accent', vag: 'accent', user: 'dim' },
      ),
      codeRef: { file: 'validate.ts', highlightLines: [3, 4, 5] },
    },
    {
      id: 'lv-6',
      beat: 'case',
      label: 'Valid and wrong',
      description:
        'The final boss: { city: "Tokyo, JP" } passes every check but your API wants plain city names. Only domain tests catch it — validation has limits.',
      metrics: { turn: 6, toolCalls: 5, context: '451 tok', cost: '$0.0031' },
      scene: withStates(
        scene(
          vu,
          vag,
          vmo,
          vtl,
          veUA,
          veAM,
          veMA,
          veAT,
          veTA,
          vz,
          vzod,
          token('t-subtle', '"Tokyo, JP"', { on: 'e-ma', t: 0.5 }, { state: 'error' }),
          note('n3', 450, 285, 'Schema-valid ≠ semantically right. Test with real prompts.', {
            w: 215,
            state: 'error',
            title: 'Beyond schema',
          }),
        ),
        { 'e-ma': 'error', vtl: 'error' },
      ),
      codeRef: { file: 'validate.ts', highlightLines: [3, 4] },
    },
  ],
};

/* ── l-cost ────────────────────────────────────────────────────────────── */

const ku = node('user', 'user', 30, 185, 'You');
const kag = node('rect', 'agent', 145, 195, 'agent.ts');
const kmo = node('cloud', 'model', 380, 60, 'Claude', { sublabel: 're-reads everything' });
const kcache = node('db', 'cache', 620, 60, 'prompt cache', { sublabel: 'the prefix' });
const keUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const keAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const keMA = edge('e-ma', 'model', 'agent', { label: 'response', curve: -0.16 });
const keMC = edge('e-mc', 'model', 'cache', { label: 'cache hit', dashed: true });

const costLesson: Lesson = {
  id: 'l-cost',
  title: 'The bill',
  minutes: 7,
  summary:
    'An agent loop re-bills its whole history every turn, so long runs get quadratic-feeling costs. Prompt caching marks the stable prefix so repeat turns read it at a fraction of the price.',
  code: [{ file: 'cached.ts', lang: 'ts', source: COST_TS }],
  sources: [
    { title: 'Claude Platform Docs — Prompt caching', url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching' },
    { title: 'Claude Platform Docs — Context windows (token billing)', url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows' },
  ],
  steps: [
    {
      id: 'lk-1',
      beat: 'problem',
      label: 'Turn 20 costs more than turn 1',
      description:
        'Every call ships the full messages array. By turn 20 the input dwarfs the output — cost per turn grows with total history, not with the new message.',
      metrics: { turn: 20, toolCalls: 12, context: '31k tok', cost: '$0.31' },
      scene: withStates(scene(ku, kag, kmo, kcache, keUA, keAM, keMA), { kmo: 'error', 'e-am': 'error' }),
      codeRef: { file: 'cached.ts', highlightLines: [1, 2] },
    },
    {
      id: 'lk-2',
      beat: 'insight',
      label: 'Most of it never changes',
      description:
        'The system prompt, tool definitions, and old turns are identical on every call. The model recomputes the same work over and over.',
      metrics: { turn: 20, toolCalls: 12, context: '31k tok', cost: '$0.31' },
      scene: withStates(
        scene(
          ku,
          kag,
          kmo,
          kcache,
          keUA,
          keAM,
          keMA,
          note('n1', 110, 300, 'The prefix is stable; only the tail is new. Recomputing it is waste.', {
            w: 225,
            state: 'accent',
            title: 'The observation',
          }),
        ),
        { kmo: 'accent' },
      ),
      codeRef: { file: 'cached.ts', highlightLines: [7, 8, 9, 10, 11, 12, 13] },
    },
    {
      id: 'lk-3',
      beat: 'technique',
      label: 'Mark the stable prefix',
      description:
        'cache_control: ephemeral on the system prompt and tools tells the provider to remember the computed prefix — keyed on exact content.',
      metrics: { turn: 20, toolCalls: 12, context: '31k tok', cost: '$0.31' },
      scene: withStates(
        scene(
          ku,
          kag,
          kmo,
          kcache,
          keUA,
          keAM,
          keMA,
          keMC,
          token('t-write', 'cache write', { on: 'e-mc', t: 0.5 }),
        ),
        { kmo: 'active', kcache: 'accent', 'e-mc': 'active' },
      ),
      codeRef: { file: 'cached.ts', highlightLines: [5, 6, 13, 14, 15, 16, 17] },
    },
    {
      id: 'lk-4',
      beat: 'technique',
      label: 'Next turn reads it cheap',
      description:
        'Turn 21 sends the same prefix: the provider matches it and charges cache reads at roughly a tenth of the input price. Only the tail is full-price.',
      metrics: { turn: 21, toolCalls: 12, context: '31.4k tok', cost: '$0.06' },
      scene: withStates(
        scene(
          ku,
          kag,
          kmo,
          kcache,
          keUA,
          keAM,
          keMA,
          keMC,
          token('t-read', 'cache read', { on: 'e-mc', t: 0.5 }, { state: 'success' }),
          note('n2', 110, 300, 'Per-turn cost drops from growing to roughly flat.', {
            w: 215,
            state: 'success',
            title: 'The effect',
          }),
        ),
        { kcache: 'success', 'e-mc': 'success', kmo: 'success' },
      ),
      codeRef: { file: 'cached.ts', highlightLines: [18] },
    },
    {
      id: 'lk-5',
      beat: 'technique',
      label: 'Order your context like a cache',
      description:
        'Stable first, volatile last: system prompt, tools, old turns, then the newest messages. Anything between cached sections busts everything after it.',
      metrics: { turn: 21, toolCalls: 12, context: '31.4k tok', cost: '$0.06' },
      scene: withStates(
        scene(
          ku,
          kag,
          kmo,
          kcache,
          keUA,
          keAM,
          keMA,
          keMC,
          note('n3', 110, 295, 'One out-of-order message in the middle = full re-read. Keep the prefix frozen.', {
            w: 230,
            state: 'accent',
            title: 'Layout rule',
          }),
        ),
        { kmo: 'accent', kcache: 'accent' },
      ),
      codeRef: { file: 'cached.ts', highlightLines: [7, 8, 9, 10, 11, 12, 13] },
    },
    {
      id: 'lk-6',
      beat: 'case',
      label: 'The cache bust',
      description:
        'You edit one word of the system prompt on Tuesday. Every cache entry keys on exact content — the whole prefix recomputes at full price for every conversation.',
      metrics: { turn: 21, toolCalls: 12, context: '31.4k tok', cost: '$0.31' },
      scene: withStates(
        scene(
          ku,
          kag,
          kmo,
          kcache,
          keUA,
          keAM,
          keMA,
          keMC,
          token('t-bust', 'bust', { on: 'e-mc', t: 0.5 }, { state: 'error' }),
          note('n4', 110, 295, 'The prefix is content-addressed: edit it and the cache forgets you.', {
            w: 225,
            state: 'error',
            title: 'Invalidation',
          }),
        ),
        { kcache: 'error', 'e-mc': 'error', kmo: 'error' },
      ),
      codeRef: { file: 'cached.ts', highlightLines: [13, 14, 15, 16, 17] },
    },
    {
      id: 'lk-7',
      beat: 'recap',
      label: 'Spend deliberately',
      description:
        'Watch tokens-per-turn as your unit of agent cost; cache the frozen prefix; compact the tail; and measure — the meter above is the cheapest monitoring you will ever add.',
      metrics: { turn: 21, toolCalls: 12, context: '31.4k tok', cost: '$0.06' },
      scene: withStates(
        scene(
          ku,
          kag,
          kmo,
          kcache,
          keUA,
          keAM,
          keMA,
          keMC,
          note('r1', 95, 300, 'History is billed every turn.', { w: 195, title: '1 · Quadratic' }),
          note('r2', 295, 315, 'Cache the stable prefix.', { w: 195, title: '2 · Cache' }),
          note('r3', 500, 300, 'Compact the volatile tail.', { w: 195, title: '3 · Compact' }),
        ),
        { kcache: 'success', kmo: 'accent' },
      ),
      codeRef: { file: 'cached.ts', highlightLines: [5, 13, 18] },
    },
  ],
};

/* ── l-recap ───────────────────────────────────────────────────────────── */

const ru = node('user', 'user', 30, 185, 'You');
const rag = node('rect', 'agent', 140, 192, 'agent.ts', { sublabel: 'while-loop + guards' });
const rmo = node('cloud', 'model', 375, 60, 'Claude', { sublabel: 'decides' });
const rtl = node('rect', 'tool', 585, 130, 'tools', { sublabel: 'validated' });
const rmem = node('list', 'memory', 585, 235, 'context', { sublabel: 'compacted + cached', h: 100 });
const reUA = edge('e-ua', 'user', 'agent', { label: 'task' });
const reAM = edge('e-am', 'agent', 'model', { label: 'messages', curve: -0.16 });
const reMA = edge('e-ma', 'model', 'agent', { label: 'tool_use / end_turn', curve: -0.16 });
const reAT = edge('e-at', 'agent', 'tool', { label: 'execute' });
const reTA = edge('e-ta', 'tool', 'agent', { label: 'results', curve: 0.3 });
const reAC = edge('e-ac', 'agent', 'memory', { label: 'grows → compacts', curve: -0.25 });
const reLoop = edge('e-loop', 'agent', 'agent', { label: 'bounded by MAX_TURNS', curve: 1 });

const recapLesson: Lesson = {
  id: 'l-recap',
  title: 'The loop, end to end',
  minutes: 6,
  summary:
    'The whole course in one diagram: a while-loop that calls a model, executes validated tools, manages a compacted context, and exits on end_turn — bounded, observable, and entirely yours.',
  code: [{ file: 'agent.ts', lang: 'ts', source: AGENT_TS }],
  sources: [
    { title: 'Anthropic — Building effective agents', url: 'https://www.anthropic.com/research/building-effective-agents' },
    { title: 'Claude Platform Docs — How tool use works', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'lr-1',
      beat: 'recap',
      label: 'The full mechanism, assembled',
      description:
        'Everything from this course in one picture: the loop, the contract, the memory, the guards. Every box is code you wrote — the model is the only part you rent.',
      metrics: { turn: 12, toolCalls: 8, context: '6.4k tok', cost: '$0.05' },
      scene: withStates(
        scene(ru, rag, rmo, rtl, rmem, reUA, reAM, reMA, reAT, reTA, reAC, reLoop),
        { rag: 'accent', rmo: 'accent', rtl: 'accent', rmem: 'accent', 'e-loop': 'accent' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [20, 23, 33, 37] },
    },
    {
      id: 'lr-2',
      beat: 'recap',
      label: 'Who owns what',
      description:
        'The model owns decisions inside one call. Your loop owns everything across calls: execution, memory, budgets, retries. Keep that boundary honest and debugging stays possible.',
      metrics: { turn: 12, toolCalls: 8, context: '6.4k tok', cost: '$0.05' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          rtl,
          rmem,
          reUA,
          reAM,
          reMA,
          reAT,
          reTA,
          reAC,
          reLoop,
          zone('z-you', 95, 20, 320, 355, 'YOUR CODE — runs the loop'),
        ),
        { rag: 'accent', 'e-loop': 'accent', rmo: 'dim', rtl: 'dim', rmem: 'dim' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [23, 39] },
    },
    {
      id: 'lr-3',
      beat: 'recap',
      label: 'The five habits',
      description:
        'Schema every tool; surface every error; budget every loop; compact before the window bites; cache the stable prefix. Five lines of discipline for the whole architecture.',
      metrics: { turn: 12, toolCalls: 8, context: '6.4k tok', cost: '$0.05' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          rtl,
          rmem,
          reUA,
          reAM,
          reMA,
          reAT,
          reTA,
          reAC,
          reLoop,
          note('n1', 100, 300, 'Validate · surface errors · budget · compact · cache.', {
            w: 235,
            state: 'accent',
            title: 'The five habits',
          }),
        ),
        { rag: 'accent', rtl: 'success', rmem: 'success' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [5, 23, 33] },
    },
    {
      id: 'lr-4',
      beat: 'recap',
      label: 'Where to go next',
      description:
        'Push the same loop further: more tools, specialist handoffs, retrieval-backed context — or take the systems track and watch a database find one row.',
      metrics: { turn: 12, toolCalls: 8, context: '6.4k tok', cost: '$0.05' },
      scene: withStates(
        scene(
          ru,
          rag,
          rmo,
          rtl,
          rmem,
          reUA,
          reAM,
          reMA,
          reAT,
          reTA,
          reAC,
          reLoop,
          note('n2', 95, 295, 'AI track: RAG, model internals.', { w: 205, title: 'Deeper' }),
          note('n3', 450, 300, 'Systems track: the B-tree awaits.', { w: 205, title: 'Wider' }),
        ),
        { rag: 'success', rmo: 'success', rtl: 'success', rmem: 'success', 'e-loop': 'success' },
      ),
      codeRef: { file: 'agent.ts', highlightLines: [1] },
    },
  ],
};

export const ch5: Chapter = {
  id: 'ch-limits',
  title: 'Where It Breaks',
  blurb: 'Push the loop until it fails — then teach it to recover.',
  lessons: [doomLesson, hallucinateLesson, costLesson, recapLesson],
};
