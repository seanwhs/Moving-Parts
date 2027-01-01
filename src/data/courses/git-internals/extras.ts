/**
 * Practice data for the git-internals course: use cases, quiz, incident
 * drills, glossary, starter projects, current notes, a lab and a kata.
 */
import type { Exercise } from '../../exercises';
import type { Lab } from '../../labs';

// uses: REALISTIC, specific use cases — who uses this mechanism, doing what.
export const uses: string[] = [
  'Recovery: bring back a commit after a bad reset using the reflog',
  'Review: keep pull-request history readable by choosing merge vs rebase',
  'Releases: tag the exact tree snapshot that shipped to production',
  'CI pipelines: fetch with depth limits and know what history is missing',
  'Onboarding: explain why branches are instant and checkouts are not',
  'Storage audits: find the giant binaries that keep .git growing',
  'Code archaeology: walk the DAG to see what a merge actually brought in',
  'Monorepo teams: reason about tree fan-out and blob dedupe at scale',
  'Backup plans: verify that a clone really contains every object you need',
  'Migration planning: move to SHA-256 repositories without surprises',
  'Platform tooling: script reflog walks to auto-rescue abandoned work',
  'Interview prep: describe what git commit physically writes to disk',
];

// quiz: 'question|correct|wrong|wrong' — answers verifiable from the lessons.
export const quiz: string[] = [
  'A branch in git is…|A movable pointer to a commit|A copy of all files|A remote server',
  'What stores filenames?|Trees|Blobs|Commits alone',
  'Identical file content is…|Stored as one blob|Always copied|Rejected by git',
  'A commit points to…|A tree and parent commits|Only a filename|A list of branches',
  'Rebase does what?|Replays commits on a new base with new hashes|Merges two repos|Downloads objects only',
  'Which helps recover lost work?|reflog|gitignore|fetch --depth',
  'What does a merge commit contain?|Two parent hashes|No parents|Only one tree blob',
  'git fetch changes your working files?|No|Yes, always|Only on conflicts',
  'A non-fast-forward push means…|The remote ref would have to move backward|Your repo is corrupt|The network failed',
  'Where does HEAD live?|.git/HEAD, naming the current ref|.git/objects/HEAD|Inside every blob',
  'Why is branching cheap?|It writes one small ref file|Git compresses the whole tree|Branches live on the server',
  'What does gc eventually delete?|Objects unreachable from any ref|Every commit older than a year|All packed files',
  'A blob contains…|File content only|Content plus its filename|A list of tree entries',
  'After amend, the old commit…|Still exists until it is pruned|Is deleted immediately|Becomes the new parent',
  'Shallow clones are missing…|Parent history beyond the chosen depth|Their own working tree|The origin remote',
  'Why does the hash double as a checksum?|It is derived from the object\'s content|Git signs every object|The filesystem encrypts it',
];

// challenges: incident-style drill pairs [symptom, smallest safe fix].
export const challenges: [string, string][] = [
  ['A colleague ran reset --hard and a day of work is "gone"', 'Find the commit in git reflog and restore it with reset --hard HEAD@{n} or a rescue branch'],
  ['Everyone\'s pushes are rejected after someone force-pushed main', 'Fetch, integrate their rewritten history, and agree on a force policy before the next push'],
  ['The repo clone grew past 2 GB and CI is slow', 'Find the biggest blobs by size, move them to git-lfs, and gc after migrating history'],
  ['A shared feature branch was rebased and now conflicts forever', 'Merge main into it once, or rebase onto the remote tip; never rebase the pushed commits again'],
  ['CI fails with missing history on a --depth 1 clone', 'Unshallow or fetch --deepen the commits the job needs before running history-dependent commands'],
  ['A hotfix branch was deleted before its merge landed', 'Restore it from the reflog with git branch hotfix HEAD@{n} before gc prunes it'],
];

// glossary: [term, one-line definition]
export const glossary: [string, string][] = [
  ['blob', 'A git object holding raw file content, named by the hash of that content'],
  ['tree', 'A directory listing: one entry per name, pointing at blobs or subtrees'],
  ['commit', 'An object naming a tree snapshot, metadata, and one or more parent commits'],
  ['ref', 'A small file under .git/refs containing one commit hash — what a branch is'],
  ['HEAD', 'The special ref naming the current branch, or a raw commit when detached'],
  ['DAG', 'The directed acyclic graph formed by commits pointing backward at parents'],
  ['reachability', 'Whether a walk from a ref can arrive at a commit; decides what gc keeps'],
  ['reflog', 'The journal of every position HEAD has held, addressable as HEAD@{n}'],
  ['fast-forward', 'Moving a ref to a commit it already contains as an ancestor — no merge commit'],
  ['remote-tracking ref', 'Your read-only copy of a remote\'s ref, like origin/main, updated by fetch'],
  ['non-fast-forward', 'A push the remote rejects because its ref would have to move backward'],
  ['gc', 'Background housekeeping that packs objects and prunes unreachable ones on timers'],
];

// project: [goal, step, step, step, step, doneWhen]
export const project: string[] = [
  'Build the object store by hand in a scratch repo',
  'Hash a file and store it with hash-object -w, then read it back with cat-file',
  'Write a tree with write-tree, wrap it in a commit with commit-tree, and link a second commit with -p',
  'Draw the resulting graph on paper and verify it with log --graph --all',
  'Done when: every object in .git/objects is accounted for and matches your drawing',
];

// builder: same shape, harder.
export const builder: string[] = [
  'Fork the history deliberately',
  'Create a feature branch from the first commit and add two commits to it',
  'Merge it back and inspect the merge commit\'s two parent hashes',
  'Redo the same work with rebase and compare the hashes side by side',
  'Done when: you can explain, from the objects alone, why the two graphs differ',
];

// stretch: same shape, hardest.
export const stretch: string[] = [
  'Recover from a simulated disaster',
  'Script a reset --hard plus branch -d that "loses" three commits',
  'Recover all three from the reflog, each onto its own rescue branch',
  'Prune with gc --prune=now in a disposable copy and observe what vanishes',
  'Done when: your script logs exactly which objects survived each recovery route',
];

// current: researched, dated notes [headline, what changed & why it matters, source title, url].
export const current: [string, string, string, string][] = [
  [
    'Git is heading toward SHA-256 object hashes',
    'A practical SHA-1 collision was shown in 2017, and the next major Git release line is preparing SHA-256 repositories: new object names, same content-addressed machinery, with compatibility layers for older clones.',
    'Git 3.0 on the Horizon: What Git Users Need to Know About the Next Major Release',
    'https://www.deployhq.com/blog/git-3-0-on-the-horizon-what-git-users-need-to-know-about-the-next-major-release',
  ],
  [
    'The object model stays the contract you can rely on',
    'Whatever the digest function becomes, blobs remain content-addressed, trees keep naming blobs, and commits keep pointing backward — the internals in this course are the stable part.',
    'Pro Git (2nd ed.) — Git Objects',
    'https://git-scm.com/book/en/v2/Git-Internals-Git-Objects',
  ],
  [
    'Refs and the reflog are the other stable surface',
    'Recovery workflows depend on refs and HEAD\'s journal, both of which are documented behaviors git promises not to break across hash transitions.',
    'Pro Git (2nd ed.) — Git References',
    'https://git-scm.com/book/en/v2/Git-Internals-Git-References',
  ],
];

// labs: one slider simulator per course (merged into the shared registry).
export const labs: Lab[] = [
  {
    title: 'Rebase vs merge cost',
    inputs: [
      ['Commits ahead on your branch', 1, 20, 6],
      ['Commits behind on main', 0, 20, 4],
      ['Files both sides touched (%)', 0, 100, 30, 10],
    ],
    run: ([ahead = 6, behind = 4, overlap = 30]) => {
      const mergeConflicts = Math.round((ahead * behind * overlap) / 100);
      const rebaseConflicts = Math.round((ahead * behind * overlap) / 100) + Math.round(ahead * (overlap / 100) * 0.5);
      const mergeObjects = ahead + behind + 1;
      const rebaseObjects = ahead * 2 + behind;
      return {
        rows: [
          ['Merge: conflicts to resolve', mergeConflicts],
          ['Rebase: conflicts to resolve', rebaseConflicts],
          ['Merge: new objects', mergeObjects],
          ['Rebase: new objects', rebaseObjects],
        ],
        note:
          behind === 0
            ? 'No divergence: a fast-forward moves one ref and resolves nothing — the cheapest outcome of all.'
            : overlap >= 70
              ? 'Heavy overlap is the tipping point: every replayed commit risks the same conflict, so rebasing behind a busy main multiplies work.'
              : 'With little overlap both paths are cheap; rebase pays a small conflict surcharge per replayed commit, merge pays once.',
      };
    },
  },
];

// exercises: one in-browser JS kata per course (merged into the shared registry).
export const exercises: Exercise[] = [
  {
    task: 'Count the objects one commit needs: every changed file becomes a new blob, a touched directory rewrites its tree, plus the commit itself. Unchanged files and trees are deduped away.',
    starter: `function commitObjects(changedFiles, totalFiles) {\n  // your code here\n}`,
    solution: `function commitObjects(changedFiles, totalFiles) {\n  const blobs = changedFiles;\n  const trees = changedFiles > 0 ? 1 : 0; // an untouched tree is reused, not rewritten\n  return blobs + trees + 1;\n}`,
    tests: [
      ['commitObjects(2, 10)', 4],
      ['commitObjects(0, 10)', 1],
      ['commitObjects(10, 10)', 12],
    ],
  },
];
