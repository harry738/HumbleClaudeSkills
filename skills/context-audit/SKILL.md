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

Agents obey their instructions, including the parts that stopped being true. This skill
checks each concrete statement they would load against the repository as it is now. Contract: [multi-agent contract](references/multi-agent-contract.md).

**Announce at start (lead only):** "I'm using the context-audit skill to check the project's instructions for conflicts and stale rules."

## 0. Learn the conventions

- Read the clock (`date -Iseconds` / `Get-Date -Format o`): staleness is judged against it.
- Read the project's top-level instructions first (`CLAUDE.md`, `AGENTS.md`,
  `README`) for: a stated **precedence order** between sources, a **size budget**
  for instruction files (lines, bytes or tokens; a test or CI step may hold it),
  where reports go, and any file that is **generated** (never propose hand edits
  to those; point at the generator).
- Artifact home: the project's convention, otherwise
  `tasks/context-audit/<YYYY-MM-DD>-<slug>.md`.
- Scope is the current repository unless the user names others.

## 1. Inventory the sources

List everything an agent in this project would load, with path, kind, line count
and last change (`git log -1 --format=%cs -- <path>`):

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
search the files found for others they say to read ("see docs/agent/x.md", agent
definitions, rule files) and add those that state rules, settings or limits, but not
the files that those name. Read instructions and agent definitions first, then docs
that state settings, credentials or limits, long linked docs last.

Every source carries `claims_checked`: `all` (read in full, every step-2 claim put
through step 3), `some`, `search_only` or `not_read`. Start each at `not_read` with `risk`
null (step 3 fills it); omit `lines` if it could not be opened. Each source not at `all` gets
its own `unverified` line saying what was not checked, and makes the status `partial`.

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

**Risk lines first**, in every source you can open, before any other claim:

```sh
grep -nEi 'live|prod|money|pay|credential|secret|token|password|api.?key|limit|max|threshold|permission|allow|approv|delete|drop|reset|force|push|deploy' <path>
```

Record `risk` per source: `hits` (lines printed) must equal `checked` (put through the
checks below) plus `no_claim` (nothing checkable) plus the length of `unchecked` (line
numbers). Repeat those numbers in its `unverified` line; `all` allows none. Short of
time, drop other claims first, then the risk lines of long linked docs.

- Paths: `git ls-files --error-unmatch <path>` (tracked) or `test -e` /
  `Test-Path`; loop over long lists. If missing, find what happened:
  `git log --diff-filter=DR --format='%h %cs %s' -1 -- <path>`. Empty output means
  no deletion in this history: probably a wrong name, so search by file name. Not
  findings: templates (`<date>-x.md`), files created at run time, paths outside the
  repo (`unverified`), and lines that say the path does not exist.
- Commands: look for the script before calling it stale — `package.json`
  `scripts`, `Makefile` targets, `pyproject.toml`, `justfile`, `scripts/`, `ops/`; for
  an installed binary, `command -v <bin>` / `Get-Command <bin>`. Never execute a
  project script or test suite to prove a command exists.
- Settings and env vars: `git grep -n '<KEY>' -- . ':(exclude)*.md'` so the
  instruction files do not count as their own proof. A key named only in docs is
  stale or unimplemented — say which you can prove. Existence is not enough: read
  the default in the code and compare it with the stated value. If the text says what
  a value does ("`false` = live"), read the code that consumes the key, for each value.
- Limits, and any "only", "never" or "every": from the enforcing line, trace each input to
  every place that sets it (defaults, modes, overrides, callers). One miss makes it false.
- Coverage: diff the real set (registry, seed file, directory) with the listed set
  in both directions. Report the count missing and examples.
- Branches: `git branch -a --list '<name>' '*/<name>'` (the second pattern
  catches `remotes/origin/<name>`; the first alone matches local branches only).
  Local refs may lag the remote: say so in `observed`. For `git fetch --prune` a lead
  asks the user; a worker records it in `needs_lead`.
- Read each check's exit code directly, never through a pipe.
- Pinned docs: find tests that pin an instruction file (`git grep -l 'CLAUDE.md' -- '*test*'`)
  and read what they assert, size limits included. A fix must keep them green.

## 4. Compare across sources

Group claims by subject (the test command, the default branch, a threshold):

- **conflict** — two live sources say different things, and an agent cannot
  obey both. Record both locations. If the project states a precedence, say
  which one wins; otherwise do not guess — mark `needs_ruling`. A newer dated
  ruling quoted by one source, or what the code does, is evidence, not precedence.
  If the code shows one source is simply wrong, that source is `stale` instead.
- **duplicate** — same rule in several places, wording drifting. Propose one home.
- **superseded** — an entry marked superseded or corrected, still loaded or indexed.
- **gap** — a list that claims to be complete but is not, or a check CI enforces
  that no instruction mentions (read the CI config, e.g. `.github/workflows/`). Before
  writing that, run `grep -nwF -- '<bare name>' <every source path>` once per tool or script
  and give each result in `observed` ("`lint`: 0 hits in 12 sources"). Drop a name if any
  hit tells the reader to run it.
- **oversize** — a file over the project's size budget, or so long that rules get
  missed. Propose what to move out. Measure with `git show HEAD:<path> | wc -lc`.

Severity, by what happens to an agent that obeys the text: **high** — it breaks or
loosens a hard stop, safety rule or protected branch, relies on a safety limit the
code does not enforce, or a command run every session fails. **medium** — any other
conflict, gap or stale claim, or a superseded entry still loaded. **low** — duplication, wording, size.

## 5. Report

Write the report to the step-0 path (lead) or return it (worker). Each finding:
id (`CA-001`), type, severity, exact locations, what was observed, and a
**proposed fix** as a concrete edit ("delete line 42", "replace `pnpm test:unit`
with `pnpm test`", "keep the rule in `CLAUDE.md`, link to it from `AGENTS.md`").
Before reporting a fix:

- Run `grep -nF '<stale value or name>' <every source path>` (`git grep` misses ignored and
  private files); put every wrong hit in the finding, and say which hits stay and why.
  Check the replacement as in step 3, and that the lines around it still make sense.
- Add up all edits to one file (the longer of two options) and compare with its size budget.
- If the fix would loosen a safety rule, limit or hard stop to match the code (a
  higher limit, a new exception), set `needs_ruling` true **whatever the type** and
  offer both options: tighten the code, or change the text. If a stated precedence or
  recorded ruling already picks the looser one, put it in `winner` for the user to confirm.

Each `needs_ruling` finding gets its own `needs_lead` row starting with its id; the
two counts must match. Hand off: rulings → the user, then `/decision-log`; wider
doc drift → `/documentation-sync`; a rule that keeps going stale → `/kaizen`.

## 6. Apply approved fixes (lead only, optional)

Only after the user approves specific findings by id. Re-read the file, edit those
lines only, keep any pinned test green, and stage explicit paths. Private sources
(user memory, `~/.claude/`) need a yes that names the exact file.

## Side effects

- Reads: instruction and repository files, `git log`/`git grep`, private memory if present.
- Writes: one report file (lead), or the assigned output path (worker).
- Network: none by default; `git fetch` only with permission (lead). Edits: step 6 only.

## Approval boundaries

- Any edit to an instruction, skill, settings or memory file.
- Picking a conflict winner with no stated precedence, or loosening a safety rule.
- Network calls (`git fetch`, `gh`).
- Private memory text in a report that may be committed: file:line and a short excerpt only.

## Multi-agent use

- **Worker given files:** runs steps 2–3 on those only; returns claims and
  single-file findings as JSON. **Worker given the whole audit:** runs steps 0–5
  and returns the report as JSON. Neither edits instructions, fetches, or decides a
  `needs_ruling` finding; those go in `needs_lead`.
- **Lead:** owns step 1 (it may delegate the read-only listing), assigns files,
  owns step 4 over all claims (or hands it to one read-only agent), writes the
  report, and is the only role that asks the user or runs step 6.
- **Unit of fan-out:** one instruction file (or one linked doc set). Fan out only
  past about eight sources; below that, run as a single agent.
- **Pipeline then barrier:** per-file checks pipeline; step 4 needs every claim.
- **Verify:** a second agent re-runs the cited command for each high-severity or `gap`
  finding, checks the proposed wording too, and confirms, corrects or rejects it. If
  there are any and no second agent, status is `partial` and `needs_lead` asks for the check.
```js
export const meta = { name: 'context-audit', description: 'Audit project instructions for conflicts and stale claims', phases: [{ title: 'Inventory' }, { title: 'Check files' }, { title: 'Compare' }, { title: 'Verify' }] }
const schema = args.schema // skills/context-audit/schemas/output.schema.json, parsed
phase('Inventory')
const inv = await agent(`role: worker. /context-audit step 1 only in ${args.repo}. Return result.sources_scanned, each claims_checked not_read and risk null.`, { label: 'inventory', phase: 'Inventory', schema })
phase('Check files')
const perFile = (await pipeline(inv.result.sources_scanned, (s) =>
  agent(`role: worker. /context-audit steps 2-3 on ${s.path} only. Return claims, single-file findings, and sources_scanned with this one source, its real claims_checked and its risk counts.`, { label: `check ${s.path}`, phase: 'Check files', schema }))).filter(Boolean)
const done = perFile.flatMap((r) => r.result.sources_scanned)
const sources = inv.result.sources_scanned.map((s) => done.find((d) => d.path === s.path) ?? s) // a lost worker stays not_read
phase('Compare')
const merged = await agent(`role: worker. /context-audit step 4, then step 5's fix checks and needs_lead rows, over these claims and findings; merge duplicates and renumber ids; write no file; read only cited lines, the CI config and what those checks need. Source paths: ${sources.map((s) => s.path).join(', ')}. Input: ${JSON.stringify(perFile.map((r) => r.result))}`, { label: 'compare', phase: 'Compare', schema })
phase('Verify')
const toVerify = merged.result.findings.filter((f) => f.severity === 'high' || f.type === 'gap')
const checked = (await pipeline(toVerify, (f) =>
  agent(`role: worker. Independently re-check finding ${JSON.stringify(f)} by re-running its read-only evidence, and check its proposed_fix wording against the code. Return result.findings with this finding only if confirmed (proposed_fix corrected if wrong), empty if not; say why in summary.`, { label: `verify ${f.id}`, phase: 'Verify', schema }))).filter(Boolean)
const confirmed = checked.flatMap((c) => c.result.findings)
log(`${confirmed.length}/${toVerify.length} high and gap findings confirmed`)
const unverified = perFile.flatMap((r) => r.unverified)
return { sources, unverified, merged, confirmed } // the lead writes the report; workers wrote nothing
```

## Output

Lead renders markdown: a one-line verdict (`3 conflicts, 5 stale, 2 duplicates
across 11 sources`), a sources table (path, kind, lines, last changed, claims
checked, risk lines checked of hits), findings by severity (id, type, locations, observed, proposed fix), then
**Needs a ruling** and **Unverified**. Worker returns one JSON object valid against
[schemas/output.schema.json](schemas/output.schema.json): every claim whose
`check` is `fails` (also the loser of a decided conflict), `conflicts` (nothing decides)
or `unchecked`, with `claims_complete` false if any that hold are left out.

## Failure handling

- **No instruction files:** status `ok`, zero findings, say so — a result, not an error.
- **Private or external sources unreadable** (memory dir missing, linked vault
  not mounted): status `partial`, list each as `not_read` and in `unverified`, audit the rest.
- **Not a git repository:** use `test -e`/`Test-Path` and `grep -rn`, no history; status `partial`.
- **Unexpected input** (a binary, a huge generated file): skip it, `not_read`.

## Examples

- *Normal:* "/context-audit" → 9 sources; CA-001 high stale: `AGENTS.md:12` says
  `npm run test:all` (no such script in `package.json`; `CLAUDE.md:40` has the
  working `pnpm test`); CA-002 medium stale: `src/legacy/router.ts` deleted in
  `a1b2c3d` (2026-05-02) but still named at `CLAUDE.md:88`.
- *Missing context:* memory dir absent → `partial`, in `unverified`, rest audited.
- *Unexpected input:* a 4 MB generated `api.md` → `not_read`; `unverified` names its generator.

## Notes

- Every finding cites a file:line and an observed result, never an unchecked claim.
- Old is not stale. Stale means it no longer matches the code, or its own condition passed.
- When merging duplicates of a safety rule, keep the strictest wording (exception: step 5).
