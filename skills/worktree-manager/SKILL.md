---
name: worktree-manager
description: >-
  Inventory, create and clean up isolated Git worktrees so parallel agents never
  share a checkout. Use when the user types /worktree-manager, or says "set up
  worktrees for these tasks", "give each agent its own worktree", "list the
  worktrees", "which worktrees are stale", "clean up merged worktrees", or
  "prune worktrees", and before or after a multi-agent run that edits one
  repository. Read-only by default; every create, remove or branch delete is
  shown as exact commands and runs only after explicit approval. Works in any
  project, adapting to its branch and path conventions, and supports worker role
  (read-only audit of assigned worktrees) in multi-agent runs.
---

# Worktree Manager — isolated checkouts, explicit approval

One agent per checkout is the rule that keeps parallel work from silently
overwriting itself (see [multi-agent contract](references/multi-agent-contract.md),
section 4). This skill keeps the worktree set honest: it knows what exists, what
each one holds, what is safe to create, and what is safe to remove. It never
deletes work it cannot prove is preserved elsewhere.

**Announce at start (lead role only):** "I'm using the worktree-manager skill. Mode: <inventory / create / cleanup>." In worker role, print nothing but the JSON object.

## 0. Learn the conventions

- Read the clock (`date` / `Get-Date`); "stale" and the register date use it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: the **base branch**, **branch naming** (e.g. an issue id prefix),
  **where worktrees live** (`.worktrees/`, `../<repo>-wt/`, a tool-managed
  directory), the **install command** a fresh checkout needs, the **test
  command**, and whether `branch -d` or remote branch deletion is allowed.
- Default worktree path: `../<repo>-wt/<branch-slug>` (outside the repo, so it
  can never be committed). Default register: `tasks/worktree-manager/<YYYY-MM-DD>-worktrees.md`.
- Note tool-managed worktrees (an agent harness, an IDE). Report them; never
  remove one while its owning session may still be running.

## 1. Inventory

```sh
git fetch --all --prune                # lead only; see Multi-agent use
git worktree list --porcelain          # path, HEAD, branch, locked, prunable
git worktree prune --dry-run --verbose # entries whose directory is gone
```

For each worktree path `<p>` (same commands in bash and PowerShell):

```sh
git -C <p> status --porcelain=v1 --untracked-files=normal
git -C <p> rev-list --left-right --count '@{upstream}...HEAD'  # behind, ahead; exit 128 = no upstream OR upstream gone
git -C <p> for-each-ref --format='%(upstream) %(upstream:track)' refs/heads/<branch>  # "[gone]" = remote branch deleted
git -C <p> log -1 --format='%cI %s'
git merge-base --is-ancestor <branch> origin/<base>            # exit 0 = tip reachable from base
git reflog show --format=%gs <branch>                          # only "branch: Created from ..." = never committed on
```

With no upstream, skip the `rev-list` and report `ahead` and `behind` as null.
`merge_evidence` is null too while the branch has no commits of its own. Ancestry alone is not proof of a merge: a branch just created from
`origin/<base>` with no commits of its own is also an ancestor. If its reflog
shows only the `Created from` entry, it is an empty new branch (`active` even
with no upstream, owned by whoever it was created for), never `merged`.

Squash merges defeat the ancestry check: if `gh` is available, also run
`gh pr list --head <branch> --state all --json number,state,headRefOid`. A
`MERGED` PR proves the merge only when `headRefOid` equals
`git rev-parse <branch>`; a different local tip means commits were added after
the merge and would be lost (`unpushed`). With no valid proof, merge status is
**unknown**, not "unmerged".

An upstream marked `[gone]` (the host deleted the branch on merge) is not
`unpushed` when merge is proven as above; without proof it is `unpushed`.

## 2. Classify

| State | Meaning | Default recommendation |
| --- | --- | --- |
| `main` | the primary checkout | keep, never touch |
| `dirty` | uncommitted or untracked files | keep; report the file count |
| `unpushed` | commits ahead of upstream, or no upstream at all | keep |
| `active` | clean, pushed, unmerged, recent commit | keep |
| `merged` | clean, merge proven (ancestry with own commits, or PR `MERGED` at the local tip) | remove (with approval) |
| `stale` | clean, pushed, unmerged, no commit for 14+ days | ask |
| `prunable` | directory missing; only metadata remains | prune (with approval) |
| `locked` | `git worktree lock` set | keep; report the lock reason |
| `detached` | no branch; HEAD only | investigate: is HEAD reachable from any branch? |

Two states fit: take the most protective (`dirty` beats `merged`). A detached
HEAD on no branch loses its only name once removed (its commits become
dangling and are later garbage-collected): always `investigate`.

## 3. Create (on request)

Per work item, plan and show it before running anything:

1. Branch name from the project convention; check it is free:
   `git show-ref --verify --quiet refs/heads/<branch>` (exit 0 = exists) and not
   already checked out in another worktree (step 1 list).
2. Path from the convention; it must not exist. If it sits inside the repo
   (`git rev-parse --show-toplevel`), `git check-ignore -q <path>` must succeed,
   or stop: it would be committed. Outside the repo skip it: it exits 128 there.
3. Base: the commit the task or packet pins, if any (check
   `git rev-parse --verify --quiet '<sha>^{commit}'`; it may not be on
   `origin/<base>`, so do not swap it for that). Otherwise `origin/<base>` after
   the fetch, never a stale local branch. Pinned commit not found: refuse that
   item. Packet says its base is provisional or waits on a stream not yet merged
   (`depends_on`, "cut from where X is merged"): do not create it. Put the exact
   `git worktree add` in `needs_lead`, mark its register row `deferred`, and set
   status `partial`, even if the commit it names exists.
4. Command: `git worktree add -b <branch> <path> <base-ref>`.
5. In the new worktree run install, then tests (read the exit code directly).
   Record a red baseline so the assigned agent knows it starts red. If install
   or tests are absent or forbidden, record `baseline: not run (<reason>)`. The
   baseline goes in the register and the worktree's `notes`. Create mode lists
   the new worktrees; pre-existing ones are optional.
6. Two work items that touch the same files do not get two worktrees at once:
   stack them and say so (`/parallel-plan` owns that decision).

## 4. Clean up (on request)

1. Propose only `merged` and `prunable` entries by default; `stale` only if the
   user names it. Show a table: path, branch, state, evidence, exact commands.
   Include ignored files (`git -C <p> status --porcelain --ignored`):
   `worktree remove` deletes them without asking. Build output and dependency
   folders are fine to lose; a local `.env`, notes or data file is not: name it
   in the table so the user can copy it out first.
2. After approval, **re-check each one immediately before acting** (status,
   ahead count, merge evidence): an agent may have written since step 1.
3. Per worktree, stopping at the first non-zero exit: `git worktree remove <path>`,
   then `git branch -d <branch>`. Never `--force`: a refusal means Git found
   uncommitted work; report it. `-d` also refuses squash-merged branches; keep
   the branch and list it, `-D` only on per-branch approval quoting the PR.
4. `git worktree prune` for approved `prunable` entries. Remote branches
   (`git push origin --delete`) only on separate approval, if the project allows.

## 5. Register and report

Lead only: update the register (step 0 path), one row per worktree (path,
branch, base ref and commit, owner/work item, state, baseline, created/removed
time, from `date` at that action), re-reading it right before writing; it stays untracked unless the project says otherwise. Then
render the Output below.

## Side effects

| Action | Writes | Role |
| --- | --- | --- |
| `git fetch --all --prune` | remote-tracking refs | lead only (once, before any fan-out) |
| `gh pr list` (read-only API) | nothing | lead and worker |
| `git worktree add -b`, then install + test in it | new branch + directory | lead only, approved |
| `git worktree remove`, `prune`, `git branch -d` | deletes checkout, branch, metadata | lead only, approved |
| `git push origin --delete` | remote branch | lead only, separately approved |
| register file | `tasks/worktree-manager/` | lead only |

## Approval boundaries

- Explicit approval, per batch, with the exact commands shown: every create,
  remove, prune and local branch delete. For creation only, a task message that
  says it is approved counts (just asking for worktrees does not): set
  `approved: true` and quote the words in `purpose`. No approval and nobody to
  ask: run nothing, put the commands in `needs_lead`.
- Separate approval: remote branch deletion; removing a `stale` worktree;
  `branch -D` of a squash-merged branch (one at a time, PR quoted); anything
  outside the project's worktree directory.
- Never, even if asked to "just clean everything": `--force` remove, a blanket
  `branch -D`, removing the primary checkout, a `dirty`/`unpushed`/`locked` worktree, or one
  a running session owns. Explain what would be lost and let the user act.

## Multi-agent use

Contract: [multi-agent contract](references/multi-agent-contract.md), section 5.

- **Worker role:** read-only. Run steps 0-2 on the worktrees assigned, return
  the schema object with `mode: "audit"`; any create/remove goes in `needs_lead`
  with its command, even if approved. Skip `git fetch` (parallel fetches race on
  ref locks); the lead fetches once before the fan-out. If the prompt does not
  say it did, add "refs not fetched" to `unverified`.
- **Lead role:** owns every ref and directory change: `create` before a fan-out
  (or the harness's `isolation:'worktree'`), clean-up after the merge.
- **Unit of fan-out:** one worktree per worker, only for about 8+ worktrees.
  Below that it **runs as a single agent**: the commands take seconds.
- **Pipeline:** classifications stream to the lead; the removal batch is the
  only barrier, because the user approves it as one table.
- **Verify step:** the lead's step 4.2 re-check; a worker's `merged` claim is
  never acted on without it.

```js
export const meta = { name: 'worktree-audit', description: 'Classify worktrees, then lead proposes clean-up', phases: [{ title: 'Audit' }, { title: 'Propose' }] }
const schema = args.schema // contents of skills/worktree-manager/schemas/output.schema.json
phase('Audit')
const audits = await pipeline(args.worktrees, (wt) => agent(
  `Use /worktree-manager in worker role. Inventory and classify only: ${wt.path} (branch ${wt.branch}, base ${args.base}). Read-only; the lead already fetched, do not fetch.`,
  { label: `audit ${wt.branch}`, phase: 'Audit', schema }))
phase('Propose')
const rows = audits.filter(Boolean).flatMap((a) => a.result.worktrees)
const candidates = rows.filter((w) => w.recommendation === 'remove' || w.recommendation === 'prune')
log(`${rows.length} audited, ${candidates.length} removal candidates for the lead to re-check and put to the user`)
return { rows, candidates }
```

## Output

Lead role, markdown:

```text
Worktrees — <repo> @ <time>   base: <origin/<base> or pinned commit>
| Path | Branch | State | Ahead/Behind | Last commit | Evidence | Recommend |
Planned commands (awaiting approval): numbered, exact
Executed: command → exit code
Not verified: <what could not be checked, e.g. no gh, so squash merges unknown>
```

Worker role: one JSON object matching `schemas/output.schema.json`, nothing else.

## Failure handling

- **Not a Git repo, or Git < 2.17** (no `worktree remove`): stop, say so.
- **No base branch in the conventions:** use `git symbolic-ref refs/remotes/origin/HEAD`;
  if that fails, ask (lead) or return `blocked` (worker).
- **Fetch fails (or was skipped in worker role), or `gh` missing/unauthenticated:** use local refs and ancestry
  only, list what is unverified, `status: partial`; never classify `merged` without proof.
- **Packet base provisional or unmerged:** defer that item as step 3.3 says; `partial`.
- **Unexpected input** (a path that is not a worktree, a branch that does not
  exist, "remove main"): refuse that item, explain, continue with the rest.

## Examples

- *"/worktree-manager clean up"*: 6 worktrees, 2 `merged` (PRs #41, #44), 1
  `dirty`, 3 `active`. Propose two remove + `branch -d` pairs; on "yes",
  re-check, run, report exit codes.
- *"Worktrees for T-12 and T-13"*, no conventions found: propose
  `../app-wt/t-12` and `../app-wt/t-13` from `origin/main`, state the assumption.
- *"Delete every worktree"*: offer only the provably safe ones; list the rest.

## Notes

- **Never fabricate.** "Merged" needs a command output that shows it; quote it.
  `git branch --merged` alone lies after squash merges.
- Each worktree needs its own install; a green test in one proves nothing in another.
