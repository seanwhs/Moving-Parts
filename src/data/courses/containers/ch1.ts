/**
 * Course: From Code to Container (bespoke build, systems track).
 * Chapter 1 - Isolation: one kernel, private views. What namespaces let a
 * process see, and what cgroups let it consume.
 */
import { badge, edge, node, note, scene, token, withStates, zone } from '../../scene-kit';
import type { ElementState, Chapter, Lesson } from '../../types';

const NAMESPACES_SH = `# namespaces.sh - isolation is kernel flags, not little machines

# what the host sees: two plain processes, real pids, one port space
ps -eo pid,comm | grep -E 'nginx|worker' | head -4

# pid namespace: inside, the container's main process is "pid 1"
docker run --rm --pid=private alpine ps -o pid,comm
#   PID COMMAND
#     1 ps          <- it cannot see the host process list at all

# net namespace: a private stack - the same port twice on one host
docker run -d --name web  -p 80:8080  nginx:alpine
docker run -d --name shop -p 81:8080  nginx:alpine

# unshare is the primitive every runtime calls:
unshare --pid --fork --mount-proc sh -c 'echo "inside, my pid is $$"'
# inside, my pid is 1
`;

const CGROUP_SH = `# cgroup.sh - a limit is a line in a file
cg=/sys/fs/cgroup/orders.slice
mkdir -p "$cg"

# half a CPU: 50000us of runtime per 100000us period
echo "50000 100000" > "$cg/cpu.max"

# a hard memory ceiling
echo 512M > "$cg/memory.max"

# put the container's process under both limits
echo 4711 > "$cg/cgroup.procs"

# watch it live: usage, and what the kernel did about it
cat "$cg/memory.current"        # climbs toward the ceiling
cat "$cg/cpu.stat" | head -2    # nr_throttled counts quota stalls
cat "$cg/memory.events"         # oom_kill 0 -> 1 when it crosses
`;

/* ── s-cn-1: Namespaces ────────────────────────────────────────────────── */

const n1kern = (opts: { state?: ElementState } = {}) =>
  node('db', 'kern', 330, 175, 'host kernel', { w: 155, sublabel: 'one kernel', badge: 'pids: 214', ...opts });
const n1za = zone('za', 30, 25, 250, 180, 'NS: web');
const n1zb = zone('zb', 30, 240, 250, 180, 'NS: worker');
const n1pa = (opts: { sublabel?: string; badge?: string; state?: ElementState } = {}) =>
  node('rect', 'pa', 60, 60, 'nginx', { w: 160, h: 64, ...opts });
const n1pb = (opts: { sublabel?: string; badge?: string; state?: ElementState } = {}) =>
  node('rect', 'pb', 60, 275, 'worker', { w: 160, h: 64, ...opts });
const n1eSA = edge('e-sa', 'pa', 'kern', { label: 'syscalls', dashed: true });
const n1eSB = edge('e-sb', 'pb', 'kern', { label: 'syscalls', dashed: true });

const nsLesson: Lesson = {
  id: 's-cn-1',
  title: 'Namespaces',
  minutes: 6,
  summary:
    'Namespaces are kernel-side views - pid, net, mount, user - that let one shared kernel answer each container privately; the kernel keeps the truth.',
  code: [{ file: 'namespaces.sh', lang: 'bash', source: NAMESPACES_SH }],
  sources: [
    { title: 'Linux man-pages: namespaces(7)', url: 'https://man7.org/linux/man-pages/man7/namespaces.7.html' },
    { title: 'Docker overview', url: 'https://docs.docker.com/get-started/docker-overview/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Namespaces', cost: 'Escapes' },
  steps: [
    {
      id: 'cn1-1',
      beat: 'problem',
      label: 'Two apps, one machine',
      description:
        'A web server and a background worker share one host. Both want port 8080, both write /tmp/lock, and they crash into each other on deploy day.',
      metrics: { context: 'views: shared', cost: 'clash: 2' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ state: 'active' }), n1pb({ state: 'active' }),
          note('n1', 250, 352, 'A web server and a worker share one host - and one port space.', { w: 240, title: 'The setup' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [3, 4] },
    },
    {
      id: 'cn1-2',
      beat: 'problem',
      label: 'They can see each other',
      description:
        'Either process can list the other, signal it, and read its files. One process\'s bug is everyone\'s problem because the view is shared.',
      metrics: { context: 'views: shared', cost: 'clash: 2' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ badge: 'sees 2 procs', state: 'active' }), n1pb({ badge: 'sees 2 procs', state: 'active' }), n1eSA, n1eSB,
          note('n2', 250, 352, 'Either process can list, signal, and read the other: one bug is everyone\'s.', { w: 250, state: 'error', title: 'Shared view' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [4, 8] },
    },
    {
      id: 'cn1-3',
      beat: 'technique',
      label: 'Namespaces filter the view',
      description:
        'A namespace makes the kernel answer questions from a private view: which processes, which ports, which files. Same kernel, different answers.',
      metrics: { context: 'views: 2', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ state: 'accent' }), n1pb({ state: 'accent' }), n1eSA, n1eSB, n1za, n1zb,
          note('n3', 250, 352, 'Same kernel, different answers: each view sees its own processes and ports.', { w: 260, title: 'The trick' }),
        ),
        { za: 'accent', zb: 'accent' },
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [1] },
    },
    {
      id: 'cn1-4',
      beat: 'technique',
      label: 'PID: who is number one?',
      description:
        'Inside its PID namespace, each container\'s main process is pid 1; the host keeps the real numbering. Killing "everything" inside cannot touch the host.',
      metrics: { context: 'pid ns', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ sublabel: 'pid 1 in here', badge: 'host: 4711', state: 'active' }), n1pb({ sublabel: 'pid 1 in here', badge: 'host: 4712' }), n1eSA, n1eSB, n1za, n1zb,
          note('n4', 250, 352, 'Inside, the main process is pid 1; the host keeps the real numbering.', { w: 250, title: 'PID ns' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [5, 8] },
    },
    {
      id: 'cn1-5',
      beat: 'technique',
      label: 'NET: two port 8080s',
      description:
        'Each network namespace gets its own stack, interfaces, and port space: port 8080 twice on one host without a collision.',
      metrics: { context: 'net ns', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ badge: 'port 8080', state: 'success' }), n1pb({ badge: 'port 8080', state: 'success' }), n1eSA, n1eSB, n1za, n1zb,
          note('n5', 250, 352, 'Each view has its own stack and port space: no collision.', { w: 230, title: 'NET ns' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [10, 12] },
    },
    {
      id: 'cn1-6',
      beat: 'technique',
      label: 'MNT: private filesystems',
      description:
        'Mount namespaces give each view its own filesystem root and /tmp: the two processes stop sharing scratch space they never agreed to share.',
      metrics: { context: 'mnt ns', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ sublabel: 'own /tmp' }), n1pb({ sublabel: 'own /tmp' }), n1eSA, n1eSB, n1za, n1zb,
          note('n6', 250, 352, 'Each view mounts its own root and /tmp: no more shared scratch files.', { w: 245, title: 'MNT ns' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [14, 15] },
    },
    {
      id: 'cn1-7',
      beat: 'technique',
      label: 'USER: map the ids',
      description:
        'User namespaces map inside-root to an ordinary host user: root inside the container is nobody special outside it.',
      metrics: { context: 'user ns', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ sublabel: 'uid 0 = 1000 outside', state: 'accent' }), n1pb({ sublabel: 'uid 0 = 1000 outside' }), n1eSA, n1eSB, n1za, n1zb,
          note('n7', 250, 352, 'Root inside maps to an ordinary user outside: least privilege, kept.', { w: 245, title: 'USER ns' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [15, 16] },
    },
    {
      id: 'cn1-8',
      beat: 'insight',
      label: 'The kernel keeps the truth',
      description:
        'Nothing is faked: the one kernel maintains every view and every real resource. Namespaces filter what a process can see and touch.',
      metrics: { context: 'views', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern({ state: 'accent' }), n1pa(), n1pb(), n1eSA, n1eSB, n1za, n1zb,
          note('n8', 250, 352, 'Nothing is faked: one kernel maintains every view and every real resource.', { w: 250, state: 'accent', title: 'The truth' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [1, 3] },
    },
    {
      id: 'cn1-9',
      beat: 'case',
      label: 'One kernel, one fate',
      description:
        'A kernel bug is a bug in every namespace at once: this isolation is a fence, not a wall. Escapes happen, which is why hardening layers stack.',
      metrics: { context: 'views', cost: 'escape risk' },
      scene: withStates(
        scene(
          n1kern({ state: 'error' }), n1pa({ state: 'error' }), n1pb({ state: 'error' }), n1eSA, n1eSB, n1za, n1zb,
          token('t-cve', 'CVE', { at: 'kern' }, { state: 'error' }),
          note('n9', 250, 352, 'A kernel bug is a bug in every namespace at once: a fence, not a wall.', { w: 250, state: 'error', title: 'Escape' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [3, 4] },
    },
    {
      id: 'cn1-10',
      beat: 'case',
      label: 'The flags are the namespaces',
      description:
        'docker run --pid --net --user are just namespace choices; unshare is the raw syscall view. You can reason about containers without the daemon.',
      metrics: { context: 'flags', cost: 'clash: 0' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ state: 'accent' }), n1pb({ state: 'accent' }), n1eSA, n1eSB, n1za, n1zb,
          note('n10', 250, 352, 'docker run --pid --net --user are namespace choices; unshare is the raw form.', { w: 255, title: 'Mapping' }),
        ),
        {},
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [10, 14] },
    },
    {
      id: 'cn1-11',
      beat: 'recap',
      label: 'Private views, shared machine',
      description:
        'Namespaces answer "what can this process see"; the next lesson covers "how much can it use". Views first, budgets second.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          n1kern(), n1pa({ state: 'success' }), n1pb({ state: 'success' }), n1eSA, n1eSB, n1za, n1zb,
          note('r1', 250, 340, '1 · Namespaces answer "what can it see"', { w: 235, title: 'Recall' }),
          note('r2', 250, 385, '2 · Next: how much can it use', { w: 210, title: 'Recall' }),
        ),
        { kern: 'success' },
      ),
      codeRef: { file: 'namespaces.sh', highlightLines: [5, 10] },
    },
  ],
};

/* ── s-cn-2: cgroups ───────────────────────────────────────────────────── */

const g2zc = zone('zc', 30, 20, 300, 400, 'CGROUP: orders-api');
const g2proc = (opts: { badge?: string; state?: ElementState } = {}) =>
  node('rect', 'proc', 65, 60, 'orders-api', { w: 160, h: 70, sublabel: 'pid 4711', ...opts });
const g2cpu = node('pill', 'cpu', 400, 45, 'cpu.max', { w: 150, h: 52, sublabel: 'quota 0.5 CPU' });
const g2cpuThr = node('pill', 'cpu', 400, 45, 'cpu.max', { w: 150, h: 52, sublabel: 'throttled 41%' });
const g2mem = node('db', 'mem', 400, 140, 'memory.max', { w: 150, sublabel: '512 MB' });
const g2memBig = node('db', 'mem', 400, 140, 'memory.max', { w: 150, sublabel: 'raised to 1 GB' });
const g2cur = node('doc', 'cur', 400, 250, 'memory.current', { w: 160, badge: '218 MB' });
const g2curHigh = node('doc', 'cur', 400, 250, 'memory.current', { w: 160, badge: '513 MB' });
const g2curOk = node('doc', 'cur', 400, 250, 'memory.current', { w: 160, badge: '731 MB' });
const g2eCU = edge('e-cu', 'proc', 'cpu', { label: 'usage' });
const g2eCM = edge('e-cm', 'proc', 'mem', { label: 'allocate' });
const g2eCR = edge('e-cr', 'proc', 'cur', { label: 'charge', dashed: true });

const cgLesson: Lesson = {
  id: 's-cn-2',
  title: 'cgroups',
  minutes: 5,
  summary:
    'Cgroups are the budget side of containers: cpu.max and memory.max are files, throttling is a latency tax, and crossing memory.max ends in exit 137.',
  code: [{ file: 'cgroup.sh', lang: 'bash', source: CGROUP_SH }],
  sources: [
    { title: 'Linux kernel docs: Control Group v2', url: 'https://docs.kernel.org/admin-guide/cgroup-v2.html' },
    { title: 'Docker overview', url: 'https://docs.docker.com/get-started/docker-overview/' },
  ],
  metricLabels: { turn: null, toolCalls: null, context: 'Limits', cost: 'OOM kills' },
  steps: [
    {
      id: 'cn2-1',
      beat: 'problem',
      label: 'The noisy neighbor',
      description:
        'The orders-api container has a runaway loop and eats all eight cores. Namespaces hide resources from it; nothing limits how much it takes.',
      metrics: { context: 'no cgroup', cost: 'neighbors starve' },
      scene: withStates(
        scene(
          g2proc({ state: 'active', badge: 'cpu 8.0' }),
          note('n1', 250, 352, 'A runaway loop eats all eight cores; namespaces never limited how much.', { w: 250, title: 'No budget' }),
        ),
        {},
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [1, 3] },
    },
    {
      id: 'cn2-2',
      beat: 'technique',
      label: 'Control groups charge first',
      description:
        'A cgroup is a set of processes the kernel bills as one: every CPU tick and every page is charged to the group before any limit applies.',
      metrics: { context: 'cgroup v2', cost: 'neighbors starve' },
      scene: withStates(
        scene(
          g2proc({ state: 'accent' }), g2zc,
          note('n2', 250, 352, 'The kernel bills CPU ticks and pages to the group before any limit applies.', { w: 255, title: 'Accounting' }),
        ),
        { zc: 'accent' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [2, 3] },
    },
    {
      id: 'cn2-3',
      beat: 'technique',
      label: 'CPU quota: half a core',
      description:
        'cpu.max grants 50000 microseconds of runtime per 100000 microsecond period: half a core, enforced by throttling, no matter the demand.',
      metrics: { context: 'cpu.max', cost: 'throttle 0%' },
      scene: withStates(
        scene(
          g2proc({ badge: 'capped 0.5' }), g2zc, g2cpu, g2eCU,
          note('n3', 250, 352, '50000us of runtime per 100000us period: half a core, throttled in place.', { w: 255, title: 'cpu.max' }),
        ),
        { cpu: 'accent', 'e-cu': 'active' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [5, 6] },
    },
    {
      id: 'cn2-4',
      beat: 'technique',
      label: 'A hard memory ceiling',
      description:
        'memory.max is not a hint. The kernel reclaims clean pages first; anonymous memory above the ceiling has nowhere to go.',
      metrics: { context: 'memory.max', cost: 'reclaiming' },
      scene: badge(
        withStates(
          scene(
            g2proc(), g2zc, g2cpu, g2mem, g2cur, g2eCM, g2eCR,
            note('n4', 250, 352, 'memory.max is a ceiling, not a hint: reclaim first, then the killer.', { w: 250, title: 'memory.max' }),
          ),
          { mem: 'accent', 'e-cm': 'active', cur: 'active' },
        ),
        'cur', '402 MB',
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [8, 9] },
    },
    {
      id: 'cn2-5',
      beat: 'case',
      label: 'The leak crosses the line',
      description:
        'The leak pushes memory.current past 512 MB. The kernel invokes the cgroup OOM killer: the container dies, the host shrugs.',
      metrics: { context: 'memory.max', cost: 'OOM: 1' },
      scene: withStates(
        scene(
          g2proc({ state: 'error' }), g2zc, g2cpu, g2mem, g2curHigh, g2eCM, g2eCR,
          token('t-oom', 'oom-kill', { at: 'proc' }, { state: 'error' }),
          note('n5', 250, 352, 'Past 512 MB the kernel OOM-kills the container; the host never notices.', { w: 255, state: 'error', title: 'OOM' }),
        ),
        { cur: 'error' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [17] },
    },
    {
      id: 'cn2-6',
      beat: 'technique',
      label: 'Exit 137 is SIGKILL',
      description:
        'The container exits 137 - 128 plus SIGKILL. memory.events keeps the count on disk: oom_kill went from 0 to 1.',
      metrics: { context: 'memory.max', cost: 'OOM: 1' },
      scene: withStates(
        scene(
          g2proc({ badge: 'exit 137' }), g2zc, g2cpu, g2mem, g2curHigh, g2eCR,
          note('n6', 250, 352, '128 + SIGKILL = 137. memory.events counts it: oom_kill 0 -> 1.', { w: 240, title: 'Evidence' }),
        ),
        { proc: 'active' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [17] },
    },
    {
      id: 'cn2-7',
      beat: 'insight',
      label: 'Limits are the contract',
      description:
        'Orchestrators set requests and limits; on the node they become exactly these files. The cgroup is where the promise lands.',
      metrics: { context: 'cgroup v2', cost: 'OOM: 1' },
      scene: withStates(
        scene(
          g2proc({ state: 'dim' }), g2zc, g2cpu, g2mem, g2curHigh, g2eCU, g2eCM,
          note('n7', 250, 352, 'Orchestrator requests and limits land as exactly these files on the node.', { w: 255, state: 'accent', title: 'The contract' }),
        ),
        { cpu: 'accent', mem: 'accent' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [5, 9] },
    },
    {
      id: 'cn2-8',
      beat: 'case',
      label: 'Throttling is a latency tax',
      description:
        'Under the CPU quota, bursts burn their runtime and stall until the next period: no errors, just a p99 that triples. nr_throttled tells you why.',
      metrics: { context: 'cpu.max', cost: 'p99 x3' },
      scene: withStates(
        scene(
          g2proc({ state: 'active' }), g2zc, g2cpuThr, g2eCU,
          note('n8', 250, 352, 'Bursts burn their runtime and stall to the next period: p99 triples, no errors.', { w: 255, state: 'error', title: 'The tax' }),
        ),
        { cpu: 'active' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [16] },
    },
    {
      id: 'cn2-9',
      beat: 'technique',
      label: 'Resize the ceiling live',
      description:
        'cgroup v2 limits are rewritable while the process runs: raise memory.max and the group keeps going. Kubernetes 1.35 ships exactly this as in-place pod resize.',
      metrics: { context: 'cgroup v2', cost: 'OOM: 0' },
      scene: badge(
        withStates(
          scene(
            g2proc({ state: 'accent' }), g2zc, g2cpu, g2memBig, g2curOk, g2eCM,
            note('n9', 250, 352, 'Limits are rewritable at runtime; Kubernetes 1.35 ships this as in-place resize.', { w: 255, title: 'Resize' }),
          ),
          { mem: 'accent', cur: 'success' },
        ),
        'cur', '731 MB',
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [8, 9] },
    },
    {
      id: 'cn2-10',
      beat: 'case',
      label: 'The ceiling is not the average',
      description:
        'A container sized to its typical load OOMs on its peak. Set the ceiling for the worst honest second, or page the leak instead.',
      metrics: { context: 'memory.max', cost: 'OOM: 1' },
      scene: withStates(
        scene(
          g2proc({ state: 'active' }), g2zc, g2cpu, g2mem, g2curHigh, g2eCR,
          note('n10', 250, 352, 'Sized to typical load, it OOMs on the peak: set the ceiling for the worst honest second.', { w: 260, state: 'error', title: 'Peak' }),
        ),
        {},
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [15, 17] },
    },
    {
      id: 'cn2-11',
      beat: 'recap',
      label: 'Budgets, not jails',
      description:
        'Namespaces decide what a container can see; cgroups decide what it can consume. cpu.max and memory.max are files - and the OOM killer reads them.',
      metrics: { context: 'pattern', cost: 'priced' },
      scene: withStates(
        scene(
          g2proc({ state: 'success' }), g2zc, g2cpu, g2mem, g2curOk, g2eCU, g2eCM,
          note('r1', 250, 340, '1 · Views: namespaces', { w: 200, title: 'Recall' }),
          note('r2', 250, 385, '2 · Budgets: cgroup files', { w: 210, title: 'Recall' }),
        ),
        { proc: 'success', cpu: 'success', mem: 'success', cur: 'success' },
      ),
      codeRef: { file: 'cgroup.sh', highlightLines: [5, 9] },
    },
  ],
};

export const ch1: Chapter = {
  id: 'ch-isolate',
  title: 'Isolation',
  blurb: 'One kernel, private views: what a container can see and what it may consume.',
  lessons: [nsLesson, cgLesson],
};
