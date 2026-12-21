# Multi-agent contract

Every skill in this repository is written to run in two places:

1. **Interactively**, in the user's main session (`/checkpoint`, "triage CI").
2. **Inside an orchestrated run**: a Claude Code Workflow script, an Agent/subagent
   call, or a parallel session, where many agents run the same or different
   skills at once and a lead agent combines their results.

This file is the contract that makes the second case safe and predictable. Each
SKILL.md links here instead of repeating it, and adds only what is specific to
that skill. `docs/multi-agent-contract.md` is the source; each skill bundles a copy
in `references/`, kept identical by `scripts/sync-contract.sh`.

## 1. Roles

A skill runs in exactly one role per invocation. The role decides what it may
touch.

| Role | Who runs it | May do | Must not do |
| --- | --- | --- | --- |
| **lead** | The main session, or the one agent a workflow names as integration owner | Ask the user, write shared files (worklog, registers, README), run git that changes refs (commit, branch, merge, push) within the project's rules | Act past a hard stop or approval boundary |
| **worker** | A subagent, a `agent()` call in a workflow, or a parallel session | Read anything in scope; write only the paths it was given (its own worktree or an output file); return the output contract | Ask the user, push, merge, commit to a shared branch, edit shared registers, or call another lead-only skill |

How a skill tells which role it is in:

- The prompt says so (`role: worker`, or "you are a subagent / workflow agent").
- It was given an output path or schema and no conversation with the user.
- Otherwise assume **lead**.

When a worker reaches a step that needs the lead (an approval, a shared write, a
push), it **does not do it**. It records the step in `needs_lead` in its output
and finishes the rest.

**A worker given the whole job.** The split into lead and worker steps describes
a fan-out. A single worker handed the whole task, with no slice named, does every
analysis step itself and fills every field, including totals and rankings. Only
the lead-only *actions* (asking, shared writes, refs, pushes) stay in `needs_lead`.

**A lead with nobody to ask** (an unattended run) takes the recommended option
when it is local and reversible, says so, and carries on. Anything else goes in
`needs_lead`, which for a lead means "needs the user". It never treats silence as
approval, and a skill's own stricter approval boundary still wins. A detached
scratch worktree made and removed for a read-only check counts as local and
reversible.

Lines a skill tells you to announce are for the lead. A worker returns JSON only.

## 2. Output contract

Every skill ships `schemas/output.schema.json` beside its SKILL.md. The schema has
no `$schema` line: the Workflow tool rejects the 2020-12 one, and with it every
`agent()` call that uses the schema. In worker role the skill's final answer **is** one JSON object that
validates against that schema, with no prose around it, so a workflow can pass
the schema straight to `agent(prompt, {schema})`. In lead role the skill renders
the same content as readable markdown for the user. A lead that is given the
schema returns the JSON too; the file and the JSON must say the same thing.

All schemas share this envelope; skills add their own fields under `result`:

```json
{
  "skill": "ci-triage",
  "status": "ok | partial | blocked | failed",
  "summary": "one or two sentences",
  "result": { "...skill-specific..." },
  "evidence": [ { "claim": "...", "source": "command, file:line, URL", "observed": "what was actually seen" } ],
  "unverified": [ "claims made without direct evidence, and why" ],
  "needs_lead": [ { "action": "...", "reason": "..." } ],
  "artifacts": [ "paths written" ]
}
```

- `ok` means every required step was done. `partial` means the result is usable
  but something is missing: a source was unreachable, a required step (a mirror
  write, an independent check) was not done, or it rests on an unanswered
  question. List what in `unverified` or `needs_lead`.
- `blocked` means a hard stop or missing input stopped the work; say which.
- `failed` means the skill could not do its core job at all (every source
  unreachable, the checks could not run). Prefer `partial` when anything useful
  came back.
- Workflow scripts cannot read files, so the lead passes the parsed schema in
  `args` (for example `args.schema`) and the sketch uses it as `{ schema }`.
- Never report a test result, push, or file write in `evidence` that was not
  actually observed.
- **Check before returning.** Recount every number in the summary from the rows it
  describes. Re-open every `file:line` you cite and read the line number from the
  file. Make sure "none found" names where you looked. When a claim says "only",
  "never", "all" or "missing", look for the counter-example first. A list as long
  as its `--limit` was cut off: raise the limit or narrow the query.
- A proposed fix or replacement text is a claim too: check each statement in it
  before offering it.
- A run with no second agent cannot verify itself. Where the skill has a verify
  step, say in `unverified` that it was not done and return `partial`.
- If no JSON Schema validator is at hand, check required keys, enums and patterns
  by hand. A failed or skipped validator is not a reason for `partial`.
- A secret never appears in any field, including search patterns, quoted requests
  and commands. Write `[redacted]`.

## 3. Files and state

- Default home for skill artifacts: `tasks/` at the repository root (matching
  Weekend Sprint), using `tasks/<skill>/<YYYY-MM-DD>-<slug>.md`. A project's own
  convention overrides this.
- Workers write only to paths the lead assigned, normally one file each, named so
  two workers can never collide (include the work-item id).
- Shared, append-only stores (decision log, risk register, lessons, worklog) are
  **lead-only writes**. Workers return the rows; the lead appends them, re-reading
  the file right before writing.
- Write files as UTF-8.
- An uncommitted artifact is invisible in another worktree. Commit it on the
  branch the worktree is cut from (and move any pinned base commit to include
  it), or put its content in the prompt.
- **Clean tree** means no modified tracked files, and no untracked files that the
  check could read. Untracked reports under `tasks/` do not make a tree dirty.
- Write timestamps as ISO 8601 with a numeric offset (`date -Iseconds`,
  `Get-Date -Format o`). Give `git log --since` and
  `--until` a time as well as a date; a bare date uses the current time of day.
- Read the clock from the system (`date` / `Get-Date`); never trust your own sense
  of the date.

Exceptions: Handover keeps its shared exchange folder (a partner reads it, so
the project names the path). The skills written outside this contract
(GoodMorning, GoodNight, Handover, Weekend Sprint, Security Architect Review,
Decision Paper, Articulation Check) run as lead only and have no `output.schema.json` yet; Security Architect
Review's `schemas/findings.schema.json` is its machine-readable output.

## 4. Parallel safety

- Two agents never edit the same file. If work items share files, they are
  stacked (sequential), not parallel. `/parallel-plan` is the skill that decides
  this.
- Agents that edit code in the same repository each get their own git worktree
  and branch (`/worktree-manager`). One named integration owner merges.
- Git commands that change shared refs (`push`, `merge`, `rebase` of a shared
  branch, `reset --hard`, `branch -D`) are lead-only and follow the project's
  rules.
- `git fetch` is the lead's job, once, before a fan-out: parallel fetches race on
  ref locks. A lone worker may fetch if its skill allows it and nobody shares the
  checkout. The host's default branch beats a stale local `origin/HEAD`.
- Stage explicit paths, never `git add -A`, in any role.

## 5. Fan-out guidance

Skills whose work naturally splits say so in a **Multi-agent use** section, with:

- **Unit of fan-out** — what one worker gets (a repository, a file set, a CI job,
  a criterion).
- **Barrier or pipeline** — whether the lead needs all results together (dedupe,
  rank, compare) or can process each as it arrives. Default to pipeline.
- **Verify step** — how a second, independent agent checks a worker's claims
  before the lead acts on them. Self-checking is not enough: when every skill
  here was trialled, independent judges found about 8% of the claims they
  re-checked wrong, and adding self-check rules did not lower that. Before acting on a
  count, a cause or a "none found", have a second agent reproduce it.
- **Workflow sketch** — a short Workflow script outline using `agent()`,
  `pipeline()` and `parallel()` that a user can adapt.

Skills that do not split say "Runs as a single agent" and why.

## 6. Composition

Skills hand work to each other through files and output contracts, not through
shared live context. The common chains:

```text
/goodmorning → /portfolio → /prioritise → /parallel-plan → /delegate
    → /worktree-manager → (workers build) → /agent-review → /integration-review
    → /verify → /quality-gate → /release-readiness
/checkpoint ⇄ /resume · /switch-project = /checkpoint + /resume
/goodnight → /remember · /decision-log · /lessons-learned → /kaizen → /skill-builder
```

## 7. Common rules

- Read the project's instructions (`CLAUDE.md`, `AGENTS.md`, `README`) first.
  Project rules override every default here.
- Prefer evidence over assumptions. Report what could not be reached.
- Read-only by default. Any write, external call, or destructive action is named
  in the skill's **Side effects** section, and destructive or outward-facing ones
  need explicit approval from the user.
- Never include credentials, private logs or client data in an artifact.
