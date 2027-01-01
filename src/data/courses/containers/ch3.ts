/**
 * Course: From Code to Container (bespoke build, systems track).
 * Chapter 3 - Orchestration: one pod among many machines, placed by filter
 * and score, then kept alive by probes and a controller that diffs desired
 * against observed forever.
 */
import { badge, edge, node, note, scene, token, withStates } from '../../scene-kit';
import type { ElementState, Chapter, Lesson } from '../../types';

const SCHEDULE_PY = `# schedule.py - placement is filter, then score, then bind
NODES = [
    {"name": "node-a", "alloc": 4.0, "used": 3.0},   # 1.0 CPU free
    {"name": "node-b", "alloc": 8.0, "used": 4.0},   # 4.0 CPU free
    {"name": "node-c", "alloc": 4.0, "used": 2.0},   # 2.0 CPU free
]

def fits(node, need):
    return node["alloc"] - node["used"] >= need

def schedule(pod_cpu):
    survivors = [n for n in NODES if fits(n, pod_cpu)]   # filter
    if not survivors:
        return None                 # the pod sits Pending
    # score: most room left after this pod binds wins
    best = max(survivors, key=lambda n: n["alloc"] - n["used"] - pod_cpu)
    best["used"] += pod_cpu         # bind: write the decision down
    return best["name"]
`;

const CONTROLLER_PY = `# controller.py - desired state, diffed in a loop, forever
WANT = 3

def reconcile(pods):
    running = [p for p in pods if p["phase"] == "Running"]
    actions = []
    for _ in range(WANT - len(running)):
        actions.append("create pod")            # back to Pending
    for p in pods:
        if p["phase"] == "Failed":
            actions.append(f"delete {p['name']} and replace it")
    return actions

def endpoints(pods):
    # only Running AND ready pods receive Service traffic
    return [p["name"] for p in pods
            if p["phase"] == "Running" and p.get("ready")]
`;

/* ── s-cn-5: Schedulers ────────────────────────────────────────────────── */

const o5pod = (opts: { sublabel?: string; badge?: string; state?: ElementState } = {}) =>
  node('pill', 'pod', 30, 185, 'pod', { w: 100, h: 56, sublabel: 'requests 2 CPU', ...opts });
const o5sched = (opts: { state?: ElementState } = {}) =>
  node('diamond', 'sched', 185, 170, 'scheduler', { w: 125, h: 100, sublabel: 'filter · score · bind', ...opts });
const o5na = (opts: { badge?: string; state?: ElementState } = {}) =>
  node('circle', 'na', 430, 30, 'node a', { w: 110, h: 85, badge: 'free 1.0', ...opts });
const o5nb = (opts: { badge?: string; state?: ElementState } = {}) =>
  node('circle', 'nb', 430, 180, 'node b', { w: 110, h: 85, badge: 'free 4.0', ...opts });
const o5nc = (opts: { badge?: string; state?: ElementState } = {}) =>
  node('circle', 'nc', 430, 330, 'node c', { w: 110, h: 85, badge: 'free 2.0', ...opts });
const o5ePA = edge('e-pa', 'sched', 'na', { label: 'filter', dashed: true });
const o5ePB = edge('e-pb', 'sched', 'nb', { label: 'filter', dashed: true });
const o5ePC = edge('e-pc', 'sched', 'nc', { label: 'filter', dashed: true });

const schedLesson: Lesson = {
  id: 's-cn-5',
  title: 'Schedulers',
  minutes: 6,
  summary:
    'Placement is filter then score then bind: pods\' declared requests reserve capacity, predicates drop nodes that cannot fit, scoring picks the best survivor.',
  code: [{ file: 'schedule.py', lang: 'python', source: SCHEDULE_PY }],
  sources: [
    { title: 'Kubernetes: Pod lifecycle', url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/' },
    { title: 'Kubernetes blog: in-place pod resize GA', url: 'https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Fit', cost: 'Pending' },
  steps: [
    {
      id: 'cn5-1',
      beat: 'problem',
      label: 'Twelve machines, fifty pods',
      description:
        'The cluster grows daily. Hand-placing every pod stopped working months ago: placement is now a scheduling problem with constraints.',
      metrics: { context: 'fit', cost: 'pending: 0' },
      scene: withStates(
        scene(
          o5pod(), o5sched({ state: 'accent' }), o5na(), o5nb(), o5nc(), o5ePA, o5ePB, o5ePC,
          note('n1', 30, 60, 'Hand-placing every pod stopped scaling months ago.', { w: 220, title: 'The problem' }),
        ),
        {},
      ),
      codeRef: { file: 'schedule.py', highlightLines: [2, 6] },
    },
    {
      id: 'cn5-2',
      beat: 'technique',
      label: 'Pods ask, nodes answer',
      description:
        'Each pod declares resource requests. The scheduler plans against those requests - not against live usage - so promises stay enforceable.',
      metrics: { context: 'requests', cost: 'pending: 0' },
      scene: withStates(
        scene(
          o5pod({ state: 'accent' }), o5sched(), o5na(), o5nb(), o5nc(), o5ePA, o5ePB, o5ePC,
          note('n2', 30, 60, 'The scheduler plans against declared requests, never live usage.', { w: 220, title: 'Requests' }),
        ),
        {},
      ),
      codeRef: { file: 'schedule.py', highlightLines: [8, 9] },
    },
    {
      id: 'cn5-3',
      beat: 'technique',
      label: 'Filter: who cannot fit',
      description:
        'Predicates drop node a immediately: it has 1.0 CPU free and the pod asks for 2. Filtering is cheap and absolute.',
      metrics: { context: 'filter', cost: 'pending: 0' },
      scene: withStates(
        scene(
          o5pod(), o5sched({ state: 'active' }), o5na({ state: 'error' }), o5nb({ state: 'accent' }), o5nc({ state: 'accent' }), o5ePA, o5ePB, o5ePC,
          note('n3', 30, 60, 'Predicates drop node a at once: 1.0 CPU free cannot hold a 2 CPU request.', { w: 230, title: 'Filter' }),
        ),
        { 'e-pa': 'error' },
      ),
      codeRef: { file: 'schedule.py', highlightLines: [12, 14] },
    },
    {
      id: 'cn5-4',
      beat: 'technique',
      label: 'Score: rank the survivors',
      description:
        'Scoring ranks b and c: free room after the bind, spread across zones, image locality. Node b wins with 4.0 free.',
      metrics: { context: 'score', cost: 'pending: 0' },
      scene: badge(
        withStates(
          scene(
            o5pod(), o5sched({ state: 'active' }), o5na({ state: 'dim' }), o5nb({ state: 'accent' }), o5nc({ state: 'dim' }), o5ePA, o5ePB, o5ePC,
            note('n4', 30, 60, 'Scoring ranks b and c by room left, spread, and image locality.', { w: 220, title: 'Score' }),
          ),
          {},
        ),
        'nb', 'score 4.0',
      ),
      codeRef: { file: 'schedule.py', highlightLines: [15, 16] },
    },
    {
      id: 'cn5-5',
      beat: 'technique',
      label: 'Bind: write it down',
      description:
        'The scheduler records the binding - pod to node b - and stops there. Starting containers is kubelet\'s job on the node itself.',
      metrics: { context: 'bind', cost: 'pending: 0' },
      scene: badge(
        withStates(
          scene(
            o5pod(), o5sched({ state: 'active' }), o5na({ state: 'dim' }), o5nb({ state: 'active' }), o5nc({ state: 'dim' }), o5ePA, o5ePB, o5ePC,
            token('t-b', 'bind', { on: 'e-pb', t: 0.7 }, { state: 'accent' }),
            note('n5', 30, 60, 'The scheduler records the binding; kubelet on the node does the starting.', { w: 230, title: 'Bind' }),
          ),
          { 'e-pb': 'active' },
        ),
        'nb', 'pod bound',
      ),
      codeRef: { file: 'schedule.py', highlightLines: [17, 18] },
    },
    {
      id: 'cn5-6',
      beat: 'insight',
      label: 'Requests are reservations',
      description:
        'After the bind, node b\'s free capacity drops by the request: the accounting is bookkeeping, enforced later by cgroups on the node.',
      metrics: { context: 'requests', cost: 'pending: 0' },
      scene: badge(
        withStates(
          scene(
            o5pod({ state: 'success' }), o5sched({ state: 'success' }), o5na({ state: 'dim' }), o5nb({ state: 'success' }), o5nc({ state: 'dim' }), o5ePA, o5ePB, o5ePC,
            note('n6', 30, 60, 'Capacity accounting books the request now; cgroups enforce it later.', { w: 225, state: 'accent', title: 'Reservation' }),
          ),
          {},
        ),
        'nb', 'free 2.0',
      ),
      codeRef: { file: 'schedule.py', highlightLines: [17] },
    },
    {
      id: 'cn5-7',
      beat: 'case',
      label: 'Pending forever',
      description:
        'A pod requesting 9 CPU on 8-CPU nodes fits nowhere: it sits Pending, rescheduled every few seconds, until someone edits the request or adds a node.',
      metrics: { context: 'filter', cost: 'pending: forever' },
      scene: withStates(
        scene(
          o5pod({ state: 'error', badge: 'Pending' }), o5sched(), o5na({ state: 'dim' }), o5nb({ state: 'dim' }), o5nc({ state: 'dim' }), o5ePA, o5ePB, o5ePC,
          note('n7', 30, 60, 'A 9 CPU request on 8 CPU nodes fits nowhere: Pending until someone edits.', { w: 230, state: 'error', title: 'Stuck' }),
        ),
        {},
      ),
      codeRef: { file: 'schedule.py', highlightLines: [13, 14] },
    },
    {
      id: 'cn5-8',
      beat: 'case',
      label: 'Pressure and eviction',
      description:
        'When a node runs short of memory, the kubelet evicts by quality of service: best-effort pods go first, guaranteed pods last. Requests bought that order.',
      metrics: { context: 'QoS', cost: 'evictions: 1' },
      scene: withStates(
        scene(
          o5pod(), o5sched({ state: 'dim' }), o5na(), o5nb(), o5nc({ state: 'error', badge: 'evicted' }), o5ePA, o5ePB, o5ePC,
          note('n8', 30, 60, 'Node pressure evicts by quality of service: best-effort first.', { w: 215, state: 'error', title: 'Eviction' }),
        ),
        {},
      ),
      codeRef: { file: 'schedule.py', highlightLines: [2, 5] },
    },
    {
      id: 'cn5-9',
      beat: 'technique',
      label: 'Resize in place',
      description:
        'Since Kubernetes 1.35, pod resources can resize in place: the cgroup ceiling moves without a restart, and the scheduler sees the new request live.',
      metrics: { context: 'resize', cost: 'pending: 0' },
      scene: badge(
        withStates(
          scene(
            o5pod({ state: 'accent', sublabel: 'resized 3 CPU' }), o5sched(), o5na(), o5nb({ state: 'accent' }), o5nc(), o5ePA, o5ePB, o5ePC,
            note('n9', 30, 60, 'Kubernetes 1.35 resizes requests and limits live: the cgroup moves, no restart.', { w: 235, title: 'In-place' }),
          ),
          {},
        ),
        'nb', 'free 1.0',
      ),
      codeRef: { file: 'schedule.py', highlightLines: [17, 18] },
    },
    {
      id: 'cn5-10',
      beat: 'case',
      label: 'The scheduler decides once',
      description:
        'Filtering and scoring happen at placement only. A node that dies afterwards is not the scheduler\'s problem: controllers and kubelets own the running state.',
      metrics: { context: 'bind', cost: 'pending: 0' },
      scene: withStates(
        scene(
          o5pod(), o5sched({ state: 'dim' }), o5na({ state: 'error' }), o5nb(), o5nc(), o5ePA, o5ePB, o5ePC,
          note('n10', 30, 60, 'A node dying after the bind is controllers\' work, not the scheduler\'s.', { w: 230, title: 'Handoff' }),
        ),
        {},
      ),
      codeRef: { file: 'schedule.py', highlightLines: [12, 18] },
    },
    {
      id: 'cn5-11',
      beat: 'recap',
      label: 'Filter, score, bind',
      description:
        'Requests make capacity a promise, filtering makes it cheap, scoring makes it smart, and the bind makes it real. Everything after that is another machine\'s job.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          o5pod({ state: 'success' }), o5sched({ state: 'success' }), o5na({ state: 'success' }), o5nb({ state: 'success' }), o5nc({ state: 'success' }), o5ePA, o5ePB, o5ePC,
          note('r1', 30, 40, '1 · Requests make capacity a promise', { w: 235, title: 'Recall' }),
          note('r2', 30, 85, '2 · The bind makes it real', { w: 210, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'schedule.py', highlightLines: [12, 17] },
    },
  ],
};

/* ── s-cn-6: The pod lifecycle ─────────────────────────────────────────── */

const o6ctl = (opts: { badge?: string; state?: ElementState } = {}) =>
  node('rect', 'ctl', 40, 175, 'controller', { w: 140, h: 70, sublabel: 'wants 3 replicas', ...opts });
const o6pend = (opts: { state?: ElementState } = {}) =>
  node('pill', 'pend', 280, 40, 'Pending', { w: 120, h: 46, ...opts });
const o6run = (opts: { badge?: string; state?: ElementState } = {}) =>
  node('pill', 'run', 280, 165, 'Running', { w: 120, h: 46, ...opts });
const o6ok = (opts: { state?: ElementState } = {}) =>
  node('pill', 'ok', 470, 290, 'Succeeded', { w: 130, h: 46, ...opts });
const o6fail = (opts: { state?: ElementState } = {}) =>
  node('pill', 'fail', 280, 290, 'Failed', { w: 120, h: 46, ...opts });
const o6probe = node('pill', 'probe', 500, 165, 'readiness', { w: 130, h: 46 });
const o6eCP = edge('e-cp', 'ctl', 'pend', { label: 'create' });
const o6ePR = edge('e-pr', 'pend', 'run', { label: 'start' });
const o6eRO = edge('e-ro', 'run', 'ok', { label: 'exit 0' });
const o6eRF = edge('e-rf', 'run', 'fail', { label: 'crash' });
const o6eRP = edge('e-rp', 'run', 'probe', { label: 'probe', dashed: true });

const lifecycleLesson: Lesson = {
  id: 's-cn-6',
  title: 'The pod lifecycle',
  minutes: 6,
  summary:
    'A pod moves Pending to Running to a terminal phase while probes gate traffic and controllers keep replacing whatever fails until observed matches desired.',
  code: [{ file: 'controller.py', lang: 'python', source: CONTROLLER_PY }],
  sources: [
    { title: 'Kubernetes: Pod lifecycle', url: 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/' },
    { title: 'Kubernetes blog: in-place pod resize GA', url: 'https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Phase', cost: 'Restarts' },
  steps: [
    {
      id: 'cn6-1',
      beat: 'problem',
      label: 'Three replicas, one dies',
      description:
        'At 3am one pod crashes. Nobody is awake, yet the deployment still serves three healthy endpoints shortly after. Something noticed and acted.',
      metrics: { context: 'phase', cost: 'restarts: 1' },
      scene: withStates(
        scene(
          o6ctl({ state: 'accent' }), o6pend({ state: 'dim' }), o6run({ state: 'error' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6ePR, o6eRO, o6eRF,
          note('n1', 480, 60, 'Nobody is awake, yet the deployment still serves three endpoints soon.', { w: 240, title: 'Who fixes it?' }),
        ),
        { 'e-rf': 'error' },
      ),
      codeRef: { file: 'controller.py', highlightLines: [4, 8] },
    },
    {
      id: 'cn6-2',
      beat: 'technique',
      label: 'Phases, not feelings',
      description:
        'Every pod reports one phase: Pending, Running, Succeeded, or Failed. The controller reads phases, never logs.',
      metrics: { context: 'phase', cost: 'restarts: 1' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'accent' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6ePR, o6eRO, o6eRF,
          note('n2', 480, 60, 'Every pod reports exactly one phase; controllers read phases, never logs.', { w: 240, title: 'Phases' }),
        ),
        {},
      ),
      codeRef: { file: 'controller.py', highlightLines: [5, 10] },
    },
    {
      id: 'cn6-3',
      beat: 'technique',
      label: 'Pending: admitted, not started',
      description:
        'Pending means the pod is scheduled but its containers are not ready: images still pulling, volumes still attaching.',
      metrics: { context: 'Pending', cost: 'restarts: 1' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'accent' }), o6run({ state: 'dim' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6eCP, o6ePR, o6eRO, o6eRF,
          token('t-pull', 'pull', { at: 'pend' }, { state: 'accent' }),
          note('n3', 480, 60, 'Scheduled but not ready: images pulling, volumes attaching.', { w: 220, title: 'Pending' }),
        ),
        { 'e-cp': 'active' },
      ),
      codeRef: { file: 'controller.py', highlightLines: [7, 8] },
    },
    {
      id: 'cn6-4',
      beat: 'technique',
      label: 'Running: at least one lives',
      description:
        'Running means at least one container is working - not all, and not necessarily healthy. The kubelet keeps checking from here on.',
      metrics: { context: 'Running', cost: 'restarts: 1' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'accent' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6ePR, o6eRO, o6eRF,
          token('t-start', 'start', { on: 'e-pr', t: 0.7 }, { state: 'accent' }),
          note('n4', 480, 60, 'At least one container is working - not all, not necessarily healthy.', { w: 230, title: 'Running' }),
        ),
        { 'e-pr': 'active' },
      ),
      codeRef: { file: 'controller.py', highlightLines: [5] },
    },
    {
      id: 'cn6-5',
      beat: 'technique',
      label: 'Probes gate the traffic',
      description:
        'The readiness probe decides whether the pod joins Service endpoints; the liveness probe restarts it when it wedges. Two probes, two different jobs.',
      metrics: { context: 'probes', cost: 'restarts: 1' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'active' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6probe, o6ePR, o6eRO, o6eRF, o6eRP,
          note('n5', 480, 240, 'Readiness joins or removes the pod from Service endpoints; liveness restarts.', { w: 240, title: 'Probes' }),
        ),
        { probe: 'accent', 'e-rp': 'active' },
      ),
      codeRef: { file: 'controller.py', highlightLines: [14, 16] },
    },
    {
      id: 'cn6-6',
      beat: 'case',
      label: 'The crash loop',
      description:
        'The container exits and restarts inside the same pod - the phase stays Running while restarts climb. Backoff stretches: 10s, 20s, 40s.',
      metrics: { context: 'Running', cost: 'restarts: 4' },
      scene: badge(
        withStates(
          scene(
            o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'error' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6probe, o6ePR, o6eRO, o6eRF, o6eRP,
            note('n6', 480, 240, 'The container exits and restarts inside the same pod; backoff stretches.', { w: 230, state: 'error', title: 'Crash loop' }),
          ),
          { 'e-rf': 'active' },
        ),
        'run', 'restarts: 4',
      ),
      codeRef: { file: 'controller.py', highlightLines: [5] },
    },
    {
      id: 'cn6-7',
      beat: 'technique',
      label: 'Terminal phases',
      description:
        'Succeeded and Failed are final: a job that exits 0 or a pod that dies permanently. Nothing reruns them automatically - that is the controller\'s decision.',
      metrics: { context: 'terminal', cost: 'restarts: 4' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'dim' }), o6ok({ state: 'accent' }), o6fail({ state: 'accent' }), o6ePR, o6eRO, o6eRF,
          note('n7', 480, 240, 'Succeeded and Failed are final: jobs end there, nothing reruns them.', { w: 230, title: 'Terminal' }),
        ),
        {},
      ),
      codeRef: { file: 'controller.py', highlightLines: [10, 11] },
    },
    {
      id: 'cn6-8',
      beat: 'technique',
      label: 'The controller diffs',
      description:
        'The controller wants 3 Running, observes 2, and creates one more Pod: back to Pending. The Failed one is deleted first.',
      metrics: { context: 'want 3', cost: 'replaced: 1' },
      scene: withStates(
        scene(
          o6ctl({ badge: 'want 3 · have 2', state: 'accent' }), o6pend({ state: 'accent' }), o6run({ state: 'dim' }), o6ok({ state: 'dim' }), o6fail({ state: 'error' }), o6eCP, o6ePR, o6eRO, o6eRF,
          token('t-new', 'create', { on: 'e-cp', t: 0.5 }, { state: 'accent' }),
          note('n8', 480, 240, 'Wants 3 Running, sees 2: delete the Failed, create a fresh Pending.', { w: 240, title: 'Reconcile' }),
        ),
        { 'e-cp': 'active' },
      ),
      codeRef: { file: 'controller.py', highlightLines: [6, 11] },
    },
    {
      id: 'cn6-9',
      beat: 'insight',
      label: 'Desired state, not commands',
      description:
        'Nobody ordered a replacement pod. The controller compared wanted against observed and converged - forever, on a loop, without being asked again.',
      metrics: { context: 'reconcile', cost: 'replaced: 1' },
      scene: withStates(
        scene(
          o6ctl({ state: 'accent' }), o6pend({ state: 'success' }), o6run({ state: 'dim' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6eCP, o6ePR, o6eRO, o6eRF,
          note('n9', 480, 240, 'Nobody ordered a replacement: the loop compared, diffed, converged.', { w: 225, state: 'accent', title: 'The loop' }),
        ),
        {},
      ),
      codeRef: { file: 'controller.py', highlightLines: [4, 12] },
    },
    {
      id: 'cn6-10',
      beat: 'case',
      label: 'A graceful death',
      description:
        'On shutdown the pod gets SIGTERM and a grace period: drain connections, run preStop, then SIGKILL. Termination is part of the lifecycle, not an error.',
      metrics: { context: 'phase', cost: 'grace: 30s' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'active' }), o6ok({ state: 'dim' }), o6fail({ state: 'dim' }), o6ePR, o6eRO, o6eRF,
          token('t-term', 'SIGTERM', { at: 'run' }, { state: 'active' }),
          note('n10', 480, 240, 'SIGTERM, preStop, grace period, then SIGKILL: shutdown is part of the design.', { w: 245, title: 'Graceful' }),
        ),
        {},
      ),
      codeRef: { file: 'controller.py', highlightLines: [14, 17] },
    },
    {
      id: 'cn6-11',
      beat: 'case',
      label: 'OOM inside the pod',
      description:
        'The cgroup ceiling from chapter 2 strikes: exit 137, restart with backoff, and the phase cycle repeats. The limit was honest; the request was not.',
      metrics: { context: 'OOM', cost: 'exit 137' },
      scene: withStates(
        scene(
          o6ctl(), o6pend({ state: 'dim' }), o6run({ state: 'error' }), o6ok({ state: 'dim' }), o6fail({ state: 'accent' }), o6ePR, o6eRO, o6eRF,
          token('t-137', 'exit 137', { at: 'fail' }, { state: 'error' }),
          note('n11', 480, 240, 'The cgroup ceiling struck: restart with backoff, and the cycle repeats.', { w: 235, state: 'error', title: 'OOM' }),
        ),
        {},
      ),
      codeRef: { file: 'controller.py', highlightLines: [10, 11] },
    },
    {
      id: 'cn6-12',
      beat: 'recap',
      label: 'Wanted, observed, converged',
      description:
        'Pods move Pending to Running to Succeeded or Failed; probes gate traffic; controllers replace the dead. The loop is the lifecycle.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          o6ctl({ state: 'success' }), o6pend({ state: 'success' }), o6run({ state: 'success' }), o6ok({ state: 'success' }), o6fail({ state: 'success' }), o6probe, o6eCP, o6ePR, o6eRO, o6eRF, o6eRP,
          note('r1', 480, 20, '1 · Probes and phases run the gates', { w: 235, title: 'Recall' }),
          note('r2', 480, 65, '2 · Controllers replace the dead', { w: 235, title: 'Recall' }),
        ),
        {},
      ),
      codeRef: { file: 'controller.py', highlightLines: [4, 14] },
    },
  ],
};

export const ch3: Chapter = {
  id: 'ch-orchestrate',
  title: 'Orchestration',
  blurb: 'From a pod that asks for resources to a controller that replaces the dead.',
  lessons: [schedLesson, lifecycleLesson],
};
