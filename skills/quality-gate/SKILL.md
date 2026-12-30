---
name: quality-gate
description: >-
  Decide whether a change has met its acceptance criteria, judged only on
  evidence that was actually observed. Grades every criterion met / not met /
  insufficient evidence, checks each piece of evidence for relevance (does it
  test what the criterion says), freshness (was it produced at the head being
  gated) and provenance (observed or only claimed), applies the project's
  Definition of Done and required checks, and returns one verdict: pass, fail,
  pass with waivers, or insufficient evidence. Use when the user types
  /quality-gate, or says "is this done", "gate this PR", "does it meet the
  acceptance criteria", "can we sign this off", "check the evidence", or after
  /verify and before /release-readiness. Read-only. Works in any project and
  supports worker role in multi-agent runs.
---

# Quality gate — is the evidence enough to call it done?

`/verify` collects evidence; the quality gate **judges** it. A green CI badge, a
worker saying "tests pass" or a test whose name matches the criterion are not
proof on their own. The gate reads each criterion, reads the evidence offered
for it, and asks three questions: does this evidence test *this* criterion, was
it produced at the commit being gated, and did anyone actually see it. It never
fixes the gap, writes the missing test or waives a criterion itself. It follows
the [multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the quality-gate skill to gate <target> against <N> criteria."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). The verdict is filed under it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` and project memory for: a
  **Definition of Done** or review checklist, **required CI checks**, the
  **test, typecheck and lint commands**, rules every change must meet (for
  example "every guard change needs a pass and a block test"), and who may
  **waive** a criterion. Project rules are criteria too; add them to the list.
- Artifacts go to `tasks/quality-gate/<YYYY-MM-DD>-<target>.md` (lower-case the
  target, `/` and spaces become `-`) unless the project keeps them elsewhere. Read earlier `/verify` reports from
  `tasks/verify/`. A worker writes only the path it was given.

## 1. Fix the target and the criteria

- **Target:** a branch, PR or commit. Record its head SHA (`git rev-parse <ref>`,
  or `gh pr view <n> --json headRefOid,baseRefName`). The verdict is valid for
  that SHA only.
- **Criteria**, in order of preference: the lead's or user's list; a `/specify`
  spec (`R1.1`-style ids); the issue or PR body (`gh issue view <n>`,
  `gh pr view <n> --json body`); a `/build-plan` file. Keep each criterion's id
  and exact wording; never paraphrase a criterion into an easier one. Record
  its **priority** (`must`, `should`, `may`) as the source words it ("shall",
  "should"); with no wording, `must`. A criterion with several conditions is
  split into sub-ids (`R4.2a`, `R4.2b`), each with its own clause quoted.
- Add the project's standing criteria from step 0 with ids `DoD-1`, `DoD-2`.
- A criterion that cannot be checked as written ("should be fast", "clean
  code"), or that the spec contradicts elsewhere, is graded `untestable`. Say what wording would make it testable and
  hand that to `/specify`. Do not invent a threshold.

## 2. Collect the offered evidence

- Take what exists: the `/verify` report, worker outputs (their `evidence`
  arrays), CI results (`gh pr checks <n>`, `gh run view <id> --log-failed`),
  test files, review comments, `/drift-check` reports under
  `tasks/drift-check/` whose `snapshot.commit` is the head SHA (only clauses
  with `verified` true count as observed).
- Tag each item's **provenance**: `observed` (this agent saw the command run or
  read the file), `reported-ci` (CI says so), `claimed` (an agent or person says
  so, nothing to inspect).
- Tag each item's **SHA**. CI runs carry one (`gh run view <id> --json headSha`);
  a worker's test run is at the SHA it names, or unknown.
- Gathering missing evidence is `/verify`'s job. The gate may re-run a recorded,
  read-only check command itself only to settle freshness or provenance
  (step 3); it does not design new tests.
- **Re-run only on the gated commit.** `git rev-parse HEAD` must equal the head
  SHA and `git status --porcelain --untracked-files=no` must be empty
  (untracked files the check does not read, such as reports, do not count). If
  not, the result would describe other code. The default is a detached scratch
  worktree at the head SHA (`git worktree add --detach <dir> <sha>`, removed
  afterwards), made after the user's yes (an unattended lead takes it, as the
  contract says; a worker puts it in `needs_lead`). Or hand the check to
  `/verify`. Until it runs, the item stays `insufficient`.

## 3. Grade each criterion

For every criterion, test the evidence against all of these. One failure is
enough to stop it counting:

1. **Relevance.** Open the test or check and read what it asserts and what it
   mocks. A test that stubs the very code under test, or asserts only that no
   error was thrown, does not cover the criterion. Name the file and line.
2. **Freshness.** Evidence at a different SHA counts only if
   `git diff --stat <evidence-sha> <head-sha> -- <paths the criterion touches>`
   is empty. Otherwise it is stale: re-run the check, or grade it insufficient.
3. **Provenance.** `claimed` alone never makes a criterion `met`. Re-run the
   recorded command and read its exit code directly (`echo $?` /
   `$LASTEXITCODE`, never through a pipe), or grade it insufficient.
4. **Outcome.** The evidence shows the criterion's *Then* happening, including
   its unhappy paths, not only that a suite was green.

Grades: `met`, `not_met` (evidence shows it failing), `insufficient` (no
relevant, fresh, observed evidence), `untestable`, `waived` (only with a waiver
the user gave, quoted with who and when).

## 4. Verdict

- `fail`: any `must` criterion `not_met`, or a required CI check failing at the
  head SHA.
- `insufficient_evidence`: no `must` criterion `not_met`, and at least one
  `insufficient` or `untestable`, a `should` or `may` criterion `not_met` that
  the user has not yet accepted (put it in Needs you), or a required check
  `pending`, `missing` or `unknown` at the head SHA.
- `pass_with_waivers`: everything else `met`, at least one `waived` (the user's
  acceptance of an unmet `should` or `may` counts as a waiver).
- `pass`: every criterion `met`.
- For every grade below `met`, give the cheapest next action and its owner
  skill: missing evidence `/verify`, a failing check `/ci-triage`, a code fix
  `/delegate`, vague wording `/specify`, a waiver the user. A waiver the user
  granted -> `/decision-log` (decider = the user who waived, quote = the waiver
  text), so later gates and `/release-readiness` can find it. A `pass` hands on
  to `/release-readiness` (`next_action.skill: /release-readiness`).

## Side effects

- Reads git, files and CI data (`gh` calls are read-only: no comments, labels,
  reviews or check re-runs are posted).
- Re-running a recorded check runs the project's own test command locally; it
  may build or download packages, and may add then remove a scratch worktree
  (with the user's yes).
  Note each run in `evidence`.
- Lead role writes the verdict file under `tasks/quality-gate/`. Workers write
  only an assigned path, or nothing.

## Approval boundaries

- Only the user waives a criterion or accepts `insufficient_evidence` as done.
  Record the waiver verbatim; a worker or lead never grants one.
- Never approve or merge a PR, post a review, re-run CI, edit tests or code, or
  change a criterion's wording, in any role.
- A long or costly re-run (full integration suite, a paid service) needs the
  user's yes first.

## Multi-agent use

- **Worker:** given a target SHA, criteria and evidence, do steps 2-3 for the
  criteria assigned, return one JSON object valid against
  `schemas/output.schema.json`, no prose. Verdict is `not_decided` unless it
  was given every criterion. Waiver requests, recording a granted waiver in
  `/decision-log`, costly re-runs and the report write go in `needs_lead`.
- **Lead:** owns the criteria list, the overall verdict (step 4), waivers and
  the report. Runs as a single agent for about ten criteria or fewer; above
  that, or when criteria span services, fan out.
- **Unit of fan-out:** one criterion (or one requirement's criteria group).
  Pipeline: grade, then refute, per criterion with no barrier between. The
  only barrier is the verdict, which needs every grade. A criterion whose
  worker failed (null) counts as `insufficient`, never as `met`.
- **Verify:** a second agent tries to *refute* every `met` grade: it re-reads
  the cited test for relevance and re-checks the SHA. A refuted grade drops to
  `insufficient` before the lead decides. A single agent does the same re-read
  itself before returning.

The sketch assumes the Workflow script globals (`agent`, `pipeline`, `phase`, `log`, `args`).

```js
export const meta = { name: 'quality-gate', description: 'Assess acceptance criteria and evidence', phases: [{ title: 'Grade' }, { title: 'Refute' }, { title: 'Verdict' }] }
const { target, sha, criteria, evidence, schema } = args
phase('Grade')
// One pipeline: each criterion is graded, then its 'met' grades are refuted, with no barrier between.
const graded = (await pipeline(criteria,
  c => agent(`role: worker. /quality-gate steps 2-3 for criterion ${c.id} only, on ${target} at ${sha}. Read-only.\nCriterion: ${c.text}\nOffered evidence: ${JSON.stringify(evidence)}`,
    { label: `grade-${c.id}`, phase: 'Grade', schema }),
  g => {
    const met = (g && g.result.criteria.filter(c => c.grade === 'met')) || []
    if (met.length === 0) return g
    return agent(`role: worker. Try to refute these 'met' grades at ${sha}: is each cited test relevant (read its asserts and mocks), fresh and observed? Return them with refuted set; a refuted grade becomes insufficient.\n${JSON.stringify(g)}`,
      { label: `refute-${met[0].id}`, phase: 'Refute', schema })
  })).filter(Boolean)
phase('Verdict')
const rows = graded.flatMap(g => g.result.criteria)
log(`${rows.length} of ${criteria.length} criteria graded, ${rows.filter(c => c.grade === 'met').length} met after refutation; the lead sets the verdict and handles waivers`)
return rows
```

## Output

Lead role, markdown: **Target** (ref, SHA, date) · **Verdict** · **Criteria**
table (id, criterion, grade, evidence with provenance and SHA, gap, next action)
· **Required checks** at the head SHA · **Waivers** (who, when, quoted) ·
**Unverified** · **Needs you**. Worker role: the JSON in
[schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No criteria anywhere:** `status: blocked`. Lead offers `/specify`; a
  worker puts "supply criteria" in `needs_lead`. Never gate against criteria
  you made up.
- **No evidence:** grade everything `insufficient`, verdict
  `insufficient_evidence`, next action `/verify`. That is a result, not a failure.
- **`gh` absent, unauthenticated, no PR, or no CI run for the head SHA:** gate
  on local evidence, mark required checks `missing` (or list them as
  `unverified`), `status: partial`.
- **Head moved mid-gate:** re-read the SHA; re-grade criteria whose paths changed
  or mark the verdict stale.

## Examples

- *Normal:* "/quality-gate PR 88 against the rate-limit spec" → R1.1 met (test
  at head, asserts 429 on 6th try); R1.2 insufficient (worker claimed a manual
  check, nothing to inspect); DoD-1 required CI green. Verdict
  `insufficient_evidence`; next: `/verify` R1.2.
- *Missing context:* "is this done?" on a branch with no spec or issue → list
  the places looked, ask for the criteria (worker: `status: blocked`, request in
  `needs_lead`), recommend `/specify`.
- *Unexpected input:* evidence is a green run on a commit three pushes old that
  touched the same files → stale; re-run locally, grade on that result.

## Notes

- **Never fabricate.** Every `met` cites a file, command or run with its SHA.
  Say which evidence you saw and which you were told about.
- A pass is a statement about evidence, not about quality in general. Design
  concerns go to `/architecture-review` or `/pr-review`, not into the verdict.
