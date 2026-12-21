---
name: lessons-learned
description: >-
  Convert delivery experience into reusable practices: scope one episode (a
  sprint, a PR, a release, an incident, a multi-agent run), gather what
  actually happened from git, PRs, CI and the project's logs, and turn each
  surprise into a lesson with a trigger, a practice and the evidence behind
  it. Rejects platitudes, dedupes against lessons already recorded, and routes
  each one to where it will change behaviour. Use when the user types
  /lessons-learned, or says "what did we learn", "retro", "retrospective",
  "post-mortem this sprint", "capture the lessons", "what should we do
  differently", or after /goodnight, a release or an incident. Works in any
  project and supports worker role in multi-agent runs.
---

# Lessons learned — experience into practice

A lesson is only worth keeping if it changes what an agent does the next time
the same situation appears. This skill reads what a delivery actually did,
finds where it diverged from the plan, and writes each divergence as
**when <trigger>, do <practice>, because <evidence>**. It does not fix the
problem (`/kaizen` proposes measured improvements), record a decision
(`/decision-log`) or store plain facts (`/remember`). It follows the
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the lessons-learned skill on <episode>, <from> to <to>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). Lessons are dated by it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` and project memory for: an
  existing **lessons store** (`LESSONS.md`, `docs/lessons/`, a retro folder, a
  memory index), where **sprint logs, worklogs, judgement logs and RCAs** live,
  commit and PR conventions, and who may edit the project instructions.
  Project rules win. Note where **project memory** lives (the path the
  instructions or a memory index name); step 5 searches it too.
- Defaults if the project has none: report at
  `tasks/lessons-learned/<YYYY-MM-DD>-<slug>.md`, store at
  `tasks/lessons-learned/lessons.md`. A worker writes only the path it was given.

## 1. Scope the episode

- Name it and pin its bounds: a date range, a commit range (`<base>..<head>`),
  a PR list, a sprint log, or one incident. Record the last commit inside the
  bounds (`git rev-list -1 --before="<to> 23:59:59" HEAD`, or `<head>` of a
  commit range) as `head_sha`, and
  `git rev-parse HEAD` as `repo_head_sha` only if it differs.
- No bounds given: since the last store entry, else the last 7 days; say which.
- Write down the **intended outcome** first (sprint goal, PR body, spec,
  `/build-plan` file). A lesson is a gap between intent and result; without
  the intent you can only list events.

## 2. Gather what happened

Read each source; list any you cannot reach. In the `git log` commands write
`<from>` as `"YYYY-MM-DD 00:00"` and `<to>` as `"YYYY-MM-DD 23:59"`: with a bare
date git uses the current time of day and drops commits at both ends.

- Commits: `git log --since=<from> --until=<to> --format="%h %ad %s" --date=short`.
  For a commit range use `git log <base>..<head> --format=...` instead of the dates.
- Rework signals: `git log --since=<from> --until=<to> -i --grep=revert --grep=fixup --grep=hotfix --oneline`
  (several `--grep` match any of them), and files churned most:
  `git log --since=<from> --until=<to> --name-only --format= | grep -v "^$" | sort | uniq -c | sort -rn | head`
  (PowerShell: pipe to `Where-Object { $_ } | Group-Object | Sort-Object Count -Descending | Select-Object -First 10`).
- PRs: `gh pr list --state all --limit 100 --search "updated:>=<from>" --json number,title,state,mergedAt`,
  then `gh pr view <n> --comments` for review findings and re-requested changes.
- CI: `gh run list --status failure --created "<from>..<to>" --limit 100 --json databaseId,name,headBranch,conclusion,createdAt`,
  then `gh run view <id> --log-failed` for the failing step of any run a lesson
  cites. Add `-w <workflow>` to narrow to one workflow.
  Both `gh` lists stop at their `--limit`; if the count equals it, say the list may be truncated.
- The project's own records: sprint and judgement logs, worklog entries,
  handovers, RCAs, and `tasks/` outputs from `/verify`, `/agent-review`,
  `/integration-review`, `/ci-triage`.

## 3. Find the surprises

For each item, ask: what was expected, what happened, what it cost (time,
rework, a revert, a red build, a wrong claim). Keep the ones with a cost or an
unexpected win. Typical sources of lessons:

| Signal | Ask |
| --- | --- |
| A revert, hotfix or fixup commit | What would have caught it before merge? |
| A review comment repeated on two PRs | Which rule did the author not know? |
| A CI failure that passed locally | What differs between the two runs? |
| A claim later found false (handover, summary) | Which check would have shown it? |
| Two workers editing the same file | What did the plan miss about the split? |
| Something faster than planned | What made it work, and can it be repeated? |

Each surprise needs at least one evidence item you actually read (a SHA, a PR
comment, a log line). Without one it goes in `unverified`, not in a lesson.
A lesson resting only on a log's own account of events (not git, a PR or CI)
is at most `medium`; say so in `unverified`.

## 4. Write each lesson

- Form: **trigger** (the situation, specific enough to recognise), **practice**
  (an action an agent can take), **why** (the evidence, linked). Example:
  "When a test reads the clock, pin the date in the test, because PR 41 passed
  on Friday and failed on Monday (run 8812)."
- Reject and list under `rejected` anything that names no trigger or no
  action ("communicate better", "be more careful", "test more"), blames a
  person, or rests on one guess about cause.
- `kind`: `start`, `stop`, `keep` (worked, repeat it) or `change`. Confidence:
  `high` (cause shown), `medium` (plausible, one instance), `low` (suspected).

## 5. Dedupe and count recurrence

- Search the store, the project instructions and project memory for the same
  trigger, once per lesson, with two or three synonyms (`line ending`, `CRLF`,
  `eol`): `grep -rniE "<word>|<synonym>|<synonym>" <store> CLAUDE.md AGENTS.md <memory path>`
  (PowerShell: `Select-String -Pattern "<word>|<synonym>" -Path <store>,CLAUDE.md,AGENTS.md`).
  Leave out files that do not exist. Not `git grep`: the store may be untracked, ignored or outside the repository.
  Exit code 1 from `grep` means no match, not an error.
- Set `seen_before: false` only after that search. A hit in `CLAUDE.md` counts
  even if the wording differs. If the project has a memory you could not reach,
  `false` means "not found in what was searched": name the unsearched source in
  `unverified`.
- Already recorded: add no new store row; emit the lesson with
  `recurrence.seen_before: true`, `existing_ref` set to the matching entry and
  `count` updated. A rule that exists and was broken again is a stronger
  lesson about **why the rule was not seen**, not a repeat of the rule.
- Seen twice or more: route to `/kaizen` with the instances as its baseline.

## 6. Route each lesson

| Lesson is | Destination |
| --- | --- |
| A practice for this project | Append to the lessons store |
| A rule every session must obey | `/remember` (kind rule, store instruction-file; it checks the size limit and dedupes) |
| Preventable by a check (test, lint, CI step, hook) | `/kaizen` with the proposal |
| A recurring multi-step workflow | `/skill-builder` |
| A choice with alternatives and rationale | `/decision-log` |
| A plain fact about the project | `/remember` |

Lead role: re-read the store right before writing, append rows only (never
rewrite past entries), write the report, then hand instruction-file rules to `/remember`.

## Side effects

- Reads git history, local logs and `tasks/` files; read-only `gh` calls.
  Lead only: writes the report and appends to the lessons store.
- No commits, pushes or PR comments. Workers write only their assigned path.

## Approval boundaries

- lessons-learned does not edit `CLAUDE.md`, `AGENTS.md`, a README rule or
  project memory itself; it hands them to `/remember`, which needs the user's yes.
- Read logs outside the repository only where the project instructions point.
- No lesson quotes credentials, private logs, client data or a named person's
  fault into an artifact.

## Multi-agent use

- **Worker:** given an episode slice and a schema, do steps 2-5 for that slice
  and return one JSON object valid against `schemas/output.schema.json`, no
  prose. Given the whole episode, also do steps 1 and 6 and fill every field.
  Store appends, instruction edits and hand-offs go in `needs_lead`.
- **Lead:** scopes the episode and states the intended outcome (step 1),
  merges the workers' lessons, runs step 6 and owns every write.
- **Unit of fan-out:** one slice of evidence: one PR, one sprint day, one
  incident, or one worker's output from an orchestrated run. Up to about
  five PRs or one day of work, run as a single agent.
- **Pipeline then barrier:** extract and challenge run per slice as a
  pipeline; the lead needs a barrier before consolidation, because the same
  lesson usually appears in several slices and dedupe needs them all.
- **Verify:** a second agent, given only each lesson and its evidence
  references, re-reads every reference and rejects lessons the evidence does
  not show or that name no trigger and action. Rejected ones drop to `rejected`.
  Read-only throughout, so no worktree isolation is needed.

```js
export const meta = { name: 'lessons-learned', description: 'Turn a delivery episode into reusable practices', phases: [{ title: 'Extract' }, { title: 'Challenge' }, { title: 'Consolidate' }] }
const { episode, intent, slices, schema } = args
phase('Extract')
const checked = (await pipeline(slices,
  s => agent(`role: worker. /lessons-learned steps 2-5 on slice ${s.id} (${s.kind}: ${s.ref}) of "${episode}". Intended outcome: ${intent}. Read-only.`,
    { label: `extract-${s.id}`, phase: 'Extract', schema }),
  r => r && agent(`role: worker. Re-read every evidence reference in this output. Move to rejected any lesson the evidence does not show or that lacks a trigger and an action; keep scope as given; return the corrected object: ${JSON.stringify(r)}`,
    { label: `challenge-${r.result.scope.slice ?? r.result.scope.episode}`, phase: 'Challenge', schema })
)).filter(Boolean)
phase('Consolidate')
const merged = await agent(`role: worker. Merge and dedupe these slice results for "${episode}"; count recurrences; propose a destination for each lesson; keep every rejected item: ${JSON.stringify(checked.map(c => c.result))}`,
  { label: 'consolidate', phase: 'Consolidate', schema })
log(merged ? `${merged.result.lessons.length} lessons from ${checked.length}/${slices.length} slices; lead appends and asks before instruction edits` : 'consolidate failed; lead merges the checked slices by hand')
```

## Output

Lead role: a markdown report with **Episode** (bounds, SHA, intended outcome) ·
**Lessons** table (id, kind, trigger, practice, evidence, confidence,
destination) · **Recurring** with the existing reference · **Handed to
/remember** (instruction-file rules) · **Rejected** with reasons ·
**Unreachable sources** · **Needs you**. Worker role, or a lead given a schema:
the JSON in [schemas/output.schema.json](schemas/output.schema.json), with the
report path in `artifacts`. The sections map onto it: Recurring is each
lesson's `recurrence`, Handed to /remember is `destination: project-instructions`,
Needs you is `needs_lead`.

## Failure handling

- **No intended outcome found:** list events and surprises, mark every lesson
  `low`, `status: partial`, and ask for the goal (or suggest `/specify` next time).
- **Unreachable sources** (`gh` not authenticated, vault not mounted, a CI
  provider without an API): use git and local files, list the rest in
  `unverified`, `status: partial`.
- **No JSON Schema validator** (the usual case): check required keys by hand
  and say so in `unverified`.
- **Unexpected input** (a range with no commits, a PR from another repo, a
  request to blame someone): say so, narrow to what the evidence supports,
  carry on.

## Examples

- *Normal:* "/lessons-learned for last week's sprint" → 23 commits, 2 reverts,
  1 flaky CI job; 3 lessons (pin dates in clock-reading tests, stack PRs that
  touch the same router, keep the review-first step that caught a bad
  migration), 1 recurrence routed to `/kaizen`, 2 platitudes rejected.
- *Missing context:* "what did we learn?" with no log or goal → last 7 days,
  lessons marked low, goal requested.
- *Unexpected input:* "lessons from PR 99" where PR 99 is open with no
  reviews → nothing has happened yet to learn from; report that and stop.

## Notes

- **Never fabricate.** A cause you inferred is a hypothesis; say so and keep
  confidence low. No SHA, comment or run you did not read.
- Fewer, sharper lessons beat a long list; wins count too (`kind: keep`).
