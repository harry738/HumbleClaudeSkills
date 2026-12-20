---
name: specify
description: >-
  Turn loose requirements (a chat request, an issue, a PRD, meeting notes) into a
  testable specification: numbered requirements, each with Given/When/Then
  acceptance criteria, the command or inspection that checks it, explicit
  out-of-scope lines, assumptions and open questions with a recommended answer.
  Use when the user types /specify, or says "write a spec", "spec this out",
  "turn this into acceptance criteria", "what exactly are we building", "make
  this testable", or before /build-plan or /delegate. Works in any project; it
  reads that project's rules and spec format first. Supports worker role in
  multi-agent runs (specifies one section, never edits shared docs).
---

# Specify — requirements into testable specifications

A spec is done when a stranger could write the tests from it without asking you
anything. Every requirement ends in a check someone can run or inspect, or it is
labelled as an open question. Specify **writes the spec**; it does not plan the
build (`/build-plan`), write code, or decide product questions on the user's
behalf.

**Announce at start:** "I'm using the specify skill to write a testable spec."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` on Windows); the spec is filed under it.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: an existing **spec or RFC format**, the **test / lint commands**,
  **hard stops** (anything only the user may change), required fields such as a
  ticket id or a falsifiable thesis, and where decisions are recorded.
- Find where specs already live: `git ls-files -- '*.md' | grep -iE 'spec|rfc|adr|prd'`
  (PowerShell: `git ls-files -- '*.md' | Select-String -Pattern 'spec|rfc|adr|prd'`).
  Limiting to markdown keeps `*.spec.ts` test files out of the list.
  A project location and template override the defaults below.
- Default path: `tasks/specify/<YYYY-MM-DD>-<slug>.md`.

## 1. Gather the source, verbatim

- Collect every input: the user's words, `gh issue view <n> --json
  title,body,comments`, linked docs, an existing spec being revised. No `gh` or
  no access: ask for the text (worker: record it in `needs_lead`), or continue
  from what you have and mark `partial`.
- Keep each source with an id (`S1`, `S2`) and quote the sentences that carry a
  requirement. Every requirement must trace back to one; anything you add
  yourself is an **assumption**, labelled as such.

## 2. Read the current behaviour

- A spec for existing code starts from what the code does now:
  `git grep -n "<symbol or route>"`, the relevant tests, the current config
  defaults. Note `file:line` for each fact.
- Record which requirements are already met (cite the test) so the spec only
  asks for the change, and `/build-plan` does not rebuild what exists.

## 3. Bound the scope

- **In scope:** the outcomes this spec commits to, each one sentence.
- **Out of scope:** what a reader might reasonably expect but will not get.
  Write at least one line; an empty list usually means the edge was not looked at.
- If the input holds several unrelated outcomes, split into one spec each, or
  stop and suggest `/parallel-plan` when they share files.

## 4. Write numbered requirements

- One requirement = one behaviour, stated with **must / should / may**, ids
  `R1, R2, …` (or the project's scheme). Type each: functional, non-functional
  (performance, security, accessibility), or constraint (platform, compatibility).
- Replace vague words with numbers or named cases: "fast" → "p95 under 300 ms
  on the existing benchmark"; "handles errors" → which errors, and what the
  user sees. If no number exists in any source, do not invent one: make it an
  open question (step 6) with a recommended value. Workers never ask directly.
- Cover the unhappy paths for each requirement: empty input, invalid input,
  missing dependency, permission denied, concurrency, the limit plus one.

## 5. Attach acceptance criteria

- For each requirement, one or more criteria `R1.1, R1.2` in Given / When /
  Then form, plus **check** (the test name to write, a command, or an
  inspection) and **expected** result (`exit 0`, `HTTP 429`, `row count 0`).
- Use the project's real test command from step 0. Not knowing it is a gap:
  write `check: unknown — test command not found` rather than guessing `npm test`.
- Mark how it is verified: `automated-test`, `command`, `manual-inspection`.
  A requirement whose only check is manual says why automation is not possible.
- A requirement with no possible check is not a requirement yet: move it to
  open questions.

## 6. Surface conflicts, assumptions and questions

- **Conflicts:** two sources or two requirements that cannot both hold (cite
  both). Never resolve one silently.
- **Assumptions:** every gap you filled, so the user can veto it.
- **Open questions:** each with the requirements it blocks and a marked
  **recommended** answer with one line of reasoning. Group them; ask at most
  five at a time.
- A requirement that would cross a hard stop is not specified as buildable; it
  becomes a question for the user.

## 7. Write the spec, then cold-read it

Headings in this order (unless the project has a template): `Summary · Sources ·
Current behaviour · Scope (in / out) · Requirements (with criteria) · Non-functional ·
Assumptions · Conflicts · Open questions · Traceability (R → source → check)`.

Cold-read as a test author: every criterion has an observable result; no "as
discussed", "etc.", "appropriately", "should work"; every path cited as existing
is tracked (`git ls-files --error-unmatch <path>`, exit 0); paths the build will
create are labelled "new". Lead role: save the file and show the summary.
Worker role: write only the path you were given, or, with no path, write nothing
and return the spec inline (`spec_path: null`).

## Side effects

- Writes one spec file (default `tasks/specify/`). In worker role, only the
  assigned output path.
- Read-only git and `gh issue view` / `gh pr view`. No refs change.
- Lead-only: editing an existing shared spec, posting the spec or questions to an
  issue or tracker, and appending decisions to a decision log (`/decision-log`).

## Approval boundaries

- Posting to an issue, PR, chat or tracker is sending a message for the user: ask.
- Overwriting an existing spec someone else wrote: show the diff and ask; prefer
  a new revision file or an appended section.
- Choosing an answer to an open question is the user's call. The spec may adopt
  the recommended answer only when the user says so, and records that they did.

## Multi-agent use

Follows [the multi-agent contract](../../docs/multi-agent-contract.md).

- **Worker:** specifies the one section or feature it was given, read-only except
  its output path. Cross-section conflicts it notices go in `result.conflicts`;
  questions for the user go in `result.open_questions` and `needs_lead`. It never
  asks the user directly and never renumbers another worker's ids.
- **Lead:** assigns sections and id prefixes, merges the parts into one spec,
  asks the user the open questions, and owns the file.
- **Unit of fan-out:** one independent section of a large source (a PRD chapter,
  one endpoint group, one epic's story). A single feature runs as a single agent:
  splitting it costs more in reconciliation than it saves. Fan out at three or
  more sections.
- **Pipeline, then one barrier:** each section goes specify → verify as it
  arrives; conflict detection across sections needs all of them, so it waits.
- **Verify step:** a second agent, given only the source and the section, checks
  that every requirement traces to a quote, every criterion has a runnable or
  inspectable check, and no criterion is vague. It returns the corrected object.

```js
export const meta = { name: 'specify-sections', description: 'Specify each section, verify it, then reconcile', phases: [{ title: 'Specify' }, { title: 'Verify' }, { title: 'Reconcile' }] }
const schema = args.schema // contents of skills/specify/schemas/output.schema.json
// Workers write no files (spec_path null), so parallel runs need no worktrees; the lead writes the merged spec.
const parts = await pipeline(args.sections,
  async (s) => ({ s, out: await agent(`role: worker. Use the specify skill on section ${s.id} only. Use requirement ids ${s.prefix}1, ${s.prefix}2... Write no files; return the spec inline.\n${s.text}`,
    { label: `specify ${s.id}`, phase: 'Specify', schema }) }),
  ({ s, out }) => out && agent(`role: worker. Verify this spec section against its source: every requirement traces to a quote in the source, every criterion has a check and expected result. Write no files. Return the corrected object.\nSOURCE:\n${s.text}\nSECTION:\n${JSON.stringify(out)}`,
    { label: `verify ${s.id}`, phase: 'Verify', schema }))
phase('Reconcile')
const ok = parts.filter(Boolean)
const merged = await agent(`role: worker. Find conflicts and duplicated requirements across these spec sections; do not edit files.\n${JSON.stringify(ok.map((p) => p.result))}`,
  { label: 'reconcile', phase: 'Reconcile', schema })
log(`${ok.length}/${args.sections.length} sections specified; ${merged ? merged.result.conflicts.length : '?'} conflicts`)
return { parts: ok, merged }
```

## Output

Lead role, for the user: the spec path, then counts (`requirements · criteria ·
automated / manual / unknown checks`), **Conflicts**, **Open questions** (each
with its recommended answer), **Assumptions** to veto, and **Next** (usually
`/build-plan`, or `/delegate` for small work). Worker role: one JSON object
valid against [schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **Missing context** (no requirement text, an issue number with no access):
  write no spec; return `blocked` naming what is missing. A guessed spec is
  worse than none.
- **Unreachable sources** (tracker offline, linked doc private, code not checked
  out): specify from what is available, set `partial`, list each gap in
  `unverified`, and mark affected requirements as assumptions.
- **Unexpected input** (a solution instead of a need, "make it better", a whole
  product): ask what outcome the user wants, or specify only the part that has
  one; never pad with generic requirements.

## Examples

- *Normal:* "/specify issue 214, rate-limit the login route", where S1 (issue
  214) says "block an IP after five failed logins in a minute" → R1 "must reject
  the 6th attempt within 60 s per IP", R1.1 Given 5 failed attempts, When a 6th
  arrives, Then HTTP 429; check `pnpm test src/auth/login.ratelimit.test.ts`
  → exit 0. Out of scope: per-account lockout. Next: `/build-plan`.
- *Missing context:* "/specify the thing from the call" with no notes →
  `blocked`: "paste the notes or describe the outcome in one sentence".
- *Unexpected input:* "/specify use Redis for everything" → that is a solution;
  ask what problem it solves, and offer to spec that need instead.

## Notes

- **Never fabricate.** No number, path, test name or source quote that you did
  not see. Unknowns are labelled, not guessed.
- Specs describe behaviour, not implementation. "Must return 429" belongs here;
  "add a middleware" belongs in `/build-plan`.
- Later, `/verify` and `/quality-gate` collect evidence against these criteria,
  and `/drift-check` compares the spec with what shipped.
