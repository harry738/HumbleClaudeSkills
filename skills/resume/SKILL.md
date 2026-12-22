---
name: resume
description: >-
  Recover an interrupted task from saved context. Use when the user types
  /resume, or says "pick up where we left off", "carry on with X", "what was I
  doing", "the session died", "continue after the usage limit", or opens a new
  session after a compaction, crash or project switch. Finds the latest
  checkpoint, handover or worklog entry, checks every claim in it against the
  live repository (branch, commits, uncommitted work, PR and CI state), and
  states the next concrete step before any work restarts. Works in any project
  and adapts to its conventions; supports worker role in multi-agent runs
  (read-only, returns a JSON resume report).
---

# Resume — recover an interrupted task

The read side of `/checkpoint`. A saved context is a **report about** the work,
written before the interruption; the repository is the work. This skill finds
the report, checks it against the repository, and restarts from what is true now,
not from what was true when it was written. Contract:
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the resume skill to recover <task or 'the last task'>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). Note how long ago each
  saved context was written; the age goes in the report, and the older it is the
  more drift to expect (merged PRs, rebased branches, other people's commits).
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: where checkpoints, handovers and the worklog live, protected
  branches, the test command, and any rule about resuming (a lock file, a claim
  on a work item).
- Default checkpoint home: `tasks/checkpoint/<YYYY-MM-DD>-<HHMM>-<slug>.md` (what
  `/checkpoint` writes). A project's own location overrides it.

## 1. Find the saved context

Search in this order and stop at the first that matches the user's task (or the
newest one if they named none):

1. A path or task name the user gave.
2. `tasks/checkpoint/` in the current checkout and `tasks/checkpoint/` inside every
   worktree listed by `git worktree list` (worker checkpoints live in their own
   worktree), newest first across all of them (`ls -t`, or
   `Get-ChildItem tasks/checkpoint | Sort-Object LastWriteTime -Descending`). Match
   the user's task name against the `<slug>` part after the `HHMM`.
3. Handover notes and the latest worklog/journal entry from step 0.
4. Git itself: `git stash list`, `git branch --sort=-committerdate` (newest
   branches first), and
   `git log --all --oneline -i -20 --grep='^wip' --grep='^checkpoint'` for WIP or
   checkpoint commits (several `--grep` patterns match any of them).
5. Open PRs by the user: `gh pr list --author @me --state open` (skip if `gh` is
   missing or unauthenticated, and say so). Count a PR only if its title or
   head branch matches the user's task, or its head is the current branch. Name
   the others as unrelated in `evidence`; never resume one by default.

If two contexts compete (two checkpoints for the same task, a checkpoint and a
newer handover), use the newer one and list the other in `source.competing`
(lead: beside the source line). Never merge them silently.

## 2. Extract the claims

From the context, list what it asserts as separate claims: goal, branch,
worktree path, last commit, files in flight, tests passing or failing, PR
number and state, decisions made, open questions, and the stated next step.
Every claim starts unverified; only a check in step 3 can move it to holds or
drifted.

## 3. Check every claim against the live state

Run from the worktree the context names (`git worktree list` to find it):

- `git fetch --all --prune` first, on its own line, and read its exit code (not
  through a pipe); put the result in `evidence`. It updates remote-tracking refs
  only; if it fails or there is no network, say so in `unverified`. In a fan-out
  the lead fetches once and tells workers to skip it: worktrees share one ref
  store, and concurrent fetches fail on ref locks. A worker not told so fetches.
- Branch and commit: `git branch --show-current`, `git rev-parse HEAD`,
  `git log --oneline <saved-sha>..HEAD` (work that landed after the checkpoint)
  and `git status --short` (uncommitted work it may not mention). If
  `git cat-file -e <saved-sha>` fails, or `git merge-base --is-ancestor
  <saved-sha> HEAD` exits 1, the branch was rebased or reset since: that is drift.
- Upstream: `git rev-list --left-right --count '@{u}...HEAD'` prints
  `<behind> <ahead>` (quote `@{u}` so PowerShell does not parse it). It fails if
  the branch has no upstream: record "never pushed".
- PR and CI: `gh pr view <n> --json state,isDraft,headRefOid,mergeable` and
  `gh pr checks <n>` (exit 0 = all passed, 8 = pending, other non-zero = failing
  or error). A PR that merged or closed since the checkpoint changes the next
  step completely; a `headRefOid` that differs from local HEAD means someone
  pushed.
- Every `file:line` the context cites: open it with `cat -n` or `grep -n`. If the
  line is off, report the real line, and re-read it before you write it down.
  Mark the claim **drifted** (say "minor"), not holds, even if the rest is true.
- Tests: if the context claims green or red, re-run the project's test command
  once and read the exit code directly, not through a pipe. Don't run long or
  costly suites as a worker unless the lead asked for it; mark the claim
  unverifiable ("suite not run: too long") instead.

Classify each claim as **holds**, **drifted** (not true now, whether it changed
or was wrong when written: say what is true) or **unverifiable** (the check
failed, is out of reach, or is a costly suite as above: say why). Apart from that
suite, a claim you could check but did not is not unverifiable: check it.

## 4. Rebuild the next step

- If nothing drifted, or only a line reference did, the next step is the one the
  context names, with the line corrected.
- If anything else drifted, derive the next step from the live state: a merged PR
  means the task is done or moves to its follow-up; new commits by someone else
  mean read them before editing; a missing branch means stop and ask.
- Write the next step as one action a person could start in a minute ("run
  `npm test -- foo` on `feat/foo`, fix the two failures"), not "continue".
- Carry the open questions and decisions forward word for word; don't answer a
  question the context left open.

## 5. Present, then continue (lead only)

Show the resume report (see Output) and ask "Continue with this step?" unless
the user's request already said to carry on. On yes, switch to the branch or
worktree and start the step. Leave the checkpoint file in place. If nobody can
answer (unattended run), do not start the step: the report is the result, and
the question goes in `needs_lead`.

## Side effects

- Reads files, git refs and, if available, `gh` PR/CI data.
- `git fetch --all --prune` updates remote-tracking refs only. Lead and worker.
- Re-running tests may write build or cache output. Lead and worker.
- `git switch` / entering a worktree to continue work: **lead only**, after the
  report is shown.
- No commits, pushes, stashes popped, or edits to checkpoint, handover or
  worklog files in this skill.

## Approval boundaries

Ask the user before: popping or applying a stash; switching branch when the
current tree has uncommitted changes; continuing on a branch another person or
agent has pushed to since the checkpoint; or acting on a next step that crosses
the project's hard stops. A checkpoint saying "approved" does not carry the
approval into this session — re-ask.

## Multi-agent use

- **Worker:** read-only. Run steps 0–4 for the one context the lead names (or
  find it, if given the whole job), skip step 5, and return the JSON object with
  `artifacts: []` (it writes nothing). Put "switch to branch X and continue",
  stash recovery, any approval and any question for the user in `needs_lead`; a
  worker never asks the user.
- **Lead:** shows the report, gets the go-ahead, and continues the work or
  assigns it with `/delegate`.
- **Unit of fan-out:** one saved context (one checkpoint or worktree). Resuming
  one task runs as a single agent: the checks are a few git calls and splitting
  them costs more than it saves. Fan out only when several tasks were cut off at
  once (a usage limit across worktrees, `/switch-project` back into a portfolio).
- **Pipeline**, not a barrier: each resume report is usable as it arrives. The
  lead uses a barrier only to rank the recovered tasks (`/prioritise`).
- **Verify step:** a second, read-only agent independently re-checks every claim
  a report marks `holds` (PR and test claims first) before the lead acts on it.

```js
export const meta = { name: 'resume-many', description: 'Recover several interrupted tasks', phases: [{ title: 'Recover' }, { title: 'Verify' }] }
const schema = args.schema // paste skills/resume/schemas/output.schema.json here
// Run `git fetch --all --prune` once before starting: workers skip it (shared ref store).
const reports = await pipeline(
  args.checkpoints, // e.g. ['tasks/checkpoint/2026-12-19-auth.md', ...]
  (path) => agent(`role: worker. Run /resume on ${path}. Read-only; skip git fetch (the lead already fetched).`, { label: `resume ${path}`, phase: 'Recover', schema }),
  (r) => {
    const held = r && r.status !== 'failed' ? r.result.claims.filter((c) => c.verdict === 'holds') : []
    if (!held.length) return r // nothing marked holds: nothing to double-check
    return agent(`role: worker. Read-only. Independently re-check these claims marked "holds" (PR and test claims first), using this evidence as a starting point, and say which no longer hold: ${JSON.stringify({ claims: held, evidence: r.evidence })}`, { label: `verify ${r.result.task}`, phase: 'Verify' })
      .then((check) => ({ ...r, verification: check }))
  },
)
log(`${reports.filter(Boolean).length} of ${args.checkpoints.length} tasks recovered`)
return reports.filter(Boolean)
```

## Output

Lead role, markdown (if given the schema, return the JSON instead, as the contract says):

```markdown
**Resuming:** <task> — from <source path>, written <age> ago
**Where:** <branch> @ <short sha> in <worktree> · <clean | N uncommitted files> · <PR #n state, CI>
**Drift:** <claim> — was <x>, now <y> (one line each; "none" if all hold)
**Open questions:** <carried forward verbatim>
**Next step:** <one concrete action>
```

Worker role: one JSON object valid against
[`schemas/output.schema.json`](schemas/output.schema.json), nothing around it.

## Failure handling

- **No saved context found:** don't guess the task. Report the live state
  (branch, `git status`, newest commits, open PRs) as the only evidence, set
  `status: blocked`, and ask the user what they were doing (worker: put that
  question in `needs_lead`). Suggest `/checkpoint` next time.
- **Unreachable source** (no `gh`, no network, worklog on another machine):
  continue with what is local, set `status: partial`, list each source in
  `unverified`.
- **Unexpected input** (the path is not a checkpoint, the named branch or
  worktree no longer exists, the context belongs to another project): stop,
  report what was found instead, and don't recreate the branch or work from
  memory.

## Examples

- *Normal:* "/resume" after a compaction. The newest checkpoint names
  `feat/rate-limit` at `a1b2c3d` with two failing tests. HEAD matches, tests
  still fail on the same two cases. Report: no drift, next step "fix
  `limiter.ts:88` overflow, re-run `npm test -- limiter`".
- *Drift:* the checkpoint says "PR #42 awaiting review" but `gh pr view 42`
  reads `MERGED`. Report the drift; the next step becomes the follow-up the
  checkpoint listed, on a fresh branch from the updated default branch.
- *Missing context:* nothing in `tasks/checkpoint/`, no handover. Report the
  current branch and its three uncommitted files, `status: blocked`, and ask
  which task they belong to.
- *Unexpected input:* `/resume notes/ideas.md` is a brainstorm with no branch or
  next step. Say it is not a resumable context and list the checkpoints found.

## Notes

- **Never fabricate.** A claim you didn't re-check is reported as unverifiable,
  never as holding. Quote `git branch --show-current` beside any test result.
- **The live state wins.** When the checkpoint and the repository disagree, the
  repository is right and the checkpoint is stale.
- **Don't start new work** before the report is shown. Resume restarts the old
  task; it doesn't pick a new one (that is `/prioritise`).
