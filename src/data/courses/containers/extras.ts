/**
 * Practice data for "From Code to Container": use cases, quiz, incident
 * drills, glossary, projects, current notes, two slider labs, three
 * in-browser exercises, and missions for the labs. Every answer is
 * verifiable from the lessons in this folder (ch1.ts, ch2.ts, ch3.ts).
 */
import type { Lab } from '../../labs';
import type { Exercise, Mission } from '../../exercises';

export const uses: string[] = [
  'Platform team: give every service its own port space on shared hosts with network namespaces',
  'Fintech ops: cap a reporting container at half a core so checkout never throttles',
  'CI engineers: cut pipeline minutes by ordering Dockerfiles so dependency layers cache',
  'SRE on-call: explain exit 137 as a cgroup OOM kill before the pager escalates',
  'Data team: run six copies of a notebook image that share one 75 MB base layer',
  'Compliance: prove no secret ever entered a published image layer',
  'Cluster admins: size pod requests so the scheduler packs nodes without OOM roulette',
  'On-call: read Pending versus Running versus CrashLoopBackOff and act on the right one',
  'Edge team: resize memory limits in place for traffic spikes, without restarts',
  'Developers: reproduce production locally because the container view matches the cluster',
  'Security: run untrusted builds in user namespaces where root inside is nobody outside',
  'Cost owners: bin-pack best-effort jobs into spare capacity without hurting latency tiers',
];

export const quiz: string[] = [
  'A container shares with the host…|The kernel|A hypervisor|A second OS copy',
  'Inside its PID namespace, a container\'s main process is…|Pid 1|The host\'s real pid|Invisible',
  'Two containers can both bind port 8080 because…|Each has its own network namespace|The port is virtual|Docker translates ports silently',
  'Namespaces control…|What a process can see|How much CPU it may use|Which user runs the host',
  'cgroups control…|How much a process can consume|Which files it can see|Its hostname',
  'Crossing memory.max triggers…|A cgroup OOM kill of the container|A host reboot|A warning log only',
  'Exit code 137 means…|The process was SIGKILLed, often by the OOM killer|A clean exit|A syntax error',
  'An image layer stores…|The diff its instruction made|The whole filesystem|A tarball of /home',
  'Container writes land in…|The writable layer on top|The base layer|Every layer at once',
  'Deleting a file in a later layer…|Hides it with a whiteout; the bytes stay below|Erases it from history|Shrinks the image',
  'The build cache reuses a step when…|Its instruction and parent layer are unchanged|The Dockerfile has a comment|An hour has passed',
  'Editing requirements.txt in a well-ordered Dockerfile rebuilds…|From the pip step down|Only the last step|Nothing',
  'A pod\'s resource request is used for…|Scheduling decisions|Live throttling only|Logging',
  'The scheduler\'s two passes are…|Filter, then score|Pull, then push|Fork, then join',
  'A pod stuck Pending usually means…|No node fits its requests|It is ready|Its image is bad',
  'Since Kubernetes 1.35, pod resources can…|Resize in place without a restart|Only shrink|Never change',
];

export const challenges: [string, string][] = [
  ['Two services on one host keep stealing each other\'s port on deploy', 'Neither is isolated: give each its own network namespace (containers), or split ports deliberately and document it'],
  ['A container is OOM-killed every afternoon at peak', 'The memory ceiling is set to the average, not the peak: raise memory.max to the worst honest second and fix the leak it exposed'],
  ['The CI build takes twelve minutes and everyone waits', 'The dependency install reruns on every commit: copy requirements first, install, then copy code so the layer caches'],
  ['An image leaks a .env someone deleted three commits ago', 'The file lives in an early layer: rotate the secret now, rebuild from a clean base, and add a layer-scan step to CI'],
  ['Pods sit Pending for hours while alerts say the cluster is healthy', 'Nodes are up but cannot fit the requests: compare pod requests with allocatable per node, then right-size or add capacity'],
  ['One chatty pod degrades its whole node during batch jobs', 'Requests and limits are missing: set both so the cgroup throttles the noisy one and the scheduler stops packing overcommit'],
];

export const glossary: [string, string][] = [
  ['Namespace', 'A kernel feature that filters what a process can see: pids, network, mounts, users'],
  ['PID namespace', 'The view where a container\'s main process is pid 1 and the host\'s processes are invisible'],
  ['Network namespace', 'A private network stack: its own interfaces, routes, and port space'],
  ['cgroup', 'A control group: the kernel bills a set of processes together and enforces limits on them'],
  ['cpu.max', 'The cgroup v2 file holding quota and period; "50000 100000" means half a CPU'],
  ['memory.max', 'The cgroup v2 hard memory ceiling for a group; crossing it triggers reclaim, then the OOM killer'],
  ['OOM kill', 'The kernel SIGKILLing a process inside a cgroup that crossed its memory ceiling; exit 137'],
  ['Image layer', 'A read-only diff produced by one image instruction; stacked and shared between images'],
  ['Writable layer', 'The single top layer a running container writes to; discarded with the container'],
  ['Whiteout', 'A marker in a layer that hides a file from lower layers; the bytes remain below'],
  ['Build cache', 'Per-step reuse keyed by instruction and parent layer; broken from the first change down'],
  ['Resource request', 'The capacity a pod promises to need; what the scheduler reserves and cgroups enforce'],
];

export const project: string[] = [
  'Take one service from a shared host to a scheduled, self-healing pod',
  'Isolate it: run two copies on one host with private pid, net, and mount views, both binding port 8080',
  'Budget it: add cpu.max and memory.max, cross the ceiling, and catch the exit-137 OOM in memory.events',
  'Ship it: write a cache-ordered Dockerfile, then deploy a pod whose requests schedule it and whose probes gate it',
  'Done when killing the pod gets it replaced within seconds, and you can explain every number on the way with a file you read yourself',
];

export const builder: string[] = [
  'Run one process under unshare --pid --mount-proc and watch it believe it is pid 1',
  'Write a cgroup by hand in /sys/fs/cgroup, move a sleep into it, and throttle it to a quarter core',
  'Build a two-stage Dockerfile and compare the final image size against the single-stage build',
  'Break the build cache on purpose: change a line above the pip install and time the damage',
  'Done when you can name the namespace each docker run flag creates, and the cgroup file each limit lands in',
];

export const stretch: string[] = [
  'Read a real container-escape CVE write-up and name the namespace boundary it crossed',
  'Trace one pod from scheduler decision to cgroup files on the node, and record the whole chain',
  'Force a Pending pod and resolve it three ways: shrink the request, add a node, relax a taint',
  'Simulate node pressure and watch eviction order follow QoS classes; write down who died first and why',
  'Done when your runbook turns each lifecycle phase into the exact command you would run next',
];

export const current: [string, string, string, string][] = [
  [
    'The container story in one page',
    'Docker\'s overview frames the whole stack cleanly: images as layered templates, containers as isolated processes sharing the host kernel - the mental model every other tool assumes.',
    'Docker overview',
    'https://docs.docker.com/get-started/docker-overview/',
  ],
  [
    'cgroup v2 is the only cgroup now',
    'The kernel docs describe a single unified hierarchy where every controller shares one tree: cpu.max and memory.max files in one place, exactly the interface runtimes and orchestrators script against.',
    'Linux kernel docs: Control Group v2',
    'https://docs.kernel.org/admin-guide/cgroup-v2.html',
  ],
  [
    'Resizing pods without restarting them',
    'Kubernetes 1.35 moved in-place pod resize to GA: change requests and limits and the kubelet updates the container\'s cgroup live. The restart-for-every-resize era is over.',
    'Kubernetes blog: in-place pod resize GA',
    'https://kubernetes.io/blog/2025/12/19/kubernetes-v1-35-in-place-pod-resize-ga/',
  ],
];

export const labs: Lab[] = [
  {
    title: 'Container budget',
    inputs: [
      ['CPU quota (cores)', 0.2, 4, 1, 0.1],
      ['Memory limit (MB)', 128, 4096, 512, 64],
      ['Requests in flight', 1, 64, 8, 1],
    ],
    run: ([quota = 1, mem = 512, inflight = 8]) => {
      const work = 0.1; // CPU-seconds per request
      const memEach = 48; // MB held per in-flight request
      const throughput = +(quota / work).toFixed(1);
      const wait = +((inflight * work) / quota).toFixed(2);
      const oom = inflight * memEach > mem ? 1 : 0;
      return {
        rows: [
          ['Throughput', throughput, 'req/s'],
          ['Wait per request', wait, 's'],
          ['OOM kill', oom],
        ],
        note:
          oom === 1
            ? `In-flight requests need ${inflight * memEach} MB together: over the ceiling the kernel OOM-kills the container (exit 137).`
            : wait > 1
              ? 'Requests queue behind the quota: concurrency past cpu.max adds wait, not throughput. Raise the quota or shed load.'
              : 'Inside both ceilings: the quota sets throughput and the memory headroom is honest.',
      };
    },
  },
  {
    title: 'Rebuild bill',
    inputs: [
      ['Dockerfile steps', 3, 12, 8, 1],
      ['First changed step', 1, 12, 4, 1],
      ['Seconds per step', 1, 120, 15, 5],
    ],
    run: ([steps = 8, first = 4, sec = 15]) => {
      const changed = Math.min(Math.max(first, 1), steps);
      const rebuilt = steps - changed + 1;
      return {
        rows: [
          ['Steps reused', changed - 1],
          ['Steps rebuilt', rebuilt],
          ['Build time', rebuilt * sec, 's'],
        ],
        note:
          rebuilt === 1
            ? 'Only the changed step reruns: this is the ordered Dockerfile paying off.'
            : rebuilt * 2 > steps
              ? 'More than half the file reruns: an expensive step above the change line taxes every commit. Move dependencies above code.'
              : 'Cache holds above the change line: keep dependencies there and code below.',
      };
    },
  },
];

export const exercises: Exercise[] = [
  {
    task: 'Convert a cgroup v2 cpu.max line (quota and period, in microseconds) to cores.',
    starter: 'function coresOf(quotaUs, periodUs) {\n  // your code here\n}',
    solution: 'function coresOf(quotaUs, periodUs) {\n  return quotaUs / periodUs;\n}',
    tests: [
      ['coresOf(50000, 100000)', 0.5],
      ['coresOf(200000, 100000)', 2],
    ],
  },
  {
    task: 'Return the seconds a build pays when step `changedFrom` of `steps` changes, at `secPerStep` seconds per rebuilt step.',
    starter: 'function rebuildBill(steps, changedFrom, secPerStep) {\n  // your code here\n}',
    solution: 'function rebuildBill(steps, changedFrom, secPerStep) {\n  return (steps - changedFrom + 1) * secPerStep;\n}',
    tests: [
      ['rebuildBill(8, 4, 15)', 75],
      ['rebuildBill(5, 5, 20)', 20],
    ],
  },
  {
    task: 'Filter pass: given nodes [{name, alloc, used}] and a pod\'s CPU need, return the names of nodes with enough free capacity, most free first.',
    starter: 'function schedulable(nodes, need) {\n  // your code here\n}',
    solution:
      'function schedulable(nodes, need) {\n' +
      '  return nodes.filter((n) => n.alloc - n.used >= need)\n' +
      '    .sort((a, b) => b.alloc - b.used - (a.alloc - a.used))\n' +
      '    .map((n) => n.name);\n' +
      '}',
    tests: [
      ['schedulable([{name:"a",alloc:4,used:3},{name:"b",alloc:8,used:4},{name:"c",alloc:4,used:2}], 2)', ['b', 'c']],
      ['schedulable([{name:"a",alloc:4,used:3}], 2)', []],
    ],
  },
];

export const missions: Record<string, Mission[]> = {
  'Container budget': [
    ['Serve 8 req/s with no OOM kill', (_, r) => r[0]! >= 8 && r[2] === 0],
    ['Sixteen in flight, wait under 0.5 s, no OOM', (v, r) => v[2]! >= 16 && r[1]! < 0.5 && r[2] === 0],
  ],
  'Rebuild bill': [
    ['Rebuild only one step', (_, r) => r[1] === 1],
    ['Pay 600 s or more for one changed line', (_, r) => r[2]! >= 600],
  ],
};
