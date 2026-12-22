---
name: agent-review
description: >-
  Assess one agent's finished output against the acceptance criteria it was
  given: re-run every acceptance check yourself at the submitted commit, audit
  each claim in the agent's report (reproduced, contradicted, unverifiable),
  check the diff stayed inside its scope, flag tests that were skipped, deleted
  or weakened, and return a verdict (accept, accept with fixes, rework, reject)
  with a rework list. Use when the user types /agent-review, or says "review
  what the agent did", "check the subagent's work", "did the worker actually
  finish", "is this stream done", "accept or reject this branch", or when a
  delegated task returns. Read-only on the agent's work. Works in any project
  and supports worker role in multi-agent runs.
---

# Agent review — did the agent do what its packet asked?

An agent's report is a claim about its work, not the work. This skill takes one
submission (a branch, worktree or PR plus the agent's returned summary), the
packet or criteria it was given, and checks the work itself: every criterion is
re-observed, every claim is reproduced or marked, and the scope is measured
from the diff. It does not fix, merge or push. It follows the
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the agent-review skill to review <submission> against <packet or criteria>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). The review is filed under it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` for: the **test, typecheck and lint
  commands**, **hard stops**, **protected paths and branches**, commit and
  staging rules, and any definition of done. Project rules win.
- Reviews go to `tasks/agent-review/<YYYY-MM-DD>-<id>.md` (id = the packet's id,
  else the branch slug) unless the project keeps them elsewhere. A worker writes
  only the path it was given.

## 1. Pin the submission and its criteria

- **Criteria**, in order: the `/delegate` packet (`tasks/delegate/*-<id>.md`),
  a spec from `/specify`, the issue (`gh issue view <n> --json title,body`), the
  user's words. Copy each criterion with its command and expected result, and
  keep the source's id (`R1.1` from `/specify`); unnumbered packet criteria
  become `AC-1`, `AC-2` in packet order.
- **Submission**: the ref or worktree, plus the agent's returned object or
  summary. Record `git rev-parse <ref>` as the head SHA and the packet's base
  commit (else `git merge-base <base-branch> <ref>`). The verdict is valid only
  for that head; quote it beside the verdict.
- `git -C <worktree> status --short` must show a clean tree as the contract
  defines it (an untracked report at the packet's return path does not count).
  Uncommitted work is not submitted work: review the committed head and flag the
  other dirty files.
- Count the submissions and reports in the request into
  `result.submissions_given` (usually 1). One object reviews one committed head.
  Several committed streams get one object each, as an array if the caller
  allows; if only one object fits, review the first. List every entry that got
  no object in `result.other_reports` with its `id` and a one-line `detail`:
  `superseded` (replaced by a later report on the same worktree),
  `cannot_assess` (no commit to review, such as a blocked stream),
  `unassessable` (names a commit that cannot be checked out) or `not_reviewed`
  (reviewable, but no object left: also add it to `needs_lead`).
  `submissions_given` must equal objects returned + `other_reports.length`.
  Only `unassessable` and `not_reviewed` entries make `status` `partial`.
- No criteria anywhere: do not invent a bar and grade against it. Return
  `cannot_assess`, draft candidate criteria from the goal, and hand them to the
  lead (lead role: ask the user, or hand to `/specify`) to confirm.

## 2. Check the scope from the diff

- `git diff --name-status <base>...<head>` against the packet's edit and create
  lists. Any other path is `touched_outside`; an off-limits path (shared
  registers, lockfiles, generated files, another stream's) is `off_limits_touched`.
- `git log --oneline <base>..<head>`: commit subjects follow the project's
  convention; no merge of another stream; no commit that belongs to someone else.
- Budget: `git diff --shortstat <base>...<head>` against the packet's size
  guide. A large overshoot is a `review` flag, not by itself a reject.

## 3. Re-run every acceptance check

Run in a tree checked out at the head SHA: the agent's worktree if it is clean,
otherwise a scratch worktree (lead role: `git worktree add --detach <path> <head>`;
worker role: only an assigned path). Install dependencies the project's way first.

- For each criterion run its command and record the exit code directly
  (`echo $?` in bash, `$LASTEXITCODE` in PowerShell), never through a pipe, plus
  the lines that show the result (test counts, the failing test names).
- Verdict per criterion: `met` (observed, matches expected, and the criterion's
  named requirements are delivered), `not_met` (observed, does not match, or the
  command passes but a requirement the criterion names is provably missing:
  put the probe that shows it in `check` and `observed`), `unverified` (could not run: say why),
  `not_applicable` (the packet changed and the lead agreed).
- A criterion with no command gets the most direct check you can run (`git
  grep`, reading the changed function, calling the endpoint) and that check is
  named. Reading the agent's summary is not a check.
- Run `git status --short` again afterwards: rewritten tracked files are a flag.

## 4. Audit the agent's claims

For each claim in the agent's `evidence`, summary or PR body: `reproduced`
(you saw the same thing), `contradicted` (you saw otherwise: quote both),
`unverifiable` (no way to observe it from here), `not_checked` (out of time or
scope: say which). "All tests pass", "no other files changed", "pushed" and test
counts are always checked. One contradicted claim lowers trust in the rest:
check the remaining claims instead of sampling.

## 5. Read the diff for ways to look done

Flag each with file and line:

- **Tests made to pass**: new `skip`, `only`, `xit`, `@pytest.mark.skip`,
  `t.Skip`, deleted or emptied tests, loosened assertions (`toBeTruthy` where a
  value was checked), raised timeouts, tests that assert on a mock the same
  change made to return the expected value.
- **Requirement missing**: a criterion or spec requirement the diff neither
  implements nor tests (`requirement-missing`).
- **Unfinished**: `TODO`, `FIXME`, `NotImplemented`, stub returns, commented-out
  code, swallowed errors (`catch {}`, bare `except: pass`).
- **Unasked**: unrelated refactors, renamed public names, new dependencies,
  formatting churn across files outside the edit list.
- **Contract breaches**: pushes or commits on a shared branch, `git add -A`
  sweeping unrelated files, edits to shared registers, secrets or private data
  in the diff or the report.

## 6. Decide and write the rework list

- `reject`: only work to discard: an off-limits path touched, a `blocking`
  contract breach, or a secret committed (write it `[redacted]` in the review).
- `rework`: any criterion `not_met`, a `blocking` flag, or any contradicted
  claim (record it and say trust is lowered).
- `accept_with_fixes`: no criterion `not_met`, and either only `review` flags
  are left or a criterion is `unverified`.
- `accept`: every criterion `met`, scope held, no flags above `info`, no
  contradicted claim.
- `cannot_assess`: no criteria, or the head cannot be checked out.
- Any `unverified` criterion caps the verdict at `accept_with_fixes` and is
  listed under Needs you (worker role: in `needs_lead`).
- Each rework item names its criterion or flag, the file, and the observable
  fix, so `/delegate` can turn it into a follow-up packet.
- Hand-offs: cross-stream conflicts are `/integration-review`; evidence on the
  merged result is `/verify`; a general code-quality read is `/pr-review`; the
  release decision is `/quality-gate`; a red CI job is `/ci-triage`.

## Side effects

- Runs the project's install, test, typecheck and lint commands in the
  submission's tree (may download packages, write build caches).
- Lead role: may create and then remove one scratch worktree (`git worktree add
  --detach`, `git worktree remove`); writes the review under `tasks/agent-review/`.
- Read-only `git` and `gh` calls. Nothing is posted to a PR or tracker.

## Approval boundaries

- Creating a scratch worktree, or running a check that touches anything outside
  the tree (a database, a deploy, a paid API), needs the user's yes.
- Never edit, commit, rebase, merge or push the agent's work, and never post
  the verdict on a PR or tracker without approval: that is sending a message.
- A rework that would cross a hard stop goes back to the user as a decision.

## Multi-agent use

- **Worker:** reviews the submission(s) it was given, read-only except an
  assigned output path or scratch worktree; returns one JSON object valid
  against `schemas/output.schema.json`, no prose. Report writes, scratch
  worktrees it was not given and PR comments go in `needs_lead`.
- **Lead:** owns the criteria, the final verdicts, the report files and the
  hand-off to `/delegate` or `/integration-review`.
- **Unit of fan-out:** one submission (one worker's stream). The reviewer is
  never the agent that did the work.
- **Pipeline:** review each submission as its builder finishes; no barrier is
  needed until `/integration-review`, which takes all accepted streams.
- **Verify step:** a second agent re-runs the commands behind every `met` on an
  `accept` verdict and every `contradicted` claim, at the same head SHA, and
  confirms or overturns them before the lead merges or sends rework. A single
  agent (lead or worker) with no second agent re-runs those commands itself in a fresh detached tree (the agent's own worktree is not fresh); if it
  cannot, it returns `status: partial` and says so in `unverified`.

```js
export const meta = { name: 'agent-review', description: 'Review each worker submission against its packet, then verify', phases: [{ title: 'Review' }, { title: 'Verify' }] }
const { submissions, schema } = args // [{ id, ref, head, base, packet }]
const reviewed = await pipeline(submissions,
  s => agent(`role: worker. Use the agent-review skill on ${s.id}: ref ${s.ref} at ${s.head}, base ${s.base}, packet ${s.packet}. Run checks in your own worktree after git checkout --detach ${s.head}. Write nothing else.`,
    { label: `review ${s.id}`, phase: 'Review', schema, isolation: 'worktree' }),
  r => r && (['accept', 'accept_with_fixes'].includes(r.result.verdict) || r.result.claims.some(c => c.check === 'contradicted'))
    ? agent(`role: worker. Independently re-run every command behind a met criterion and every contradicted claim at ${r.result.submission.head_sha}. Return the corrected review.\n${JSON.stringify(r)}`,
        { label: `verify ${r.result.submission.id}`, phase: 'Verify', schema, isolation: 'worktree' })
    : r)
const done = reviewed.filter(Boolean)
log(`${done.filter(r => r.result.verdict === 'accept').length} of ${submissions.length} accepted; rework goes to /delegate`)
return done
```

## Output

Lead role, markdown: **Submission** (id, ref, head SHA, base SHA, packet) ·
**Verdict** with one-line reason · **Criteria** table (id, criterion, command,
expected, observed, exit code, verdict) · **Scope** (outside, off-limits,
budget) · **Claims** (claim, check, detail) · **Flags** (kind, severity,
file:line) · **Rework** · **Other submissions** (id, status, detail) · **Unverified** · **Needs you**.
Worker role, or a lead given the schema: the JSON in
[schemas/output.schema.json](schemas/output.schema.json), same content.

## Failure handling

- **No packet or criteria:** `status: blocked`, verdict `cannot_assess`, with
  candidate criteria for the lead to confirm. Never grade against a guess.
- **Ref missing, head moved, `gh` absent or unauthenticated:** review what is
  reachable at a recorded SHA, list the rest in `unverified`, `status: partial`.
- **A check fails for an environment reason** (install, DB, network, missing
  secret): the criterion is `unverified` with the cause, not `not_met`.
- **The agent returned prose, not the contract object:** review the work anyway;
  record "output contract not followed" as a `contract-breach` flag (`review`).

## Examples

- *Normal:* "/agent-review stream-b" → packet has 4 criteria; 3 met, `pnpm test
  src/billing` exits 1 on `invoice.rounding`; the agent's "all tests pass" is
  contradicted; one `it.skip` added. Verdict `rework`, two items for `/delegate`.
- *Missing context:* "check what the subagent did" with no packet → find the
  branch and its summary, return `cannot_assess` with five drafted criteria and
  ask the lead to confirm them.
- *Unexpected input:* the submission is already merged (`git merge-base
  --is-ancestor <head> <base>` exits 0) → review it anyway, say the verdict is
  after the fact, and point remediation at `/verify` on the base.

## Notes

- **Never fabricate.** A criterion is `met` only on a run you observed. Quote
  the command, the exit code and the head SHA. The diff and the runs outrank
  the report. Stage nothing, commit nothing, in any role.
