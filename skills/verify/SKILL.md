---
name: verify
description: >-
  Collect evidence against acceptance criteria: pin the exact commit under
  test, give every criterion a check chosen before it runs, run it fresh,
  record the command, exit code and what was actually seen, and mark each
  criterion met, not met, inconclusive or not checked. Use when the user types
  /verify, or says "verify this", "prove it works", "check it against the
  acceptance criteria", "does the branch do what the spec says", "collect the
  evidence", or after a build, a worker's output or a merge needs proving.
  Read-only on code; it reports, it does not fix. Works in any project and
  supports worker role in multi-agent runs.
---

# Verify — evidence for each acceptance criterion

A passing suite is not proof that a criterion is met, and a claim in a PR or a
worker's summary is not evidence. This skill turns each criterion into a check
that could fail, runs it against one pinned commit, and records what was
observed. It does not judge readiness (`/quality-gate`) or review the code
(`/pr-review`); it supplies the evidence they rely on. It follows the
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start (lead only; a worker has no one to tell):** "I'm using the verify skill to check <N> criteria against <ref> at <short SHA>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). Every run is stamped with it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` for the **test, typecheck, lint and
  build commands**, how to start the app locally, which **environment** checks
  may touch (never production unless the project says so), fixtures, and where
  evidence is filed. Project rules win.
- Artifacts go to `tasks/verify/<YYYY-MM-DD>-<slug>.md` unless the project keeps
  them elsewhere. A worker writes only the path it was given.

## 1. Pin the target

- Target is one of: the current tree, a branch, a PR (`gh pr view <n> --json headRefName,headRefOid`),
  a worktree path, or a merged scratch tree from `/integration-review`.
- Record `git rev-parse HEAD` (or the ref's SHA) and `git branch --show-current`.
  Evidence is valid only for that SHA; quote it beside every verdict.
- A PR or branch target must be what is actually checked out: compare
  `git rev-parse HEAD` with `headRefOid` (or `git rev-parse <branch>`). If they
  differ, do not switch the user's checkout; verify in a scratch worktree at that
  SHA (same approval as step 5; worker role: an assigned path, else `needs_lead`),
  or return `blocked` naming the mismatch.
- Modified or staged tracked files: verify the tree as it is, but mark the target
  `dirty: true` and say the result does not describe any commit. Untracked
  files the checks never read (reports under `tasks/`, scratch scripts) leave
  `dirty: false`; list them in `environment`.
- If the head moves during the run, stop, re-pin, and re-run what ran before.

## 2. Collect the criteria

- Take them, in order, from: the user's or lead's list; a `/specify` or
  `/build-plan` file or a `/delegate` packet under `tasks/`; the PR body or
  linked issue (`gh pr view <n> --json body`, `gh issue view <n>`).
- Number them `AC-01`, `AC-02`... and keep the source of each. Quote the
  wording; do not soften or widen it.
- Split a criterion that states two outcomes into two, and keep the source's own
  id (such as `REQ-4`) in `source_id`. A vague one ("fast",
  "works on mobile") stays as written with verdict `inconclusive` and a note on
  what number or behaviour would make it checkable.
- A criterion the source itself contradicts is graded as written; put the
  conflict in `needs_lead`.
- No criteria anywhere: do not invent a bar. Return `blocked`, or in lead role
  ask the user, and suggest `/specify`. You may list proposed criteria, marked
  `source: "proposed"`, but they are not verified until the user accepts them.

## 3. Choose a check per criterion — before running anything

For each criterion write down the **method**, the **command or steps**, and the
**expected result that means met**. Prefer the most direct authority:

| Criterion is about | Check by | Not by |
| --- | --- | --- |
| Behaviour | Running it: a test, a CLI call, an HTTP request to a local server | A comment or docstring that says it does |
| A test covering X | Reading the test's assertions and mocks, then running it | Its name, or that it passes |
| Code being wired in | `git grep -n <symbol>` for the call site | The diff adding the function |
| A file, setting or schema | Reading it at the pinned SHA (`git show <sha>:<path>`) | The working tree of another branch |
| No regression | The full suite (or the module suite) at the SHA | The changed file's tests only |
| Performance or size | A measurement with the number recorded | "Feels faster" |

A UI or manual check you cannot perform is `not_checked`, with the steps a
person would take. Never mark it met.

## 4. Run the checks

- Run each command fresh at the pinned SHA. A CI result or a worker's reported
  run is recorded as `observed: false` with its source, never as your own.
- Read the exit code directly, not through a pipe: bash `cmd; echo "exit=$?"`,
  PowerShell `cmd; "exit=$LASTEXITCODE"`. Keep the output lines that decide the
  verdict (counts, the assertion, the response body), not the whole log.
- Record per run: command, working directory, exit code, time, and the excerpt
  that decides this criterion (the test name or assertion, not another
  criterion's). `result` is the outcome against the expected result, so exit 0
  with the wrong output is `fail`. One suite run serving many criteria is
  recorded once in full; the others point to it with `shared_run`.
- `checked_at` and `at` are ISO 8601 with offset (`date -Iseconds`;
  PowerShell `Get-Date -Format o`).
- A failure that looks environmental (port in use, DB down, missing secret):
  record the run as `error`, say why, and do not count it as `not_met`. If no
  run of that criterion succeeded, its verdict is `not_checked` with the cause.
- Flaky? Re-run once. Record both runs; two different results is `inconclusive`.
- Never edit code, tests, fixtures or config to make a check pass. A check that
  needs a change is a finding, not a fix.

## 5. Make sure the check could fail

For each criterion marked met, confirm the evidence can tell met from not met:

- The assertion actually tests the criterion's outcome (not a mock returning
  the expected value, not a `skip`, not a matcher too loose to fail).
- Base is `git merge-base <default-branch> <target>` (the PR's `baseRefName`, or
  `git symbolic-ref --short refs/remotes/origin/HEAD`). If the check's own test
  or script is new on the branch, `git ls-tree <base> <path>` printing nothing
  is the evidence; never copy the new files into a base tree, that proves
  nothing. Otherwise, where cheap and approved, run the check at base in a
  scratch worktree (`git worktree add --detach <scratch> <base-sha>`, then
  `git worktree remove <scratch>`); it should fail there if the criterion is
  new behaviour. Worker role: only with an assigned scratch path, else
  `needs_lead`. Record what you found in `can_fail`.

## 6. Verdicts and report

- `met`: an observed run or read matched the expected result, and step 5 found
  no reason to doubt it. `not_met`: observed and it did not match.
  `inconclusive`: vague criterion, flaky result, or the check cannot fail.
  `not_checked`: no way to run it here; say what would.
- Overall `status`: `ok` when every criterion has an observed verdict; `partial`
  when any is `not_checked` or a source was unreachable; `blocked` when there is
  no target, no criteria, or the checkout does not match the target;
  `failed` when the checks could not run at all (no working checkout, the
  toolchain will not start). `ok` says the work completed, not that every
  criterion is met; `totals` carries that.
- Hand-offs: the verdicts go to `/quality-gate`; a red CI job to `/ci-triage`;
  a `not_met` back to the stream owner via `/delegate`; a worker's whole output
  to `/agent-review`; spec-versus-code gaps to `/drift-check`.

## Side effects

- Runs the project's test, build and lint commands and may start a local server;
  these can write build output, caches and test databases, and download packages.
- `gh` calls read PR and issue data. Nothing is posted, labelled or approved.
- Step 5 creates and removes one scratch worktree (lead-only unless assigned).
- Lead role writes the report under `tasks/verify/`. No commits, no pushes.

## Approval boundaries

- Checks that reach anything outside the machine beyond read-only `gh` (a
  staging or shared environment, a paid API, sending a message) need the user's
  explicit yes. Production is out of scope unless the project says otherwise.
- Creating the scratch worktree, or a check that resets or seeds a shared
  database, needs a yes.
- Never change code, merge, push, or comment on a PR to record a verdict.

## Multi-agent use

- **Worker:** given a target SHA, criteria and (optionally) a scratch path, do
  steps 1-6 for those criteria and return one JSON object valid against
  `schemas/output.schema.json`, no prose. Put approvals, shared-environment
  checks and the report write in `needs_lead`.
- **Lead:** pins the SHA, owns the criteria list, the approvals and the report.
  Runs as a single agent for up to about five criteria that share one suite run.
- **Unit of fan-out:** one criterion, or a group that one command decides. Read
  and inspection checks share a checkout safely; checks that build, bind ports
  or write a database each get `isolation: 'worktree'` or run one after another.
- **Verify:** a second agent, given only each criterion's id, text, check
  (method, steps, expected) and the recorded commands, never the first verdict,
  observed excerpt or reasoning, re-runs the commands independently at the same
  SHA, re-reads the assertion, and returns its own verdict. The lead keeps both: if
  they differ, the criterion is `inconclusive` and the report shows each run.

```js
export const meta = { name: 'verify', description: 'Collect evidence against acceptance criteria', phases: [{ title: 'Check' }, { title: 'Confirm' }] }
const { sha, criteria, schema } = args
// Strip verdict, observed, runs[].excerpt and notes so the confirmer cannot be anchored
const blind = cs => cs.map(c => ({ id: c.id, text: c.text, check: { method: c.check.method, steps: c.check.steps, expected: c.check.expected }, commands: c.runs.map(x => ({ command: x.command, cwd: x.cwd })) }))
phase('Check')
const results = (await pipeline(criteria,
  c => agent(`role: worker. /verify criterion ${c.id} "${c.text}" at ${sha}. Steps 1-6, read-only on code.`,
    { label: `check-${c.id}`, phase: 'Check', schema, isolation: c.writes ? 'worktree' : undefined }),
  async r => r && { first: r, second: await agent(`role: worker. You are the second verifier. Re-run each check independently at ${sha}; you are not told the first verdict, its observed output or its reasoning, so do not assume any. For each criterion return your own verdict (met, not_met, inconclusive or not_checked) from your own runs and re-read the assertion. Criteria and recorded commands: ${JSON.stringify(blind(r.result.criteria))}`,
    { label: `confirm-${r.result.criteria.map(x => x.id).join('-')}`, phase: 'Confirm', schema, isolation: 'worktree' }) }
)).filter(Boolean)
// Keep both verdicts: a disagreement, or no second verdict, is inconclusive, never a silent overwrite
const verdicts = results.flatMap(({ first, second }) => first.result.criteria.map(c => {
  const other = second && second.result.criteria.find(x => x.id === c.id)
  return { id: c.id, verdict: other && other.verdict === c.verdict ? c.verdict : 'inconclusive', first: c, second: other || null }
}))
// criteria items: { id, text, writes } — writes: true when the check builds, binds a port or writes a DB
log(`${verdicts.filter(v => v.verdict !== 'inconclusive').length}/${criteria.length} criteria settled; lead compiles the report`)
return verdicts
```

## Output

Lead role, markdown, for the user: **Target** (ref, SHA, dirty, time) · **Verdicts** table
(id, criterion, verdict, check, exit code, observed) · **Not met** with the
reproduce command · **Inconclusive / not checked** with what would settle it ·
**Environment** · **Unverified** · **Needs you**.
Worker role, or any run given the schema: the JSON in
[schemas/output.schema.json](schemas/output.schema.json), saying the same as the
report, with the report's path in `artifacts`. `evidence` lists the runs and reads
behind each verdict, with `observed` as what was seen.

## Failure handling

- **No criteria or no target:** `status: blocked`, name the missing input.
- **Test command unknown:** look for `package.json` scripts, `Makefile`,
  `pyproject.toml`, CI workflow files; use what the CI runs and say so. If none,
  mark behaviour criteria `not_checked`.
- **`gh` missing or unauthenticated, CI unreachable:** verify locally, list the
  unreachable sources in `unverified`, `status: partial`.

## Examples

- *Normal:* "/verify PR 42" → 4 criteria from the PR body; AC-01 and AC-02 met
  (`pnpm test src/auth` exit 0, the new test fails at base); AC-03 not met
  (`curl -s localhost:3000/health` lacks the `version` field); AC-04 "mobile
  layout" not checked, steps listed.
- *Unexpected input:* criteria list names `AC-07`, which the spec does not
  contain → list it in `unverified` as unknown (not in `criteria`), verify the
  rest, `status: partial`.

## Notes

- **Never fabricate.** No exit code, count or output you did not see. A claimed
  result stays a claim (`observed: false`).
- Stage nothing, commit nothing, in any role.
