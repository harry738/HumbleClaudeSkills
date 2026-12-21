---
name: blockers
description: >-
  Find what is stopping work across projects: dependencies between registered
  projects (one waits on another's PR, release, API or migration), decisions
  nobody has made yet, and external waits (a review, an access grant, a vendor).
  Each blocker gets evidence, an owner who can clear it, and a rank by how much
  work it holds up. Use when the user types /blockers, or asks "what's blocking
  us", "what are we waiting on", "which decisions are open", "what depends on
  what" or "why is X stuck". Read-only apart from its own report. Works in any
  project or portfolio because it learns the project's conventions first, and
  runs as a worker (one project per agent) in multi-agent runs.
---

# Blockers — cross-project dependencies and open decisions

Answer one question with evidence: **what is waiting on what, and who can clear
it?** A blocker you cannot point to in a file, issue, PR or log line is a guess.
Report it as unverified, never as fact. This skill finds and ranks blockers. It
does not clear them, and it does not make the decisions it finds.

**Announce at start:** "I'm using the blockers skill to map what is blocked and why."

## 0. Learn the conventions

- Read the clock (`date -u +%Y-%m-%dT%H:%M:%SZ`, or `Get-Date -Format o` in
  PowerShell); that is `as_of`. "Blocked since" and staleness are measured
  against it, not against your sense of the date.
- Read each project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: where the **worklog / handovers** live, the **decision log** and
  its status words (`proposed`, `open`, `needs decision`), the **issue tracker**
  and any `blocked` / `waiting` label, and **who owns what**.
- Find the **project registry**, the same explicit list `/portfolio` reads
  (a path the user or lead gave; one named in project instructions; else
  `~/.claude/portfolio/projects.yaml`). Each entry needs a `name` and a `path`,
  and may have a `repo` (`org/name`); without `repo` the tracker cannot be read.
  Only projects in it are in scope. Without a registry the scope is the current repository,
  and the report says so.
- Artifacts go in `tasks/blockers/<YYYY-MM-DD>-blockers.md` unless the project
  says otherwise.

## 1. Fix the scope

List projects in scope with path, remote and owner; check each is reachable
(`git -C <path> rev-parse --show-toplevel`). Mark unreachable ones and carry on.
Never look outside the registry for "related" repositories.

## 2. Collect signals, per project (read-only)

Gather candidates from every source that exists; record the ones skipped.

- **Written blockers:** the newest worklog and handover file, sections such as
  "Open & blockers", "Waiting on" and "Next", plus decision logs and ADRs. To find
  more, list files first:
  `git grep -l -i -E "blocked (by|on)|waiting (for|on)|depends on|needs decision" -- '*.md' ':!node_modules' ':!vendor'`
  (add `':!<folder>'` for any folder of tool or skill documentation: its examples
  are noise). Date each file with `git log -1 --format=%cI -- <file>`, read the hits
  in the 3 newest, and treat hits elsewhere as leads to check, not blockers. In a
  long log read only its "Open" and owner-action sections.
  Write long output to a temp folder outside the project and read the exit code,
  never pipe it to `head`.
- **Tracker** (add `--repo <repo>` from the registry to each `gh` call): `gh pr list --state open --limit 100 --json number,title,isDraft,reviewDecision,statusCheckRollup,createdAt,updatedAt`
  and `gh issue list --state open --limit 100 --search "label:blocked" --json number,title,labels,createdAt,updatedAt`.
  Fetch a body (`gh pr view <n> --json body`) only for items that look linked, to
  find references to other projects (`org/repo#123`, URLs). Without `gh`, or for another host, use that host's CLI
  or skip, and record the skip in `unverified`. Every open PR with a FAILURE,
  ERROR, CANCELLED or TIMED_OUT check becomes a row even if no source names a
  wait (kind `environment`, with `checks`). Open PRs with the same head branch
  or title are one row naming all of them. List green PRs with no named wait in
  one `unverified` line.
- **Code-level links to other registered projects:** path or git dependencies
  (`file:`/`link:`/`git+` in `package.json`, path deps in `pyproject.toml` /
  `Cargo.toml`, `replace` in `go.mod`), pinned SHAs or versions, and
  `git submodule status`. A pin behind the other project's needed change is a
  dependency.
- **Open decisions:** decision-log rows and ADRs whose status is still
  proposed or open, handover questions with no reply, and TODOs that ask who
  decides.
- **Branch state:** `git fetch --prune` first if allowed (see Side effects),
  then `git log --oneline <base>..<branch>` for branches the written blockers
  name, to check that the work they wait on exists. A non-empty range does not
  prove it is unmerged: after a squash or rebase merge the branch's commits never
  reach `<base>`. Confirm merge state from the PR (`gh pr view <n> --json state,mergedAt`)
  before calling a wait open.
- Read every command's exit code directly, not through a pipe; a failed `gh` or
  `git -C` call is a skipped source, not an empty one.

## 3. Classify each blocker

Give every candidate one row:

| Field | Meaning |
| --- | --- |
| `kind` | `dependency` (waits on another project's work), `decision` (a choice to make), `action` (a step someone on the team must do, no choice involved), `review`, `external` (vendor, access, person outside the team) or `environment` (CI, infra, credentials) |
| blocked → blocking | project and item on each side. The blocking side is `null` if unknown |
| `owner` | the person or role who can clear it, only if a source names them |
| `since` | the earliest dated evidence, not the date you found it: the date written in the entry, else the commit that first added the line (not the file's latest commit). For a PR or issue wait use `createdAt` (not `updatedAt`), or the date of the comment that names the wait |
| `unblock_action` | one concrete step ("merge api#42", "decide A vs B", "grant read on bucket X") |
| `checks` | for a PR or CI claim only, else `null`: every check as `name=conclusion` (command below the table). Never write "green" or "passed" for a PR unless every line says SUCCESS |

Get `checks` with `gh pr view <n> --json statusCheckRollup --jq '.statusCheckRollup[] | "\(.name // .context)=\(.conclusion // .state)"'`.

Check staleness: if the awaited PR merged, the issue closed or the decision was
recorded, mark the row `possibly-resolved` — do not delete it; the user confirms.
When a row rests only on a worklog or handover, search `git log` and merged PRs
for the item's id (ticket or PR number): a merged PR that delivers the thing the
row waits on makes it `possibly-resolved`, citing the PR. A PR that only builds
the item, while the row waits on an owner or live step, does not. If a row's newest source is over 7 days
older than `as_of`, cap confidence at `medium` and say so in `unverified`. A row
whose resolution needs live state you did not read stays at its cap; name that
state in `unverified`.

## 4. Join the projects into a graph

- Match each row's blocking side to the other project. Confirmed from both
  sides = `high`; one side = `medium`; a dependency pin alone = `low`.
- Follow chains: if A waits on B and B waits on a decision, the decision blocks
  both. `transitively_blocks` is the number of other rows that wait on this one,
  directly or down a chain (0 if none, also within a single project).
- Flag **cycles** (A waits on B, B on A): they never clear alone; they go to the user.

## 5. Rank and hand over

Rank blockers in this order: cycles, then decisions that block more than one
project, then decisions whose `needed_by` is on or before `as_of` plus 7 days,
then the highest `transitively_blocks`, then the oldest `since`.
`possibly-resolved` rows rank after every open row. For each decision, say who
decides, the options the sources name, and the date it is needed by if one
exists; write it as `YYYY-MM-DD` and take the weekday from `date -d <date> +%A`
(PowerShell: `([datetime]'<date>').DayOfWeek`), never from memory. Do not recommend an option unless the user asks.

Hand-offs: ranking blockers into the work plan → `/prioritise`. Asking someone
to decide or act → `/handover` or `/delegate`. Recording a decision once it is
made → `/decision-log`. Overall project status → `/portfolio`. Clashes between
concurrent branches (not waits) → `/integration-review`.

## Side effects

- Reads files, git history and tracker data in registered projects only;
  `gh` / host CLI calls are read-only, using the user's existing auth.
- `git fetch --prune` updates remote-tracking refs only. The lead may run it;
  a worker runs it only when its prompt says so (two agents fetching one
  repository contend for the same lock). Skip it when offline or forbidden, and
  put "branch state may be stale" in `unverified`.
- **Lead only:** writing `tasks/blockers/<date>-blockers.md`. A worker writes
  only the output path it was given, or nothing.
- It never comments, labels, assigns, messages or edits a decision log.

## Approval boundaries

Ask the user first before:

- Posting anything outward: issue or PR comments, labels, pings to owners.
- Adding a project to the registry, or reading a repository outside it.
- Marking a `possibly-resolved` blocker as resolved in a shared file.
- Recording any decision. That is `/decision-log`, run by the lead after the
  user has decided.

## Multi-agent use

Follows the [multi-agent contract](references/multi-agent-contract.md).

- **Worker:** only the projects it was given; names other projects by registry
  name so edges join. Given one project's slice, it runs steps 1–3 and leaves
  `cycles` and `ranking` empty. Given the whole job (every registry entry), it
  runs steps 1–5 and fills them; given verified results instead of
  entries, it runs steps 4–5 only. Approvals and shared writes → `needs_lead`.
  A worker given the whole job has no verify step after it, so before returning
  it re-opens each row's cited evidence once and downgrades what does not reproduce.
- **Lead:** owns the registry, the join (step 4), ranking, the report file and
  every question to the user.
- **Unit of fan-out:** one registered project per worker. For one repository,
  run as a single agent, because there is nothing to join.
- **Pipeline, then a barrier:** collect and verify are pipelined per project;
  the graph waits for all results. A failed project makes the run `partial`
  (listed in `unverified`); it never blocks the join.
- **Verify step:** a second worker re-opens each row's evidence (PR state, file
  line, decision status) and downgrades what it cannot reproduce. No worktrees:
  every agent is read-only.

```js
export const meta = { name: 'blockers', description: 'Cross-project blockers and open decisions', phases: [{ title: 'Collect' }, { title: 'Verify' }, { title: 'Graph' }] }
const { projects, schema } = args // projects: registry entries ({name, path, repo?}) read by the lead; schema: blockers output.schema.json
const names = projects.map(p => p.name).join(', ')
const results = await pipeline(projects,
  p => agent(`role: worker. Run /blockers steps 1-3 for ONLY ${p.name} at ${p.path}. Read-only. Refer to other projects only as: ${names}.`,
    { label: `collect:${p.name}`, phase: 'Collect', schema }),
  r => r && agent(`role: worker. Independently re-check every blocker's evidence in this result. Read-only, no git fetch. Downgrade or move to unverified what you cannot reproduce; mark merged or closed waits possibly-resolved. Return the same schema.\n${JSON.stringify(r)}`,
    { label: 'verify', phase: 'Verify', schema }))
const ok = results.filter(Boolean)
log(`${ok.length}/${projects.length} projects returned`)
phase('Graph')
return agent(`role: worker. Run /blockers steps 4-5 only (join edges, cycles, rank) over these verified results. Do not re-collect. Missing projects: list in unverified.\n${JSON.stringify(ok)}`,
  { label: 'graph', phase: 'Graph', schema })
```

## Output

As a worker, return one JSON object that validates against
[`schemas/output.schema.json`](schemas/output.schema.json). As the lead, render
it as markdown:

```markdown
## Blockers — <date> · <n> projects (<unreachable> unreachable)
**Decide first:** <cycles and multi-project decisions, one line each, with the decider>
| # | Blocked | Waiting on | Kind | Owner | Since | Holds up | Unblock |
**Open decisions:** question · options · decider · needed by · blocks
**Possibly resolved:** rows to confirm closed
**Not checked:** sources or projects that could not be reached
```

## Failure handling

- **No registry:** run on the current repository; as the lead, ask once whether
  to add others (a worker puts that question in `needs_lead`). Never go and find
  them.
- **Unreachable project or tracker:** `partial`; list each in `unverified` with
  the error seen, and carry on.
- **No blockers found:** say so and list the sources checked. Unread sources
  are not "no blockers".
- **Unexpected input** (a path outside the registry, a non-git folder, a request
  to clear or decide something): don't act; name it, put it in `needs_lead` (or
  return `blocked`), and finish the read-only work.

## Examples

- **Normal:** "/blockers" across `web`, `api` and `infra`. `web#88` waits on
  `api#42` (both PR bodies cite it, high confidence). `api#42` waits on an open
  decision about the auth provider, owned by the tech lead. That decision ranks
  first: it holds up 2 projects.
- **Missing context:** no registry, no `gh` auth. Scope is the current repo, the
  tracker goes under "Not checked", worklog blockers are reported, `partial`.
- **Unexpected input:** "/blockers and ping the owners." Map and rank, then ask
  before messaging anyone, naming each recipient and draft.

## Notes

- **Never fabricate** an owner, a date or an edge. Leave it `null` and say why.
  When `blocking_project` is `null`, `blocking_item` may name a person or a
  decision. Count open and `possibly-resolved` rows separately in the summary.
- A blocker is a wait. A clash between in-flight branches is `/integration-review`;
  a risk that has not happened yet is `/risk-register`. Link evidence, don't quote it.
