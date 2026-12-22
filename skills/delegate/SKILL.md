---
name: delegate
description: >-
  Turn one piece of work into a scoped, self-contained task packet another agent
  can execute cold: goal, pinned base commit, exact files it may edit and must
  not touch, acceptance checks with real commands, stop conditions and the
  output contract to return. Use when the user types /delegate, or says "hand
  this to a subagent", "write a brief for another agent", "package this task",
  "make task packets for these streams", or after /parallel-plan has split the
  work. Works in any project; it reads that project's rules first. Supports
  worker role in multi-agent runs (drafts packets, never dispatches them).
---

# Delegate — scoped task packets for another agent

The receiving agent has none of your context: no conversation, no memory, maybe
not even your uncommitted files. A packet is everything it needs and nothing it
could misread. Delegate **writes** packets; it does not start agents, create
worktrees or send messages.

**Announce at start:** "I'm using the delegate skill to write task packets."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` on Windows); packets are filed under it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: **hard stops**, **test / lint / typecheck commands**, **branch and
  commit rules**, **protected paths**, and any existing task-brief format. A
  project format overrides the template in step 7.
- Packets live at `tasks/delegate/<YYYY-MM-DD>-<id>.md` unless the project names
  another place. `<id>` is the work-item id (`RM-12`, `#341`, `stream-b`).

## 1. Pin the work item

- Source it: the user's words, a `/parallel-plan` stream, or an issue
  (`gh issue view <n> --json title,body,labels`; no `gh` → lead asks the user
  for the text, a worker lists the gap in `unverified` and works from what it
  was given).
- **One packet = one outcome** a reviewer can accept or reject. If the item has
  two outcomes, split it; if it has several with shared files, stop and suggest
  `/parallel-plan` instead of guessing the split.
- Write the goal as one sentence starting with a verb, plus why it matters in
  one more.
- No packet for a plan's serial lane (the integration owner runs it) or for a
  variant the plan says needs approval. List them in `needs_lead` (lead: Gaps).

## 2. Pin the base

- `git rev-parse --abbrev-ref HEAD` and `git rev-parse HEAD`: the packet names
  the branch and the full commit the recipient must start from.
- If a `/parallel-plan` names a base other than HEAD, pin the plan's base. Pin
  HEAD instead only when the work needs a commit made after that base and
  `git merge-base --is-ancestor <plan-base> HEAD` exits 0; list the extra commits
  (`git log --oneline <plan-base>..HEAD`) in the packet. If the work needs
  commits from both and neither contains the other, write no packet: return
  `blocked` with a gap.
- A packet that needs another packet's unmerged output (`depends_on`, or the stream's `after_streams` in a `/parallel-plan`): pin the
  plan's base, set `base.provisional: true` and `base.rebase_after` to that
  packet's id, and open its Base section with "DO NOT START until the lead
  re-pins to the commit where <id> is merged". Files that exist only after that
  merge go in `scope.read_after_merge`, exempt from step 3's check. Its scope
  check (step 4) takes `$(git merge-base HEAD <base.branch>)` as the base,
  never a placeholder.
- `git status --short`: a worktree is cut from a commit, so uncommitted changes
  are **invisible** to the recipient. If the work depends on them, say so and ask
  the lead to commit first (a `needs_lead` item in worker role). Never paste a
  dirty diff into the packet as a substitute. `base.dirty` is true only when the
  work depends on such changes; unrelated untracked files do not count.

## 3. Fix the scope by evidence, not memory

- Find the real files at the base, not in your working tree:
  `git ls-tree -r --name-only <base> -- <path>` (no output = not there),
  `git grep -n "<symbol>" <base>`. Every
  path in the packet must exist at the base commit, or be listed as **create**
  (or `read_after_merge`, step 2).
- Four lists: **edit** (may change; empty is fine for purely additive work),
  **create** (new files, exact paths), **read** (context it should open),
  **off-limits** (shared registers, lockfiles, generated files, other packets'
  files, anything a hard stop covers). The recipient's return file is in none of
  them; the scope check ignores it.
- Keep **edit + create** minimal; "the `src/` folder" is not scoped: narrow or split.
- Name the isolation: `worktree` (edits code alongside other agents),
  `none` (sole editor), or `read-only` (investigation, writes only its output).

## 4. Write acceptance checks

- Each criterion is observable and comes with the **command** that checks it and
  the **expected** result: `pnpm test src/auth` → exit 0; `git diff --name-only
  <base>` plus `git ls-files --others --exclude-standard` (new files are
  untracked until committed, so `git diff` alone misses them) → only files from
  the edit/create lists and the return file; `grep -c "TODO(auth)" src/auth/login.ts` → prints 0
  (and exits 1, which is the pass here).
- Use the project's own test command from step 0. Not knowing it is a gap: write
  "test command unknown — recipient must report how it verified" rather than
  inventing `npm test`. A known command the project forbids here (live database,
  network): use a safe equivalent from the project's docs and add the conflict
  to `gaps`.
- Acceptance commands run on the recipient's machine: use POSIX `grep -E`, never
  `-P`.
- Include at least one check that the scope held (diff against the base touches
  nothing outside edit + create, apart from the return file).

## 5. Give context as pointers

- Link `file:line`, issues, docs and decisions, one line each on why they matter;
  quote only load-bearing lines. Keep it one page.
- When one packet imports another's code, the upstream packet owns the interface:
  it documents its exports in a docblock and reports them; the downstream packet
  reads the merged code and never assumes names.
- State the binding rules from the project instructions verbatim when they apply
  (a hard stop, a never-commit value, a commit prefix). Paraphrased rules drift.
  If no convention covers this kind of change, say so in the packet, ask for a
  plain imperative subject, and add it to `gaps`.
- Never include credentials, tokens, private logs or client data; write
  `[redacted]` in any field. If the work needs a secret, the packet says where
  the recipient's environment provides it.

## 6. Set constraints and stop conditions

- Role line: `role: worker`. Lead-only actions are forbidden: push, merge,
  rebase a shared branch, edit shared registers, ask the user (contract §1).
- Stop and return `blocked` when: a needed file is outside scope, a hard stop is
  reached, acceptance needs a decision, or the base no longer matches.
- Budget: say roughly how big the change should be ("one module, under ~200
  changed lines"); overshooting means stop and report.
- Return contract: the schema the recipient's skill ships (for example
  `skills/verify/schemas/output.schema.json`) or, when none fits, the envelope in
  contract §2 (`return.schema: "envelope"`). The recipient may not have this
  contract or that skill, so the packet's Return section lists the required
  fields: for the envelope `skill`, `status` (`ok | partial | blocked | failed`),
  `summary`, `result`, `evidence`, `unverified`, `needs_lead`, `artifacts`.
- Return file: one path, `tasks/delegate/results/<date>-<id>.json` by default, in
  the recipient's own checkout, never committed. The recipient also gives the
  same JSON as its final answer, so the lead need not open its worktree.

## 7. Write the packet, then cold-read it

Template (headings in this order):
`Goal · Base · Scope (edit / create / read / off-limits) · Isolation · Context ·
Acceptance · Constraints · Stop conditions · Return · Depends on`.

Cold-read before saving: read it as a stranger. Remove "as discussed", "the bug",
"same as before"; define every term; check every path with step 3's
`git ls-tree`.
Recount any number in your summary from the rows it describes.
Lead role: save to the packet path. Worker role: write only the path you were
given, or return the packet in the output object.

## Side effects

- Writes packet files under `tasks/delegate/` (or the project's location). In
  worker role, only the assigned output path.
- Read-only git and `gh issue view`. No refs change, nothing is pushed.
- Does **not** launch agents, create worktrees (`/worktree-manager`), or send a
  packet to another session or person. Dispatching is the lead's next action.

## Approval boundaries

- Sending a packet to another person, session or external tracker is sending a
  message on the user's behalf: ask first.
- A packet that would let the recipient cross a hard stop (production, live
  settings, protected branches, risk limits) is not written; it goes back to the
  user as a decision (in worker role: a `needs_lead` item and status `blocked`).
- Asking the lead to commit dirty work so a worktree can see it needs the user's
  yes like any commit.

## Multi-agent use

Follows [the multi-agent contract](references/multi-agent-contract.md).

- **Worker:** drafts packets for the items it was given, read-only except its
  output path. Given a whole plan with no stream named, it writes every packet
  itself. Overlaps it notices go in `result.overlaps`; anything needing a commit
  or approval goes in `needs_lead`. It never dispatches a packet.
- **Lead:** owns the packet files, resolves overlaps, and decides dispatch.
- **Unit of fan-out:** one work item (one `/parallel-plan` stream) per worker.
  Single items run as a single agent; fan out only at three or more.
- **Pipeline, then one barrier:** each packet goes draft → verify as it arrives.
  The cross-packet overlap check needs every packet, so it waits at a barrier.
- **Verify step:** a second agent re-runs `git ls-tree` on every path, runs or
  dry-reads each acceptance command, and cold-reads for undefined terms. Edit
  sets that intersect across packets are stacked, never dispatched in parallel.

```js
export const meta = { name: 'delegate-streams', description: 'Draft and verify one packet per stream', phases: [{ title: 'Draft' }, { title: 'Verify' }, { title: 'Overlap' }] }
const schema = args.schema // contents of skills/delegate/schemas/output.schema.json
const checked = await pipeline(args.streams,
  (s) => agent(`role: worker. Use the delegate skill for stream ${s.id} at base ${args.base}. Write only tasks/delegate/${args.date}-${s.id}.md.\n${s.text}`,
    { label: `draft ${s.id}`, phase: 'Draft', schema }),
  (out) => agent(`role: worker. Verify this delegate packet: every path exists at ${args.base} or is listed under create, every acceptance check is runnable, no undefined terms. Fix the packet file at its packet_path (write nothing else) and return the corrected object.\n${JSON.stringify(out)}`,
    { label: 'verify', phase: 'Verify', schema }))
phase('Overlap')
const packets = checked.filter(Boolean).flatMap((o) => o.result.packets)
const owner = {}
for (const p of packets) for (const f of [...p.scope.edit, ...p.scope.create]) (owner[f] ||= []).push(p.id)
const clashes = Object.entries(owner).filter(([, ids]) => ids.length > 1)
log(clashes.length ? `Stack these, do not run in parallel: ${JSON.stringify(clashes)}` : 'Edit sets are disjoint')
return { packets, clashes }
```

## Output

Lead role, for the user: one line per packet (`id · goal · isolation · edit
count · packet path`), then **Overlaps** (files claimed twice and the proposed
order), **Gaps** (unknown test command, dirty base, missing issue text) and
**Next** (usually `/worktree-manager`, then dispatch). Packet files are
untracked, so a worktree cannot read them: Next says to paste the packet text
into the recipient's prompt. (Committing it does not help a worktree cut from the
pinned base, which is older than that commit.) Worker role, or a lead given the schema: the final answer is
exactly one JSON object valid against
[schemas/output.schema.json](schemas/output.schema.json), with no prose around it.

## Failure handling

- **Missing context** (no goal, no repo, no base): write no packet; return
  `blocked` naming what is missing. A vague packet is worse than none.
- **Unreachable sources** (`gh` not authenticated, issue private, docs offline):
  continue from what the user gave, return status `partial`, list each gap in
  `unverified` and in `result.gaps`, and state it in the packet's Context.
- **Unexpected input** (a whole epic, a hard-stop task, paths that do not exist):
  refuse to paper over it. Suggest `/parallel-plan`, return the decision, or list
  the bad paths.

## Examples

- *Normal:* "/delegate RM-12 add rate limiting to the login route" → packet with
  edit `src/auth/login.ts`, create `src/auth/login.ratelimit.test.ts`, check
  `pnpm test src/auth` → exit 0, isolation `worktree`.
- *Missing context:* "/delegate the fix" with no issue and no recent diff →
  `blocked`: "which fix? give an issue, a file or a sentence".
- *Unexpected input:* "/delegate rewrite the backend" → no packet; "that is
  several outcomes over shared files; run /parallel-plan first".

## Notes

- **Never fabricate.** No path, command or test result in a packet that you did
  not see exist or run. Unknowns are labelled, not guessed.
- After the work returns, judge it with `/agent-review` against these acceptance
  checks, then `/integration-review` when several packets land together.
