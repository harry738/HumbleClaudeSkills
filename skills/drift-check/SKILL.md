---
name: drift-check
description: >-
  Compare a specification (design doc, API contract, ADR, acceptance criteria,
  settings or schema reference) clause by clause against what the code actually
  does, and report every requirement as matching, divergent, missing, or
  undocumented behaviour, with file:line evidence for each. Use when the user
  types "/drift-check", or asks "does the code still match the spec", "has this
  drifted from the design", "check the implementation against the ADR", "is
  the API contract still true", or "what does the code do that the spec never
  says". Read-only: it reports drift and proposes which side to change, never
  edits either. Works in any project and runs as a worker in multi-agent runs,
  one spec section per agent.
---

# Drift Check — specification versus implementation

A spec is a claim about behaviour; the code is the behaviour. This skill breaks
a spec into testable clauses, finds the code that implements each one, and
reports where they disagree. It does not decide who is wrong: a divergence can
mean the code has a bug or the spec is out of date, and that call belongs to
whoever owns the spec.

**Announce at start (lead only):** "I'm using the drift-check skill to compare the specification with the implementation."

Contract for roles, output and parallel safety: [multi-agent contract](references/multi-agent-contract.md).

## 0. Learn the conventions

- Read the clock (`date -Iseconds`, or `Get-Date -Format o` on Windows); record it in the report.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: **where specs live** (`docs/`, `specs/`, ADRs, OpenAPI files), who
  **owns** each spec, the **default branch**, the **test command**, and any rule
  that a reference doc is pinned against the code by a test.
- Artifacts go to the project's convention, otherwise
  `tasks/drift-check/<YYYY-MM-DD>-<spec-slug>.md` (lead only).

## 1. Fix the spec and the snapshot

- Identify exactly one spec (or one named section) per run. If the user named
  none, list candidates and ask; do not sweep every doc in the repo.
- Read both sides at the same ref. Lead: `git fetch --all --prune`, then
  `git rev-parse origin/<default>` and record that SHA; read the spec with
  `git show <sha>:<spec-path>` and the code with `git grep -n ... <sha>`
  (`<default>` is the default branch from step 0, often `main`). If the user
  asks about a branch or the working tree, use that instead and say so.
  Workers never fetch: they use the SHA the lead gave them, so every worker
  reads the same snapshot and no two processes race on the ref lock. Given
  none, use `git rev-parse HEAD`, record it, and note in `unverified` that it
  may lag the remote.
- Note the spec's last change (`git log -1 --format=%cI <sha> -- <spec-path>`)
  and the code's (`git log -1 --format=%cI <sha> -- <module paths>`); without
  the ref, `git log` reads the current HEAD, not the snapshot. Code changed
  long after the spec is where drift concentrates; check those clauses first.
  Recompute the code date over the final `modules` list before returning.

## 2. Extract clauses

One row per testable statement: `id` (the spec's own number, else
`<section>-<n>`), the exact quoted text with `file:line`, and its kind:
`behaviour`, `interface` (endpoint, signature, field, CLI flag), `default`
(a value, limit, timeout), `constraint` (must never, validation, ordering),
`error` (what happens on failure), `process` (how work must be done). Prose
with no testable statement ("should be fast") becomes `untestable`; list it, do
not guess a threshold. Every testable statement in the named section gets a
row, even when its code lies outside the modules the user named: follow it
there. `unverified` is not a place for clauses. Count every statement now,
untestable too: `counts.clauses_in_section` (a worker counts those it was given).

## 3. Locate the implementation, per clause

Go to the thing, not to comments about it:

- **Find it:** `git grep -n "<name, route, setting key>" <sha>` (hits print
  as `<sha>:path:line`; cite `path:line`). A
  definition with no caller is not an implementation; grep for the caller.
- **Interfaces:** compare names, types, required fields and status codes in the
  code (router, schema, CLI parser) against the spec. For OpenAPI/JSON Schema,
  list both sets of fields and diff them; do not eyeball.
- **Defaults and limits:** follow the value to where it is compared. `git grep -n`
  the constant, its resolver and the check function across the repo at `<sha>` and read
  every caller, including any later re-check (request time and commit time, say),
  and list each non-test one in `callers`, for a fail-closed rule too. List every
  literal, override, clamp and seeded setting, then state in `observed` the
  effective value and the null handling at each caller (per mode, per tenant),
  and what it becomes if the setting cannot be read. Read each value; never write an
  assumed one in `gap`. If a live value lives in a DB or service you cannot
  read, report the code default and list the live value in `unverified`.
- **Process:** find the hook, CI job or repository setting that enforces it. One
  that runs but does not require what the clause says does not count. None is
  `missing`; a remote setting you cannot read is `unverifiable`.
- **Behaviour and errors:** read the branch that handles the case, then the test
  that asserts it. Read the test's mocks: a test whose mock does the work proves
  nothing. Before calling a test missing, `git grep` the check's result field and
  function name across all test files; if another file covers it, the drift is the
  spec's pointer (`likely_fix_side` `spec`): cite that file. Run only cheap,
  targeted existing tests (`<test command> <file>`); a worker skips any that need
  a database or service and lists them in `unverified`. Read the exit code
  directly; never edit or add tests. Tests run against the working tree, not `<sha>`: only count a result as
  evidence when `git rev-parse HEAD` equals the snapshot SHA and
  `git status --short` shows no changes to the files involved; otherwise
  record the run in `unverified`.

## 4. Classify

| Verdict | Meaning |
| --- | --- |
| `match` | Code does what the clause says on every path, including switches that are off today, with its caller opened and, where it matters, its test read. If `gap` would not be empty, it is not `match`: open every caller the grep lists first. Only past about 15 may the rest stay unopened: if those opened show no drift, use `partial` and start `gap` with "UNREAD:" and the unopened `file:line`s; if they do, give the verdict they show and put the rest in `unverified` |
| `divergent` | Code exists and does something different (other value, field, order, error), or the clause says only/never/every and one counterexample exists |
| `missing` | No implementation found for the clause, or a `process` clause no hook, CI job or setting enforces |
| `partial` | Implemented for some cases or inputs, behind a switch that is off, or the stated value holds by default but an override replaces it (use `divergent` instead if the clause says only/never/every) |
| `untestable` | The clause is too vague to check |
| `unverifiable` | A source you could not reach (live config, another repo, a service); readable code is never unverifiable |

Then the reverse direction, **undocumented behaviour**: public routes, flags,
settings, error codes or side effects in the modules this spec covers that no
clause mentions. Limit it to those modules; list each with `file:line`.

For every non-match, record `likely_fix_side`: `code`, `spec`, or `owner_decides`
(`none` on a `match`), with one line of reasoning in `fix_reason` (for example
"spec changed after code, newer commit cites it"). Default to `owner_decides`
when the evidence does not point one way, and whenever changing the spec would
loosen a safety rule, limit or hard stop: give both options in `fix_reason` and
add a `needs_lead` row.

## 5. Report

Before returning, check: `clauses` has `counts.total` rows, the verdict counts
add up to it, and no `match` row has a non-empty `gap`; every limit or
fail-closed clause has `callers` matching the grep for its constant, resolver and
check function, less any named as unopened; `counts.unread` equals the rows whose
`gap` starts "UNREAD:", and the summary gives that number apart from real drift.
Above zero, status is `partial`. If `total` is below `clauses_in_section`, name
each missing clause in the summary and set status `partial`.

Lead: render **Output**, worst first (`divergent` on a `constraint` or `error`
clause, then `missing`, `divergent`, `partial`, undocumented); offer to save it.
Worker: return only the JSON object; "save the report" goes in `needs_lead`.

## Side effects

- Reads: spec files, code, git history, targeted existing tests. The lead's
  `git fetch` updates remote-tracking refs only; workers do not fetch.
- Runs: the project's test command on named files, only when cheap.
- Writes (lead only): the report under `tasks/drift-check/` when the user
  agrees. Workers write only the output path they were given, if any.
- Never edits the spec, the code, tests, issues or PRs.

## Approval boundaries

- Fixing either side (code or spec), opening issues or PRs, or commenting on
  them needs explicit user approval and the spec owner's rule, if any.
- Running a slow, networked or stateful suite (integration, DB, e2e) needs
  approval; say what it touches first.

## Multi-agent use

- **Worker:** receives the spec path, one section's clauses, the snapshot SHA
  and the module paths. Does steps 3-4 for those clauses at that SHA only,
  returns the schema. Wanted writes (report, issue, fix) go in `needs_lead`.
  A worker given only some sections skips undocumented-behaviour detection
  (it needs every clause) and returns `undocumented_behaviour: []`; a worker
  given the whole spec does steps 0-5 and runs it, as does the merge step.
- **Verifier:** a second agent re-checks each `divergent`, `missing` and
  `partial` verdict at the same SHA from the evidence alone: re-reads the cited
  `file:line`, repeats the search for `missing`, follows overrides for a limit and
  repeats the grep behind `callers`. It also re-checks each `match` on a `constraint`,
  `default` or `error` clause, looking for a caller or switch that breaks it. Sets
  `verified: true` on each it reproduces; otherwise corrects the verdict,
  sets `verified: false`, says why in `observed` and recomputes `counts`. When
  the report will feed `/quality-gate`, it re-checks every `match`.
- **Lead:** steps 0-2, splits clauses by section, merges by clause id, runs
  undocumented-behaviour detection over the merged set (or delegates it to
  one merge-step worker, as in the sketch), ranks and reports.
- **Unit of fan-out:** one spec section, or 10-25 clauses. Under ~25 clauses,
  run as a single agent; the split costs more than it saves.
- **Pipeline, then one barrier:** each section flows check → verify as it
  finishes; the barrier is undocumented-behaviour detection and ranking.
- Workers are read-only and share the checkout; no worktree isolation needed.

```js
export const meta = { name: 'drift-check', description: 'Spec vs implementation, per section', phases: [{ title: 'Check' }, { title: 'Verify' }, { title: 'Merge' }] }
const { spec, sha, sections, modules, schema } = args
phase('Check')
const checked = await pipeline(sections,
  (s) => agent(`role: worker. Use the drift-check skill on ${spec} section "${s.title}" at ${sha}. Clauses: ${JSON.stringify(s.clauses)}. Modules: ${modules.join(', ')}`,
    { label: `check ${s.title}`, phase: 'Check', schema }),
  (out) => out && agent(`role: worker, drift-check verifier. At ${sha}, re-check every divergent, missing and partial verdict from its evidence, and each match on a constraint, default or error clause for a caller or switch that breaks it; repeat the grep behind each callers list and add any it missed; set verified true on each you reproduce, else correct the verdict and set verified false. Recompute counts. Return the same schema. Input: ${JSON.stringify(out)}`,
    { label: 'verify', phase: 'Verify', schema }))
phase('Merge')
const done = checked.filter(Boolean)
const clauses = done.flatMap((r) => r.result.clauses)
const open = { unverified: done.flatMap((r) => r.unverified), needs_lead: done.flatMap((r) => r.needs_lead) }
const expected = sections.flatMap((s) => s.clauses).length // a lost worker's clauses still count
log(`${clauses.length}/${expected} clauses checked`)
return agent(`role: worker, drift-check merge step. Merge these clauses by id, set counts.clauses_in_section to ${expected} (partial if fewer rows), run undocumented-behaviour detection in ${modules.join(', ')} at ${sha}, rank worst first, recompute counts, keep every unverified and needs_lead row, return the schema. ${JSON.stringify({ clauses, ...open })}`,
  { label: 'merge', phase: 'Merge', schema })
```

## Output

Lead markdown:

```markdown
## Drift check — <spec path> vs code @ <short sha>, <date>
Spec last changed <date> · code last changed <date> · <n> clauses · match <a>
· divergent <b> · missing <c> · partial <d> (unread <u>) · untestable <e> · unverifiable <f>
### Drift (worst first)
- <clause id> "<quoted clause>" (<spec file:line>) — code: <what it does> (<file:line>) → fix <code|spec|owner decides>: <reason>
### Undocumented behaviour
- <route/flag/setting> (<file:line>) — no clause covers it
### Not checked
- <clause or source> — <why>
```

Worker role: one JSON object valid against
[schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No spec named or found:** `status: blocked`; list the paths searched and
  ask which document is the spec. Do not reverse-engineer one from the code.
- **Code location unknown:** search by the spec's nouns; if nothing is found,
  mark clauses `missing` only when the whole repo was searched, else
  `unverifiable` and ask for the module path.
- **Unreachable sources** (live config, another repo, `gh` signed out):
  continue on what is readable, `status: partial`, list each in `unverified`.
- **Unexpected input:** a roadmap → suggest `/roadmap`; a PR diff → `/pr-review`;
  acceptance criteria for a change just built → `/verify`; a request to fix the
  docs → `/documentation-sync`. Proceed only if the user confirms.

## Examples

- *"/drift-check docs/api/orders.md"*: `POST /orders` returns 201, spec says 200
  (fix spec); 30 s timeout coded as 10 s (owner decides); undocumented `?dryRun`.
- *"Has this drifted from the design?"*, no spec named: lists candidates, asks.
- *"Drift-check the roadmap"*: commitments, not a spec; offers `/roadmap`.

## Notes

- **Never fabricate.** No verdict without a quoted clause and a cited
  `file:line` or command that was actually read or run. If the code is readable,
  read it before giving a verdict; name the unreachable source in `gap`.
- A comment, docstring or handover saying "implements spec §3" is a claim; the
  code path and its caller are the authority.
- Hand-offs: `/specify` rewrites an untestable spec, `/documentation-sync`
  applies approved spec edits, `/decision-log` records an `owner_decides`
  ruling, `/architecture-review` takes drift that signals a design problem,
  `/verify` hands spec-versus-code gaps here; `/quality-gate` may cite a
  verified `match` verdict at the gated SHA as evidence.
