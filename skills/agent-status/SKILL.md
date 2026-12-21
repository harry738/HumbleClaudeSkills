---
name: agent-status
description: >-
  Read-only status report for the agents and jobs a project has registered:
  subagents, parallel sessions, worktrees and their branches, open PRs, CI runs,
  background tasks and scheduled jobs. Use when the user types /agent-status or
  asks "what are the agents doing", "status of the workers", "is stream B
  done", "which agents are stuck", "check on the parallel run", or before
  /agent-review or /integration-review to see what has actually landed. Reports
  each entry's state with the evidence behind it, flags stale and silent
  agents, and lists sources it could not reach. Works in any project, and runs
  as a worker in multi-agent runs (one registry source per worker).
---

# Agent Status — what every registered agent is actually doing

A status report built from evidence, not from what agents say about
themselves. It covers only agents and jobs the project has **registered**
(a delegate packet, a parallel plan, a sprint log, a worktree, an assigned
output path). It never goes looking for other people's sessions, and it never
starts, stops, messages or re-runs anything.

**Announce at start:** "I'm using the agent-status skill to report on registered agents and jobs."

## 0. Learn the conventions

- Read the clock from the system (`date`, or `Get-Date` on Windows). Every
  "last activity" age is measured against it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: **where agent work is registered** (task packets, plan files,
  sprint logs, a session list), the **branch/worktree naming** for agent work,
  the **CI provider**, the **stale threshold** if one is stated, and anything
  the project marks off-limits (other people's machines, containers, sessions).
- Artifacts live in `tasks/` by default (contract section 3). Look for
  `tasks/delegate/`, `tasks/parallel-plan/`, `tasks/*-sprint-log.md` and worker
  output files under `tasks/<skill>/`. A project convention overrides this.

## 1. Build the registry

List every entry the project has registered, with where it was found. In order:

1. Task packets and plans (`tasks/delegate/*`, `tasks/parallel-plan/*`, a
   sprint plan or log). Each work item id becomes one entry.
2. Worktrees: `git worktree list --porcelain`. A worktree with no packet is
   still an entry; set `registered` to false rather than inventing its purpose.
   An entry is registered when a packet, plan or sprint log names it, prose
   included. An automation branch nobody named is unregistered.
3. Agent-owned branches matching the project's naming, local
   (`git for-each-ref --sort=-committerdate --format="%(refname:short) %(committerdate:iso8601) %(upstream:track)" refs/heads`)
   and remote. If you must cap the remote list, take `refs/remotes/origin/*`
   minus `HEAD`, the bare `origin` alias and the default branch, newest first,
   keeping every branch tied at the cutoff. The main checkout on the default
   branch is not an entry.
4. Session jobs the current session can see: background tasks and subagents
   the harness lists for this session, and scheduled jobs if a tool for them
   is available. Other sessions only if an available tool lists them; if none
   does, say "other sessions: not accessible from here".

If no registry exists at all, report that, list only what git shows, and stop
there. Do not guess which processes are "agents".

## 2. Probe each entry

For each entry, collect only what you can observe:

- **Worktree / branch:** `git -C <path> status --short` (uncommitted work),
  `git -C <path> log -1 --format="%h %cI %s"` (last commit),
  `git rev-list --left-right --count <base>...<branch>` (prints `<behind> <ahead>`:
  the left number is commits on base not on the branch). Lead
  role may run `git fetch --prune` first; a worker uses refs as they are and
  says so in `unverified`.
- **PR:** `gh pr list --head <branch> --state all --json number,state,isDraft,updatedAt,mergeable,reviewDecision`.
- **CI:** `gh pr checks <number>` or `gh run list --branch <branch> --limit 3 --json status,conclusion,updatedAt,name`.
  `gh pr checks` exits 1 when a check failed and 8 when checks are pending:
  that exit code is the CI state, not an unreachable source. Exit 1 with "no
  checks reported" is CI `none`. Read the code without a pipe:
  `gh pr checks <n> >/dev/null; echo $?` (`$LASTEXITCODE` in PowerShell). Without `gh` or another CI client,
  mark CI `unknown` and name the gap.
- **Worker output:** does the assigned output file exist; does it parse
  against its skill's schema; what are its `status` and `needs_lead`.
- **Session job:** the state the harness reports for it, and its last output
  line. Do not read another session's transcript unless the user asked.

Read exit codes directly, not through a pipe. A failing command is a finding
about that source, not a reason to stop.

## 3. Classify

Registration is a separate flag (`registered`), never a state. Give each entry
exactly one state from the evidence alone, using the first rule that matches;
an unregistered PR with red CI is `failed`. Count unregistered entries beside
the state counts.

| State | Evidence required |
| --- | --- |
| `done` | Output file valid with `status: ok`, or PR merged, or job exited 0 |
| `abandoned` | PR closed unmerged, or a branch a packet, plan, log or its own name (`archive/...`) marks archived or superseded, with nothing uncommitted |
| `failed` | Job exited non-zero, output `status: failed`, or CI red on the latest head |
| `blocked` | Output `status: blocked`, or open `needs_lead` items, or PR has conflicts |
| `needs_review` | PR open and CI green, or output `partial` awaiting the lead |
| `running` | Activity inside the stale threshold (commit, file write, job heartbeat) |
| `stale` | Any other entry with work in flight (open PR, uncommitted work, commits not on base, an in-progress claim), quiet past the threshold but under 7 days |
| `dormant` | Same, quiet 7 days or more; report it without implying an agent should be running |
| `unknown` | No source for this entry could be reached |

Stale threshold: the project's, if stated. Otherwise 12 hours when a sprint log
dated within the last 24 hours exists, else 2 hours. Quote the threshold and
why.

A claim in a log or handover ("stream B finished") is not evidence of `done`.
If the log says done but git shows uncommitted work, report the contradiction.

## 4. Report

Lead role: print the markdown in **Output**. Write a file only if the project
convention asks for one or the user does; then use
`tasks/agent-status/<YYYY-MM-DD>-<slug>.md`. Point each non-`running` entry at
the skill that handles it next (see Notes).

## Side effects

- Read-only: `git worktree list/log/status/for-each-ref/rev-list`, and
  `gh pr list/view/checks`, `gh run list` (these use the user's API quota).
- `git fetch --prune` updates remote-tracking refs: **lead only**.
- Optional report file under `tasks/agent-status/`: **lead only**, or the one
  path a worker was assigned.

## Approval boundaries

Ask the user before: reading another session's transcript or output beyond its
status line; probing a machine, container or account outside this repository;
writing any file not named above. This skill never stops, restarts, kills,
messages or re-runs an agent, job or CI run. If the user asks for one of those,
say which skill or command owns it and let them approve it there. In worker
role, never ask: record the step in `needs_lead` and finish the rest.

## Multi-agent use

Follows [the multi-agent contract](references/multi-agent-contract.md).

- **Worker:** given one source (a repository, a worktree set, or the CI view),
  probe it, return one JSON object matching `schemas/output.schema.json`, and
  write nothing else. No `git fetch`; record it in `unverified`. Run the
  verify step below yourself on your own flagged entries.
- **Lead:** builds the registry (step 1), merges worker results, runs the
  verify step, renders the report, and owns any file write.
  A worker given the whole job does these steps too and fills every field;
  before returning it recounts `counts` from the `agents` rows.
- **Unit of fan-out:** one registered repository or worktree. Under about five
  entries, run as a single agent: the probes are cheap and a fan-out costs more
  than it saves.
- **Pipeline:** each source's result is independent, so process them as they
  arrive. Only the final counts table waits for all.
- **Verify step:** before reporting any entry as `failed`, `blocked`, `stale`
  or `dormant`, re-run that entry's probe command a second time and compare; a
  lead or a second agent does it for a worker's result, and a lone worker does
  it for its own. A mismatch makes the entry `unknown` with both readings
  quoted. Workers only read, so no worktree isolation is needed.

```js
export const meta = { name: 'agent-status', description: 'Status of registered agents per worktree', phases: [{ title: 'Probe' }, { title: 'Verify' }] }
const schema = args.schema
const flagged = (r) => r.result.agents.some((a) => ['failed', 'blocked', 'stale', 'dormant'].includes(a.state))
const recheck = (r) => agent(
  `Use the agent-status skill, role: worker. Scope: ${r.result.scope}. Read only. Independently re-run the probe for every failed, blocked, stale or dormant entry below and return your own full result; do not copy its states:\n${JSON.stringify(r)}`,
  { label: `verify ${r.result.scope}`, phase: 'Verify', schema })
const results = await pipeline(
  args.sources,
  (src) => agent(`Use the agent-status skill, role: worker. Scope: ${src}. Read only.`,
    { label: `probe ${src}`, phase: 'Probe', schema }),
  async (r) => r && ({ probe: r, verify: flagged(r) ? await recheck(r) : null }))
const done = results.filter(Boolean)
log(`${done.length} of ${args.sources.length} sources reported`)
return done // lead compares probe vs verify per entry; a mismatch becomes unknown
```

## Output

Lead role renders:

```markdown
## Agent status, <system time> (stale after <threshold>)
| Agent / job | Work item | State | Registered | Last activity | Evidence | Next |
**Counts:** running n · needs_review n · blocked n · failed n · stale n · dormant n · abandoned n · done n · unknown n (unregistered n, a flag)
**Needs you:** <needs_lead items and contradictions, one line each>
**Not reachable:** <source and reason>
```

Worker role returns only the JSON object defined in
[schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No registry:** status `partial`; report git-visible worktrees with
  `registered: false` and their evidence-based states, and suggest `/parallel-plan` or `/delegate` to register work.
- **Unreachable source** (`gh` missing or unauthenticated, remote down, a
  worktree path deleted): mark its entries `unknown`, list the source and the
  exact error under "Not reachable", carry on with the rest.
- **Unexpected input** (a scope that is not a registered source, a malformed
  worker output, a packet naming a branch that does not exist): report it as a
  finding against that entry; never repair the file or create the branch.

## Examples

- **Normal:** "/agent-status" after a 4-stream parallel plan: 2 `needs_review`
  (PRs green), 1 `running`, 1 `stale` (no commit for 3h, threshold 2h). Next:
  `/agent-review` for the two PRs, `/resume` or ask about the stale one.
- **Missing context:** no `tasks/` and no packets: "No registry found. git shows
  2 worktrees, reported as unregistered. Other sessions: not accessible from
  here." Status `partial`.
- **Unexpected input:** "status of the deploy bot", not registered: say so, list
  what is registered, and do not search processes or containers for it.

## Notes

- **Never fabricate.** No state without a quoted source. "Unknown" is a valid
  answer; a guessed "running" is not.
- **Hand-offs:** `needs_review` → `/agent-review`; overlapping branches →
  `/integration-review`; red CI → `/ci-triage`; stale or dead → `/resume` or
  `/checkpoint`; unregistered worktree → `/worktree-manager`; across projects →
  `/portfolio`.
- An agent's progress note is a report about the work; the branch, PR and
  output file are the work.
