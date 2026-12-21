---
name: checkpoint
description: >-
  Save the working context of the current task to a file before switching task,
  compacting the conversation, handing to another session, or stopping mid-way.
  Use when the user types /checkpoint, or says "save where we are", "checkpoint
  this", "before I compact", "park this", "I need to switch to something else",
  "write down where we got to". Records the goal, git state, what is done, the
  exact next step, decisions, open questions and how to verify, so /resume can
  restart cold. Read-only to git: it never commits, stashes or pushes. Works in
  any project and supports worker role in multi-agent runs (returns the
  checkpoint as JSON for the lead).
---

# Checkpoint — save working context

A checkpoint is a note to a reader with **no memory of this conversation**: a
compacted you, another session, or another agent. Write for that reader. The
test of a good checkpoint is that `/resume` can name the next action from the
file alone. This skill saves context; it does not save code. Committing is
`/goodnight`'s job; moving to another project is `/switch-project`.

**Announce at start:** "I'm using the checkpoint skill to save the working context."

Shared rules (roles, output envelope, files, parallel safety):
[multi-agent contract](references/multi-agent-contract.md).

## 0. Learn the conventions

- Read the clock: `date '+%Y-%m-%d %H:%M %z'` (bash) or `Get-Date -Format 'yyyy-MM-dd HH:mm zzz'`
  (PowerShell). The file name and `captured_at` use it; keep the numeric offset
  (zone names are ambiguous).
- Read `CLAUDE.md` / `AGENTS.md` / `README` and project memory for: where
  checkpoints, handoffs or session notes already live; the task-id convention
  (ticket, RM number, issue); values that must never be written down (secrets,
  client data). Project rules override the defaults here.
- Default location: `tasks/checkpoint/<YYYY-MM-DD>-<HHMM>-<slug>.md` at the
  repository root, `<slug>` = task id if there is one, else 3-5 words of the
  goal. Outside a repository, ask the user where to write (worker: write
  nothing, return the JSON and put the location question in `needs_lead`; lead
  with nobody to ask: write `tasks/checkpoint/...` under the current directory
  and say so).

## 1. Capture the mechanical state (commands, not memory)

Run and keep the output; never type a value a command can print.

```sh
git rev-parse --show-toplevel
git branch --show-current
git rev-parse --short HEAD
git status --short --branch          # ahead/behind and dirty files
git --no-pager diff --stat           # unstaged
git --no-pager diff --cached --stat  # staged
git stash list
git worktree list
git log --oneline -5
```

- If `gh` is installed and authenticated: `gh pr view --json number,url,state,headRefName`
  for the branch's PR. If it fails, record "no PR found / gh unavailable" — do not guess.
- Note background processes this session started (dev servers, watchers, long
  jobs) with how to find them again (task id, port, log path). Do not stop them.
- Last test result: only if a run happened in this session and you saw the exit
  code. Otherwise write "not run since <last change>".

## 2. Capture the reasoning (the part git cannot hold)

From the conversation, write down:

- **Goal** — one sentence, plus the acceptance line if one was agreed.
- **Done** — finished pieces, each with its evidence (commit hash, test file, command output).
- **In progress** — the half-done edit: file, function, what is left in it.
- **Next steps** — ordered. The first is one concrete action ("add the BLOCK test
  in `foo.test.ts` for a missing stop"), never "continue the work".
- **Decisions** — what was chosen, why, and the alternative rejected, so the
  next reader does not re-open it.
- **Dead ends** — approaches tried and why they failed.
- **Open questions** — who must answer, and what is blocked until they do.
- **Verify** — the exact commands that prove the work is done.
- **Context gaps** — anything you are unsure of after a long session. Mark it
  "unverified"; do not smooth it over.

Reference files by path and line, not by pasting them. Take every `path:line`
from `grep -n` or `cat -n` run now, never from memory; if you did not look, give
the path and function name only. The Resume-here line is the first thing a
reader trusts, so check it first. Never copy a secret, token or client data into
the file: name the env var or setting key instead.

## 3. Write the checkpoint

Use this layout unless the project has its own:

```markdown
# Checkpoint: <goal> (<task id>)
Captured: <captured_at> · Repo: <root> · Branch: <branch> @ <sha> · PR: <url or none>
## Resume here
<the first next step, one line>
## Goal / Done / In progress / Next steps / Decisions / Dead ends
## Open questions / Verify / State (git status, stashes, worktrees, processes) / Context gaps
```

- One new file per checkpoint; never overwrite an earlier one (`/resume` reads
  the newest and may need the history; the `<HHMM>` in the name keeps same-day
  checkpoints apart).
- The file stays uncommitted; say so in State. It is not a dirty file: leave it
  out of `dirty_files` and the dirty-file count. Other worktrees do not contain
  it, so tell the user its full path.

## 4. Cold-read check

Re-read the file as if you had never seen this conversation. Can you name the
next action, the branch, and how to verify? If not, fix the file. Then tell the
user the path and, if they are about to compact, that they can now run `/compact`
(the skill cannot compact the conversation itself).

## Side effects

- Writes one new checkpoint file (default `tasks/checkpoint/...`). Workers write
  only the path the lead assigned, or none and return JSON.
- Runs read-only git and, if available, read-only `gh` calls.
- No commit, stash, push, branch change or process stop, in any role.
- Writing into a shared store (worklog, vault, handover channel) is lead-only and
  only where the project names that store as the checkpoint home.

## Approval boundaries

- Ask before writing anywhere outside the repository that the project does not name.
- Ask before stashing, committing or creating a branch to "protect" the work; the
  default is to record the dirty state, not change it. Point to `/goodnight` if
  the user wants it committed.
- Never write credentials or client data, even if the user asks to "save everything".
- In worker role there is no user to ask: each "ask" above becomes a `needs_lead`
  entry, and the worker carries on with the rest.

## Multi-agent use

- **Worker:** checkpoint your own task only. Write the file the lead assigned
  (inside your worktree, named with the work-item id) or none; your final answer
  is the JSON envelope. Anything shared (worklog line, handover) goes in
  `needs_lead`.
- **Lead:** checkpoint the run as a whole (streams, owners, integration order),
  linking each worker's checkpoint rather than copying it.
- **Runs as a single agent** for conversation context: only the agent that holds
  the context can save it, so fan-out cannot help. Before pausing a multi-stream
  run, the lead can instead ask each live worker to run `/checkpoint` on itself.
  For streams whose agents have ended, one agent per worktree can reconstruct the
  git-derived state; it must mark reasoning fields as unverified.
- **Pipeline**, no barrier: the lead links each checkpoint as it arrives.
- **Verify:** a second agent given only the checkpoint file runs a `/resume`
  dry-run and must name the same next step and branch; mismatch = fix the file.

```js
export const meta = { name: 'checkpoint-streams', description: 'Checkpoint each worktree stream before pausing', phases: [{ title: 'Capture' }, { title: 'Cold-read' }] }
const schema = args.schema // skills/checkpoint/schemas/output.schema.json, parsed
// the lead reads the clock once and passes args.date (YYYY-MM-DD) and args.hhmm (HHMM)
const results = await pipeline(args.streams,
  (s) => agent(`role: worker. Run /checkpoint for stream ${s.id} in ${s.worktree}. Git state only from commands; mark reasoning unverified. Write ${s.worktree}/tasks/checkpoint/${args.date}-${args.hhmm}-${s.id}.md; if the file exists, return blocked; never overwrite`,
    { label: `capture ${s.id}`, phase: 'Capture', schema }),
  (c) => c?.result.checkpoint_path && agent(`Read only ${c.result.repo_root}/${c.result.checkpoint_path}. State the branch and the first next step. Reply MATCH or MISMATCH against: ${c.result.branch} / ${c.result.next_steps[0]}`,
    { label: `cold-read ${c.result.task_id}`, phase: 'Cold-read' }).then((v) => ({ c, v })))
log(args.streams.map((s, i) => `${s.id}: ${results[i] ? results[i].v : 'NO CHECKPOINT WRITTEN'}`).join('\n'))
return results
```

## Output

Lead: a short markdown reply — the checkpoint path, the **Resume here** line,
branch @ sha with dirty-file count, open questions, and any context gaps.
Worker, or any role when the caller asks for JSON: one JSON object valid against
[`schemas/output.schema.json`](schemas/output.schema.json). `checkpoint_path`
and `artifacts` use the path relative to `repo_root` (absolute outside a
repository); `status` is `ok` when the
goal, git state and next step are known, even if some reasoning fields are empty.

## Failure handling

- **Not a git repository:** skip step 1's git block, record "no git", ask where
  to write (lead) or return JSON only (worker); `status: partial`.
- **Little or no context** (fresh session, already compacted): save the
  mechanical state and list what is unknown in `context_gaps`. A task message
  or a diff that lets you name the goal is enough context: leave decisions and
  dead ends empty and use `ok`. If the goal or next step cannot be named, use
  `partial`; do not invent them. A lead asks the user for one line; with nobody
  to ask, record "goal unknown".
- **`gh` / network unavailable:** record it in `unverified`; the checkpoint still stands.
- **Unexpected input** (asked to checkpoint another project, or to "checkpoint
  and commit"): checkpoint only the current repository; hand the other project to
  `/switch-project` and the commit to `/goodnight`.

## Examples

- *"/checkpoint, I need to compact."* — Writes `tasks/checkpoint/2026-12-20-1412-issue-88.md`,
  replies with the path and "Resume here: add the BLOCK test for a missing stop",
  then suggests `/compact`.
- *"/checkpoint"* in a brand-new session with a dirty tree: records branch, diff
  stat and stashes, `context_gaps: ["goal unknown — no conversation history"]`,
  asks the user for the goal in one line.
- *"Checkpoint and push it."* — Writes the checkpoint, does not push, points to `/goodnight`.

## Notes

- **Never fabricate.** No test result, PR or decision you did not see. Unsure = unverified.
- **Short beats complete.** A page that names the next step beats five that recap the session.
- `/resume` reads this file; `/handover` is for a person, `/remember` for durable
  knowledge that outlives the task. Do not put lasting rules only in a checkpoint.
