---
name: documentation-sync
description: >-
  Reconcile documentation with the repository's actual state: check each
  factual claim in the named docs (commands, paths, links, anchors, env vars,
  setting defaults, versions, counts, status lines, examples), mark it current,
  stale, broken, undocumented or unverifiable with evidence, and apply approved fixes to the
  docs only. Use when the user types "/documentation-sync", or says "sync the
  docs", "the README is out of date", "fix stale docs", "update the docs after
  this change", or "are the setup instructions still right". The code is the
  authority; it never edits code to match a doc. Works in any project and runs
  as a worker in multi-agent runs, one doc file per agent.
---

# Documentation Sync — make the docs tell the truth about the repo

A doc is a set of claims about the repository. This skill checks each claim
against the thing it describes and rewrites only the stale lines: it fixes
facts, keeps the author's prose and structure, and leaves records of the past
(changelog entries, ADRs, journals, dated logs) untouched.

**Announce at start (lead only):** "I'm using the documentation-sync skill to reconcile the docs with the repository."

Contract for roles, output and parallel safety: [multi-agent contract](references/multi-agent-contract.md).

## 0. Learn the conventions

- Read the clock (`date -Iseconds`, or `Get-Date -Format o` on Windows); record that
  ISO 8601 string as `read_at`.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: **where docs live**, which are **generated** (and by what
  command), any **test that pins docs to code**, the **default branch**, doc
  **style rules** and line limits, and which files are **historical records**.
- Artifacts go to the project's convention, otherwise
  `tasks/documentation-sync/<YYYY-MM-DD>-<scope-slug>.md` (lead only).

## 1. Fix the scope and the snapshot

- Scope is the files the user named, or the docs touched by a change
  (`git diff --name-only origin/<default>...HEAD`, default branch from step 0, plus docs that mention the changed
  paths: `git grep -l "<changed path or symbol>" -- '*.md'`). If neither, list
  `git ls-files '*.md' '*.mdx' '*.rst'` and ask which (worker: `status: blocked`,
  the list in `needs_lead`); do not sweep the repo. "The last N commits" means
  `HEAD~N..HEAD`; say so in the report. Files plus a range: check each named
  file whole, items the range added or changed first.
- Default snapshot is the working tree of the current branch. Record
  `git branch --show-current` and `git rev-parse HEAD`. For a "what does main
  say" question, the lead runs `git fetch --all --prune`, then reads
  `git show origin/<default>:<path>`. Workers never fetch; they read the SHA they
  were given (`git show <sha>:<path>`, `git grep <pattern> <sha>`), because a
  shared checkout's working tree may not match it. With no SHA given, use
  `git rev-parse HEAD` and put "may lag the remote" in `unverified`.
- Classify each file: `reference`, `guide`, `readme`, `generated` or
  `historical` (checked for broken links only, never rewritten).

## 2. Extract claims

One row per checkable statement, quoted exactly with `file:line`. Kinds:
`command`, `path`, `link`, `anchor`, `env`, `setting`, `version`, `count`
("12 skills", a table meant to list them all), `status` ("planned", "coming
soon", "deprecated"), `example` (a code block that should run or parse),
`formatting` (a broken table, list or code fence: count it as one claim, verdict
`broken`, with the edit that repairs it) and `other`. Opinion and rationale are
not claims; skip them. In a table row, the name and the default are one claim
each and the behaviour text is one more; a claim whose source you searched for
and could not find is `unverifiable`, never `current`.

## 3. Check each claim against its authority

Go to the thing, not to another doc about it:

- **command:** the script exists (`package.json` scripts, `Makefile` targets,
  `pyproject.toml`, `justfile`); for a CLI flag, read the parser or run the
  tool's own `--help`. Never run a documented command that changes state.
- **path / link / anchor:** `git ls-files <path>`, resolved from the doc's
  directory; the target heading exists after slugging. External URLs are
  `unverifiable` unless the user (for a worker, the lead's prompt) allows one HEAD each (`curl -sI -o /dev/null
  -w "%{http_code}" <url>`, or `Invoke-WebRequest -Method Head <url>`).
- **env / setting:** `git grep -nE "process\.env|os\.environ|getenv|\benv\.[A-Z][A-Z0-9_]+|env\.get\(|<KEY>"`
  for the read site, the literal default in code, and the names in `.env.example`,
  the compose file or the settings registry. Also find the project's own env
  helpers (functions that take a variable name) and registry entries keyed by a
  constant, and count both in the real set. A live value in a DB or deployed
  service you cannot read is `unverifiable`; report the code default.
- **version:** the manifest or `git describe --tags`. **count / list:** diff the real set.
- **status:** the feature's code and caller exist (`git grep` the call site),
  or the roadmap row says otherwise. Commitments belong to `/roadmap`.
- **example:** parse it cheaply if a tool exists; else compare names with code.
- **"only", "never", "all", "every":** run `grep -nEi "\b(only|never|always|every|all)\b" <doc>`
  on each named doc (worker: each assigned one) that is not `historical`. Check
  every hit about safety, money, limits or permissions before any other behaviour
  text; none may sit in `unverified` while the code is readable. Add one `evidence`
  row per doc: total hits, and the line numbers of these. Look for the counter-example
  in code before calling a hit current; for a limit, trace every place that sets
  or overrides it, and read the code that acts on the value.
- **omissions:** for each reference doc, diff the real set (settings registry,
  every env read) against the listed one and fill `docs[].omissions`: `real`,
  `listed`, `missing`, and `scope`: `full` (whole sets; required for a doc the
  user named), `range_only` (sizes cover only items the range added) or
  `not_checked`; both of those go in `unverified`. Other docs: `not_applicable`.
  Up to 10 missing items get one `undocumented` finding each, its `claim` naming
  the item; beyond 10, one finding with the total in `claim` and every name in
  `items`. `counts.undocumented` is the sum of `missing`, not of findings.

Verdicts: `current`, `stale` (true once, now wrong), `broken` (dead link,
missing path or anchor, broken formatting), `undocumented` (in the code, absent from the doc),
`unverifiable` (a source you could not reach; one you merely did not open is
not this, so open it), `skipped` (historical file). For each non-current claim
record the actual state, its source, and a fix: `edit_doc` with exact
replacement text (if the right place is unknown, describe the options and
settle the place before applying), `regenerate` with the command,
`owner_decides`, or `drift_check` when the code may be wrong (a spec, contract
or ADR): never "fix" a spec to match a bug. An edit that would loosen a stated
safety rule, limit or hard stop to match the code is `owner_decides`.
The replacement is a new claim. Before reporting it, list each statement in it,
above all "only", "never" and "unless", with its source in
`fix.replacement_checks` (required for `edit_doc`; empty if it states nothing
new, such as a deletion). For a path, link or anchor, open the target and quote
the line that covers the sentence's subject; if none does, propose deleting the
pointer or use `owner_decides`. Exception: when the input is a `/drift-check`
report whose clause is verified true and has the spec owner's approval, with
`likely_fix_side` `spec` (or `owner_decides` and a ruling that the spec changes),
that report is the authority: emit `edit_doc`, not `drift_check`. If the spec is
`historical` (an ADR), emit `decision_log` for a superseding record by `/decision-log`.

## 4. Propose, then apply on approval

- Lead: show findings worst first (`broken`, then `stale` in guides and
  readmes a new user follows, then `undocumented`) with each proposed line. Apply only what the user approves. "Fix the docs" in the request approves
  `edit_doc` fixes in scoped files; `regenerate` and `owner_decides` still ask.
- Edit the smallest span: the stale value, path or row. Keep headings stable
  so inbound anchors survive; if a heading must change, `git grep` its anchor
  and fix the inbound links in scope.
- Generated docs: run the regenerate command. Never edit code, tests, configs
  or seeds to make a doc true.

## 5. Re-check and report

- Re-run step 3 on every edited claim, plus the project's doc-pinning test if
  one exists (`<test command> <that file>`); read the exit code directly. If
  it may not be run here, list it in `unverified`.
- `git diff --numstat` vs `git diff -w --numstat`: no whole-file or EOL churn.
- Render **Output**. Commit only if the user asks, staging explicit paths with
  a `docs:` message (or the project's convention).

## Side effects

- Reads docs, code, manifests, git history; `git fetch` (lead only). Runs
  `--help`, parse checks, the doc test; external HEADs on consent.
- Writes: approved edits to doc files in scope; the report under
  `tasks/documentation-sync/` (lead, on agreement). Commit and push are lead-only.
- Never touches code, tests, issues, PRs or historical records.

## Approval boundaries

- Any doc edit the request does not cover; any `regenerate` run; any change to
  a `historical` file (an appended correction note only, never a rewrite).
- Deleting or moving a doc or section; external URL checks; commit, push, PR.

## Multi-agent use

- **Worker:** receives one doc file (or a small group sharing no file), the
  snapshot SHA, a mode (`report` or `apply`) and an output path. In `report`
  it is read-only. In `apply` it applies only the `edit_doc` fixes the lead
  approved, edits only its assigned files inside its own worktree, may commit there on its own branch with explicit paths, and puts
  push, merge, `regenerate`, `owner_decides`, `drift_check`, `decision_log` and any edit outside
  its files in `needs_lead`. Does not fetch. Never asks the user.
- **Lead:** steps 0-2, approval, file assignment, merging worker branches one
  at a time, cross-file anchor fixes, the final re-check. With nobody to ask,
  it applies `edit_doc` fixes only if the request said to fix; the rest is
  reported. A worker given the whole job does steps 0-5 itself, in `report`
  mode unless told to apply.
- **Unit of fan-out:** one doc file. Under ~5 files or ~40 claims, run as a
  single agent. Two workers never get the same file.
- **Pipeline:** each file flows check → verify → (apply); the only barrier is the lead's final merge and link pass.
- **Verify step:** a second, read-only agent re-runs the authority check for
  every `stale`, `broken` and `undocumented` verdict from the cited source
  alone, checks every statement in `fix.replacement` against the code, opens
  every pointer it adds, and sets
  `verified: true` where both hold. Any other gets the verdict and replacement
  the source supports and `verified: false`, and is not edited.
- `report` workers share the checkout; `apply` workers need `isolation: 'worktree'`.

```js
export const meta = { name: 'documentation-sync', description: 'Check, verify and fix docs per file', phases: [{ title: 'Check' }, { title: 'Verify' }, { title: 'Apply' }] }
const { files, sha, mode, schema } = args
phase('Check')
const results = await pipeline(files,
  (f) => agent(`role: worker. Use the documentation-sync skill in report mode on ${f} at ${sha}; do not fetch. Return the schema.`,
    { label: `check ${f}`, phase: 'Check', schema }),
  (out) => !out ? null : agent(`role: worker. Read-only verify: re-check every stale, broken and undocumented finding from its cited source at ${sha}; check every statement in fix.replacement against the code, and open every pointer it adds to confirm the target covers the subject; set verified true where both hold, else correct the verdict or replacement and set verified false. Recompute counts. Same schema. Input: ${JSON.stringify(out)}`,
    { label: 'verify', phase: 'Verify', schema }),
  (checked) => mode !== 'apply' || !checked ? checked : agent(`role: worker. documentation-sync apply mode: edit only ${checked.result.docs.map((d) => d.path).join(', ')}, applying edit_doc fixes only from findings with verified true. Commit on your own branch, explicit paths. Input: ${JSON.stringify(checked)}`,
    { label: 'apply', phase: 'Apply', schema, isolation: 'worktree' }))
const done = results.filter(Boolean)
log(`${done.length}/${files.length} files reconciled; lead merges branches and fixes cross-file anchors`)
return done
```

## Output

Lead markdown:

```markdown
## Documentation sync — <scope> @ <branch> <short sha>, <date>
<n> docs · <c> claims · current <a> · stale <b> · broken <d> · undocumented <g> · unverifiable <e> · skipped <f>
### Fixed (or proposed)
- <file:line> "<old claim>" → "<new text>" — source: <authority>
### Needs a decision
- <file:line> "<claim>" — <regenerate cmd | owner decides | /drift-check>: <why>
### Not checked
- <claim or source> — <why>
Re-check: <doc test result, exit code> · diff: <files, +/- lines, no whole-file rewrite>
```

List every non-current claim in `findings`. Current claims are counted, not
listed; put the command that checked them in `evidence`. Never call a doc
current in the summary while any of its claims are unread: say what was
checked, e.g. "keys and defaults match; descriptions not checked". Claims not
opened stay out of `counts`, go in `unverified`, and make the status `partial`.
Before returning, check `counts.claims` = current + stale + broken + unverifiable +
skipped, and that stale, broken, unverifiable and skipped equal their findings.

Worker role: one JSON object valid against
[schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No docs in scope or found:** `status: blocked`; list what was searched,
  ask which files. Never invent docs the project never had.
- **Authority unreachable** (live config, another repo, no network): continue,
  mark those claims `unverifiable`, `status: partial`.
- **Generator missing or failing:** never hand-edit its output; report the command and error.
- **Unexpected input:** a spec or ADR that may be right and the code wrong →
  `/drift-check`; roadmap commitments → `/roadmap`; conflicting agent
  instructions (`CLAUDE.md`, rules files) → `/context-audit`; a request to write
  new docs from scratch is out of scope. Proceed only if the user confirms.

## Examples

- *"/documentation-sync README.md"*: `pnpm start` no longer exists (now `pnpm
  dev`), a link to `docs/setup.md` moved to `docs/guide/setup.md`, "7 skills"
  is now 12; proposes three one-line edits, applies after "yes".

## Notes

- **Never fabricate.** No verdict without a quoted claim and a source actually
  read or run; "probably still right" is not a verdict. A comment, handover or
  second doc is not an authority; code and manifests are.
- `/decision-log` records an `owner_decides` ruling; `/kaizen` when a doc drifts every release.
