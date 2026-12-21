---
name: weekly-review
description: >-
  Summarise one week of progress and propose next week's priorities. Use when
  the user types /weekly-review, or says "weekly review", "what did we ship this
  week", "week in review", "end-of-week summary", "plan next week" or "how did
  the week go". Reads git history, merged and open PRs, the worklog and last
  week's review for the chosen window, scores planned-versus-done, and lists
  carry-overs, blockers and up to five candidate priorities. Works in any
  project, or across explicitly registered projects, and supports the worker
  role in multi-agent runs (one worker per project, the lead merges).
---

# Weekly Review — progress and next-week priorities

Looks back over one week and forward to the next. The core of it is
**planned versus done**: what last week's review (or plan) said would happen,
what actually merged, and why the gap exists. It reports from evidence, then
proposes priorities; it does not rank the whole backlog (`/prioritise`) or chase
cross-project dependencies (`/blockers`), and it does not extract lessons
(`/lessons-learned`).

**Announce at start:** "I'm using the weekly-review skill for the week <start> to <end>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). The default window is
  the 7 days ending today; the user may name another ("since Monday", "last
  sprint"). Write the window as two ISO dates, both days included, and use
  them everywhere below. Name the timezone the day boundaries use (the
  project's, else the machine's), put its offset in `<offset>` below (`+00:00`)
  and quote it in the evidence. If `<end>` is before today the review is
  **retrospective**: read state and measure ages as of `<end>`, not today.
- Read `CLAUDE.md` / `AGENTS.md` / `README` and project memory for: the
  **worklog or journal** path and format, the **roadmap or backlog** file,
  **PR and branch conventions**, the **test command**, and where reviews are
  kept. Default home: `tasks/weekly-review/<YYYY-MM-DD>-week.md`.
- **Scope.** One project by default (the current repository). For several,
  use only the `/portfolio` registry (a path given, one named in project
  instructions, else `~/.claude/portfolio/projects.yaml`); never scan the disk
  for repositories. A project not in the registry is out of scope.

## 1. Find last week's commitments

- Open the most recent earlier review in the review folder and take its
  **Next-week priorities** list. If there is none, use the sprint plan, the
  roadmap rows marked for this period, or the first worklog entry of the week.
- If the baseline was itself written inside the window, planned and done are
  the same week: set `baseline_in_window`, say so in the headline and ask the
  user to confirm the priorities as next week's baseline.
- No commitments anywhere: say so. The review still runs, but planned-versus-done
  is reported as "no baseline" rather than invented from what got done. Without
  an earlier review, how many weeks an item has carried is unknown: omit it.

## 2. Collect what happened (read-only)

Run per project, with `<start>` and `<end>` from step 0. First read the default
branch from `git symbolic-ref --short refs/remotes/origin/HEAD` (prints
`origin/<default>`), not from memory; if that ref is unset, use
`gh repo view --json defaultBranchRef --jq .defaultBranchRef.name`.

```sh
git fetch --all --prune
git log --since="<start>T00:00:00<offset>" --until="<end>T23:59:59<offset>" --no-merges --pretty='%h %ad %an %s' --date=short origin/<default>
git log --since="<start>T00:00:00<offset>" --until="<end>T23:59:59<offset>" --merges --oneline origin/<default>
gh pr list --state merged --search "merged:<start>..<end>" --limit 500 --json number,title,mergedAt,author
gh pr list --state open --limit 500 --json number,title,isDraft,updatedAt,reviewDecision
gh run list --branch <default> --created "<start>..<end>" --limit 200 --json databaseId,workflowName,conclusion,headSha,createdAt
gh issue list --state closed --search "closed:<start>..<end>" --limit 500 --json number,title
```

`gh` reads bare dates as UTC; for another zone give its ranges the same full
timestamps. If a result has exactly the limit's count, raise it or split the
range rather than report a truncated number. A non-zero exit is an unreachable
source, not an empty week. Count without a pipe, which hides the exit code:
`git rev-list --count` with the same options, and `gh ... --json number --jq length`.

**Retrospective window.** `--state open` returns today's PRs. PRs open at `<end>`
are the sum of `gh pr list --state open --search "created:<=<end>"` and
`gh pr list --state all --search "created:<=<end> closed:><end>"` (merged ones
included), each with `--limit 500 --json number,title,isDraft,createdAt,closedAt`.

- Read the week's worklog entries, decision records and incident notes.
- CI: use the run list above. Report every failed or cancelled run in the
  window with its commit, not just the latest few; the count comes from the
  rows. Give a cause only if a log or the run shows it; otherwise repeat it as a
  claim from the worklog and put it in `unverified`.
- No `gh`, or not a GitHub remote: use `git log` alone and mark PR and issue
  data as unverified. Never estimate a PR count.
- Count from command output only. Quote the command beside each number.

## 3. Score planned versus done

For each commitment from step 1, assign exactly one state with a pointer:

| State | Means | Evidence needed |
| --- | --- | --- |
| done | the stated change is on the default branch | PR number or commit hash |
| superseded | met by a different merged change (e.g. PRs closed for one combined PR) | the merged ref that replaced it |
| partial | some of it merged, the rest open | merged ref + open PR or branch |
| unverifiable | the deliverable lives outside the repo (a deploy, a document elsewhere) | where it lives and why it cannot be checked |
| slipped | not started or not merged, including "only logged or noted" | why, from the worklog or PR thread if recorded |
| dropped | deliberately abandoned | the decision that dropped it |

"Done" means merged, not "PR opened", "logged" or "said finished in chat". Then list
**unplanned work**: merges that match no commitment. A week of mostly unplanned
work is a finding, not a failure; name what pulled the time.

## 4. Carry-overs and blockers

- Carry-over: every `partial` and `slipped` item, plus open PRs untouched for
  more than 3 days (`updatedAt`) and drafts older than the window. In a
  retrospective window use age from `createdAt`: `updatedAt` is today's value.
- Blockers: items waiting on a person, a decision, a review or a failed CI run.
  Name who or what it waits on. Cross-project dependencies go to `/blockers`
  (if installed; otherwise list them under Blockers).

## 5. Propose next week's priorities

- Up to **five**, each with: one-line goal, why now (deadline, carry-over,
  unblocks others, risk), the evidence pointer, and an acceptance line.
- Carry-overs come first unless there is a recorded reason to drop them.
- Proposals, not commitments: the user confirms them. For a full ranked
  backlog, hand the list to `/prioritise`; to split confirmed work across agents,
  hand it to `/parallel-plan`. Gaps with a cost (a revert, a slipped item, a red
  build) -> `/lessons-learned` with this week as the episode; a carry-over that
  appears in two or more reviews -> `/kaizen`. Name these hand-offs only if
  installed.

## 6. Write and report

- Render the review (see Output). In lead role, write it to the review file
  once the user has seen it. If the file exists, re-read it and append a dated
  revision rather than overwrite.
- If the project keeps a worklog, add a one-line pointer to the review; a
  review is not a substitute for the daily entry.

## Side effects

- `git fetch` updates remote-tracking refs only. Every `gh` call is a read.
- Writes: the review file, and an optional worklog pointer line. Both are
  **lead-only**. A worker writes only the output path it was given, if any.
- No commits, pushes, PR comments, issue edits, labels or messages.

## Approval boundaries

- Ask before committing the review file, posting it anywhere (PR, chat channel,
  issue) or sending it to anyone.
- Ask before reading a project not in the registry, even if the user mentions it.
- Next-week priorities are never written into the roadmap or backlog by this
  skill; the user (or the project's own roadmap process) does that.

## Multi-agent use

Follows [the multi-agent contract](references/multi-agent-contract.md).

- **Worker:** given one project as its slice, runs steps 0 to 4 and returns
  the JSON envelope with `result.projects` holding that project; the lead does
  step 5. Given the whole job (no slice named), it runs steps 0 to 5 and fills
  `next_week_priorities`. Either way it does not write the review file or the
  worklog or ask the user; those go in `needs_lead`. Before returning, count
  the states in the summary from the `planned_vs_done` rows.
- **Lead:** assigns projects, merges worker results, runs step 5 across all of
  them (priorities compete for the same week), writes the review.
  In a workflow, the main session does the writes from the merge agent's `needs_lead`.
- **Unit of fan-out:** one registered project per worker. A single project runs
  as a single agent: the reads are cheap and serial.
- **Barrier:** collection is a pipeline (each project verified as it arrives);
  priority-setting is a barrier, because it needs every project at once.
- **Verify step:** an independent agent re-runs the quoted commands for each
  project and checks every `done` claim against `git log origin/<default>`.
  Claims that fail move to `unverified`.

```js
export const meta = { name: 'weekly-review', description: 'Weekly review across registered projects', phases: [{ title: 'Collect' }, { title: 'Prioritise' }] }
const schema = args.schema  // contents of schemas/output.schema.json
phase('Collect')
const checked = await pipeline(args.projects,
  (p) => agent(`role: worker. Run /weekly-review steps 0-4 for ${p.path}, window ${args.start}..${args.end}. Return JSON only.`,
    { label: `collect ${p.name}`, phase: 'Collect', schema }),
  (r) => r && agent(`role: worker. Re-run the commands quoted in this weekly-review result and confirm each 'done' item is on the default branch. Move failures to unverified. Return the corrected JSON.\n${JSON.stringify(r)}`,
    { label: 'verify', phase: 'Collect', schema }))
phase('Prioritise')
const reviews = checked.filter(Boolean)
log(`${reviews.length} of ${args.projects.length} projects collected`)
return agent(`role: worker, integration owner for step 5 of the weekly-review skill (read-only; write nothing, ask no one). Merge these results, run step 5 across all projects, return JSON only; put writing the review file and the worklog pointer in needs_lead.\n${JSON.stringify(reviews)}`,
  { label: 'merge', phase: 'Prioritise', schema })
```

## Output

Lead renders markdown in this order: **Window** (dates, projects) · **Headline**
(two sentences) · **Planned vs done** (the step 3 table) · **Shipped** (merged
PRs and notable commits, with refs) · **Unplanned work** · **Carry-overs** ·
**Blockers** (who or what each waits on) · **Next-week priorities** (numbered,
with acceptance lines) · **Not verified** (sources unreachable). Worker role
returns one JSON object valid against
[`schemas/output.schema.json`](schemas/output.schema.json), nothing else.

## Failure handling

- **No baseline commitments:** run anyway; mark planned-versus-done "no baseline"
  and suggest the user confirm this review's priorities as next week's baseline.
- **Unreachable source** (no `gh` auth, remote down, worklog on another
  machine): continue with what is reachable, set `status: partial`, list each
  missing source in `unverified`.
- **Empty week** (no commits, no merges): report it plainly, check that the
  window and branch are right, and do not pad the review.
- **Unexpected input** (a window in the future, an unregistered project, a
  branch that does not exist): stop and ask in lead role; return
  `status: blocked` with the reason in worker role.

## Examples

- *"/weekly-review"* in a repo with last week's review: 4 commitments, 2 done
  (#41, #44), 1 partial, 1 slipped (waiting on a design decision), 3 unplanned
  fixes; five priorities with the slipped item first.
- *"weekly review"* in a repo with no reviews, no worklog and no `gh`: git-only
  summary, planned-versus-done "no baseline", PR data in Not verified,
  `status: partial`.
- *"review the week for ~/clients/acme"* when acme is not registered: asks
  whether to add it to the registry first; reads nothing there until approved.

## Notes

- **Never fabricate.** No count, merge or CI state that a command did not show.
  "Probably shipped" is `unverified`, not `done`.
- Keep it to one screen per project. Link PRs and commits instead of retelling them.
- Mark which items are carry-overs for the second week running; three weeks
  running is worth asking whether the item should be dropped.
