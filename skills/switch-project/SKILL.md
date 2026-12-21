---
name: switch-project
description: >-
  Checkpoint the project you are leaving and prepare a start-here brief for the
  project you are moving to. Use when the user types /switch-project, or says
  "switch to <project>", "move over to <project>", "park this and pick up
  <project>", "let's work on <project> now". Records branch, HEAD, uncommitted
  work and open threads in the current project, then reads the target project's
  instructions, last checkpoint and git state so the next piece of work starts
  from evidence, not memory. Never mixes one project's data into the other.
  Works in any project and supports worker role in multi-agent runs (writes only
  its assigned checkpoint path and returns the output contract).
---

# Switch Project — park one project, open the next

`/switch-project` is `/checkpoint` on the project you leave plus `/resume` on the
project you enter, with one extra rule: **the two contexts stay separate**. The
goal is that nothing in flight is lost here, and the first move there is chosen
from that project's own state. Contract: [multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the switch-project skill to park <from> and prepare <to>."

## 0. Learn the conventions

- Read the clock once (`date`, or `Get-Date` in PowerShell). Checkpoints are filed under it;
  take the filename time and the "Captured" header time from that one reading.
- Read the **current** project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`)
  and memory for: protected branches, the checkpoint/handover location, the test
  command, and anything that must never leave the project (client names, keys, logs).
- Artifact home: the project's own convention if it has one, else the same home
  and name `/checkpoint` uses, `tasks/checkpoint/<YYYY-MM-DD>-<HHMM>-<slug>.md` at
  the repository root, so `/resume` finds it. (This deliberately uses
  `tasks/checkpoint/`, not `tasks/switch-project/`: the file *is* a checkpoint.)
  A worker writes only the path the lead assigned.
- Name a project by its registry name, else its repository folder name.
- Resolve the **target**: a path the user gave, or a name from the registry
  `/portfolio` keeps (`~/.claude/portfolio/projects.yaml` unless the project names
  another). Never guess a path from a similar folder name. If the target is unknown,
  **still park the current project** (steps 1-3), then ask (lead) or return status
  `partial` with "target project not identified" in `needs_lead` (worker).

## 1. Survey the project you are leaving

Run in the current repository (both shells accept these):

```sh
git rev-parse --show-toplevel
git branch --show-current
git rev-parse --short HEAD
git status --short
git stash list
git --no-pager log --oneline -5
git log --branches --not --remotes --oneline   # local commits not on any remote
```

Also note: background processes **this session** started (dev servers, watchers,
long test runs), open PRs for the branch (`gh pr view --json number,state,url`
if `gh` is installed and authenticated; otherwise say "PR state not checked"),
and the task in progress, in one sentence, from the conversation. `last_test` is the
newest test result you saw this session, with its exit code, or null. Do not run
the suite just to fill it.

## 2. Decide what happens to uncommitted work

The working tree survives a switch; the conversation does not. Default:
**leave it in place and record it**. Offer, never do unasked:

| Option | When | Needs |
| --- | --- | --- |
| Leave in place (default) | Most switches | Nothing; list the files in the checkpoint |
| WIP commit on the current branch | User wants it safe on a remote | Approval; never on a protected branch; explicit paths, no `git add -A`; run the test command first or label it `wip:` |
| Stash | User asks for it | Approval; record the stash ref (`git stash list`) in the checkpoint |

Unpushed commits: report them; push only if the user says so and the branch is theirs.
Processes this session started: list them; stop one only with approval, by its id.

## 3. Write the checkpoint

One file at the path from step 0. Write it in `/checkpoint` step 3's layout (header line,
`## Resume here`, Goal/Done/In progress/Next steps/Decisions/Dead ends, Open
questions/Verify/State/Context gaps), containing only this project's data (do not
name the target project in it), and add two lines: **Open threads** (handed to `/decision-log` or `/remember`, not appended
here; a worker lists them in `needs_lead`) and **Restart**: `/resume <path>`.

If a checkpoint for the same task already exists, never copy its values forward:
re-run the checks, write a new file, and add a line `Supersedes: <path>`.

Re-read the file after writing. If it lands inside the git work tree it shows as
untracked (or modified); say so, and do not commit it unless the user asks.

Then run `/checkpoint` step 4's cold-read check on the file: from the file alone,
can you name the next action, the branch and how to verify? If not, fix it before step 4.

## 4. Prepare the target project

Read-only. Use `git -C <target>` so the current shell does not move:

```sh
git -C <target> branch --show-current
git -C <target> status --short
git -C <target> --no-pager log --oneline -10
git -C <target> fetch --prune     # optional, network; if skipped, set fetched false
git -C <target> status -sb        # ahead/behind after the fetch
```

Then read the target's instructions file(s) and its newest checkpoint (same
location rules as step 0). If a checkpoint records a HEAD, compare:
`git -C <target> log --oneline <recorded>..HEAD` (read its exit code directly).
Any output means the checkpoint is **stale**: list the commits since, and treat its
"next step" as a hypothesis. A non-zero exit (the recorded hash is gone after a
rebase or force-push, or was never fetched) also means stale: say "recorded HEAD
not found" rather than "0 commits since".
If `gh` works there, list open PRs and failing checks; hand CI failures to `/ci-triage`.

## 5. Brief and hand over

Print the brief (see Output), then tell the user how to move the session:
open a new session in `<target>`, or `cd <target>` and run `/resume`. Do not claim
the session switched directory unless a tool actually changed it.

## Side effects

- Writes one checkpoint file in the project being left (lead or worker, worker only
  at its assigned path).
- `git fetch` in the target: network call, updates remote-tracking refs only. Lead or worker.
- Lead-only, each after approval: WIP commit, stash, push, stopping a process,
  appending to a worklog, decision log or memory store.
- No file writes in the target project; a fetch changes only its remote-tracking refs.

## Approval boundaries

Ask before: any commit, stash, push or `--force-with-lease`; stopping a process;
deleting or moving files; writing outside the checkpoint path; reading a project
the user did not name. Never commit to a protected branch or commit secrets.

## Multi-agent use

- **Worker**: survey, write the checkpoint at the given path, brief the target,
  return JSON per `schemas/output.schema.json`. Put WIP commits, stashes, pushes,
  process stops and shared-store rows in `needs_lead`. Never ask the user.
- **Lead**: owns step 2 decisions, the final brief, and the instruction to move.
- **Unit of fan-out**: one project side. The leave side (writes one file) and the
  enter side (read-only) share nothing, so they can run in parallel. A lead parking
  several projects at once (end of day, before a reboot) runs one leave worker per
  project, each with its own checkpoint path.
- **Barrier**: yes, for one switch; the brief needs both sides. For many projects,
  pipeline each checkpoint into its verify step.
- **Verify**: a second agent re-runs step 1's commands and confirms the
  checkpoint's branch, HEAD and dirty list match what it sees before the lead
  reports "nothing lost".

```js
export const meta = { name: 'switch-project', description: 'Park one project, brief the next', phases: [{ title: 'Switch' }, { title: 'Verify' }] }
const schema = args.schema // contents of schemas/output.schema.json
phase('Switch')
const [leave, enter] = await parallel([
  () => agent(`role: worker. /switch-project leave side only for ${args.from}. Write the checkpoint to ${args.checkpointPath}. Change nothing else.`, { label: 'leave', phase: 'Switch', schema }),
  () => agent(`role: worker. /switch-project enter side only for ${args.to}. Read-only.`, { label: 'enter', phase: 'Switch', schema }),
])
phase('Verify')
const check = leave && await agent(`role: worker. Re-run git branch/rev-parse/status in ${args.from} and compare with ${args.checkpointPath}. List mismatches.`, { label: 'verify', phase: 'Verify' })
log(check || 'leave side failed: nothing verified')
return { leave, enter, check }
```

## Output

Lead, as markdown, in this order:

```text
Parked <from>: <branch> @ <hash> · <n> dirty · <n> unpushed · checkpoint <path>
Open threads: <one line each>
<to>: <branch> @ <hash> · checkpoint <date or "none"> <stale: n commits since?>
Start here: <first concrete action>   Test: <command>
Blockers: <one line each, or "none found">
Move: <how to open the session in <to>>
```

Worker, or a lead given the schema: one JSON object matching [`schemas/output.schema.json`](schemas/output.schema.json).

## Failure handling

- **Not in a git repository**: checkpoint the task and open threads only; mark
  git fields null and say why.
- **Target unknown or unreadable**: still park the current project; status
  `partial` (or `blocked` if nothing could be written), name what is missing.
- **No target checkpoint**: brief from instructions + git log only; say "no
  checkpoint found", never invent a previous task.
- **`gh` or network unavailable**: skip PR, CI and fetch; list them in `unverified`.
- **Target equals current project, or the user names two targets**: stop and ask
  (lead); return `blocked` naming the ambiguity (worker).
- **Checkpoint path already exists**: never overwrite; add a suffix (`-2`) or, as a
  worker, return `blocked` so the lead assigns a new path.

## Examples

- "/switch-project ../billing-api": parks `web-app` on `feat/login` with 3 dirty
  files left in place, writes `tasks/checkpoint/2026-12-20-1415-login-refresh.md`,
  briefs `billing-api` from its checkpoint (stale by 2 commits), first action named.
- "switch to the mobile app" with no registry and no path: parks the current
  project, then asks which folder is the mobile app (a worker returns `partial`
  with the question in `needs_lead`).
- "/switch-project" from a folder that is not a repository: writes a task-only
  checkpoint, reports git fields as unavailable, asks for the target.

## Notes

- **Never fabricate.** No test result, push or checkpoint you did not see land.
- **Keep projects apart.** The target brief carries no content from the project
  you left: no file names, client names, or snippets. Only the checkpoint path.
- **Don't start the next task.** The skill ends at the brief; the work starts after.
