---
name: portfolio
description: >-
  Consolidated, read-only status across the projects the user has explicitly
  registered: branch and working-tree state, open PRs and CI, latest worklog
  entry, stated blockers, and a green/amber/red/unknown health line per project
  with the reason. Use when the user types "/portfolio", or asks "how are all my
  projects", "status across projects", "portfolio view", "what's going on
  everywhere", or wants a cross-project picture before /prioritise. Works in any
  project and never reads a project that is not in the registry. Supports the
  worker role in multi-agent runs: one worker per registered project, returning
  the shared output contract.
---

# Portfolio — status across registered projects

One table the user can trust: what state each registered project is in, what
needs attention, and where each claim came from. It reads; it does not fix,
rank or plan. Ranking is /prioritise, cross-project dependencies are /blockers,
moving into a project is /switch-project.

**Announce at start:** "I'm using the portfolio skill to report across registered projects."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` on Windows). Every age below ("last
  commit 9 days ago") is computed against it.
- Read the current project's instructions (`CLAUDE.md` / `AGENTS.md` /
  `README`) for a named portfolio registry or privacy rule. Project rules win.
- **Find the registry.** In order: a path the user or the lead gave; one named
  in project instructions; `~/.claude/portfolio/projects.yaml`. The registry is
  the only list of projects this skill may read. Never discover projects by
  scanning the disk, the home directory or `gh repo list`.
- Registry shape (one entry per project; only `name` and `path` required):

```yaml
- name: billing-api            # label used in the report
  path: ~/code/billing-api     # local checkout
  repo: acme/billing-api       # optional, for gh
  worklog: tasks/worklog.md    # optional, relative to path
  blockers: tasks/blockers/    # optional: a file, or a folder (read the newest *-blockers.md, as written by /blockers)
  default_branch: main         # optional, else read from origin/HEAD
  visibility: summary          # summary (default) | full
```

- For each project, read its own `CLAUDE.md`/`AGENTS.md` only for the test
  command, protected branches and worklog location. Do not copy its contents
  into the report.

## 1. Check each entry is reachable

For every entry: `git -C <path> rev-parse --is-inside-work-tree` prints `true`.
A missing path or non-repo is `unknown` with the reason; the run goes on.

## 2. Local git state (per project)

```sh
git -C <path> status --porcelain=v1 --branch        # branch, ahead/behind, dirty files
git -C <path> log -1 --format="%h %cI %s"           # last commit, ISO date
git -C <path> worktree list --porcelain             # parallel agents' worktrees (count linked ones, not the main)
git -C <path> stash list                            # forgotten stashes
git -C <path> symbolic-ref --short refs/remotes/origin/HEAD   # default branch, if not in the registry
git -C <path> rev-parse --absolute-git-dir          # append /FETCH_HEAD: its mtime is the last fetch time
```

- The last-fetch age is the modification time of `<that dir>/FETCH_HEAD`
  (`stat`, or `(Get-Item <file>).LastWriteTime`); no file means never fetched. The upstream's last *commit* date is not the fetch time.
- `origin/HEAD` can be stale. With no registry `default_branch`, and `repo` set
  with `gh` working, take it from `gh repo view <repo> --json defaultBranchRef`;
  if that differs from `symbolic-ref`, use GitHub's and note the mismatch in
  `evidence`. If neither works, record null and say so; do not guess.
- Do **not** `git fetch` unless the user (or the lead's prompt) asked for fresh
  remote state. Without it, label ahead/behind "as of last fetch, <age>".
- Count dirty files; never print their diffs. Note a project sitting on its
  default branch with uncommitted changes.

## 3. Remote state, when available

If `repo` is set and `gh auth status` succeeds:

```sh
gh pr list --repo <repo> --state open --json number,title,isDraft,headRefName,updatedAt,statusCheckRollup
gh run list --repo <repo> --branch <default_branch> --event push --limit 10 --json workflowName,status,conclusion,createdAt,headSha
```

`--event push` keeps out bot runs (dependency-update, scheduled scans) that
fail without meaning CI is broken. Judge CI from the newest run of each
workflow; if workflows disagree, take the worst and record each in `evidence`.
Record open PR count, PRs with failing checks (any check `FAILURE`, `ERROR` or
`TIMED_OUT`; `CANCELLED` and `SKIPPED` do not count), PRs whose `updatedAt` is
over 7 days before the clock (all open PRs, drafts and bots too), and the
default-branch CI. Normalise `gh` values to the schema's
`default_ci`: `conclusion` `success` → success; `failure`, `timed_out`,
`startup_failure`, `action_required` → failure; `cancelled` → cancelled;
`skipped`, `neutral`, `stale` → none; a run still running (`status`
`in_progress`) → in_progress; `queued`, `waiting`, `requested`, `pending` →
queued; no runs → none. Keep the raw value in `evidence`. If `gh` is missing, unauthenticated,
rate-limited or the host is not GitHub, mark remote fields `unverified` and go
on with local state. Set `remote_checked` true only when `gh` was read for this project. Do not guess CI from commit messages.

## 4. Worklog and stated blockers

- If `worklog` is set, or the project's instructions name one inside the repo,
  read only the newest entry and take its Next and Open/blockers lines, at most
  three bullets. Note its date. A worklog outside the repo is not read: list it
  in `unverified`.
- If `blockers` is set, take open items only. If `blockers` is a folder, read only the newest file and only rows with status open.
- With `visibility: summary`, keep each line to a few words and drop names,
  client identifiers and anything that looks like a credential or a log.

## 5. Health per project

Assign one value and always give the reason:

| Health | When |
| --- | --- |
| **red** | default-branch CI failing, or a stated blocker with no owner |
| **amber** | failing PR checks, uncommitted work on the default branch, no commit or worklog entry in 7+ days, unpushed commits, or `default_ci` none or unknown |
| **green** | none of the above, with local and remote state both read |
| **unknown** | the path, repo or remote could not be read well enough to decide |

Never green when remote state is unverified: amber with "remote not checked",
or unknown if nothing could be read.

## 6. Report

Render the lead output (below). List projects red first, then amber, unknown,
green. Close with **Needs attention**: at most five one-line items, each naming
the project and the next concrete action. Suggest /prioritise when the user
wants them ranked, /blockers when items span projects.

## Side effects

- Reads registered paths; runs read-only `git` and `gh`. `git fetch` only on
  request (it updates that repo's remote-tracking refs).
- Saving the report, on request, to `~/.claude/portfolio/<YYYY-MM-DD>-portfolio.md`
  (beside the registry, never inside one project: the report holds other
  projects' status, so the contract's `tasks/` default would leak it into one
  repo). A location named in the current project's instructions wins. Lead only.
- Creating or editing the registry: lead only, with approval. Workers write
  nothing unless assigned an output path.

## Approval boundaries

- Creating the registry, or adding, removing or widening an entry (including
  `visibility: full`), needs the user's explicit yes, entry by entry.
- Reading a project that is not registered needs a yes and a registry entry.
- No commits, pushes, PR comments, re-runs of CI or edits in any project. Hand
  fixes to /switch-project or the project's own session.

## Multi-agent use

Follows [the multi-agent contract](references/multi-agent-contract.md).

- **Worker:** given one registry entry (or a small batch) in the prompt. Runs
  steps 1–5 for those only, returns one JSON object matching
  `schemas/output.schema.json`, `result.projects` holding its entries and
  `result.needs_attention` candidate items for its own projects. If the prompt
  gives a registry path, it may read that file and set `result.registry` to it;
  given only entries, `result.registry` is null. Never fetches unless told,
  never writes the report, and does not re-check its own results (a second agent
  does, in the verify step). A missing registry or an approval need goes in
  `needs_lead`. Given the whole registry as one job, it does every step,
  including the ordering and the final five.
- **Lead:** reads the registry, fans out, verifies, merges, renders, and is the
  only role that saves the report or touches the registry.
- **Unit of fan-out:** one registered project. Projects share no files, so
  workers need no worktrees. Under about four projects, run as a single agent;
  the fan-out costs more than it saves.
- **Pipeline, then one barrier:** each project's result is checked as it
  arrives; only the final ordering and Needs attention list wait for all.
- **Verify step:** before a project is reported red or green, an independent
  check re-runs the one command its health rests on (`git -C <path> log -1`,
  or the step 3 `gh run list` command) and compares the head SHA and CI conclusion.
  A mismatch downgrades the project to unknown with both observations.

```js
export const meta = { name: 'portfolio', description: 'Status across registered projects', phases: [{ title: 'Collect' }, { title: 'Verify' }] }
const schema = args.schema // skills/portfolio/schemas/output.schema.json
const results = await pipeline(
  args.projects, // registry entries, read by the lead
  (p) => agent(`role: worker. Run /portfolio steps 1-5 for this one registry entry only, read-only, no fetch: ${JSON.stringify(p)}`,
    { label: `collect ${p.name}`, phase: 'Collect', schema }),
  async (r) => r && ((await agent(`role: worker. Independently re-run the command behind each health value in this result and confirm head SHA and CI conclusion. Downgrade to unknown on mismatch, citing both observations: ${JSON.stringify(r)}`,
    { label: `verify ${r.result.projects[0]?.name}`, phase: 'Verify', schema }))
    ?? { ...r, status: 'partial', unverified: [...r.unverified, 'verify step failed'] }), // keep the unverified result
)
const ok = results.filter(Boolean)
log(`${ok.length}/${args.projects.length} projects returned`)
return ok // the lead orders red to green, builds Needs attention, renders
```

## Output

Lead role, markdown:

```text
Portfolio — <date time>, registry <path>, <n> projects (<k> unreachable)
| Project | Health | Branch | Last activity | PRs (failing) | CI on default | Next |
| billing-api | red | main | 2d ago | 3 (1) | failure | fix flaky auth test |
Needs attention: 1. billing-api — default-branch CI failing since <date>; …
Unverified: <projects/fields and why>
```

Worker role: one JSON object only, valid against
[`schemas/output.schema.json`](schemas/output.schema.json).

## Failure handling

- **No registry:** never scan. `blocked`, show the step 0 shape, offer to create it from paths the user names (worker: `needs_lead`, no offer).
- **Entry unreachable** (moved, permission denied, drive offline): `unknown` with the error; go on. All unreachable: `failed`.
- **`gh` unavailable or rate-limited:** local state only, `partial`, remote fields in `unverified`.
- **Unexpected input:** a registry entry pointing outside a repo, a duplicate
  name, or a user asking about a project not listed — report it, skip it, and
  ask before adding anything (a worker puts the question in `needs_lead`).

## Examples

- *"/portfolio"*, three entries: one table, red first, Needs attention, `gh` for the two with `repo`.
- *"status across my projects"*, no registry: `blocked`, the YAML shape, "Which paths should I register?"
- *"include ~/clients/acme too"* (unregistered): not read; asks to add it as a `summary` entry.

## Notes

- **Never fabricate.** An age, CI result or PR count not read is `unverified`, not estimated.
- **Minimum necessary.** Status, not content: no diffs, client names or log excerpts.
- **Report, don't act.** Problems found go in Needs attention, not into a fix.
