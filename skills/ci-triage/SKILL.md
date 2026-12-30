---
name: ci-triage
description: >-
  Diagnose failed or queued CI jobs: find the first real error in the log, sort
  each job into code, flaky, infra, config, dependency, quota or cancelled, say
  whether it also fails on the base branch and locally, and explain why a queued
  job is not starting (no matching runner, offline self-hosted runner,
  concurrency group, environment approval, workflow never triggered). Ends with
  one next action per job. Use when the user types /ci-triage, or says "why is
  CI red", "why did the build fail", "CI is stuck", "the job has been queued for
  ages", "checks won't start", "is this flaky", "triage the PR checks". Read-only
  by default: reruns and cancels need approval. Works in any project and with
  any CI the user can reach, and supports worker role in multi-agent runs.
---

# CI triage — why is this job red, or why has it not started?

A red check is a symptom. This skill finds the cause per job, proves it with the
log line or command that shows it, and separates "our code broke" from "CI broke"
so nobody fixes the wrong thing. It does not fix code, rerun jobs or edit
workflows on its own. It follows the [multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the ci-triage skill to triage <N> jobs on <PR / branch / run>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). Queue age and the report
  file depend on it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` and project memory for: the **CI
  provider** and where workflows live (`.github/workflows/`, `.gitlab-ci.yml`,
  `.circleci/`, `azure-pipelines.yml`), **required checks**, **self-hosted
  runners** and how they are restarted, the **test, typecheck and lint
  commands**, known **flaky tests** or quota-limited checks, and any CI outage
  runbook. Project rules win.
- Artifacts go to `tasks/ci-triage/<YYYY-MM-DD>-<slug>.md` unless the project
  keeps them elsewhere. A worker writes only the path it was given.

## 1. Fix the target and the SHA

- Take the target from the user or lead: a PR number, branch, run id or URL.
  Default: the current branch (`git branch --show-current`).
- List checks: `gh pr checks <n> --json name,state,bucket,workflow,link`
  (`--required` for required checks only), or
  `gh run list --branch <b> --limit 10 --json databaseId,workflowName,status,conclusion,headSha,event,createdAt,url`.
  Jobs of one run: `gh run view <run-id> --json jobs`.
- Record the head SHA and base branch. PR: `gh pr view <n> --json headRefOid,baseRefName`.
  Branch: `git rev-parse <branch>`. Run id or URL:
  `gh run view <id> --json headSha,headBranch,event,attempt,status,conclusion,jobs`,
  then `gh pr list --head <headBranch> --json number,headRefOid`. A run is
  **stale** only when its `headSha` is behind that PR head or branch tip:
  report it, do not triage it as current. Never compare with the local
  checkout's HEAD. Add `--repo <owner/repo>` if the clone's remote is not the CI repo.
- Without `gh` (or on another provider): use `glab ci status` and
  `glab ci trace <job-id>` if installed (`glab ci view` is an interactive TUI,
  unusable in worker role), else ask for the job URL and the pasted log. Never
  guess a log.

## 2. Sort jobs by state

`queued` / `waiting` / `pending` / `requested` → step 3. `failure` /
`timed_out` → step 4. `startup_failure` (the run never got a job going, usually
an invalid workflow file or a disallowed action) → step 4 as `config`.
`cancelled` → check for a newer run in the same concurrency group first; a
superseded run is not a failure. `action_required` → step 3 (approval).
`success` is not triaged; `skipped` is listed only when it is a required check.

## 3. Queued: why is it not starting?

Check in this order and stop at the first that explains it:

1. **Never triggered.** The required check is "expected" but no run exists:
   compare the workflow's `on:` block (`branches`, `paths`, event type) with
   the push or PR. Fork PRs and `[skip ci]` commits land here too.
2. **Approval or environment gate.** Run status `waiting`, a protected
   `environment:`, or first-time-contributor approval. Only a maintainer can
   release it: `needs_lead`.
3. **No runner matches.** Read the job's `runs-on` labels. Self-hosted: list
   runners with `gh api repos/{owner}/{repo}/actions/runners` (needs admin; if
   refused, say so and use the project's runner runbook or ask). Offline, busy
   or label mismatch each explain a queue.
4. **Concurrency.** A `concurrency:` group with a running job holds this one;
   `cancel-in-progress` will cancel older runs instead.
5. **Provider incident or quota.** Check the provider status page and the
   account's minutes or concurrent-job limit. Without access, mark it unverified.

Report the queue age (now minus `createdAt`) and the class: `not-triggered`,
`approval-gate`, `no-runner`, `concurrency`, `infra` or `quota`.

## 4. Failed: find the first real error

- Pull only failing output into a scratch file outside the tree: `gh run view <run-id> --log-failed > run.log`
  (or one job: `gh run view --job <job-id> --log`). Search for the **first**
  error, not the last line. Lines containing `36;1m` are the step's script
  echoed back, not output, so ignore them. Take the first `##[error]` line and
  read the 30 lines above it for the tool's own message. Keep the file's own
  line numbers by putting `-n` on the first filter:
  `grep -n -v "36;1m" run.log | grep -m 3 "##\[error\]"` (PowerShell:
  `Select-String -Path run.log -Pattern '36;1m' -NotMatch | Where-Object { $_.Line -match '##\[error\]' } | Select-Object -First 3`).
  Later errors are often cascades of the first.
- Quote the line, its step and log line number as `first_error`, with secrets
  redacted. If the log says `UNKNOWN STEP`, read the step from
  `gh run view <id> --json jobs --jq '.jobs[]|{name,steps:[.steps[]|select(.conclusion=="failure")|.name]}'`;
  if that is empty too, omit `step`.
  Classify:

| Class | Signs |
| --- | --- |
| `code` | Assertion, compile, type or lint error in files the change touched |
| `flaky` | Timing or order dependent; passed on an earlier attempt at the same SHA; on the project's flaky list |
| `infra` | Disk full, OOM kill, runner lost, network or registry 5xx, service container never healthy |
| `config` | Workflow YAML error, missing secret (fork PRs get none), token permission, wrong runner image |
| `dependency` | Fresh install pulls a new upstream version; lockfile drift; yanked package; or the PR itself bumps a tool or library and code it did not touch now fails |
| `quota` | Rate limit or plan quota of a scanner or API used by the job |
| `cancelled` | Superseded by a newer run, or timeout set by the workflow |

- `flaky` needs a passing attempt at the same SHA (`gh run view <run-id> --attempt <n>`)
  or the project's own list. Otherwise it is `code` or `unknown`.

## 5. Base branch and local reproduction

- **Pre-existing?** Same workflow on the base branch:
  `gh run list --branch <base> --workflow "<name>" --limit 5` (`<base>` is the
  PR's `baseRefName`, else the default branch). Red on base too
  means the change did not cause it; say so first.
- **Reproduce** a `code` or `dependency` failure: run the failing step's own
  command (read it from the workflow file) at the recorded SHA, with the
  project's install step first. Read the exit code directly (`echo $?` /
  `$LASTEXITCODE`), not through a pipe. Local pass plus CI fail points at the
  environment: diff versions, env vars, OS, services.
- **Bump PR** (the change only moves a version or lockfile): base passing shows
  the bump is the trigger. Set `on_base: passes`, say so in `diagnosis`, and
  prefer fixing the code on base first, then rebasing the bump.

## 6. One next action per job, then the report

Actions: `fix-code` (hand to `/delegate` with the first error and files),
`rerun-failed` (`gh run rerun <run-id> --failed`, needs approval), `wait`
(runner busy, concurrency), `release-approval`, `fix-runner`, `fix-config`,
`pin-dependency`, `escalate` (provider, admin), `none` (stale or superseded).
Group jobs with the same first error into one root cause. After a fix, `/verify`
collects the green evidence; a tree that only fails once streams combine goes to
`/integration-review`; review the fix with `/pr-review`.

## Side effects

- `gh` / `glab` calls read run, job, log and runner data from the CI host.
- Step 5 runs the project's install and test commands locally (may download
  packages, may use a local database). Lead role, or a worker with an assigned path.
- Lead role writes the report under `tasks/ci-triage/`. Nothing is rerun,
  cancelled, dispatched or edited without the approval below.

## Approval boundaries

- Needs the user's explicit yes, lead role only: `gh run rerun`, `gh run cancel`,
  `gh workflow run`, restarting or re-registering a runner, editing workflow
  files, adding or changing secrets. Reruns spend CI minutes; say how many jobs.
- Never, in any role: disable or skip a required check, mark a test skipped or
  retried to make it pass, admin-merge past red checks, or delete runs or logs.
  Those are the project owner's decisions; propose them, do not act.

## Multi-agent use

- **Worker:** given one job (or a run), do steps 1-5 for it, return one JSON
  object valid against `schemas/output.schema.json`, no prose. Reruns, cancels,
  local runs outside an assigned path and the report write go in `needs_lead`.
  A worker handed the whole triage (not one job) does step 5 itself. Where other agents share the
  checkout, never run installs or tests in it: a local repro needs a clean
  worktree of its own (`/worktree-manager`, or `isolation: 'worktree'`),
  otherwise it is `reproduced: not_run` plus a `needs_lead` row. A failing run
  outside the target goes in `unverified`.
- **Lead:** fixes the target and SHA, groups root causes, asks for approvals,
  writes the report. Runs as a single agent for up to about three failing jobs:
  the logs are small and one view keeps the grouping honest.
- **Unit of fan-out:** one failed or queued job. **Pipeline:** each job's
  diagnosis is useful as it arrives. **Barrier:** only root-cause grouping.
- **Verify:** a second agent re-fetches each cited log and confirms the
  `first_error` line is there and is the first; for every `flaky` or `infra`
  claim it checks the cited attempt or base run. Rejected claims go back as
  `unknown`.

```js
export const meta = { name: 'ci-triage', description: 'Diagnose failed or queued CI jobs', phases: [{ title: 'Diagnose' }, { title: 'Verify' }, { title: 'Group' }] }
const { target, sha, jobs, schema } = args
const results = (await pipeline(jobs,
  j => agent(`role: worker. /ci-triage steps 1-5 for job ${j.id} (${j.name}) of ${target} at ${sha}. Read-only: no reruns, no local repro (record it in needs_lead, reproduced: not_run).`,
    { label: `diagnose-${j.id}`, phase: 'Diagnose', schema }),
  r => agent(`role: worker. Independently re-fetch the log and check these claims; return the corrected object: ${JSON.stringify(r)}`,
    { label: 'verify', phase: 'Verify', schema })
)).filter(Boolean)
phase('Group')
const report = await agent(`role: worker. Group these job diagnoses into root causes and one next action each: ${JSON.stringify(results)}`,
  { label: 'group', phase: 'Group', schema })
log(`${results.length}/${jobs.length} jobs diagnosed; items left to the lead: ${report ? report.needs_lead.length : 'grouping failed'}`)
return { results, report }
```

## Output

Lead role, markdown: **Target and SHA** · **Jobs** table (job, state, class,
first error, base, local repro, action) · **Root causes** (one line each, jobs
affected) · **Queued** (cause, age) · **Needs you** (approvals) · **Unverified**.
Worker role: the JSON in [schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No CI access** (`gh` missing or unauthenticated, private provider): triage
  what was pasted, list the rest in `unverified`, `status: partial`.
- **Logs expired or truncated:** use step name and exit code only, confidence `low`.
- **No runs, or only stale runs:** `status: blocked`; name what is missing.
- **Local repro blocked by environment** (DB, secrets, OS): `reproduced: not_run`
  with the reason, not a code verdict.

## Examples

- *Normal:* "/ci-triage 412" → 2 failed jobs, 1 queued. `test` fails at
  `auth.test.ts:88` (code, red only on the PR, reproduced locally); `e2e`
  passed on attempt 2 at the same SHA (flaky); `deploy-preview` queued 40 min,
  `runs-on: [self-hosted, gpu]`, the only matching runner is offline (infra).
- *Missing context:* "why is CI red", no PR → triage the branch's latest run, name it and its SHA.
- *Unexpected input:* a run from another repo, or already green → say so, show the state, stop.

## Notes

- **Never fabricate.** Every cause cites a log line, a run attempt or a
  command. "Probably flaky" without evidence is `unknown`.
- The run you read is a report about the code at one SHA. Quote the SHA beside
  every verdict; a new push makes the triage stale.
- A green rerun does not fix a flaky test. Log it for `/kaizen`.
