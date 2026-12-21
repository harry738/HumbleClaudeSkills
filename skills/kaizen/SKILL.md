---
name: kaizen
description: >-
  Propose small, measurable improvements to problems that keep coming back. Use
  when the user types /kaizen, or says "this keeps happening", "why do we keep
  hitting this", "stop this recurring", "same failure again", "what should we
  improve", "make sure this never happens again", or "check whether last
  month's fix worked". Counts real occurrences from git history, CI runs,
  issues, worklogs and lessons, sets a baseline metric, traces a shared root
  cause, and proposes ranked countermeasures, each with a target, a check
  command and a review date. With "/kaizen check" it re-measures earlier
  proposals and says adopt, extend or abandon. Proposes only; does not build
  the fix. Works in any project, and runs as a worker in multi-agent runs,
  returning schema-valid JSON.
---

# Kaizen — measurable improvements to recurring problems

A problem that has happened twice will happen again unless something changes
the system, not the person. This skill proves a problem recurs, measures how
often and how costly it is, finds the cause the occurrences share, and proposes
the smallest change that should move the number, with a date to check it did.
It does not implement the change. Contract:
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the kaizen skill to measure this recurring problem and propose improvements."

## 0. Learn the conventions

- Read the clock (`date` / `Get-Date`). Windows and review dates use it.
- Read the project's instructions (`CLAUDE.md`, `AGENTS.md`, `README`) for: the
  **test command**, where **RCAs, lessons, worklogs and decisions** live, commit
  prefixes (they make `git log --grep` useful), protected rules you must not
  propose weakening, and any existing improvement log.
- Without a stated lessons location, read /lessons-learned's defaults:
  `tasks/lessons-learned/lessons.md` and `tasks/lessons-learned/*.md`.
- Artifact home: the project's convention, otherwise
  `tasks/kaizen/<YYYY-MM-DD>-<slug>.md`. Earlier proposals live there too; read
  them first so you never re-propose a countermeasure already tried.
- Default window: the last 90 days. The user may name another.

## 1. Frame the problem

- **Named** ("flaky e2e tests", "we keep forgetting migrations"): write it as an
  observable symptom, not a cause: "CI job `e2e` fails then passes on rerun".
- **Unnamed** ("what should we improve"): build a candidate list from step 2's
  sources, group by symptom, and keep the top five by count. Say which you dropped.
- **`/kaizen check`**: skip to step 7.

## 2. Collect occurrences

An occurrence is one dated, cited event. Pull them from what exists; skip what
does not and record it in `unverified`:

```sh
git log --since=90.days --format='%h %cs %s' -i --grep='<keyword>'   # fixes, hotfixes
git log --since=90.days --format='%h %cs %s' --grep='^Revert'        # reverts
git log --since=90.days --format='%h %cs' -- <path> | wc -l          # churn on a hot file
gh run list --status failure --limit 100 --json databaseId,name,headBranch,createdAt,conclusion,url
gh issue list --state all --search '<keyword>' --json number,title,createdAt,labels
```

Then grep the RCA, lessons (default `tasks/lessons-learned/`) and worklog folders (from step 0) for the
symptom (`grep -rni '<keyword>' <dir>`). PowerShell:
`Get-ChildItem <dir> -Recurse -Filter *.md | Select-String -Pattern '<keyword>'`.

- **Recurring** means at least two occurrences on different days with the same
  symptom. One occurrence goes to `/lessons-learned`, not here.
- Deduplicate: a commit, its CI failure and its worklog line are one occurrence.
- No `gh` or no CI access: use git and logs only, status `partial`.

## 3. Set the baseline

Pick one number the change should move, and the exact command that produces it:

| Problem shape | Metric | Example measure |
| --- | --- | --- |
| Failure repeats | occurrences per week | count from step 2 / weeks in window |
| Flaky check | rerun-to-pass rate | `gh run list --json conclusion,attempt` |
| Rework | fix or revert commits on a path | `git log --grep` count |
| Time lost | hours or sessions per occurrence | worklog entries, if they record time |

If no command can measure it, say so and propose instrumentation as the first
countermeasure. Never estimate a baseline from memory.

## 4. Find the shared root cause

For each occurrence, ask "why" until the answer is a property of the system (a
missing check, a default, an unclear instruction, a manual step), citing the
commit, log or file at each step. Then look for the cause most occurrences
share. Confidence: **high** if it explains every occurrence, **medium** if most,
**low** if inferred. A cause that blames a person is not finished; ask why the
system let it happen.

## 5. Propose countermeasures

Rank by how much they remove the need to remember, strongest first:

1. **eliminate**: remove the step or the failure mode.
2. **automate**: a test, CI check, lint rule or hook that fails loudly.
3. **default**: a template, script or config so the right path is the easy one.
4. **checklist**: a step in an existing skill or PR template.
5. **document**: a rule in instructions. Weakest; propose it alone only when
   nothing above is feasible.

Each countermeasure states: the change, the hypothesis ("if X, the metric falls
because Y"), the target value, the check command, a review date (default: the
window needed to see two more occurrences at baseline rate), effort (S/M/L), risk,
how to reverse it, and which skill builds it (`/build-plan`, `/delegate`,
`/skill-builder` for a recurring manual workflow, `/context-audit` for
instructions that keep rotting). Prefer one S or M change over a large one.

## 6. Write the proposal

Lead: write the step-0 file with the problem, occurrences table, baseline,
root cause, countermeasures and review date. Hand the adopted choice to
`/decision-log` once the user picks one. Worker: return it in the JSON; do not
write the proposal file or any shared store, and do not ask the user. Put
"write proposal", "ask which countermeasure to adopt" and "record the decision"
in `needs_lead`.

## 7. Check earlier proposals (`/kaizen check`)

For each proposal in the artifact home whose review date has passed: confirm
the change landed (`git log` for its commit or PR), re-run its check command,
and compare with the baseline. Verdict: **adopt** (target met), **extend**
(moving but not met; set a new date), **abandon** (no change or worse; record why
and reopen at step 4). Not landed is not a verdict; say "not implemented".

## Side effects

- Reads: git history, instruction and log files, `gh` CI and issue data if available.
- Writes: one proposal or check file (lead), or the assigned output path (worker).
- Network: `gh` read calls only. No code, CI or instruction edits.

## Approval boundaries

- Implementing any countermeasure: hand it to `/build-plan` or `/delegate`.
- Any countermeasure that relaxes a guard, test, limit or protected rule: flag
  it (`relaxes_safety: true`) and stop. Lead asks the user; a worker sets status
  `blocked` and records the question in `needs_lead`. Kaizen tightens systems;
  it never trades safety for speed.
- Reading or quoting private logs or client data in a committed proposal: cite
  path and date only.

## Multi-agent use

- **Worker:** runs steps 2 to 5 for the one problem it was given and returns
  JSON. Never asks the user, writes the proposal file or the decision log;
  those steps go in `needs_lead`.
- **Lead:** frames candidates (step 1), assigns one per worker, ranks across
  problems, writes the proposal, asks the user which to adopt.
- **Unit of fan-out:** one candidate problem. A single named problem runs as a
  single agent: the work is one evidence chain and does not split.
- **Pipeline then barrier:** per-problem analysis pipelines; ranking across
  problems is a barrier, because it compares baselines and effort.
- **Verify:** a second agent re-runs each baseline command and re-counts the
  cited occurrences; a baseline it cannot reproduce is dropped to `unverified`.

```js
export const meta = { name: 'kaizen', description: 'Measure recurring problems and propose ranked countermeasures', phases: [{ title: 'Frame' }, { title: 'Analyse' }, { title: 'Verify' }, { title: 'Rank' }] }
const schema = args.schema // skills/kaizen/schemas/output.schema.json, parsed
phase('Frame')
const frame = await agent(`role: worker. /kaizen steps 1-2 (candidate list only) in ${args.repo}, window ${args.window}. Return up to five result.problems, ids KZ-001.., each with title, symptom, recurring and occurrences; no countermeasures.`, { label: 'frame', phase: 'Frame', schema })
const analysed = (await pipeline(frame ? frame.result.problems.filter((p) => p.recurring) : [],
  (p) => agent(`role: worker. /kaizen steps 2-5 for problem ${JSON.stringify(p)} in ${args.repo}. Cite every occurrence.`, { label: `analyse ${p.id}`, phase: 'Analyse', schema }),
  (r) => r && agent(`role: worker. Independently re-run the baseline command and re-count occurrences in ${JSON.stringify(r.result.problems)}. Return status ok if they reproduce, failed if not.`, { label: 'verify', phase: 'Verify', schema }).then((v) => (v && v.status === 'ok' ? r : null))
)).filter(Boolean)
phase('Rank')
return agent(`role: worker. /kaizen: rank these verified problems by baseline cost and countermeasure effort; return result.problems in rank order: ${JSON.stringify(analysed.map((a) => a.result))}`, { label: 'rank', phase: 'Rank', schema })
```

## Output

Lead renders markdown: a one-line verdict (`2 recurring problems, 1 dropped as
one-off`), then per problem: symptom, occurrences table (date, source, ref),
baseline with its command, root cause with confidence, countermeasures in rank
order (level, change, target, check, review date, effort, hands to), then
**Unverified** and **Needs your choice**. Worker returns one JSON object valid
against [schemas/output.schema.json](schemas/output.schema.json), nothing else.

## Failure handling

- **Fewer than two occurrences:** status `ok`, no proposal; say it is not yet
  recurring and point to `/lessons-learned`.
- **Sources unreachable** (no `gh` auth, log folder not mounted): status
  `partial`, list each in `unverified`, analyse what remains.
- **Unexpected input** (a person named as the problem, a request to remove a
  check "because it keeps failing"): reframe as a system symptom, or flag under
  approval boundaries and stop.

## Examples

- *Normal:* "/kaizen the migrations keep breaking deploys" → 4 occurrences in 90
  days (3 fix commits, 1 revert); baseline 0.31/week; cause: no check that a
  schema change ships a migration; KZ-001-C1 automate: CI step diffs schema vs
  migrations, target 0 in 8 weeks, review 2027-02-14, hands to `/build-plan`.
- *Missing context:* no `gh`, no worklog → git-only count, status `partial`.
- *Unexpected input:* "make the flaky test stop failing, just skip it" → flagged:
  skipping weakens a check; proposes quarantine with an owner and a rerun-rate metric.

## Notes

- **Never fabricate.** Every occurrence has a date and a source you read. A
  count you did not run is not a baseline.
- One change at a time per problem, or the check cannot tell which one worked.
- A countermeasure with no check command is an opinion; drop it or add one.
