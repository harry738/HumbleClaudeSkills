---
name: pr-review
description: >-
  Review a change (a pull request, a branch, or the local diff) for correctness
  and maintainability: bugs on real inputs, broken callers of changed
  signatures, tests that do not exercise what they name, missing error paths,
  project-rule violations, and code that will be hard to change. Every finding
  carries a file:line, a concrete failure scenario and a severity, and is
  checked by a second pass before it is reported. Use when the user types
  /pr-review, or says "review this PR", "review PR 123", "look over my diff",
  "is this branch ready for review", "code review before I merge". Read-only by
  default; never posts to the PR without approval. Works in any project and
  supports worker role in multi-agent runs.
---

# PR review — is this change correct and maintainable?

Twenty style nits that miss the null dereference is a failed review. This skill
reads the change against its stated intent, hunts for defects that break on real
inputs, checks every caller of what changed, and reports only findings it can
defend. It does not fix or merge. It follows the [multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the pr-review skill to review <target> against <base>."

## 0. Learn the conventions

- Lead: read the clock (`date` / `Get-Date`) for the report file name.
- Read `CLAUDE.md` / `AGENTS.md` / `CONTRIBUTING` / `README` for: the **test,
  typecheck and lint commands**, **review rules** (required reviewers, commit
  prefixes, "every X needs a test"), **forbidden patterns** and **protected
  areas** (guards, migrations, auth). Each named rule becomes a check in step 4.
- Artifacts go to `tasks/pr-review/<YYYY-MM-DD>-<target>.md` unless the project
  keeps reviews elsewhere. A worker writes only the path it was given.

## 1. Fix the target and its SHAs

- **PR:** `gh pr view <n> --json number,title,body,baseRefName,headRefName,headRefOid,files`
  then `gh pr diff <n>`, and (GitHub)
  `git fetch origin +<baseRefName>:refs/remotes/origin/<baseRefName> pull/<n>/head`.
  In every command below `<head>` is `headRefOid` and `<base>` is `origin/<baseRefName>`. **Branch:**
  `git fetch --all --prune`, then `git diff <base>...<ref>`. **Local:**
  `git diff HEAD` plus `git status --short` (untracked files are part of the
  change; read them whole).
- Record the head SHA (`git rev-parse <head>`) and the merge base
  (`git merge-base <base> <head>`, which a three-dot diff compares against) as
  `base_sha`; put the branch name in `base_ref`. The review holds only for those
  SHAs; a push after this point makes it stale.
- A worker given SHAs by the lead skips the fetch. Finding ids: `PR-001`, ...
- No target given: use the current branch's open PR (`gh pr view`), else the
  local diff against the default branch. Say which you picked.

## 2. Read the intent

- PR body, linked issue, commit subjects (`git log --oneline <base>..<head>`),
  and any spec or plan under `tasks/` (`/specify`, `/build-plan` output).
- Other open PRs: run this loop (`<n>` is the PR under review, or 0 if none).
  It prints one row per other PR.
  ```sh
  gh pr list --state open --limit 200 --json number,title,headRefName,headRefOid --jq '.[]|"\(.number) \(.headRefOid) \(.headRefName) \(.title)"' | while read -r m s b t; do
   [ "$m" = <n> ] && continue; a=false; c=false
   git merge-base --is-ancestor "$s" <head> 2>/dev/null && a=true
   git log --format=%s <base>..<head> | grep -qF -- "$b" && c=true
   echo "$m $s is_ancestor=$a named_in_commits=$c $t"
  done
  ```
  Copy every row into `result.related_prs`. No rows: use `[]` only if a plain
  `gh pr list` succeeds and shows no other PR. A head missing locally is not an ancestor, unless
  `git rev-parse --is-shallow-repository` prints `true`: then say `unverified`.
  Read the body of each hit (either flag true) with `gh pr view <m>`. A
  duplicate, or a merge condition stated in its title or body ("do not merge
  until..."), is a finding, category `merge-condition`. First search this PR's
  body and changed files for the same condition and quote it if present.
  `should-fix` if merging, or a documented step that follows, does harm while it
  is unmet; else `nit`. Cite the changed line it guards; quote its source in `rule`.
- Write down what the change claims to do and any acceptance criteria; a finding
  is often "does not do what it says". None stated: infer it, mark `inferred`.

## 3. Size the change

- Sum the added and deleted columns of `git diff --numstat <base>...<head>` and
  of `git diff -w --numstat <base>...<head>`. A large gap is whitespace or
  line-ending churn; say so and review the `-w` diff. `lines_changed` is added
  plus deleted.
- Skip generated, lockfile and vendored code, but check a new lockfile dependency.
- Over about 400 changed lines or 15 files: group files by concern (module plus
  tests) for fan-out. Set `split_recommended` only if the groups can merge
  independently, and give `split_reason` either way.

## 4. Review each file group

Read the whole changed function and its neighbours, not only the hunk. For each
group, in this order:

1. **Correctness.** Trace one real input through each changed path: empty,
   null/undefined, zero, boundary, duplicate, unicode, very large. Error paths:
   is every failure caught, surfaced and cleaned up (files, locks, connections)?
   Concurrency: shared state, ordering, retries that double-apply.
2. **Contract.** For each changed or removed signature, export, route, setting
   key, env var or DB column: `git grep -n -w <identifier> <head-sha>` (the tree
   argument searches the head even when it is not checked out) and check every
   caller still matches. A caller outside the diff is the classic miss.
3. **Tests.** Is there a test that fails without this change? Read its setup and
   mocks: a mock that returns the expected value proves nothing. A deleted or
   loosened assertion is a finding.
4. **Project rules.** Each rule from step 0 that applies to these files.
5. **Docs against code.** For each behaviour, routing, rollback or timing
   statement in a changed doc, runbook or comment, find the line that
   implements it (changed or not; for routing, the code that computes the route
   as well as the code that uses it) and test it for every job, branch and
   hour. List each one in `result.doc_claims`. No implementing line found:
   `implemented_at: null`, `holds: false`. `holds: false` needs a finding,
   `should-fix`, category `docs`, and its id in `finding_id`. A statement about
   something outside the repository goes in `unverified` instead.
6. **Maintainability.** Duplication of an existing helper (`git grep` for it),
   dead code, misleading names or comments, flexibility nothing uses, a change
   that makes the next edit harder. Report as `should-fix` or `nit`, never `blocking`.

Severity: `blocking` (wrong result, data loss, crash, broken caller, security
hole), `should-fix` (likely bug, missing test, rule violation), `nit` (style,
naming), `question` (intent unclear; ask, do not assert). Security-heavy changes
(auth, crypto, input parsing, secrets) are also recommended for
`/security-architect-review`: set the finding's `handoff`, and in worker role add
it to `needs_lead` (that skill is manual-trigger only; never invoke it yourself).

## 5. Run the checks

- If the head is checked out in a clean tree (yours or an assigned worktree),
  run the project's test, typecheck and lint commands. Read the exit code
  directly (`echo $?` / `$LASTEXITCODE`), not through a pipe.
- Otherwise read CI: `gh pr checks <n> --json name,bucket`, then again with
  `--jq 'group_by(.bucket)[] | "\(.[0].bucket) \(length)"'` to count. Copy the
  counts into `checks.ci` (absent bucket = 0; the five add up to `total`) and name
  each non-pass job. `result`: `fail` if any `fail` or `cancel`, else `not_run`
  if any `pending` or there are no checks, else `pass` (`skipping` counts as pass); `observed: false`. Red jobs go to `/ci-triage`.
- Never check out the head over uncommitted work; ask the lead for a worktree.

## 6. Verify every finding

- For each `blocking` and `should-fix` finding, a second pass (yourself, or an
  independent agent in a run) tries to **refute** it: re-read the code at the
  head SHA, look for a guard upstream, a caller that already handles it, a test
  that covers it. Keep it as `confirmed` or `plausible`; drop it if refuted.
  Also re-read the cited line of every `nit` and `question`. Use `question`
  only when the code cannot settle the point; if you can trace it, grade it
  `should-fix` or `blocking` and verify it. Before claiming something is
  missing, never handled, or that "every" X does Y, run `git grep -n <X> <head>`
  and quote the line that decides each hit, pinned exceptions included.
  An independent verifier replies as a structured object (`$defs/refutation`
  in `schemas/output.schema.json`): `{id, verdict: confirmed|plausible|refuted,
  evidence: [file:line], reason}`. Refuted findings move to `result.refuted`;
  set the matching `doc_claims` entry to `holds: true` and drop its `finding_id`.
- Each kept finding states: file:line at the head, the input that triggers it,
  the wrong outcome, and a one-line suggested fix.

## 7. Verdict and report

- `request-changes` if any confirmed `blocking`; `comment` if any `should-fix`,
  `question` or plausible finding remains; otherwise `approve` when checks are
  green, observed or read from CI at the recorded head SHA (say which), or
  absent by design. Nits do not prevent `approve`. Rank findings most severe
  first. A worker given one file group returns `verdict: "none"` and
  `checks.result: "not_run"`; a worker given the whole PR gives a real verdict.
- Hand-offs: `/agent-review` or `/verify`, `/integration-review`,
  `/architecture-review`, `/delegate` (fixes).

## Side effects

- `git fetch` updates remote-tracking refs; `gh pr` reads PR data. No local
  branch moves, nothing is posted.
- Step 5 runs the project's test, typecheck and lint commands (may download
  packages, may need a DB). Only in a clean or assigned tree.
- Lead role writes the report under `tasks/pr-review/`. Posting the review
  (`gh pr review <n> --comment|--request-changes|--approve --body-file <file>`)
  is lead-only and needs approval.

## Approval boundaries

- Posting a review, comment or approval to the PR host needs the user's explicit
  yes for that PR, with the text shown first.
- Never push, merge, edit the PR's files, re-run CI or change labels; a fix is
  a recommendation. Switching the user's checkout needs a yes.

## Multi-agent use

- **Worker:** given a file group, do steps 2-4 for it but not the open-PR loop
  (`related_prs: []`); given the whole PR, do steps 1-7. Return one JSON object valid against `schemas/output.schema.json`,
  no prose. Posting and report writes go to `needs_lead`.
- **Lead:** owns target, SHAs, the open-PR loop (run once), check run, verification, verdict and any post.
  Runs as a single agent below about 400 lines: one reader keeps the whole
  change in mind, which is where contract breaks are found.
- **Unit of fan-out:** one file group (a module plus its tests). Pipeline: each
  group's findings go straight to its verifier as they arrive.
- **Barrier:** dedupe, rank and verdict need all verified findings.
- **Verify:** an independent agent per `blocking`/`should-fix` finding, told to
  refute it at the head SHA, never the agent that raised it.

```js
export const meta = { name: 'pr-review', description: 'Review a change for correctness and maintainability', phases: [{ title: 'Review' }, { title: 'Verify' }, { title: 'Verdict' }] }
const { target, base, head, groups, related, schema } = args // related: the lead's related_prs rows
const REFUTE = { type: 'object', required: ['id', 'verdict', 'evidence', 'reason'], properties: {
  id: { type: 'string' }, verdict: { enum: ['confirmed', 'plausible', 'refuted'] },
  evidence: { type: 'array', items: { type: 'string', description: 'file:line at the head SHA' } },
  reason: { type: 'string' } } }
phase('Review')
const verified = await pipeline(groups,
  g => agent(`role: worker. /pr-review steps 2-4 (skip the open-PR loop) for ${target} at ${head} (base ${base}), files: ${g.files.join(', ')}. Read-only.`,
    { label: `review-${g.id}`, phase: 'Review', schema }),
  r => r && parallel(r.result.findings.filter(f => f.severity !== 'nit' && f.severity !== 'question').map(f => () =>
    agent(`role: worker. Try to refute this finding at ${head}. Return id ${f.id}, a verdict and file:line evidence: ${JSON.stringify(f)}`,
      { label: `verify-${f.id}`, phase: 'Verify', schema: REFUTE }))).then(v => ({ r, v: v.filter(Boolean) })))
phase('Verdict')
const report = await agent(`role: worker. /pr-review step 7: dedupe, drop refuted, renumber ids, rank and give a verdict. Keep every doc_claims entry with finding_id updated. Copy related_prs from ${JSON.stringify(related)} and add an unverified merge-condition finding per hit that needs one. Input: ${JSON.stringify(verified.filter(Boolean))}`,
  { label: 'verdict', phase: 'Verdict', schema })
if (report) log(`${report.result.findings.length} findings, verdict ${report.result.verdict}; posting left to the lead`)
return report || verified
```

## Output

Lead role, markdown: **Target** (base and head SHA) · **Intent** (stated or
inferred) · **Verdict** · **Findings** table (id, severity, confidence,
file:line, scenario, fix) · **Checks** (command, exit code, or CI as reported) ·
**Related PRs** · **Doc claims** · **Not reviewed** · **Unverified** · **Needs
you**. Worker role: the JSON in [schemas/output.schema.json](schemas/output.schema.json),
with all of `skill, status, summary, result, evidence, unverified, needs_lead,
artifacts` (`[]` when empty). In `related_prs`, `merge_condition` is the quoted text,
or `null` when there is none or the PR was not a hit.

## Failure handling

- **No target and no diff:** `status: blocked`, say what to pass (PR number,
  branch, or uncommitted work).
- **`gh` absent, unauthenticated, or host not GitHub:** fetch the source branch by name (`pull/<n>/head` on GitHub),
  review from git alone, mark PR body, open PRs and CI as `unverified`, `status: partial`.
- **Checks cannot run** (missing deps, DB, network): `checks.result: "error"`
  with the cause, never as a code failure.
- **Head moved mid-review:** re-review the changed files or mark it stale.

## Examples

- *Normal:* "/pr-review 214" → intent "retry failed uploads". Blocking: retry
  re-sends after a 409 and duplicates the upload (`upload.ts:88`). Should-fix:
  `parseSize()` duplicates `utils/bytes.ts`. Tests observed green; `request-changes`.
- *Unexpected input:* 3,000 lines, 2,800 of them lockfile and line-ending churn
  → review the `-w` diff, report the churn, recommend a split.

## Notes

- **Never fabricate.** No finding without a file:line at the recorded head; no
  "tests pass" unless you saw the exit code.
