---
name: context-audit
description: >-
  Find conflicting, stale, duplicated or superseded project instructions before
  they mislead an agent. Use when the user types /context-audit, or says "audit
  the instructions", "is CLAUDE.md still right", "check for stale rules", "why
  did the agent follow the old rule", "the docs contradict each other", or
  before a multi-agent run where every worker will load the same context. Reads
  CLAUDE.md, AGENTS.md, nested instruction files, skills, settings and project
  memory, checks every concrete claim (paths, commands, settings, branches)
  against the repository, and reports findings with file:line evidence and a
  proposed fix. Read-only unless the user approves edits. Works in any project,
  and runs as a worker in multi-agent runs, returning schema-valid JSON.
---

# Context Audit — find conflicting or stale instructions

Agents obey whatever their instructions say, including the parts that stopped
being true. This skill reads every instruction source an agent would load,
turns each concrete statement into a checkable claim, and checks it against the
repository as it is now. It reports; it does not rewrite rules on its own.
Contract: [multi-agent contract](../../docs/multi-agent-contract.md).

**Announce at start:** "I'm using the context-audit skill to check the project's instructions for conflicts and stale rules."

## 0. Learn the conventions

- Read the clock (`date` / `Get-Date`). Staleness is judged against it.
- Read the project's top-level instructions first (`CLAUDE.md`, `AGENTS.md`,
  `README`) for: a stated **precedence order** between sources, a **line budget**
  for instruction files, where reports go, and any file that is **generated**
  (never propose hand edits to those; point at the generator).
- Artifact home: the project's convention, otherwise
  `tasks/context-audit/<YYYY-MM-DD>-<slug>.md`.
- Default scope is the current repository. Other projects only if the user names them.

## 1. Inventory the sources

List everything an agent in this project would load, and record path, kind,
line count and last change (`git log -1 --format=%cs -- <path>`):

```sh
git ls-files -- 'CLAUDE.md' '**/CLAUDE.md' 'AGENTS.md' '**/AGENTS.md' \
  '.claude/**' '.cursorrules' '.cursor/rules/**' '.github/copilot-instructions.md' \
  'CONTRIBUTING.md' 'README.md'
```

Many projects git-ignore `.claude/`, so also list it on disk, not only from git
(`ls -a .claude .claude/skills` / `Get-ChildItem -Force .claude`): untracked
skills, `settings.local.json` and hooks still load. Also check untracked sources
that still load: `CLAUDE.local.md`, the user's
`~/.claude/CLAUDE.md`, and the project memory directory under
`~/.claude/projects/<project>/memory/` if it exists. Mark these `private`. Follow
links an instruction file says to read ("see docs/agent/x.md"), one level deep.

## 2. Extract claims

Read each source and pull out statements an agent would act on, with file:line:

| Kind | Example | Checkable as |
| --- | --- | --- |
| path | "settings live in `src/config.ts`" | the path exists |
| command | "run `pnpm test:unit`" | the script/target/binary exists |
| setting / env | "`FEATURE_X` defaults to off" | the key is defined in code or config |
| branch / process | "never push to `develop`" | the branch exists; matches other sources |
| rule | "always", "never", "must", thresholds, limits | compare across sources |
| dated | "until 2026-03", "as of last sprint", "temporary" | the date or condition has passed |
| marker | SUPERSEDED, DEPRECATED, CORRECTED, "no longer", TODO | still indexed or still loaded |

Skip prose that asserts nothing checkable. Never strengthen a rule when restating it.

## 3. Check each claim against the repository

- Paths: `git ls-files --error-unmatch <path>` (tracked) or `test -e` /
  `Test-Path`. If missing, find what happened:
  `git log --diff-filter=DR --format='%h %cs %s' -1 -- <path>`.
- Commands: look for the script before calling it stale — `package.json`
  `scripts`, `Makefile` targets (`grep -n '^<target>:' Makefile`),
  `pyproject.toml`, `justfile`, `scripts/`, `ops/`. For an installed binary,
  `command -v <bin>` / `Get-Command <bin>`. Never execute a project script, test
  suite or anything with side effects to prove a command exists.
- Settings and env vars: `git grep -n '<KEY>' -- . ':(exclude)*.md'` so the
  instruction files do not count as their own proof. A key named only in docs is
  stale or unimplemented — say which you can prove.
- Branches: `git branch -a --list '<name>' '*/<name>'` (the second pattern
  catches `remotes/origin/<name>`; the first alone matches local branches only).
  This reads local refs, which may lag the remote: say so in `observed`. A
  `git fetch --prune` first is a network call — lead asks the user; a worker
  records it in `needs_lead` instead.
- Read each check's exit code directly (`--error-unmatch`, `test -e`), never
  through a pipe.
- Dated claims: compare against today's date from step 0.
- Pinned docs: if a test pins an instruction file (`git grep -n 'CLAUDE.md' -- '*test*'`),
  the fix must keep it green.

## 4. Compare across sources

Group claims by subject (the test command, the default branch, a threshold, a
path). For each group:

- **conflict** — two live sources say different things, and an agent cannot
  obey both. Record both locations. If the project states a precedence, say
  which one wins; otherwise do not guess — mark `needs_ruling`.
- **duplicate** — same rule in several places with drifting wording. Not wrong
  yet, but the next edit will make it a conflict. Propose one home and pointers.
- **superseded** — an entry marked superseded or corrected that is still loaded
  or still listed in an index (for example a memory index line).
- **oversize** — a file over the project's line budget, or so long that rules
  sit far below where an agent stops reading closely. Propose what to move out.

Severity: **high** — a conflict or stale claim on a hard stop, a safety rule, a
protected branch, or a command agents run every session. **medium** — a stale
path, command, setting or dated rule, or a superseded entry still loaded.
**low** — duplication, wording, size.

## 5. Report

Write the report to the step-0 path (lead) or return it (worker). Each finding:
id (`CA-001`), type, severity, exact locations, what was observed, and a
**proposed fix** as a concrete edit ("delete line 42", "replace `pnpm test:unit`
with `pnpm test`", "keep the rule in `CLAUDE.md`, link to it from `AGENTS.md`").
Hand off: conflicts needing a ruling → the user, then `/decision-log`; wider doc
drift → `/documentation-sync`; a rule that keeps going stale → `/kaizen`.

## 6. Apply approved fixes (lead only, optional)

Only after the user approves specific findings by id. Edit those lines only,
re-read the file first, keep any pinned test green, and stage explicit paths.
Never edit private sources (user memory, `~/.claude/`) without naming the exact
file and getting a yes for it.

## Side effects

- Reads: instruction and repository files, `git log`/`git grep`, private memory if present.
- Writes: one report file (lead), or the assigned output path (worker).
- Network: none by default; `git fetch` only with permission (lead). Edits: step 6 only.

## Approval boundaries

- Any edit to an instruction, skill, settings or memory file.
- Picking a conflict winner with no stated precedence; network calls (`git fetch`, `gh`).
- Copying private memory text into a report that may be committed: cite
  file:line and a short excerpt only.

## Multi-agent use

- **Worker:** runs steps 2–3 on the files it was given only; returns claims and
  single-file findings as JSON. Never asks the user, edits instructions, fetches,
  or decides a conflict; each such step (an approval, a `git fetch`, a ruling, an
  edit) goes in `needs_lead` with the reason, and the worker finishes the rest.
- **Lead:** owns step 1 (it may delegate the read-only listing), assigns files,
  owns step 4 over all claims (a workflow may hand the comparison to one agent
  that only reads and returns), writes the report, and is the only role that
  asks the user or runs step 6.
- **Unit of fan-out:** one instruction file (or one linked doc set). Fan out only
  past about eight sources; below that, run as a single agent — the cost is in
  cross-file comparison, which cannot split.
- **Pipeline then barrier:** per-file checks pipeline; conflict and duplicate
  detection is a barrier, because it needs every claim together.
- **Verify:** a second agent re-runs the cited command for each high-severity
  finding and confirms or rejects it before the lead reports it.

```js
export const meta = { name: 'context-audit', description: 'Audit project instructions for conflicts and stale claims', phases: [{ title: 'Inventory' }, { title: 'Check files' }, { title: 'Compare' }, { title: 'Verify' }] }
const schema = args.schema // skills/context-audit/schemas/output.schema.json, parsed
phase('Inventory')
const inv = await agent(`role: worker. /context-audit step 1 only in ${args.repo}. Return result.sources_scanned.`, { label: 'inventory', phase: 'Inventory', schema })
phase('Check files')
const perFile = (await pipeline(inv.result.sources_scanned, (s) =>
  agent(`role: worker. /context-audit steps 2-3 on ${s.path} only. Return claims and single-file findings.`, { label: `check ${s.path}`, phase: 'Check files', schema }))).filter(Boolean)
phase('Compare')
const merged = await agent(`role: worker. /context-audit step 4 over these claims, no file reads beyond cited lines: ${JSON.stringify(perFile.map((r) => r.result))}`, { label: 'compare', phase: 'Compare', schema })
phase('Verify')
const high = merged.result.findings.filter((f) => f.severity === 'high')
const checked = (await pipeline(high, (f) =>
  agent(`role: worker. Independently re-check finding ${JSON.stringify(f)} by re-running its read-only evidence. Return result.findings with this finding only if confirmed, empty if not; say why in summary.`, { label: `verify ${f.id}`, phase: 'Verify', schema }))).filter(Boolean)
const confirmed = checked.flatMap((c) => c.result.findings)
log(`${confirmed.length}/${high.length} high findings confirmed`)
return { merged, confirmed } // the lead writes the report; workers wrote nothing
```

## Output

Lead renders markdown: a one-line verdict (`3 conflicts, 5 stale, 2 duplicates
across 11 sources`), a sources table (path, kind, lines, last changed), findings
grouped by severity (id, type, locations, observed, proposed fix), then
**Needs a ruling** and **Unverified**. Worker returns one JSON object valid
against [schemas/output.schema.json](schemas/output.schema.json), nothing else.

## Failure handling

- **No instruction files:** status `ok`, zero findings, say so — a result, not an error.
- **Private or external sources unreadable** (memory dir missing, linked vault
  not mounted): status `partial`, list each in `unverified`, audit the rest.
- **Not a git repository:** use `test -e`/`Test-Path` and `grep -rn`, no history; status `partial`.
- **Unexpected input** (a binary, a huge generated file, a path outside the
  repo): skip it, record why in `unverified`, do not guess its contents.

## Examples

- *Normal:* "/context-audit" → 9 sources; CA-001 high conflict: `CLAUDE.md:40`
  says `pnpm test`, `AGENTS.md:12` says `npm run test:all` (no such script in
  `package.json`); CA-002 medium stale: `src/legacy/router.ts` deleted in
  `a1b2c3d` (2026-05-02) but still named at `CLAUDE.md:88`.
- *Missing context:* memory dir absent, linked `docs/agent/` not in the repo →
  `partial`, both in `unverified`, rest audited.
- *Unexpected input:* a 4 MB generated `api.md` → skipped; finding names its generator.

## Notes

- **Never fabricate.** Every finding cites a file:line and an observed result.
  If a claim could not be checked, it goes in `unverified`, not in findings.
- A rule that is old is not stale. Stale means it no longer matches the code,
  or its own stated condition has passed.
- Do not soften a safety rule while "fixing" duplication. Keep the strictest
  wording and flag the difference for the user.
