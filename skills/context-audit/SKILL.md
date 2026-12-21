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
Contract: [multi-agent contract](references/multi-agent-contract.md).

**Announce at start (lead only):** "I'm using the context-audit skill to check the project's instructions for conflicts and stale rules."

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
git ls-files -- 'CLAUDE.md' '**/CLAUDE.md' 'AGENTS.md' '**/AGENTS.md' 'GEMINI.md' \
  'REVIEW.md' '.mcp.json' 'agents/*.md' '**/agents/*.md' '.claude/**' '.cursorrules' \
  '.cursor/rules/**' '.github/copilot-instructions.md' 'CONTRIBUTING.md' 'README.md'
```

Many projects git-ignore `.claude/`, so also list it on disk (`ls -a .claude
.claude/skills` / `Get-ChildItem -Force .claude`): untracked skills,
`settings.local.json` and hooks still load. So do `CLAUDE.local.md`, the user's
`~/.claude/CLAUDE.md` and the project memory directory
(`~/.claude/projects/<project>/memory/`): mark these `private`. Then
search the files found for others they name or say to read ("see docs/agent/x.md",
agent definitions, rule files) and add those, one level deep from any file above.
Read instructions and agent definitions first, long linked docs last; a source
read only in part goes in `unverified`.

## 2. Extract claims

Read each source and pull out statements an agent would act on, with file:line:

| Kind | Example | Checkable as |
| --- | --- | --- |
| path | "settings live in `src/config.ts`" | the path exists |
| command | "run `pnpm test:unit`" | the script/target/binary exists |
| setting / env | "`FEATURE_X` defaults to off" | the key exists in code or config with that value |
| branch / process | "never push to `develop`" | the branch exists; matches other sources |
| rule | "always", "never", "must", thresholds, limits | the code enforces it as stated; matches other sources |
| coverage | "every setting is listed in `docs/settings.md`" | the listed set equals the real set |
| dated | "until 2026-03", "as of last sprint", "temporary" | the date or condition has passed |
| marker | SUPERSEDED, DEPRECATED, CORRECTED, "no longer", TODO | still indexed or still loaded |

Skip prose that asserts nothing checkable. Never strengthen a rule when restating it.

## 3. Check each claim against the repository

- Paths: `git ls-files --error-unmatch <path>` (tracked) or `test -e` /
  `Test-Path`; loop over long lists. If missing, find what happened:
  `git log --diff-filter=DR --format='%h %cs %s' -1 -- <path>`. Empty output means
  no deletion in this history: probably a wrong name, so search by file name. Not
  findings: templates (`<date>-x.md`), files created at run time, paths outside the
  repo (`unverified`), and lines that say the path does not exist.
- Commands: look for the script before calling it stale — `package.json`
  `scripts`, `Makefile` targets (`grep -n '^<target>:' Makefile`),
  `pyproject.toml`, `justfile`, `scripts/`, `ops/`. For an installed binary,
  `command -v <bin>` / `Get-Command <bin>`. Never execute a project script, test
  suite or anything with side effects to prove a command exists.
- Settings and env vars: `git grep -n '<KEY>' -- . ':(exclude)*.md'` so the
  instruction files do not count as their own proof. A key named only in docs is
  stale or unimplemented — say which you can prove. Existence is not enough: read
  the default in the code and compare it with the stated value.
- Limits, and any "only", "never" or "every": start at the line that enforces the
  value and trace each input back to every place that sets it (defaults, modes,
  per-adapter overrides, caller arguments). One uncovered case makes the claim false.
- Coverage: list the real set from its source (registry, seed file, directory) and
  diff it with the listed set in both directions. Report the count missing and examples.
- Branches: `git branch -a --list '<name>' '*/<name>'` (the second pattern
  catches `remotes/origin/<name>`; the first alone matches local branches only).
  Local refs may lag the remote: say so in `observed`. `git fetch --prune` is a
  network call: a lead asks the user, a worker records it in `needs_lead`.
- Read each check's exit code directly, never through a pipe.
- Pinned docs: if a test pins an instruction file (`git grep -n 'CLAUDE.md' -- '*test*'`),
  the fix must keep it green.

## 4. Compare across sources

Group claims by subject (the test command, the default branch, a threshold):

- **conflict** — two live sources say different things, and an agent cannot
  obey both. Record both locations. If the project states a precedence, say
  which one wins; otherwise do not guess — mark `needs_ruling`. A newer dated
  ruling quoted by one source, or what the code does, is evidence, not precedence.
- **duplicate** — same rule in several places with drifting wording. Not wrong
  yet, but the next edit will make it a conflict. Propose one home and pointers.
- **superseded** — an entry marked superseded or corrected that is still loaded
  or still listed in an index (for example a memory index line).
- **gap** — a list that claims to be complete but is not, or a check CI enforces
  that no instruction mentions (read the CI config, e.g. `.github/workflows/`).
- **oversize** — a file over the project's line budget, or so long that rules
  sit far below where an agent stops reading closely. Propose what to move out.

Severity, by what happens to an agent that obeys the text: **high** — it breaks or
loosens a hard stop, safety rule or protected branch, or a command run every
session fails. **medium** — any other conflict, gap or stale claim, or a
superseded entry still loaded. **low** — duplication, wording, size.

## 5. Report

Write the report to the step-0 path (lead) or return it (worker). Each finding:
id (`CA-001`), type, severity, exact locations, what was observed, and a
**proposed fix** as a concrete edit ("delete line 42", "replace `pnpm test:unit`
with `pnpm test`", "keep the rule in `CLAUDE.md`, link to it from `AGENTS.md`").
Put the replacement text through step 3 as if it were a claim before reporting it.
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

- **Worker given files:** runs steps 2–3 on those only; returns claims and
  single-file findings as JSON. **Worker given the whole audit:** runs steps 0–5
  and returns the report as JSON. Neither asks the user, edits instructions,
  fetches, or picks a winner without a stated precedence; each such step goes in
  `needs_lead` with the reason, and the worker finishes the rest.
- **Lead:** owns step 1 (it may delegate the read-only listing), assigns files,
  owns step 4 over all claims (or hands it to one read-only agent), writes the
  report, and is the only role that asks the user or runs step 6.
- **Unit of fan-out:** one instruction file (or one linked doc set). Fan out only
  past about eight sources; below that, run as a single agent — the cost is in
  cross-file comparison, which cannot split.
- **Pipeline then barrier:** per-file checks pipeline; conflict and duplicate
  detection is a barrier, because it needs every claim together.
- **Verify:** a second agent re-runs the cited command for each high-severity
  finding, checks the proposed wording too, and confirms, corrects or rejects it
  before the lead reports it. If there are high findings and no second agent,
  status is `partial` and `needs_lead` asks for the check.

```js
export const meta = { name: 'context-audit', description: 'Audit project instructions for conflicts and stale claims', phases: [{ title: 'Inventory' }, { title: 'Check files' }, { title: 'Compare' }, { title: 'Verify' }] }
const schema = args.schema // skills/context-audit/schemas/output.schema.json, parsed
phase('Inventory')
const inv = await agent(`role: worker. /context-audit step 1 only in ${args.repo}. Return result.sources_scanned.`, { label: 'inventory', phase: 'Inventory', schema })
phase('Check files')
const perFile = (await pipeline(inv.result.sources_scanned, (s) =>
  agent(`role: worker. /context-audit steps 2-3 on ${s.path} only. Return claims and single-file findings.`, { label: `check ${s.path}`, phase: 'Check files', schema }))).filter(Boolean)
phase('Compare')
const merged = await agent(`role: worker. /context-audit step 4 over these claims; read only cited lines and the CI config: ${JSON.stringify(perFile.map((r) => r.result))}`, { label: 'compare', phase: 'Compare', schema })
phase('Verify')
const high = merged.result.findings.filter((f) => f.severity === 'high')
const checked = (await pipeline(high, (f) =>
  agent(`role: worker. Independently re-check finding ${JSON.stringify(f)} by re-running its read-only evidence, and check its proposed_fix wording against the code. Return result.findings with this finding only if confirmed (proposed_fix corrected if wrong), empty if not; say why in summary.`, { label: `verify ${f.id}`, phase: 'Verify', schema }))).filter(Boolean)
const confirmed = checked.flatMap((c) => c.result.findings)
log(`${confirmed.length}/${high.length} high findings confirmed`)
return { merged, confirmed } // the lead writes the report; workers wrote nothing
```

## Output

Lead renders markdown: a one-line verdict (`3 conflicts, 5 stale, 2 duplicates
across 11 sources`), a sources table (path, kind, lines, last changed), findings
grouped by severity (id, type, locations, observed, proposed fix), then
**Needs a ruling** and **Unverified**. Worker returns one JSON object valid against
[schemas/output.schema.json](schemas/output.schema.json): every claim that fails,
conflicts or is unchecked, with `claims_complete` false if any that hold are left out.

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
- Old is not stale. Stale means it no longer matches the code, or its own condition passed.
- Do not soften a safety rule while "fixing" duplication: keep the strictest
  wording. If a stated precedence picks the looser one, follow it and flag that.
