---
name: skill-builder
description: >-
  Package a workflow that keeps recurring into a reusable Agent Skill: prove it
  recurs, check no existing skill already covers it, extract the real steps and
  commands from past runs, draft SKILL.md (and an output schema for multi-agent
  use), test it against a recorded run, and install it only where the user
  approves. Use when the user types /skill-builder, or says "make this a skill",
  "turn this into a skill", "package this workflow", "we keep doing this by
  hand", "write a skill for X", or when /kaizen or /lessons-learned proposes a
  skill. Routes one-line rules to /remember and automatic "whenever X" behaviour
  to a hook instead. Works in any project and supports worker role in
  multi-agent runs (drafts to an assigned path; only the lead installs).
---

# Skill Builder — package recurring workflows into skills

A skill is a set of instructions every future agent follows without question.
A bad one is worse than none: it repeats a guess at scale. This skill turns a
workflow that has **already happened several times** into a short, tested
SKILL.md whose every command was seen working, and refuses to build one from a
single occurrence or a wish.

**Announce at start:** "I'm using the skill-builder skill to package this workflow."

Shared rules (roles, output envelope, files, parallel safety): [multi-agent contract](references/multi-agent-contract.md).

## 0. Learn the conventions

- Read the clock: `date '+%Y-%m-%d'` (bash) or `Get-Date -Format 'yyyy-MM-dd'`.
- Read `CLAUDE.md` / `AGENTS.md` / `README` for: where skills live (project
  `.claude/skills/<name>/`, a repo `skills/` collection, user `~/.claude/skills/`),
  whether `.claude/` is git-ignored (tracked skills then need `git add -f`, which
  the project's rules must allow), required SKILL.md sections, line limits, and
  hard stops the new skill must inherit.
- Drafts go to `tasks/skill-builder/<YYYY-MM-DD>-<name>/` unless the project
  says otherwise. Nothing is installed until step 7. Never edit a skill in a
  plugin cache: propose the change to its source.

## 1. Prove it recurs

Asked for "the most repeated" workflow? List at least 3 candidates with
occurrence counts (`result.candidates`) and say why the winner won. Find them in
worklogs and by keyword (block below). Count subjects, not body mentions: open
each hit (`git show --stat <sha>`), drop duplicates and commits that only plan or
mention the work, report the count left, and put the exact command in `count_command`.
Say a hit touched something only after reading its `--stat`. For the chosen
one, collect **at least two** past occurrences, each with a source you can open. A step that a
cron, hook or script did is not an occurrence; count only runs where a person
or agent did the judgement:

```sh
# find keywords: most repeated subject openings
git log --no-merges --since=60.days --format=%s | cut -d' ' -f1-3 | sort | uniq -c | sort -rn | head -20
git log --no-merges --since=60.days --format="%h %s" | grep -iE "<keyword>"   # add | wc -l to count
gh pr list --state all --search "<keyword>" --limit 20      # if gh is available
grep -rniE "<keyword>" tasks/ docs/ <worklog-dir>            # logs, sprint notes
```

PowerShell: `Get-ChildItem tasks,docs -Recurse -File | Select-String '<keyword>'`.
User-stated recurrence ("I do this every release") counts as one occurrence,
quoted and dated. **One occurrence is not a workflow:** stop and offer
`/checkpoint` or `/remember` instead.

## 2. Check what already exists

- List installed skills: `ls .claude/skills ~/.claude/skills skills 2>/dev/null` (skip a location the harness forbids; list it in `unverified`)
  (PowerShell: `Get-ChildItem .claude\skills,$HOME\.claude\skills -Directory -ErrorAction SilentlyContinue`),
  then grep their `description:` lines for the workflow's keywords.
- Overlap found: if more than half the workflow's steps match an installed skill,
  **extend it** (propose a diff) rather than add a sibling; if less, build and
  record the overlap. Two skills that trigger on the same phrase fight each other.
- Route instead of building when it is not a skill:

| It is... | Send to |
| --- | --- |
| One rule or gotcha | `/remember` |
| "Every time X happens, do Y" with no judgement | a hook in settings (the harness runs it, not the model) |
| A deterministic sequence with no decisions | a script in the repo, plus at most a one-line pointer (if a script covers only the mechanical part, build the judgement around it) |
| A recurring problem with no agreed fix yet | `/kaizen` first |

## 3. Extract the real procedure

From the occurrences in step 1, write down only what was actually done. Follow
each occurrence to its outcome: search the rest of that log, and the next one, for
the workflow keyword and read every hit. A plan, inventory or "deferred" entry is
not the end of a run. Fill `outcome` (what finally changed, with counts, and what
failed or was left over; "not recorded" if only the user's word exists) and `approval`
(the user's yes quoted with its source, or "none recorded") on each
`result.recurrence` entry; never infer either:

- **Inputs** the workflow needs and where each comes from.
- **Steps**, in order, as imperatives. Mark each decision point and what decides it.
- **Commands**, each tagged `observed` (seen in a log/commit/transcript),
  `verified` (read from a script's source or docstring, `package.json` scripts,
  the Makefile, or the `--help` of a command that writes) or `observed_not_rerun`
  (a push, delete or deploy seen in a past run and deliberately not run now; only
  inside an approval boundary). Run every read-only command once and tag it
  `verified` with that run as `source`; a list that returns as many rows as its
  `--limit` was cut off, so raise the limit or query per item (`gh pr list --state all --head <branch>`).
  One you cannot run here stays `observed` and goes in `unverified`.
  Never run a project script to learn its flags: it may ignore `--help` and do
  real work. An untagged command does not go in the skill. For a step whose
  command was never recorded, write the step, mark it "command not recorded", make it
  stop and ask, and list it in `needs_lead`.
- **Hard stops and approvals** the occurrences hit (a push, a deploy, a message
  sent) — these become the new skill's approval boundaries.
- **Failures** that happened in past runs and how they were handled.
- Where runs differ, keep the latest run's variant and note the other.

## 4. Choose the shape

- **Name:** lowercase-hyphenated, a verb or noun the user would type, equal to
  the directory. Check it is free (step 2's listing).
- **Scope:** one project (`.claude/skills/`), all the user's projects
  (`~/.claude/skills/`), or a shared collection. Default to the narrowest.
- **Description:** what it does + when, with 4-8 concrete trigger phrases
  including `/<name>`. This line is all an agent sees before choosing the skill.
- **Multi-agent:** does the work split (per repo, per file set, per job)? If so
  it needs a fan-out section and `schemas/output.schema.json` using the
  contract envelope; if not, say "Runs as a single agent" and why.

## 5. Draft

Write `tasks/skill-builder/<date>-<name>/SKILL.md` with: frontmatter; purpose;
**Announce at start**; 0. Learn the conventions; numbered steps; Side effects;
Approval boundaries; Multi-agent use; Output; Failure handling; Examples
(normal, missing context, unexpected input); Notes. Stay under the project's
limit (default 250 lines); cut explanation before steps. If it links
`references/multi-agent-contract.md`, copy this skill's copy into the draft's `references/`. A single-agent skill
has no worker output: its Output section describes the lead reply only and never
mentions skill-builder or its schema. Project values (paths,
branches, people) are read in the new skill's step 0 unless it is project-scoped.

## 6. Test before anyone relies on it

- **Static:** frontmatter parses and `name` equals the directory it will have
  once installed (the draft folder's date prefix does not count); every relative
  link resolves (`ls` each target); schema, if any, parses:
  `python -c "import json,sys;json.load(open(sys.argv[1]))" <path>`. Read every
  step that writes, deletes, pushes or sends against each line of Approval
  boundaries, Side effects and Failure handling: the step must be reachable once
  its approval is given. Fix any contradiction and say so in the static `notes`.
- **Replay:** give a fresh agent only the draft and the inputs of a recorded
  occurrence, read-only (`role: worker`, no pushes, no sends). Compare its plan
  with what was actually done. Every divergence is a fix to the draft or a
  documented reason. Anyone who cannot start a replay agent (worker or lead):
  replay `not_run`, `status: partial`, the replay in `needs_lead`.
- **Walk the occurrences:** with or without a replay agent, record one `normal`
  test per `result.recurrence` entry (counts must match), `independent: false`,
  with `occurrence` = its source. `run_did`: what that run changed (deleted,
  pushed, closed, merged, with counts). `draft_would`: what the draft's steps and
  approval boundaries would have done or stopped. Any mismatch not fixed in the
  draft is `result: fail`; an occurrence with no recorded outcome is `not_run`.
- **Edge cases:** walk the missing-context and unexpected-input examples and
  confirm the draft says what to do. Record pass/fail per case, and mark
  `independent: false` when you walked them yourself.
- With a draft (build or extend), `status: ok` only when the replay ran in a
  separate agent and no test is `fail`. A route or reject has nothing to replay: `ok`, `tests: []`.

## 7. Install (lead, with approval)

Show the draft path, target path and test results; on a clear yes, copy it to
the target and `ls` it. Stage explicit paths if tracked; never commit or push
here (that is `/goodnight` or the project's PR flow). With nobody to ask, do
not install: leave the draft and put the install in `needs_lead`.

## Side effects

- Drafts under `tasks/skill-builder/` (workers: assigned path only). Installs into
  a skills directory — **lead-only**, after approval.
- Read-only `git log`, `gh pr list`, file reads; a replay agent with no write
  access. No commit, push, hook or settings change in any role.

## Approval boundaries

- Installing, overwriting or editing any skill; user scope (`~/.claude/skills/`) changes every project.
- Force-adding an ignored skill file, or adding a hook in place of a skill.
- Writing a skill that sends messages, pushes, deploys or deletes: name those
  steps to the user and make each one an approval boundary inside the skill.

## Multi-agent use

- **Worker:** drafts to the assigned path only; never installs or edits an
  existing skill in place (returns the diff). Install goes in `needs_lead`.
- **Lead:** one draft directory per candidate; resolves clashes, asks, installs.
- **Unit of fan-out:** one candidate workflow (e.g. each one `/kaizen` proposed);
  a single "make this a skill" runs as a single agent.
- **Pipeline then barrier:** draft and replay-verify per candidate as each
  arrives; then a barrier to compare names and trigger phrases across all
  drafts and the installed skills before anything is installed.
- **Verify:** the replay in step 6 runs in a separate agent that did not write
  the draft and sees only the draft plus the recorded inputs.

Sketch for a workflow script only; a lead outside a workflow skips it.

```js
export const meta = { name: 'skill-builder-batch', description: 'Draft and replay-test candidate skills', phases: [{ title: 'Draft' }, { title: 'Replay' }, { title: 'Compare' }] }
const schema = args.schema // skills/skill-builder/schemas/output.schema.json, parsed
// No worktree: each worker writes only its own new tasks/ dir, and the replay must read it
const done = await pipeline(args.candidates,
  (c) => agent(`role: worker. Run /skill-builder steps 1-5 and the step 6 checks except the replay for: ${c.description}. Occurrences: ${JSON.stringify(c.sources)}. Draft only to tasks/skill-builder/${args.date}-${c.id}/. Do not install.`,
    { label: `draft ${c.id}`, phase: 'Draft', schema }),
  (r) => r && r.result.decision === 'build' && agent(`role: worker. You did not write this skill. Read ${r.result.draft_path} and replay it read-only on: ${JSON.stringify(r.result.recurrence[0])}. Write your plan from the inputs first, then compare it with outcome. Edit no file. Return this object with your replay added to result.tests and status updated: ${JSON.stringify(r)}`,
    { label: `replay ${r.result.name}`, phase: 'Replay', schema }))
phase('Compare')
const drafts = done.filter(Boolean)
log(`${drafts.length} drafts replayed`)
const cmp = await agent(`role: worker. Compare names and trigger phrases of ${JSON.stringify(drafts.map((d) => d.result))} with each other and installed skills. Put each clash in result.overlaps (skill_path, overlap) and each draft ready to install in needs_lead. Set result.decision "reject", result.name "compare", other result arrays empty. Install nothing.`, { label: 'compare', phase: 'Compare', schema })
return { drafts, compare: cmp }
```

## Output

Lead: a short markdown reply — the decision (build / extend / route / reject)
with the occurrences behind it, the draft path, the command list with
provenance, the test table (case, result), overlaps found, the approval
boundaries, and the install question. Worker, or a lead given the schema: exactly one JSON object, no prose, valid against
[`schemas/output.schema.json`](schemas/output.schema.json). With a draft, fill
`result.install` and `approval_boundaries`; set `independent: false` on every
check you ran yourself.

## Failure handling

- **Fewer than two occurrences:** `decision: reject` (or route), no draft.
- **Sources unreachable** (no `gh`, logs on another machine): use what is
  reachable, list the rest in `unverified`, `status: partial`. Never fill a gap
  with a plausible command.
- **Skills directory unknown or not writable:** draft under `tasks/` and ask
  where to install; worker returns `status: blocked`, question in `needs_lead`.
- **Unexpected input** (a secret in a transcript, a request to automate a hard
  stop, "make a skill that approves PRs"): strip secrets, refuse to encode a
  bypass, and say which step stays manual.

## Examples

- *"/skill-builder: our release notes routine."* — Finds 4 release commits and
  2 PRs, no existing skill, drafts `release-notes` with 6 steps (all commands
  observed), replay matches the last release, asks before installing to
  `.claude/skills/release-notes/`.
- *"Make a skill for this"* after one session with no history — explains one
  occurrence is not a workflow, offers `/checkpoint` now and `/skill-builder`
  after the next run.
- *"Write a skill that runs lint whenever I save."* — Routes to a hook; no skill.

## Notes

- **Never fabricate** (no command without provenance, no test you did not run);
  **extend before adding** (fewer, sharper skills beat overlapping ones).
