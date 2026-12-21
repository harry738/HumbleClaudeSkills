---
name: parallel-plan
description: >-
  Decompose a set of work items into independent execution streams that agents
  can build at the same time without editing the same files. Use when the user
  types "/parallel-plan", or says "split this into parallel work", "what can run
  in parallel", "plan the fan-out", "which of these conflict", "stack or
  parallelise these", or hands over a backlog for several agents. Predicts file
  footprints, stacks conflicting items, orders streams into waves and names one
  integration owner. Read-only apart from the plan file. Works in any project;
  runs as a worker in multi-agent runs, returning the plan as JSON.
---

# Parallel Plan — decompose work into independent streams

Two agents must never edit the same file (contract §4). This skill is what
decides that. It turns a list of work items into **streams**: each stream owns
a disjoint set of paths, runs on its own branch and worktree, and items that
share files are **stacked** inside one stream instead of racing. When the
footprint of an item cannot be predicted with confidence, the item goes in the
serial lane, not in a parallel stream. Contract:
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the parallel-plan skill to split this work into independent streams."

## 0. Learn the conventions

- Read the clock (`date` / `Get-Date`); the plan file is named by it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: test / typecheck / lint commands, protected branches, branch and
  worktree naming, **CI capacity** (runners, minutes), any cap on concurrent
  agents, and files the project treats as shared or owner-only (registries,
  migrations, lockfiles, generated code, a changelog). Project rules win.
- Plan files go to `tasks/parallel-plan/<YYYY-MM-DD>-<slug>.md` unless the
  project has its own place for plans; create the directory if missing.
- No branch naming rule found: propose `<prefix>/<stream-id>-<slug>` and say in
  `unverified` that the names are proposed.

## 1. Collect the work items

- Sources, in order: items the user or lead passed in; a `/prioritise` output;
  a `/build-plan` output (each step is an item: its Files are the writes, its
  Depends are `dependency` edges, its Verify or Expected text the acceptance
  line); the project's backlog (`gh issue list --state open --json number,title,body,labels`
  if GitHub and `gh` are available; otherwise the roadmap file or `tasks/`).
- Give each item an `id` (issue number or short slug), a one-line goal and an
  **acceptance line**. An item with no testable acceptance goes to `deferred`
  with "needs /specify"; do not plan what cannot be verified.
- **Lead:** run `git fetch --all --prune`, then plan against the base branch tip
  (`git rev-parse origin/<base>`). **Worker:** do not fetch (parallel fetches
  contend for the same ref locks); use the base SHA the lead passed, or else
  the local `git rev-parse origin/<base>` and note in `unverified` that it was
  not refreshed. Record the SHA in the plan: footprints are only valid for it.

## 2. Predict each item's footprint (read-only)

For every item, from the code, not from the item's title:
- **Writes:** files it must create or change. Find them with `git grep -n <symbol>`,
  `git ls-files <dir>`, and the tests that cover them.
- **Reads/contracts:** interfaces it depends on but should not change (types,
  API schemas, DB tables).
- **Hot files:** shared files the change will also touch — lockfiles, migration
  directories (sequence numbers collide), route or plugin registries, barrel
  `index` files, settings registries, snapshots, changelogs, generated code.
- **Co-change:** `git log --name-only --format= -n 300 -- <path>`. A file that
  changes with an item's writes in most commits is a probable write too.
- **Confidence:** `high` (writes found in code), `medium` (inferred from
  co-change or naming), `low` (cannot tell without building).

## 3. Build the conflict graph

Add an edge between two items when any of these holds:

| Kind | Rule |
| --- | --- |
| `write-write` | Their write sets share a file, or one writes a directory the other writes into |
| `hot-file` | Both touch the same hot file (two migrations, two lockfile changes) |
| `contract` | One changes an interface the other reads |
| `dependency` | One needs the other's output to start (ordering, not overlap) |
| `unknown` | Either side has `low` confidence and their areas are near (same package) |

## 4. Form streams and waves

1. Connected components over `write-write`, `hot-file` and `unknown` edges
   become one **stream**, stacked in dependency order (an `unknown` edge is a
   conflict: stack, never race). A `dependency` edge, or a `contract` edge
   whose provider finishes first, never joins streams: it gives two streams in
   two waves (item 3). A pair may have several `conflicts` entries.
2. Try a cheap split first: an interface change two items share can become its
   own item in wave 1, after which the rest may run in parallel. Splitting out
   code an item already writes is not a scope change, even if the part has no
   test of its own: the part inherits the item's acceptance line and is
   verified by that item's tests. **Make this split whenever item 8 would find
   an idle builder**, and list it in `splits`. Only a split that changes
   acceptance needs approval (see Approval boundaries).
3. `dependency` edges set **waves**: a stream starts only after every stream
   it depends on, or shares a path with in an earlier wave, has merged. List
   those in the stream's `after_streams`.
4. Cap each wave at `max_parallel` (item 6); overflow waits for the next wave,
   in `/prioritise` order if known.
5. The **serial lane**, run by the integration owner after the parallel waves,
   takes `low`-confidence items with no clean area, and items that write
   nothing (verification, release checks).
6. Per stream: id, items in order, **owned paths** (union of its writes;
   nothing else may change), branch, worktree yes/no, wave, `after_streams`,
   verify command (the project's test command scoped to the owned paths where
   it supports that). `max_parallel` is the number of builders given, or the
   lower of agent cap and CI capacity if the project states them.
7. Name **one integration owner** (normally the lead) and the merge order.
8. `idle_builders` = `max_parallel` minus the most streams in any one wave
   (0 if negative). If it is above 0, go back to item 2 and apply every split
   it allows before accepting the plan; what stays above 0 goes in `unverified`
   with the split that would use it, if any.

## 5. Check the plan before handing it over

- For every pair of streams in the same wave, compare owned paths, including
  directory prefixes. Any shared path fails the plan: merge those streams or
  move one to a later wave with the other in its `after_streams`.
- Every input item appears once: a stream, the serial lane, or `deferred`.
- If `git rev-parse origin/<base>` moved, re-run step 2 for changed paths.

## 6. Write and hand off

Lead writes the plan file, prints the summary, and hands streams to `/delegate`
(task packets) and `/worktree-manager` (worktrees); `/integration-review` later
checks streams kept to their owned paths. The plan file is uncommitted, so a
worktree cannot see it: put each stream's items and owned paths in its packet.
Worker returns the JSON only.

## Side effects

- `git fetch --all --prune` (remote-tracking refs only) — **lead only**.
- `gh issue list` (read-only, if `gh` is installed and authenticated). Either role.
- Writes the plan file — **lead only**, or a worker's assigned output path.
- No branches, worktrees, commits or pushes; those belong to `/worktree-manager`.

## Approval boundaries

- Ask before exceeding the project's concurrency cap, or planning work that
  touches a hard stop (park it in `deferred`).
- Ask before a split that changes an item's acceptance. With nobody to ask,
  plan the conservative way and put the split in `needs_lead` (lead: under
  "Variants" in the output) as a ready-made alternative. Splits that keep the
  acceptance (step 4.2) are made, not offered.
- The plan is a proposal. Starting agents on it needs the user's go.

## Multi-agent use

- **Worker:** given items (and maybe an output path), run steps 1–5 read-only
  and return one JSON object, with no prose around it. If the prompt gives a
  narrower schema (e.g. step 2 only), return that instead. Never ask the user,
  fetch, write the plan file unless given that path, or start agents; put scope
  questions, cap overruns, the start decision and hard-stop items in
  `needs_lead`.
- **Lead:** owns the plan file, the choice of integration owner and the start.
- **Unit of fan-out:** one work item's footprint (step 2). Footprinting is
  read-only and independent, so it fans out safely, no worktrees needed.
- **Barrier, not pipeline:** steps 3–5 need every footprint at once (the graph
  is global), so a barrier follows footprinting.
- **Verify step:** a second agent gets the finished plan and tries to break it:
  for each same-wave stream pair, find one file both would have to change
  (`git grep`, co-change). A found file is a defect; the lead re-plans. Fill
  `result.challenge`; with no agent to run it, `done` is false and `unverified`
  says so.

```js
export const meta = { name: 'parallel-plan', description: 'Footprint items, plan streams, challenge the plan', phases: [{ title: 'Footprint' }, { title: 'Plan' }, { title: 'Challenge' }] }
const FOOT = { type: 'object', required: ['id', 'writes', 'confidence'], properties: {
  id: { type: 'string' }, writes: { type: 'array', items: { type: 'string' } },
  hot_files: { type: 'array', items: { type: 'string' } }, confidence: { enum: ['high', 'medium', 'low'] } } }
phase('Footprint')
const feet = (await parallel(args.items.map(it => () => agent(
  `role: worker. /parallel-plan step 2 only, read-only, for item ${it.id}: ${it.goal}. Base ${args.base}.`,
  { label: `footprint ${it.id}`, phase: 'Footprint', schema: FOOT })))).filter(Boolean)
const missing = args.items.filter(it => !feet.some(f => f.id === it.id)).map(it => it.id)
phase('Plan')
const plan = await agent(`role: worker. /parallel-plan steps 3-5, base ${args.base}. Footprints: ${JSON.stringify(feet)}. Put ${missing.join(', ') || 'none'} in the serial lane.`,
  { label: 'plan', phase: 'Plan', schema: args.planSchema })
if (!plan) return { plan: null, missing }
phase('Challenge')
const check = await agent(`role: worker. Find one file two same-wave streams must both change. Plan: ${JSON.stringify(plan.result)}`,
  { label: 'challenge', phase: 'Challenge' })
log(check)
return { plan, check }
```

`args.planSchema` is the contents of `schemas/output.schema.json`.

## Output

Lead renders markdown in this shape:

```markdown
## Parallel plan — <date> · base <branch>@<sha7> · max <n> at once
| Wave | Stream | Items (stacked order) | Owned paths | Branch | Verify |
Serial lane: <ids + why> · Deferred: <ids + why>
Conflicts that shaped the plan: <a–b kind paths>
Integration owner: <who> · Merge order: <streams>
Idle builders: <n> · Splits made: <item → parts> · Challenge: <done by whom, or not done>
Unverified: <low-confidence footprints, unreachable sources, proposed branch names>
Variants / needs the user: <alternative plans and what each needs approved>
```

Worker (or a lead given the schema) also returns one object valid against
[`schemas/output.schema.json`](schemas/output.schema.json).

## Failure handling

- **No items or no acceptance lines:** `blocked`; ask (lead) or use
  `needs_lead` (worker). Don't invent backlog.
- **`gh` or backlog unreachable:** plan from the items given, `partial`, name
  the source in `unverified`.
- **Not a git repo / no base branch:** skip co-change, drop every confidence
  one level, say so.
- **Everything conflicts:** valid. Return one stream or the serial lane and say
  why; never force parallelism.
- **Item too big or touches a hard stop:** propose a split or park it in
  `deferred`.

## Examples

- *"/parallel-plan issues 41, 44, 47, 52"* — 41 and 47 both add a migration
  (`hot-file`): stacked in stream A. 44 changes an API type 52 reads
  (`contract`): split 44's type change out as wave 1, then 44-rest and 52 run in
  parallel with A in wave 2. Integration owner: lead; merge A, B, C.
- *Missing context:* "plan the parallel work", no items, no backlog found —
  nothing to plan; ask for the list or a `/prioritise` result.
- *Unexpected input:* "refactor everything in `src/`" overlaps every stream, so
  it goes to the serial lane with a suggested split by package.

## Notes

- **Disjoint paths are the point.** "Probably won't conflict" means stack it.
- **Never fabricate footprints.** A file not found in code is `medium` or `low`.
- A plan is valid for one base SHA. After a merge, re-plan the next wave.
