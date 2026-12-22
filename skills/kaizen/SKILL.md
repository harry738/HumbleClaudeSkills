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
the system, not the person. This skill proves a problem recurs, measures it,
finds the shared cause, and proposes the smallest change that should move the
number, with a date to check it did. It does not implement it. Contract:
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
- Default window: the last 90 days. The user may name another. A source younger
  than the window (a new workflow) is measured from the day it reached the
  default branch (`git log --first-parent --reverse --format=%cs <default branch> -- <workflow file>`, first row;
  drop earlier branch runs); record that date as `window.measured_from` and
  divide by its age, not the window's.
- Read uncommitted lessons or worklog files and list them in `unverified`.

## 1. Frame the problem

- **Named** ("flaky e2e tests", "we keep forgetting migrations"): write it as an
  observable symptom, not a cause: "CI job `e2e` fails then passes on rerun".
- **Unnamed** ("what should we improve"): build a candidate list from step 2's
  sources, grouped by symptom. For each, record its total count, its count in the
  last 28 days (`recent_count`) and whether it blocks work (`blocks_work`: a
  required check (`gh pr checks <n> --required`), a failed deploy, lost time). Fill both for a named problem too. Keep five: blocking and
  still-happening first, then by recent count. Every starter-command group with
  10 or more rows is either kept or listed in `dropped`.
  Starters: `gh run list --status failure --created '>=<from>' --limit 1000 --json name --jq '{total:length,by:(group_by(.name)|map({name:.[0].name,n:length})|sort_by(-.n))}'`
  (if `total` equals the limit, narrow `--created` and add the parts)
  and `git log --since=90.days --format=%s | sed -E 's/[0-9]+/N/g' | sort | uniq -c | sort -rn | head`.
- **`/kaizen check`**: skip to step 7.

## 2. Collect occurrences

An occurrence is one dated, cited event. Pull them from what exists; skip what
does not and record it in `unverified`:

```sh
git log --since=90.days --format='%h %cs %s' -i --grep='<keyword>'   # fixes, hotfixes
git log --since=90.days --format='%h %cs %s' --grep='^Revert'        # reverts
git log --since=90.days --format='%h %cs' -- <path> | wc -l          # churn on a hot file
gh run list --workflow <name> --status failure --created '>=<from>' --limit 1000 --json databaseId,headBranch,createdAt,url
gh issue list --state all --search '<keyword>' --limit 200 --json number,title,createdAt,labels
```

Then grep the RCA, lessons and worklog folders (step 0) for the symptom
(`grep -rni '<keyword>' <dir>`; PowerShell: `Get-ChildItem <dir> -Recurse -Filter *.md | Select-String '<keyword>'`).

- **Recurring** means at least two occurrences on different days with the same
  symptom. One occurrence goes to `/lessons-learned`, not here.
- A run can fail in several jobs. Before naming a cause, list them:
  `gh run view <id> --json jobs --jq '[.jobs[]|select(.conclusion=="failure")|.name]'`.
  Read the log of each and put them all in `failed_jobs`. The run is an
  occurrence of every failed job's problem: it counts in `explains` if the cause
  accounts for this problem's job, whatever else failed.
- A commit, its CI failure and its worklog line are one occurrence.
- `gh` lists silently drop rows past `--limit`. If the count equals it, narrow
  with `--created`; run a rate command once with `--jq length` first.
- No `gh` or no CI access: use git and logs only, status `partial`.

## 3. Set the baseline

Pick one number the change should move, and the exact command that produces it.
Choose the unit of count (a failing run, a failing day, an advisory; prefer the
day when reruns inflate runs) and use the same one for the baseline, the
occurrence rows and `root_cause.explains`. The
command must print `value` itself, division included (weeks = days/7, as a number), over fixed start and end
dates, so a checker gets the same number later. Failing days per week over 12.9
weeks: `gh run list --workflow <name> --status failure --created '<from>..<to>' --limit 1000 --json createdAt --jq '([.[].createdAt[:10]]|unique|length)/12.9'`.
For a git count, append `| wc -l | awk '{printf "%.2f\n", $1/12.9}'`.

Then run the same command over the last 28 days (`$(date -d '27 days ago' +%F)..$(date +%F)`, divisor 4),
or since the last fix if that was 7 to 27 days ago (divisor days/7). Record it as `current_value`, its start date
in `current_from`. It is the rate to beat; under half of `value` means the main episode is over. At 0 the problem
has stopped: propose nothing except "Future only:" changes (step 5).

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
**low** if inferred. `explains` counts a row only if the cause accounts for
everything that failed in this problem's job (each package, test or advisory), whatever other
jobs failed; the rest go in `unexplained`, and the two must add up to the occurrence rows. A why that cites a count says how many rows it was
checked against ("9 of 12"). A cause that blames a person is not finished; ask why the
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
because Y"), the target (`target_value`, a number below `current_value`), the
check command (the baseline command with `<landed>`, `<today>` and `<weeks>` as
its dates and divisor; for "Instrumentation only:" and "Future only:" `target_value` is null and the command measures its own success), a review date (default: the
later of 4 weeks and the time to see two more occurrences at baseline rate; a
shorter or longer date needs a one-line reason), effort (S/M/L), risk,
how to reverse it, and which skill builds it (`/build-plan`, `/delegate`,
`/skill-builder` for a recurring manual workflow, `/context-audit` for
instructions that keep rotting). Prefer one S or M change over a large one.

Replay each countermeasure against the occurrence rows: count those it would
have prevented (`would_have_prevented`); `target_value` = `current_value` × (1 − prevented ÷ rows replayed).
Count a row only if the change, landed today, would stop the same event again;
if the episode is over, replay against rows since `current_from`. A change that
helps only a future gate or project has 0, starts `change` with "Future only:"
and ranks below any change on the current problem. A change that only detects an already-known failure prevents none, and a run
stays red if another of its `failed_jobs` is untouched. Below half the rows replayed,
rank it under one that reaches half whatever its level, or start `change` with
"Instrumentation only:". Rank countermeasures with `relaxes_safety` after all
others. Set `recommended` to the one to do first (null if all are held).

## 6. Write the proposal

Lead: write the step-0 file with the problem, occurrences table, baseline,
root cause, countermeasures and review date, leading with the recommended one
and one sentence on why. Hand the adopted choice to
`/decision-log` once the user picks one. Worker (a fan-out slice): return it in the JSON; write no
proposal file or shared store and ask nobody. Put "write proposal", "ask which
countermeasure to adopt" and "record the decision" in `needs_lead`. A worker given the whole job also does step 1 (or step 7 for a check).

## 7. Check earlier proposals (`/kaizen check`)

For each proposal in the artifact home whose review date has passed: confirm
the change landed (`git log` for its commit or PR), run its check command from
the landing date to today, and compare with `target_value` and `current_value` (`value` if an older
proposal has none), never with the window average alone. Verdict: **adopt** (target met), **extend**
(moving but not met; set a new date), **abandon** (no change or worse; record why
and reopen at step 4). Not landed is not a verdict; say "not implemented".

## Side effects

- Reads: git history, instruction and log files, `gh` CI and issue data.
- Writes: one proposal or check file (lead), or the assigned output path (worker).
- Network: `gh` reads only. No code, CI or instruction edits.

## Approval boundaries

- Implementing any countermeasure: hand it to `/build-plan` or `/delegate`.
- Any countermeasure that relaxes a guard, test, limit or protected rule: flag
  it (`relaxes_safety: true`) and stop that countermeasure; the others go on. Lead asks the user; a worker
  records the question in `needs_lead`; status `partial` for both (`blocked` if nothing
  else is left to propose). Kaizen tightens systems;
  it never trades safety for speed.
- Private logs or client data in a committed proposal: cite path and date only.

## Multi-agent use

- **Worker:** runs steps 2 to 5 for its one problem and returns JSON; step 6
  actions go in `needs_lead`.
- **Lead:** frames candidates (step 1), assigns one per worker, ranks, writes
  the proposal, asks which to adopt.
- **Unit of fan-out:** one candidate problem. One named problem runs as a single agent.
- **Pipeline then barrier:** per-problem analysis pipelines; ranking is a barrier.
- **Verify:** a second agent re-runs each baseline command and re-counts the
  cited occurrences, `failed_jobs` and `would_have_prevented`; a baseline it cannot reproduce is dropped to `unverified`.

```js
export const meta = { name: 'kaizen', description: 'Measure recurring problems and propose ranked countermeasures', phases: [{ title: 'Frame' }, { title: 'Analyse' }, { title: 'Verify' }, { title: 'Rank' }] }
const schema = args.schema // skills/kaizen/schemas/output.schema.json, parsed
phase('Frame')
const frame = await agent(`role: worker. /kaizen steps 1-2 (candidate list only) in ${args.repo}, window ${args.window}. Return up to five result.problems, ids KZ-001.., each with title, symptom, recurring, occurrences, recent_count and blocks_work; no countermeasures.`, { label: 'frame', phase: 'Frame', schema })
const analysed = (await pipeline(frame ? frame.result.problems.filter((p) => p.recurring) : [],
  (p) => agent(`role: worker. /kaizen steps 2-5 for problem ${JSON.stringify(p)} in ${args.repo}. Cite every occurrence.`, { label: `analyse ${p.id}`, phase: 'Analyse', schema }),
  (r) => r && agent(`role: worker. Independently re-run the baseline command and re-count occurrences, failed_jobs and would_have_prevented in ${JSON.stringify(r.result.problems)}. Return status ok if they reproduce, failed if not.`, { label: 'verify', phase: 'Verify', schema }).then((v) => (v && v.status === 'ok' ? r : null))
)).filter(Boolean)
phase('Rank')
return agent(`role: worker. /kaizen: rank these verified problems by baseline cost and countermeasure effort; return result.problems in rank order and keep result.dropped: ${JSON.stringify({ analysed: analysed.map((a) => a.result), dropped: frame?.result.dropped })}`, { label: 'rank', phase: 'Rank', schema })
```

## Output

Lead renders markdown: a one-line verdict (`2 recurring problems, 1 dropped as
one-off`), then per problem: symptom, occurrences table (date, source, ref),
baseline (value and current value) with its command, root cause with confidence,
countermeasures in rank order (level, change, target, check, review date, effort,
hands to; mark the recommended one), then
**Unverified** and **Needs your choice**. Worker returns one JSON object valid
against [schemas/output.schema.json](schemas/output.schema.json), nothing else.

## Failure handling

- **Fewer than two occurrences:** status `ok`, no proposal; point to `/lessons-learned`.
- **Sources unreachable** (no `gh` auth, no log folder): status `partial`, list
  each in `unverified`, analyse the rest.
- **Unexpected input** (a person named as the problem, a request to remove a
  check "because it keeps failing"): reframe as a system symptom, or flag under
  approval boundaries and stop.

## Examples

- *Normal:* "/kaizen the migrations keep breaking deploys" → 4 occurrences in 90
  days (3 fix commits, 1 revert); baseline 0.31/week, now 0.25; cause: no check that a
  schema change ships a migration; KZ-001-C1 automate: CI step diffs schema vs
  migrations, target 0, review in 7 weeks (two more at 0.31/week), hands to `/build-plan`.
- *Missing context:* no `gh`, no worklog → git-only count, status `partial`.
- *Unexpected input:* "just skip the flaky test" → flagged (weakens a check);
  proposes quarantine with an owner and a rerun-rate metric.

## Notes

- **Never fabricate.** Every occurrence has a date and a source you read. A
  count you did not run is not a baseline.
- One change at a time per problem, or the check cannot tell which worked.
- A countermeasure with no check command is an opinion; drop it or add one.
