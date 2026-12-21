---
name: prioritise
description: >-
  Rank a set of tasks by urgency, value, risk and dependencies, and say what to
  do now, next, later, and what is blocked. Use when the user types
  /prioritise, or asks "what should I work on", "rank these", "what's most
  important", "order the backlog", "what comes first", or after /portfolio
  when several projects compete for the same time. Works in any project: it
  reads that project's own priority labels, deadlines and rulings before
  scoring. Supports worker role in multi-agent runs (scores one project's
  tasks and returns JSON for a lead to merge).
---

# Prioritise — rank work by urgency, value, risk and dependencies

Turn a pile of candidate tasks into an ordered list a person or a planner can
act on. Every rank carries its reason and its evidence, so the user can argue
with a specific score instead of the whole list. This skill **ranks**; it does
not plan streams (`/parallel-plan`), write task packets (`/delegate`) or chase
cross-project decisions (`/blockers`).

**Announce at start (lead, markdown output only):** "I'm using the prioritise skill to rank <N tasks / the backlog of X>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` on Windows). Deadlines and "stale" are
  measured against it, never against your sense of the date.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: **existing priority scheme** (P0–P3 labels, MoSCoW, a roadmap
  `priority:` field), **standing rulings** that fix an order ("security before
  features", "no new venues until X"), **hard stops**, **deadlines** (releases,
  market hours, client dates) and **where plans live**.
- A project's own scheme wins. Map your scores onto its labels; do not
  introduce a second scheme beside it.
- Artifact home: the project's plan location, else
  `tasks/prioritise/<YYYY-MM-DD>-<slug>.md` (see the contract, section 3).
- **Scope.** One project by default. For several, use only the `/portfolio`
  registry (a path given, one named in project instructions, else
  `~/.claude/portfolio/projects.yaml`); a project not in it is out of scope.
  Ask before reading one (worker: `needs_lead`).

## 1. Collect the candidates

Use every source the user names and merge them. Otherwise take the first that
exists. Say which you used. "Newest file" means the latest date in the file
name (files tying on it are all used; undated names are ignored), else
`git log -1 --format=%cI -- <path>`; never mtime.

1. A list the user gave, or a `/portfolio` output file.
2. The project's plan/roadmap file (`tasks/`, `docs/roadmap*`, `ROADMAP.md`).
3. The tracker, if reachable:
   `gh issue list --state open --limit 200 --json number,title,labels,milestone,assignees,updatedAt`
   and `gh pr list --state open --json number,title,isDraft,reviewDecision,statusCheckRollup,updatedAt --jq '.[]|{number,title,isDraft,reviewDecision,updatedAt,failing:[.statusCheckRollup[]?|select((.conclusion // .state)|IN("FAILURE","ERROR","TIMED_OUT"))|.name]}'`.
4. `TODO`/`FIXME` only when the user asks for them (`git grep -n -E "TODO|FIXME"`).

Normalise each to: `id`, `title`, `source`, existing priority (if any), owner,
deadline, stated dependencies, and `acceptance` (copied from the source issue,
roadmap row or spec, never invented; null if none). Merge duplicates (same issue
in roadmap and tracker or two PR numbers) and join both in `source`. Over ~60,
ask whether to rank a subset first; with nobody to ask, rank the items with a
deadline, breakage, dependency or open PR, and list the rest in `unverified`.

## 2. Establish facts before scoring

For each candidate, check the facts the score depends on, and record where:

- **Deadline** — milestone due date, release tag plan, a dated ruling. No date
  found = no deadline; never invent one.
- **Breakage** — is something already broken? Red CI on the default branch
  (`gh run list --branch <default> --limit 20 --json workflowName,event,conclusion,createdAt`;
  keep only the project's test/CI workflow, never bot-maintenance runs such as
  Dependabot Updates; if you cannot tell which is CI, say so in `unverified`),
  an open incident, a failing test the project names.
- **Dependencies** — "blocked by" links, PRs waiting on review, decisions not
  yet made. A dependency marked in-progress is open unless git shows its work
  merged; say which evidence you used. Note what each task **unblocks** as well as what blocks it.
- **Staleness** — `updatedAt` or last commit on its branch
  (`git log -1 --format=%cI <branch>`). Stale is a fact, not a demotion.

Anything you could not check goes in `unverified`, not into the score as fact.
A report of breakage, or an overdue date, you could not confirm is still open
(or whose relevance the source does not state) scores Urgency 2 at most. If
no item has a date, say so and rank on value, risk and unblocks.

## 3. Score

Score each dimension 0–3 with a one-line reason. Keep it coarse; false
precision invites false confidence.

| Dimension | 3 | 2 | 1 | 0 |
| --- | --- | --- | --- | --- |
| **Urgency** | Broken now, deadline ≤ 2 days, or overdue and the source says it still matters | Deadline ≤ 2 weeks | Dated but distant | No date |
| **Value** | Unblocks users/revenue, or a stated goal | Clear improvement to a goal | Nice to have | No link to any goal |
| **Risk of delay** | Security, data loss, safety or compliance exposure | Cost grows weekly (drift, rot, rebase pain) | Small cost | None |
| **Unblocks** | ≥ 3 other tasks or a whole stream | 2 tasks | 1 task | None |

`score = 2×urgency + 2×value + risk + unblocks` (0–18). Effort (S/M/L) is a
tie-breaker only: between equal scores, smaller first; then the
project's own priority, then id.

Then apply overrides, in this order, and name each one used:

1. **Blocked** — a task whose dependency is open cannot be "now". It goes to
   *Blocked*, and its blocker inherits its urgency if higher.
2. **Project rulings and existing P0s** stay at the top unless the user
   overrides them. If your score disagrees, say so; do not reorder silently.
3. **Hard stops** — a task that needs a hard-stop action (live/production,
   risk limits, protected branch) is ranked but flagged "needs the user"
   (`needs_user`). If it is also blocked it goes to *Blocked*, flag kept, with
   the approver named.
4. **Dependency order / already done** — a dependency lifted above its
   dependant (`dependency-order`); an item already built goes to Park
   (`already-done`), one rejected or superseded to Park (`rejected`).

## 4. Bucket and order

- **Now** — the top items that fit the stated capacity (ask once if unknown;
  default 3), filled by rank even when some score under 7. "Top N" means capacity N, with Now printed as the ordered 1..N.
  Order dependencies before dependants. Items with `acceptance` null will be
  deferred by `/parallel-plan`; set `needs_spec: true` (markdown: "needs /specify").
- **Next** — ready, not in Now, score ≥ 7.
- **Later** — score ≤ 6 or no link to a goal. Items that need the user keep
  their bucket (unless blocked) and carry the flag.
- **Blocked** — with the blocking item or decision and who owns it.
- **Park / drop candidates** — stale and low value. Suggest; never close.

## 5. Check the ranking

Before presenting, re-read the top 5 against the evidence: does each reason
cite something you actually saw? Is any "Now" item blocked? Did a dependant
land above its dependency? Does every Next/Later item follow the score
thresholds? Recount the numbers in the summary, and where a reason names a
shared cause (a red check), list every item that has it. Fix, then present.

## Side effects

- Read-only: git log/grep, `gh issue/pr/run list`, project files.
- Writes (lead only): the ranking file under the artifact home (UTF-8; the
  Output block uses ASCII separators). Nothing else.
  Never changes labels, milestones, assignees or issue state; never closes,
  comments or reorders a board. Proposed label changes go in the output.

## Approval boundaries

- Applying any priority to a tracker (labels, milestone moves, closing stale
  issues) needs explicit user approval, item by item or as a reviewed batch.
- Overriding a standing project ruling or an existing P0 needs the user's
  explicit word; the skill only recommends.
- Reading an unregistered project.
- Writing ranks into a shared roadmap or register is lead-only and follows the
  project's ownership rule (some roadmaps are owner- or council-only).

## Multi-agent use

Follows [the multi-agent contract](references/multi-agent-contract.md).

- **Worker role** — score the tasks of the one scope it was given (one project
  or one repo) through steps 1–3, set a provisional `bucket` per item using the
  capacity it was given (default 3, stated in `result.capacity`), and return
  JSON matching `schemas/output.schema.json`. No cross-scope ranking, no file
  writes unless given a path. A worker never asks the user: every "ask" in the
  steps above (capacity, subset over ~60, missing goal, overriding a ruling or
  P0) becomes a `needs_lead` entry stating the default it used instead.
  Tracker changes go in `needs_lead` too. Given the whole job instead of one
  scope, it also does step 4 and ranks every scope.
- **Lead role** — collect worker results, normalise scales (re-score outliers
  against the same table), apply cross-project overrides and capacity, bucket,
  write the file, present.
- **Unit of fan-out** — one project or repository. Under ~30 tasks in one
  repo, runs as a single agent: splitting adds merge cost for no gain.
- **Barrier** — ranking needs every score together, so fact-gathering and
  scoring pipeline per project, then one barrier before step 4.
- **Verify step** — an independent agent re-checks the evidence behind the
  top 5 (deadline, blocker state, CI status) before the lead presents.

```js
export const meta = { name: 'prioritise-portfolio', description: 'Score each project, then rank once', phases: [{ title: 'Score' }, { title: 'Verify' }] }
const schema = args.schema // the lead passes schemas/output.schema.json, parsed; scripts cannot read files
phase('Score')
const scored = (await pipeline(args.projects, p => agent(
  `Run /prioritise in role: worker for ${p.path}. Score its open tasks; return JSON only.`,
  { label: `score ${p.name}`, phase: 'Score', schema }))).filter(Boolean)
const all = scored.flatMap(r => (r.result && r.result.ranked) || [])
all.sort((a, b) => b.score - a.score) // raw order only: the lead still applies step 3 overrides and step 4 buckets
phase('Verify')
const check = await agent(
  `Independently re-check deadline, blocker and CI evidence for: ${JSON.stringify(all.slice(0, 5))}. Report any claim you could not reproduce.`,
  { label: 'verify top 5', phase: 'Verify' })
log(check)
return { ranked: all, verification: check }
```

## Output

Lead role, as markdown:

```text
## Priorities - <date> | <scope> | capacity <n>
Sources: <list used>   Overrides applied: <list>
### Now
1. <id> <title> - 13/18 (U3 V2 R2 B1) | <reason> | evidence: <source>
### Next / Later / Blocked (blocker -> owner) / Park candidates
### Disagreements with existing priorities
### Unverified
```

Worker role: one JSON object matching `schemas/output.schema.json`, nothing else.

## Failure handling

- **No task source found** — ask for a list or a path; in worker role return
  `status: blocked` naming the missing input.
- **Tracker unreachable** (`gh` missing, not authenticated, offline) — rank
  from files only, `status: partial`, list the tracker in `unverified`.
- **No goals stated** — score Value from the README/roadmap and say so; ask
  the user to name the goal if it changes the top 3.
- **Unexpected input** (a single task, a spec, prose with no tasks) — say it
  is not a task set and suggest `/build-plan` or `/specify` instead.
- **Dependency cycle** — report it as a blocker; do not break it.

## Examples

- *Normal:* "/prioritise the v2 milestone" → 18 issues scored, 3 Now (CI red
  on main first, it unblocks 4), 2 Blocked on a pending design decision.
- *Missing context:* no tracker, no roadmap → asks for the list; scores what
  is pasted, deadlines `unverified`.
- *Unexpected input:* a single feature spec → nothing to rank; offers `/build-plan`.

## Notes

- **Never fabricate** a deadline, a blocker or a CI state. Unknown is valid.
- A rank is a recommendation. The user's order wins; record it and move on.
- Hand off: `/parallel-plan` splits the Now bucket, `/blockers` chases the
  Blocked bucket, `/weekly-review` revisits the ranking.
