---
name: build-plan
description: >-
  Turn one specified work item into ordered implementation steps, each with the
  files it changes, the test written first, the command that proves it, and
  what "done" looks like. Use when the user types "/build-plan", or says "plan
  the build", "how should we implement this", "break this into steps", "write
  the implementation plan", "what's the test plan for this", or hands over a
  spec or issue before coding starts. Grounds every step in the code (real
  paths, real symbols, the project's own test command), maps each acceptance
  criterion to the step that proves it, and adds rollback and risk notes.
  Read-only apart from the plan file. Works in any project and runs as a worker
  in multi-agent runs, returning the plan as JSON.
---

# Build Plan — implementation steps and verification criteria

A build plan is the bridge between a spec and a diff. Each step is small enough
to build and verify on its own, names the files it touches, and ends in a
command whose output proves it worked. Every acceptance criterion maps to at
least one step's check; a criterion with no check is a gap, not a detail.
Contract: [multi-agent contract](references/multi-agent-contract.md).

This skill plans **one work item**. Splitting many items across agents is
`/parallel-plan`; turning vague requirements into acceptance criteria is
`/specify`; collecting evidence after the build is `/verify`.

**Announce at start:** "I'm using the build-plan skill to plan the implementation and its checks."

## 0. Learn the conventions

- Read the clock (`date` / `Get-Date`); the plan file is named by it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: **test, typecheck and lint commands** (and how to run one file),
  test-first or other development rules, commit and branch conventions,
  **hard stops** (production flags, security controls, risk limits), files the
  project treats as owner-only, and where plans live. Project rules win.
- Plan files go to `tasks/build-plan/<YYYY-MM-DD>-<item-id>.md` unless the
  project has its own place for plans. No item id: use the spec's slug.

## 1. Pin the input

- Sources, in order: the spec or item the user/lead passed in; a `/specify`
  output; the issue (`gh issue view <n> --json title,body,labels,comments` if
  GitHub and `gh` are available); a roadmap row or `tasks/` file.
- Extract the **goal**, the **acceptance criteria** (keep the spec's own ids;
  number `AC1..n` only if it has none), the explicit **out of scope**, and any constraint (deadline, flag, compatibility).
- No testable acceptance criteria: stop and hand to `/specify`. Do not invent
  criteria and plan against them.
- Record the base: branch from `git rev-parse --abbrev-ref HEAD`, SHA from
  `git rev-parse HEAD` (or `git rev-parse origin/<branch>` when planning against
  the remote tip). Lead: run `git fetch --all --prune` first (if fetching is not
  allowed, plan against the local tip and say so in `unverified`). Fan-out worker: use the
  base the lead handed over and do not fetch (parallel fetches in one repository
  contend for the same ref locks). Paths and line numbers are only valid for it.

## 2. Survey the code (read-only)

- Find what already exists: `git grep -n <symbol|route|setting>`,
  `git ls-files <dir>`, the tests beside each file. A plan that rebuilds an
  existing helper is wrong; reuse it and say where it lives.
- For each file the change must touch, note the **entry point** (who calls it:
  `git grep -n <function>`), the **tests that cover it**, and any **hot file**
  (migration directory, lockfile, registry, generated code, snapshots).
- `git log --oneline -n 20 -- <path>` on the main files: recent churn, and how
  similar changes were done before. Copy that shape.
- Run the baseline once if it is cheap (the project's test command, or the one
  file's tests). Record the exit code read directly, not through a pipe. A red
  baseline goes in `risks` and the plan's first step is to understand it.
  Skip it, record `baseline.ran: false`, `exit_code: null` and the reason in `baseline.note`, when the
  project marks the suite slow, costly, or dependent on live services or a real
  database, or when you are a fan-out worker not told to run it (concurrent
  suites in one checkout collide); the lead runs it once per base.

## 3. Write the steps

Order them so each leaves the tree green and could be committed alone:

1. Contracts first (types, schema, interface), then logic, then wiring
   (routes, UI, config), then docs. Migrations get their own step.
2. Per step: **id** (`S1..n`), **change** (one sentence, imperative),
   **files** (create/modify/delete, real paths), **test first** (the test name
   and what it asserts, or "none — reason"), **verify** (a list, one entry per
   check: `criterion` (the AC id), `kind` (`automated` or `manual`), `command`
   (exact, e.g. `pnpm vitest run src/billing/invoice.test.ts --reporter=verbose`;
   for a manual check, what to inspect), `expected` (what passing output shows)
   and `proof_line` (below)). One command per entry, never piped or chained with
   `;` or `&&`: split a chained spec check into entries; for another working
   directory use a test that spawns with that cwd, or a `manual` entry.
   **covers** (the `AC` ids the entries prove), **depends_on**.
   - **`proof_line`:** the output line that would be missing if the target did
     not exist. Runners such as `node --test --test-name-pattern` and
     `go test -run` exit 0 when nothing matches, so a typo passes. For a test,
     use the line with the test's own name, and add the flag that prints it
     (`go test -v`, `vitest --reporter=verbose`). Do not use a count: with no
     match, `node --test` still reports `tests 1`, `pass 1` for the file.
   - Write `exit code alone` only if you ran the command with a wrong name or
     path and it failed (one existing test file, not the suite). For a `manual`
     entry write `manual`.
3. Keep steps small: roughly one commit, under a few hundred changed lines. A
   step that touches more than one subsystem is two steps.
4. Anything behind a hard stop (enabling a production flag, weakening a check,
   raising a limit) is not a step. List it under `needs_approval` with who
   decides.
5. Add **rollback** per risky step (revert the commit, flag off, down-migration)
   and **risks** for the item (unknowns, missing tests, shared files).

## 4. Check the plan against itself

- **Traceability:** every `AC` is covered by at least one step's `verify`. List
  uncovered criteria as gaps; fix them or flag them.
- **Commands exist:** each verify command uses a runner the project has
  (`package.json` scripts, `pyproject.toml`, `Makefile`, `go.mod`), and its
  `proof_line` could not appear if the test were missing or misspelt. A test
  file that does not exist yet is fine only if this step or an earlier one
  creates it.
- **Paths exist:** each "modify" path is in `git ls-files` or created by an
  earlier step; each "create" path is not tracked.
- **Scope:** no step touches an out-of-scope item or a file no criterion needs.
- **Final check:** the last step runs the full suite (test + typecheck + lint)
  and states the end-to-end check a human or `/verify` will run. If the suite
  does not cover the changed paths, use the narrowest runner that does and note
  that the full suite is unaffected. `final_check.suite_command` is one command;
  list other runners (typecheck, lint) in `also_run`. A verify-only step has empty `files`.

## 5. Write and hand off

- Lead: write the plan file, print the summary, and ask whether to build. With
  nobody to ask, put that question in `needs_lead` and stop at the plan. The
  build itself follows the project's workflow; `/verify` collects evidence
  against the same `AC` ids afterwards.
- Worker: return the JSON only (see Output); write nothing unless given a path.

## Side effects

- `git fetch --all --prune` (remote-tracking refs only) — lead only.
- `gh issue view` (read-only, if installed and authenticated) and one baseline
  test run (local, may write build caches) — either role, but a fan-out worker
  skips the baseline unless told otherwise. A wrong-name probe of one test file
  (step 3) — either role.
- Writes the plan file — **lead only**, or a worker's assigned output path.
- No code edits or pushes. Commit only when the user or task asks to keep the
  plan in git: the plan and spec files only, on a new local branch (`plan/<item-id>`, or the spec slug if no id, unless the
  project names one), never the default branch; say so.

## Approval boundaries

- The plan is a proposal. Starting the build needs the user's go.
- Ask before planning anything past a hard stop; list it in `needs_approval`.
- Ask before narrowing or widening scope relative to the spec; propose, don't
  impose. With nobody to ask, plan on the spec's recommended answer, list each
  open question in `questions` and the assumption in `gaps`, and set `partial`.

## Multi-agent use

- **Worker:** given one item (and maybe an output path), run steps 1–4
  read-only and return one JSON object. Never ask the user; missing criteria,
  hard-stop steps and scope questions go in `needs_lead`. Handed the whole job
  with no fan-out, also run the baseline.
- **Lead:** owns the plan files, the build decision and the hand-off.
- **Unit of fan-out:** one work item per worker. Planning is read-only, so no
  worktrees are needed; give each worker a distinct output path keyed by item id.
- **Pipeline, not barrier:** each plan stands alone, so it goes straight to its
  challenger. Cross-item overlap is `/parallel-plan`'s job, not this skill's.
- **Verify step:** a second, independent agent gets the plan and the spec and
  tries to break it: an `AC` with no real check, a verify command that does not
  exist, a `proof_line` that would print even with the test missing, a "modify" path that is missing, a step that cannot stay green alone.
  Any defect returns the plan to step 3.

```js
export const meta = { name: 'build-plan', description: 'Plan each item, then challenge each plan', phases: [{ title: 'Plan' }, { title: 'Challenge' }] }
const CHALLENGE = { type: 'object', required: ['item_id', 'defects'], properties: {
  item_id: { type: 'string' }, defects: { type: 'array', items: { type: 'string' } } } }
const results = await pipeline(args.items,
  it => agent(`role: worker. /build-plan steps 1-4, read-only, for item ${it.id}: ${it.spec}. Base ${args.base} (do not fetch; skip the baseline run).`,
    { label: `plan ${it.id}`, phase: 'Plan', schema: args.planSchema }).then(plan => ({ it, plan })),
  ({ it, plan }) => plan && agent(`role: worker. Challenge this build plan against its spec. Check every AC in the spec maps to a real verify command, no proof_line would print if its test were missing, every modify path exists (git ls-files), every step stays green alone. Spec: ${it.spec}\nPlan: ${JSON.stringify(plan.result)}`,
    { label: `challenge ${it.id}`, phase: 'Challenge', schema: CHALLENGE }).then(c => ({ it, plan, c })))
const done = results.filter(Boolean)
done.forEach(r => log(`${r.it.id}: ${r.c ? r.c.defects.length : '?'} defects`))
return done
```

`args.planSchema` is the contents of `schemas/output.schema.json`.

## Output

The JSON is authoritative; the lead renders markdown from it in this shape:

```markdown
## Build plan — <item id>: <goal> · base <branch>@<sha7> · <date>
Acceptance: AC1 <text> · AC2 <text> · Out of scope: <list>
| Step | Change | Files | Test first | Verify | Covers | Depends |
Traceability: AC1 → S2, S4 · AC2 → S3 · Gaps: <none | list>
Rollback: <per risky step> · Risks: <list> · Needs approval: <list>
Final check: <full suite command> + <end-to-end check for /verify>
```

Worker returns one object valid against
[`schemas/output.schema.json`](schemas/output.schema.json), with no prose
around it. When `blocked` (for example no acceptance criteria), still return
every `result` field: empty `steps`, `traceability` and `acceptance`, and the
reason in `gaps` and `needs_lead`.

## Failure handling

- **No acceptance criteria:** `blocked`; hand to `/specify` (lead) or
  `needs_lead` (worker).
- **Issue tracker or spec file unreachable:** plan from what was passed in,
  `partial`, name the source in `unverified`.
- **No test command found:** write steps with `verify` as manual checks, mark
  them `manual`, and list "no automated test runner" in `risks`.
- **Not a git repo:** skip fetch and history; paths come from the filesystem
  and confidence drops; say so.
- **Item is really several items:** propose a split and suggest `/parallel-plan`.

## Examples

- *"/build-plan issue 52"* — AC1 "invoice total includes VAT", AC2 "VAT rate
  read from settings". S1 add `vatRate` to the settings schema + test; S2
  compute VAT in `invoice.ts` + test; S3 render in the invoice view; S4 full
  suite. AC1 → S2, AC2 → S1, S2.
- *Missing context:* "plan the build", no item and no spec found — nothing to
  plan; ask which item, or run `/specify` first.
- *Unexpected input:* the spec says "turn on live payments" — that is a hard
  stop, so it goes to `needs_approval`; the plan stops at the flag-off build.

## Notes

- **Never fabricate.** A path, symbol or command you did not find is marked as
  assumed in `unverified`. A baseline you did not run is not "green".
- **A step without a check is a wish.** If you cannot say what output proves it,
  the step is not ready.
- A plan is valid for one base SHA. If the base moves, re-run step 2.
