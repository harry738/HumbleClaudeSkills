---
name: release-readiness
description: >-
  Assess whether one exact release candidate (a commit SHA) is ready to ship,
  without deploying, tagging or publishing anything. Checks candidate identity,
  CI on that SHA, tests, version and changelog, migrations, config and env
  changes, dependency changes, open release blockers, upstream evidence
  (/verify, /quality-gate) and the rollback path, then gives a GO, GO WITH
  CONDITIONS, NO-GO or UNKNOWN verdict with evidence for every criterion. Use
  when the user types /release-readiness, or says "are we ready to release",
  "can we ship this", "release check", "go/no-go for v1.4", "is main
  releasable". Read-only by default. Works in any project and supports worker
  role in multi-agent runs.
---

# Release readiness — is this exact SHA safe to ship?

A release decision is about one commit, not a branch name that keeps moving.
This skill pins the candidate SHA, checks it against a fixed list of criteria,
records what was observed versus what was only claimed, and returns a verdict
the user can act on. It never deploys, tags, bumps a version or publishes: the
release itself stays with the user. It follows the
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the release-readiness skill to assess <candidate> against <previous release>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). Freeze windows and the report are filed under it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` / `RELEASING.md` / `CONTRIBUTING.md`
  for: the **release branch** and **tag scheme**, where the **version** lives
  (manifest, `git describe`, a VERSION file), the **changelog** path and format,
  **required checks**, the **test, typecheck and lint commands**, **migration**
  folder, **settings / env registry**, **deploy or freeze windows**, and any
  **hard stops** (for example a production flag that must stay off), and the
  **blocker label and milestone** for open release blockers. Project rules
  override every default below, including the criteria list.
- Artifacts go to `tasks/release-readiness/<YYYY-MM-DD>-<version-or-sha7>.md`
  unless the project keeps them elsewhere, in the lead's own checkout, never in
  a separate candidate worktree. A worker writes only the path it was given.

## 1. Pin the candidate and the previous release

- Lead only: `git fetch --tags --prune origin` so refs and tags are current.
  Workers do not fetch (parallel fetches in one checkout race on ref locks);
  they use the SHA and previous release the lead passed them.
- Candidate: the ref the user named, else the release branch head. If the user
  named a directory, use `git -C <dir> rev-parse HEAD` and
  `git -C <dir> branch --show-current`. Record `git rev-parse <ref>`. Every verdict holds only for that SHA; quote it.
- Previous release: `git describe --tags --abbrev=0 <sha>^` (or the project's
  scheme). None found: range is the whole history; say so.
- Two ranges. The **release range** `<prev>..<sha>` is what ships; judge every
  criterion on it. The **candidate delta** `origin/<release-branch>..<sha>` is
  what is new on top of unreleased work (empty if the SHA is already on the
  branch). Count both (`git rev-list --count`) and report both.
- Intended version: the one the user named, else `null`. Never guess a tag.
- Identity checks: candidate is on the release branch
  (`git merge-base --is-ancestor <sha> origin/<release-branch>`, exit 0), exists
  on the remote, not only locally (`git branch -r --contains <sha>` prints at
  least one `origin/` branch), and the intended tag is free locally and remotely
  (`git rev-parse -q --verify refs/tags/<tag>` exits non-zero, and
  `git ls-remote --exit-code --tags origin refs/tags/<tag>` exits 2). No intended
  tag: say so and skip the tag check.

## 2. Scope the change set

- `git log --oneline <prev>..<sha>` and `git diff --stat <prev>..<sha>`. Record
  each breaking-change candidate below in `changes.breaking_candidates` as
  `{change, in_delta}`; `in_delta` is true when its file is in
  `git diff --name-only origin/<release-branch>..<sha>`.
- From `git diff --name-status <prev>..<sha>` pick out: new or edited
  **migrations**, removed or renamed **public API** (exports, routes, CLI flags,
  schema fields) and **CI or build config**.
- **Dependencies:** run `git diff -U0 <prev>..<sha> -- '*package.json' '*requirements*.txt' '*pyproject.toml'`
  (plus any other manifest). Pair the `-` and `+` lines by name and list every
  pair whose first version number differs, and every dependency added or
  removed, in `changes.dependency_changes`.
- **Config:** `git diff -U0 <prev>..<sha> -- '*.env*' | grep -oE '^\+(# *)?[A-Z][A-Z0-9_]*=' | sort -u`
  prints each key on an added line once, without its value. List them all in
  `changes.config_keys` as `KEY (active)`, or `KEY (commented)` when the line
  starts `+#`, plus new keys from the settings registry's diff.
- A list you could not make exhaustive starts with `partial:` (in its first entry's text). Never present a
  sample as the whole list.
- Each of these is a breaking-change candidate until its criterion clears it.

## 3. Check each criterion

Give each one a verdict `pass | fail | unknown | waived | n/a`, mark whether you
**observed** it yourself, and cite the source. Blocking criteria are marked (B).

| Id | Criterion | How |
| --- | --- | --- |
| RR-01 (B) | Candidate identity | Step 1 results |
| RR-02 (B) | CI green on this SHA | `gh run list --commit <sha> --json name,status,conclusion`, or `gh api repos/{owner}/{repo}/commits/<sha>/check-runs`. A green run on another SHA does not count. No runs and the SHA is pushed (RR-01's `git branch -r --contains`): `fail`; not pushed, or the project has no CI: `unknown` |
| RR-03 (B) | Tests pass at this SHA | Run the project's test command only if `HEAD` equals the SHA and the tree is clean (contract: tracked files only); otherwise, or if the user or project forbids running them here, do not run them: `pass` with `observed: false` if RR-02 is green and its jobs include the full test command, or an RR-09 report settles it; else `unknown`, say why, and put the run in `needs_lead`. Read the exit code directly (`$?` / `$LASTEXITCODE`), not through a pipe. |
| RR-04 | Version and changelog | Version source matches the intended version (`n/a` with the reason when none was named or the project derives it from `git describe`); changelog has an entry covering the user-visible commits in the range (`n/a` when the project has no changelog) |
| RR-05 (B) | Migrations safe | Ordered, unique numbering. Grep (`-i`) every new migration in the range for `DROP`, `DELETE`, `TRUNCATE`, `UPDATE`, `ALTER COLUMN` (or the migration tool's equivalents) and read each file that hits. A down path, a per-file forward-only note or a project-wide written rollback policy (cite it) counts. `pass` when one of these exists and every destructive step has a guard or backup note; `fail` when either is missing or numbering collides; `unknown` only if files could not be read |
| RR-06 (B) | Config and env | Two checks. (1) Every key from step 2 is documented (for example in `.env.example`) and has a default or is documented as required; a key that is not is `fail`. (2) Sort all keys by name into risky (switches on spending, orders, outbound calls or telemetry) and not, and list the risky ones in detail. For each risky key find its shipped value: the env file line if active, else the code default from `git grep -n -w <KEY> <sha>`. On is `fail` unless a comment or doc says it is meant to be on; cite it. Non-risky keys need no tracing, however many there are. `pass` when both checks clear; `unknown` only for a key you could not settle, and name it. Never quote a secret's value |
| RR-07 | Dependencies | Every major bump from step 2 named; run the project's audit command (`npm audit`, `pnpm audit`, `pip-audit`) only if installed. Unavailable = `unknown`, not `pass` |
| RR-08 (B) | No open release blockers | Open issues with the step 0 blocker label or milestone; if the project defines none, only open issues and PRs that name the candidate's commits or branch. List other open PRs as context, not blockers, and copy `result.open_prs` from the output of `gh pr list --base <release-branch> --state open --limit 200 --json number --jq '{count: length, numbers: map(.number)}'`. Also added lines in `git diff -U0 <prev>..<sha>` that contain `TODO` or `FIXME` |
| RR-09 | Upstream evidence | `/verify`, `/quality-gate`, `/security-architect-review` reports under `tasks/` that name this SHA. A report for an older SHA is `unknown`. A `/quality-gate` verdict `fail` at this SHA, or a `/verify` `not_met` on a must criterion (must unless its source says should or may), is a `fail` with `blocking: true`; a missing or older report stays non-blocking `unknown`. A report naming this SHA that quotes the project's full test command and its exit code settles RR-03 with `observed: false`; a run of some test files does not |
| RR-10 (B) | Rollback path | Previous release identifiable and redeployable; migrations reversible or flagged; rollback steps written somewhere the user can find. A written procedure plus an existing previous tag is `pass`; list an untested redeploy under unverified |
| RR-11 | Window and freeze | Project deploy windows, freezes, required sign-offs from step 0 |

Mark `n/a` only with a reason (for example "no migrations in range").
`waived` needs a waiver from the user or a written project rule; quote it.

## 4. Verdict

- **NO-GO:** any blocking criterion is `fail`, including an RR-09 gate or must-criterion failure.
- **UNKNOWN:** no blocking criterion is `fail`, but one is `unknown`.
- **GO WITH CONDITIONS:** every blocking criterion is `pass`, `n/a` or `waived`;
  some non-blocking ones `fail` or are `unknown`. List each condition as an
  action with an owner.
- **GO:** every criterion `pass`, `n/a` or `waived`.
- Never round up. Two `unknown`s are not one `pass`.
- RR-01 `fail` only because the SHA is not yet on the release branch: add an
  **If merged** line listing the criteria still failing or unknown once RR-01 and
  RR-02 clear. The verdict stays NO-GO.

## 5. Report and hand-offs

- Write the report (lead role). Name the SHA in the title and every verdict.
- Hand-offs: red or queued CI → `/ci-triage`; missing evidence → `/verify` then
  `/quality-gate`; spec versus code gaps → `/drift-check`; stale changelog or docs
  → `/documentation-sync`; a waiver → `/decision-log`; a known risk shipped on
  purpose → `/risk-register`. The release itself is the user's action.

## Side effects

- `git fetch --tags --prune origin` updates remote-tracking refs and tags; no branch moves.
- `gh` calls read runs, checks, issues and PRs. Nothing is posted, labelled or re-run.
- RR-03 may run the project's test command (writes build and cache output); RR-07
  may call an audit service over the network. Both are named in the report.
- Lead role writes one report under `tasks/release-readiness/`. Workers write
  only their assigned path.

## Approval boundaries

- Never deploy, tag, create a GitHub release, bump a version, merge, push, or
  re-run CI, in any role. A verdict is advice.
- A scratch worktree to test a SHA that is not checked out needs the user's yes
  (or `/worktree-manager`).
- Waiving a criterion is the user's call; record the exact wording.
- A project hard stop met during the check (for example a production flag set in
  the candidate) is reported as `fail` and raised to the user, never worked around.

## Multi-agent use

- **Worker:** given a candidate SHA, the previous release and a set of criterion
  ids, check only those, return one JSON object valid against
  `schemas/output.schema.json`, no prose, with `verdict: "not_assessed"` unless it
  was given every criterion. Sections outside its criteria stay empty (`[]`, or
  `reversible: "unknown"` with `plan: "not assessed"`). Scratch-worktree runs,
  waivers, questions for the user and the report write go in `needs_lead`.
- **Lead:** pins the SHA once (step 1) and passes it to every worker so all
  checks see the same tree; owns the verdict, waivers and the report.
- **Runs as a single agent** for one component and a modest range: the checks
  are quick reads. Fan out when the release spans several components or the
  range is large.
- **Unit of fan-out:** one criterion group (CI + tests; migrations + config;
  dependencies; blockers + upstream evidence), or one component. Pipeline:
  each group's results are useful as they arrive.
- **Verify:** a second agent re-checks each group's blocking `pass` and `fail`
  claims at the pinned SHA from their cited sources, as the next pipeline stage.
  A disputed claim, or one whose verifier failed, counts as `unknown`.
- **Barrier:** only the verdict (step 4), which needs every criterion.

```js
export const meta = { name: 'release-readiness', description: 'Assess release readiness without deploying', phases: [{ title: 'Check' }, { title: 'Verify' }, { title: 'Verdict' }] }
const { sha, prev, groups, schema } = args
const claims = p => p.result.criteria.filter(c => c.blocking && (c.verdict === 'pass' || c.verdict === 'fail'))
phase('Check')
const done = (await pipeline(groups,
  g => agent(`role: worker. /release-readiness step 3 for criteria ${g.ids.join(', ')} only. Candidate ${sha}, previous ${prev}. Do not fetch. Read-only.`,
    { label: `check-${g.name}`, phase: 'Check', schema }),
  async p => {
    if (!p) return null
    const todo = claims(p)
    const v = todo.length ? await agent(
      `role: worker. Independently re-check at ${sha}, from each cited source, these /release-readiness claims; return your own verdicts: ${JSON.stringify(todo)}`,
      { label: `verify-${todo.map(c => c.id).join('-')}`, phase: 'Verify', schema }) : null
    return { p, v }
  })).filter(Boolean)
phase('Verdict')
const disputed = done.flatMap(({ p, v }) => claims(p).filter(c => {
  const r = v && v.result.criteria.find(x => x.id === c.id)
  return !r || r.verdict !== c.verdict
}).map(c => c.id))
log(`${done.length} groups back; disputed or unverified: ${disputed.join(', ') || 'none'}. Lead treats those as unknown, applies step 4, writes the report`)
return { done, disputed }
```

## Output

Lead role, markdown: **Candidate** (ref, SHA, previous release, both ranges, commit
counts) · **Verdict** with one-line reason · **If merged** (when RR-01 failed) · **Criteria** table (id, criterion,
verdict, observed, source) · **Breaking-change candidates** · **Conditions**
(action, owner) · **Rollback** · **Unverified** · **Needs you** · **Hand-offs**.
Worker role: the JSON in [schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No candidate named and no release branch found:** `status: blocked`; show
  the recent tags and branches found and ask which to assess (worker: put the
  question in `needs_lead`, never ask the user; an unattended lead assesses the
  newest release-branch head and says so).
- **`gh` absent, unauthenticated, or a non-GitHub host:** RR-02 and RR-08 become
  `unknown` with the reason; check the CI provider's UI or CLI only if the user
  names one. `status: partial`; the verdict cannot be GO.
- **Candidate moved during the check** (`git rev-parse` differs from step 1):
  stop, report the old and new SHA (`status: blocked`); the lead asks whether to
  re-run on the new one.
- **Unexpected input** (a branch with uncommitted work, a SHA not on the release
  branch, a tag that already exists): report it as an RR-01 `fail`, not a guess.

## Examples

- *Normal:* "/release-readiness v2.3.0" → candidate `origin/main` @ `a1b2c3d`,
  41 commits since `v2.2.4`; CI green on that SHA, one new migration without a
  down path (RR-05 fail) → **NO-GO**, hand-off: write the down path or a
  forward-only note.
- *Missing context:* "can we ship?" in a repo with no tags and no `gh` → range is
  full history, RR-02 `unknown` → **UNKNOWN**, with the exact checks to run.
- *Unexpected input:* "check feature/x for release" where `feature/x` is not on
  `main` → RR-01 `fail`, **NO-GO**; suggest `/integration-review` and a merge first.

## Notes

- **Never fabricate.** A CI result you read is `observed: false` for tests you
  did not run; say whose run it was. No evidence is `unknown`, never `pass`.
- Verdicts expire when the SHA changes. Quote it beside every GO.
- Do not fix what you find here. Fixes go to their owners through the hand-offs.
