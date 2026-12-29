/**
 * Chapter 1 — The Model Alone.
 * What a raw model call does, why context is everything, and the one thing
 * a model cannot do: act.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { Chapter, Lesson } from '../../types';

const RAW_CALL = `// raw-call.ts — one model call, no tools
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

const res = await client.messages.create({
  model: "claude-sonnet-4-5",
  max_tokens: 256,
  messages: [
    { role: "user", content: "What's the weather in Tokyo right now?" },
  ],
});

console.log(res.content[0].text);
// → "I can't check live weather, but..."
`;

const CONTEXT_TS = `// context.ts — the messages array IS the model's world
type Message = { role: "user" | "assistant"; content: string };

const messages: Message[] = [];

function turn(userText: string, modelText: string) {
  messages.push({ role: "user", content: userText });
  messages.push({ role: "assistant", content: modelText });
  // nothing is remembered anywhere else — the next
  // call sees only what is inside this array
}

turn("What's the weather in Tokyo?", "I can't check live weather.");
const res = await client.messages.create({ messages }); // send ALL of it
// input tokens billed = every token in messages, every call
`;

/* ── l-tokens ──────────────────────────────────────────────────────────── */

const tUser = node('user', 'user', 30, 175, 'You');
const tModel = node('cloud', 'model', 390, 80, 'Claude', { sublabel: 'the model' });
const tAnswer = node('doc', 'answer', 610, 55, 'answer', { sublabel: 'text out' });
const tEum = edge('e-um', 'user', 'model', { label: 'request' });
const tEmo = edge('e-mo', 'model', 'answer', { label: 'stream' });

const tokLesson: Lesson = {
  id: 'l-tokens',
  title: 'One token at a time',
  minutes: 6,
  summary:
    'A model call looks like magic but is a loop of tiny predictions: every next token is chosen from the whole context, then appended to it. Watch the loop inside the box.',
  code: [{ file: 'raw-call.ts', lang: 'ts', source: RAW_CALL }],
  sources: [
    { title: 'Claude Platform Docs — API overview (messages, tokens, billing)', url: 'https://platform.claude.com/docs/en/api/overview' },
    { title: 'Claude Platform Docs — Context windows', url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows' },
  ],
  steps: [
    {
      id: 'lt-1',
      beat: 'problem',
      label: 'One call, one answer',
      description:
        'You send one request and the model returns text. It has no idea how to check the weather — it only knows how to continue text.',
      metrics: { turn: 1, toolCalls: 0, context: '14 tok', cost: '$0.0002' },
      scene: withStates(scene(tUser, tModel, tAnswer, tEum, tEmo, token('t-q', 'prompt', { on: 'e-um', t: 0.5 })), {
        user: 'active',
        'e-um': 'active',
      }),
      codeRef: { file: 'raw-call.ts', highlightLines: [5, 6, 7, 8, 9, 10, 11] },
    },
    {
      id: 'lt-2',
      beat: 'technique',
      label: 'Next token, over and over',
      description:
        'Inside the call, the model repeatedly predicts the single next token from everything so far — then appends it and predicts again.',
      metrics: { turn: 1, toolCalls: 0, context: '21 tok', cost: '$0.0003' },
      scene: withStates(
        scene(
          tUser,
          tModel,
          tAnswer,
          tEum,
          tEmo,
          token('t-g1', 'I', { x: 452, y: 62 }, { state: 'accent' }),
          note('n1', 470, 250, 'predict next token → append it → repeat until a stop token.', {
            w: 220,
            state: 'accent',
            title: 'The inner loop',
          }),
        ),
        { model: 'active' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [5, 11, 12] },
    },
    {
      id: 'lt-3',
      beat: 'technique',
      label: 'Each token lands in the context',
      description:
        'Every generated token joins the context immediately, so token #12 is predicted from the 11 before it — the answer builds itself.',
      metrics: { turn: 1, toolCalls: 0, context: '34 tok', cost: '$0.0005' },
      scene: withStates(
        scene(
          tUser,
          tModel,
          tAnswer,
          tEum,
          tEmo,
          token('t-g1', 'I', { x: 452, y: 62 }, { state: 'success' }),
          token('t-g2', "can't", { x: 486, y: 62 }, { state: 'accent' }),
          token('t-g3', 'check', { x: 530, y: 62 }, { state: 'accent' }),
          note('n1', 470, 250, 'token #12 is predicted from tokens #1–#11. The answer builds itself.', {
            w: 230,
            state: 'accent',
            title: 'Conditioning',
          }),
        ),
        { model: 'active', answer: 'accent' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [13] },
    },
    {
      id: 'lt-4',
      beat: 'insight',
      label: 'Prediction all the way down',
      description:
        'Strip the API wrappers away and the model is a function: context in, next token out. Everything else is plumbing around that loop.',
      metrics: { turn: 1, toolCalls: 0, context: '34 tok', cost: '$0.0005' },
      scene: withStates(
        scene(
          tUser,
          tModel,
          tAnswer,
          tEum,
          tEmo,
          token('t-g1', 'I', { x: 452, y: 62 }, { state: 'success' }),
          token('t-g2', "can't", { x: 486, y: 62 }, { state: 'success' }),
          token('t-g3', 'check', { x: 530, y: 62 }, { state: 'success' }),
          note('n2', 150, 270, 'f(context) → next token. That is the entire model.', {
            w: 200,
            state: 'accent',
            title: 'The mental model',
          }),
        ),
        { user: 'dim', answer: 'success', model: 'accent', 'e-um': 'dim', 'e-mo': 'dim' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [13, 14] },
    },
    {
      id: 'lt-5',
      beat: 'case',
      label: 'Ask for live data and it invents',
      description:
        'Ask for tomorrow’s weather and it still answers — fluently, confidently, and made up. Prediction cannot check facts it cannot see.',
      metrics: { turn: 2, toolCalls: 0, context: '96 tok', cost: '$0.0009' },
      scene: withStates(
        scene(
          tUser,
          tModel,
          tAnswer,
          tEum,
          tEmo,
          token('t-q2', 'prompt', { on: 'e-um', t: 0.55 }),
          token('t-fake', 'text', { on: 'e-mo', t: 0.5 }, { state: 'error' }),
          note('n3', 130, 280, 'No live data reached the context. A fluent guess filled the gap.', {
            w: 220,
            state: 'error',
            title: 'Failure mode',
          }),
        ),
        { user: 'active', 'e-um': 'active', 'e-mo': 'error', model: 'error' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [9, 13, 14] },
    },
    {
      id: 'lt-6',
      beat: 'recap',
      label: 'Take three things with you',
      description:
        'The model is a text function; context is its whole world; and nothing it produces executes itself. Everything about agents follows from closing those gaps.',
      metrics: { turn: 2, toolCalls: 0, context: '96 tok', cost: '$0.0009' },
      scene: withStates(
        scene(
          tUser,
          tModel,
          tAnswer,
          tEum,
          tEmo,
          note('r1', 90, 250, 'A model is f(context) → next token.', { w: 200, title: '1 · Function' }),
          note('r2', 300, 265, 'Context is the only state it can see.', { w: 200, title: '2 · Workbench' }),
          note('r3', 510, 250, 'Nothing it says runs itself.', { w: 190, title: '3 · No hands' }),
        ),
        { model: 'accent' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [1] },
    },
  ],
};

/* ── l-context ─────────────────────────────────────────────────────────── */

const cUser = node('user', 'user', 30, 185, 'You');
const cList = node('list', 'messages', 170, 140, 'messages[]', { sublabel: 'your array', h: 104 });
const cModel = node('cloud', 'model', 430, 75, 'Claude', { sublabel: 'the model' });
const cElm = edge('e-lm', 'messages', 'model', { label: 'send all of it', curve: -0.15 });
const cEml = edge('e-ml', 'model', 'messages', { label: 'append reply', curve: -0.15 });

const ctxLesson: Lesson = {
  id: 'l-context',
  title: 'The context window is the workbench',
  minutes: 6,
  summary:
    'The API is stateless: the messages array you send is the model’s entire memory. Growing it costs tokens on every single call.',
  code: [{ file: 'context.ts', lang: 'ts', source: CONTEXT_TS }],
  sources: [
    { title: 'Claude Platform Docs — Context windows', url: 'https://platform.claude.com/docs/en/build-with-claude/context-windows' },
  ],
  steps: [
    {
      id: 'lc-1',
      beat: 'problem',
      label: 'Where does memory live?',
      description:
        'The API keeps no state between calls. If you don’t send the history, the model has none — the workbench starts empty every time.',
      metrics: { turn: 1, toolCalls: 0, context: '0 tok', cost: '$0' },
      scene: withStates(scene(cUser, cList, cModel, cElm, cEml), { messages: 'accent' }),
      codeRef: { file: 'context.ts', highlightLines: [4, 5] },
    },
    {
      id: 'lc-2',
      beat: 'technique',
      label: 'Your message lands in the array',
      description:
        'You append the user turn, then send the array. Whatever is in the array at call time is the model’s entire world.',
      metrics: { turn: 1, toolCalls: 0, context: '14 tok', cost: '$0.0002' },
      scene: withStates(
        scene(
          cUser,
          cList,
          cModel,
          cElm,
          cEml,
          token('t-msg', 'user msg', { at: 'messages' }),
          token('t-go', 'prompt', { on: 'e-lm', t: 0.5 }),
        ),
        { 'e-lm': 'active', messages: 'accent' },
      ),
      codeRef: { file: 'context.ts', highlightLines: [7, 14] },
    },
    {
      id: 'lc-3',
      beat: 'technique',
      label: 'The reply joins too',
      description:
        'The model’s reply is appended back into the same array. Next call, both turns go up together.',
      metrics: { turn: 1, toolCalls: 0, context: '48 tok', cost: '$0.0007' },
      scene: withStates(
        scene(
          cUser,
          badge(cList, 'messages', '2'),
          cModel,
          cElm,
          cEml,
          token('t-msg', 'user msg', { at: 'messages' }, { state: 'success' }),
          token('t-rep', 'reply', { at: 'messages' }),
          token('t-go2', 'prompt', { on: 'e-ml', t: 0.5 }),
        ),
        { 'e-ml': 'active' },
      ),
      codeRef: { file: 'context.ts', highlightLines: [8, 9, 10, 11] },
    },
    {
      id: 'lc-4',
      beat: 'insight',
      label: 'Context = the single source of truth',
      description:
        'There is no hidden memory to sync with. The array in your code is the model’s memory — which means you can inspect, edit, and shrink it.',
      metrics: { turn: 2, toolCalls: 0, context: '62 tok', cost: '$0.001' },
      scene: withStates(
        scene(
          cUser,
          badge(cList, 'messages', '4'),
          cModel,
          cElm,
          cEml,
          zone('z-ctx', 130, 110, 230, 170, 'THE MODEL’S ENTIRE MEMORY'),
          note('n1', 460, 250, 'If it isn’t in the array, the model doesn’t know it. If it is, it can’t unknow it.', {
            w: 230,
            state: 'accent',
            title: 'Why this matters',
          }),
        ),
        { messages: 'accent', model: 'dim' },
      ),
      codeRef: { file: 'context.ts', highlightLines: [4, 7, 8] },
    },
    {
      id: 'lc-5',
      beat: 'case',
      label: 'Long chats get expensive',
      description:
        'A hundred turns in, you are re-sending everything on every call. Input tokens — and the bill — grow with the history, not with the new message.',
      metrics: { turn: 38, toolCalls: 0, context: '18.7k tok', cost: '$0.28' },
      scene: withStates(
        scene(
          cUser,
          badge(cList, 'messages', '76'),
          cModel,
          cElm,
          cEml,
          note('n2', 430, 240, 'Every call re-bills the full array: history length × price per token.', {
            w: 240,
            state: 'error',
            title: 'The bill',
          }),
        ),
        { messages: 'error', 'e-lm': 'error' },
      ),
      codeRef: { file: 'context.ts', highlightLines: [14, 15] },
    },
    {
      id: 'lc-6',
      beat: 'recap',
      label: 'Take three things with you',
      description:
        'Context is the only memory; it is billed wholesale on every call; and because it is just data, you can manage it — which is exactly what the agent loop will exploit.',
      metrics: { turn: 38, toolCalls: 0, context: '18.7k tok', cost: '$0.28' },
      scene: withStates(
        scene(
          cUser,
          cList,
          cModel,
          cElm,
          cEml,
          note('r1', 90, 260, 'No hidden memory — the array is it.', { w: 200, title: '1 · Stateless' }),
          note('r2', 300, 275, 'Every call re-sends and re-bills all of it.', { w: 200, title: '2 · Cost grows' }),
          note('r3', 510, 260, 'It’s data: you can compact, trim, inject.', { w: 200, title: '3 · Manageable' }),
        ),
        { messages: 'accent' },
      ),
      codeRef: { file: 'context.ts', highlightLines: [1, 2] },
    },
  ],
};

/* ── l-action ──────────────────────────────────────────────────────────── */

const aUser = node('user', 'user', 30, 185, 'You');
const aApp = node('rect', 'app', 165, 190, 'your app', { sublabel: 'agent.ts, someday' });
const aModel = node('cloud', 'model', 400, 70, 'Claude', { sublabel: 'the model' });
const aEuapp = edge('e-uapp', 'user', 'app', { label: 'message' });
const aEappm = edge('e-appm', 'app', 'model', { label: 'messages' });
const aEmapp = edge('e-mapp', 'model', 'app', { label: 'response' });

const actionLesson: Lesson = {
  id: 'l-action',
  title: "A model can't press Enter",
  minutes: 5,
  summary:
    'The model can write “I would call get_weather” as convincingly as you like — as long as it is text, nothing happens. The gap between saying and doing is where agents are born.',
  code: [{ file: 'raw-call.ts', lang: 'ts', source: RAW_CALL }],
  sources: [
    { title: 'Claude Platform Docs — How tool use works (the agentic loop)', url: 'https://platform.claude.com/docs/en/agents-and-tools/tool-use/how-tool-use-works' },
  ],
  steps: [
    {
      id: 'la-1',
      beat: 'problem',
      label: 'The model offers to call a tool',
      description:
        'Ask nicely and the model will write out the tool call it wishes it could make — as prose, with perfect confidence.',
      metrics: { turn: 1, toolCalls: 0, context: '88 tok', cost: '$0.0009' },
      scene: withStates(
        scene(aUser, aApp, aModel, aEuapp, aEappm, aEmapp, token('t-text', '“I would call get_weather…”', { on: 'e-mapp', t: 0.5 })),
        { user: 'active', 'e-uapp': 'active', 'e-appm': 'active', 'e-mapp': 'active' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [13, 14] },
    },
    {
      id: 'la-2',
      beat: 'problem',
      label: '…and nothing runs it',
      description:
        'The string arrives in your app and stops there. A convincing intention is still just a string — no Enter key was pressed.',
      metrics: { turn: 1, toolCalls: 0, context: '104 tok', cost: '$0.0011' },
      scene: withStates(
        scene(
          aUser,
          aApp,
          aModel,
          aEuapp,
          aEappm,
          aEmapp,
          token('t-text', 'would-call', { at: 'app', state: 'error' }),
          note('n1', 430, 265, 'Parsing prose to fake execution breaks the moment wording drifts.', {
            w: 230,
            state: 'error',
            title: 'Why not regex it?',
          }),
        ),
        { app: 'error' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [13] },
    },
    {
      id: 'la-3',
      beat: 'insight',
      label: 'Text ≠ action — by design',
      description:
        'The model lives inside a sandbox: it can only emit text. Every capability it appears to have is actually running in your code, on your machine, with your permissions.',
      metrics: { turn: 1, toolCalls: 0, context: '104 tok', cost: '$0.0011' },
      scene: withStates(
        scene(
          aUser,
          aApp,
          aModel,
          aEuapp,
          aEappm,
          aEmapp,
          token('t-text', 'would-call', { at: 'app', state: 'dim' }),
          zone('z-model', 340, 30, 200, 145, 'THE MODEL — text only'),
          zone('z-app', 110, 150, 240, 125, 'YOUR APP — runs code'),
          note('n2', 470, 265, 'Execution stays in your app. That is the security boundary.', {
            w: 220,
            state: 'accent',
            title: 'The boundary',
          }),
        ),
        { model: 'dim', app: 'accent' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [5, 13] },
    },
    {
      id: 'la-4',
      beat: 'technique',
      label: 'The API has a slot for requests',
      description:
        'Instead of parsing prose, you declare tools and the API returns a structured tool_use block — machine-readable, addressed, with arguments. That structure is what agents are built on.',
      metrics: { turn: 1, toolCalls: 0, context: '104 tok', cost: '$0.0011' },
      scene: withStates(
        scene(
          aUser,
          aApp,
          aModel,
          aEuapp,
          aEappm,
          aEmapp,
          zone('z-model', 340, 30, 200, 145, 'THE MODEL — text only'),
          zone('z-app', 110, 150, 240, 125, 'YOUR APP — runs code'),
          token('t-tool', 'tool_use', { at: 'model', state: 'accent' }),
          note('n3', 470, 265, 'Structured block: tool name + arguments + id. Parseable by design.', {
            w: 220,
            state: 'accent',
            title: 'tool_use',
          }),
        ),
        { model: 'accent', app: 'accent' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [1, 2] },
    },
    {
      id: 'la-5',
      beat: 'recap',
      label: 'The hinge to the next chapter',
      description:
        'Text out is not action; execution is yours; and the tool_use block is the contract that connects them. Now build the loop that runs it.',
      metrics: { turn: 1, toolCalls: 0, context: '104 tok', cost: '$0.0011' },
      scene: withStates(
        scene(
          aUser,
          aApp,
          aModel,
          aEuapp,
          aEappm,
          aEmapp,
          note('r1', 90, 265, 'Saying is not doing.', { w: 180, title: '1 · The gap' }),
          note('r2', 285, 280, 'Execution lives in your app.', { w: 190, title: '2 · You run it' }),
          note('r3', 490, 265, 'tool_use is the structured request.', { w: 200, title: '3 · The contract' }),
        ),
        { model: 'accent', app: 'accent' },
      ),
      codeRef: { file: 'raw-call.ts', highlightLines: [1] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-model',
  title: 'The Model Alone',
  blurb: 'What a raw model call does — and the one thing it cannot do.',
  lessons: [tokLesson, ctxLesson, actionLesson],
};
