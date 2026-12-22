---
name: architecture-review
description: >-
  Assess design decisions and their trade-offs against the project's stated
  drivers (requirements, quality attributes, constraints, earlier decisions):
  a proposal or RFC before it is built, a design change in a branch or PR, or
  an existing subsystem as built. Names the alternatives, scores each decision
  against each driver, rates reversibility, and gives a verdict per decision
  with the evidence that would change it. Use when the user types
  /architecture-review, or says "review this design", "is this the right
  architecture", "check this ADR/RFC", "what are the trade-offs", "should we
  split this service", or before a one-way-door change. Read-only by default.
  Works in any project and supports worker role in multi-agent runs.
---

# Architecture review — are these design decisions sound for this project?

A design is good or bad only relative to what the project needs. This skill
pins the drivers first, maps the structure that actually exists, then judges
each decision against the drivers and its alternatives, with evidence anyone can
re-check. It does not redesign or refactor: it reports, and hands decisions,
risks and fixes to the skills that own them. It follows the
[multi-agent contract](references/multi-agent-contract.md).

**Announce at start (lead only):** "I'm using the architecture-review skill to assess <N> decisions in <subject>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). The report is filed under it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` for: **architecture docs** (often
  `docs/architecture*`, `ARCHITECTURE.md`), the **decision record location**
  (`docs/adr/`, `docs/decisions/`, a decision log), stated **quality
  attributes** or non-functional requirements, **hard constraints** (hosting,
  language, budget, regulation), module boundaries the project forbids
  crossing, and the test command. Project rules win over every default here.
- Artifacts go to `tasks/architecture-review/<YYYY-MM-DD>-<slug>.md` unless the
  project keeps reviews elsewhere. A worker writes only the path it was given.

## 1. Fix the subject, mode and commit

- **Mode:** `proposal` (a doc, RFC, ADR draft or chat description, nothing
  built), `change` (a branch or PR: `git diff --stat <base>...<ref>`, or
  `gh pr diff <n>`), or `as-built` (a named subsystem or path set, or an
  accepted ADR that already has code: `ref` is the ADR, `paths` the code).
- Record `git rev-parse HEAD` (and for a PR its head SHA,
  `gh pr view <n> --json headRefOid --jq .headRefOid`): the review holds only
  there. No repository: leave `sha` null and quote the document version.
- List the decisions under review (`AD-01`...) as one-liners ("orders are written
  through a queue, not directly"). If the user named none, extract them and show
  the list first. More than about eight: ask which matter (a worker groups them
  and records the question in `needs_lead`).

## 2. Pin the drivers — never invent them

- Collect from: the user's request; the spec (`/specify` output under `tasks/`);
  architecture docs and accepted ADRs; `CLAUDE.md`. Each driver gets an id
  (`DR-1`...), a kind (`functional`, `quality`, `constraint`,
  `binding-decision`) and its source (file:line or "user").
- An accepted ADR that the subject contradicts is a `binding-decision` driver:
  the subject must either respect it or supersede it explicitly.
- If no quality attributes are written down, propose at most five inferred ones,
  mark each `assumed: true`, and in lead role ask the user to confirm before
  step 5. Verdicts resting only on assumed drivers are capped at
  `endorse-with-conditions`.

## 3. Map the structure that exists

Read the code before judging the picture of it. Use the evidence the repo gives:

- Shape: `git ls-files <paths>`, manifests (`package.json`, `pyproject.toml`,
  `go.mod`, `*.csproj`), entry points, deploy and compose files.
- Dependencies across boundaries, including lazy imports and re-exports (this
  covers JS/TS and Python; use the language's own form elsewhere):
  `git grep -n -E '^[[:space:]]*(import|from) |^export .* from |^} from |require\(|import\(' -- <path>`.
  Note imports that cross a boundary the project declares. A cycle between
  modules is a finding, not a style note.
- Call sites of the thing being changed: `git grep -n -w <identifier>`. A comment
  or doc saying "X calls Y" is a claim until the call site is found.
- Change coupling (as-built and change modes): files that change together but
  live in different modules. First find the hotspots (most-changed files):
  `git log --since=<date> --format= --name-only -- <path> | sed '/^$/d' | sort | uniq -c | sort -rn | head -30`
  (PowerShell: `git log --since=<date> --format= --name-only -- <path> | Where-Object { $_ } | Group-Object | Sort-Object Count -Descending | Select-Object -First 30`).
  Then, for two suspect modules, list the commits that touch either
  (`git log --since=<date> --format=%h --name-only -- <pathA> <pathB>`) and count
  the commits whose file list includes both. That count is the coupling. With
  only a few commits, or one squash that created everything, say "too little
  history" rather than "no coupling".
- Proposal mode: map the current code the proposal touches, so the migration
  path is judged against reality.

## 4. Lay out alternatives and trade-offs per decision

For each decision:

- At least two alternatives, one of them **status quo / do nothing**. Use the
  ones the author considered; add the obvious missing one and say you added it.
- Score the chosen option on every driver, and the strongest other option on
  every driver where it differs: `helps`, `hurts`, `neutral` or `unknown`, with
  one line of why. Name the option in `alternative`, spelled as in
  `alternatives`. Score the option as designed; code that falls short of it is
  conformance (step 6). `unknown` is honest; a guessed `helps` is not.
- **Reversibility:** `two-way` (a PR or config flip undoes it), `one-way` (data
  model, public API, storage, vendor lock) or `unknown`, plus what moves if it
  proves wrong (`cost_of_change`).

## 5. Check for the failure patterns

Look for each and record what was seen, with its source:

- Contradicts a binding decision without superseding it.
- Boundary leak: reaching into another module's internals or storage; two
  owners for one piece of data; a shared database as an integration API.
- Cycles and change coupling across declared boundaries (from step 3).
- Single point of failure or a sync call chain where a driver asks for resilience.
- Consistency: the transaction or idempotency boundary is undefined; retries can
  double-apply; ordering is assumed but not guaranteed.
- No migration or rollback path for a one-way door.
- Speculative generality: an abstraction, plugin layer or service split with one
  user and no driver asking for it. Simpler is a valid recommendation.
- No way to observe, configure or test the new boundary in isolation.
- Code that departs from the decision under review (kind `nonconformance`).
- Security design (auth boundaries, secrets, tenancy): hand to `/security-architect-review`.

Severity: `blocking` (breaks a driver or binding decision, or a one-way door
with no rollback), `major`, `minor`, `info`. In as-built mode, `blocking` is only
for a break that affects something running now. For code that is switched off or
not yet fed, use `major` and say what must be fixed before it is switched on.

## 6. Verdict and hand-offs

- Per decision: `endorse`, `endorse-with-conditions` (list them), `revise`
  (say what), `reject` (say what instead), or `insufficient-evidence`.
- **Does the code follow it?** The verdict judges the decision, not the code. In
  as-built mode, or for a change that implements a recorded decision, also set
  `conformance` from the step 3 call sites: `follows`, `partial`, `violates`,
  `not-built` or `not-assessed`, with file:line in `conformance_evidence`. State
  any gap next to the verdict, so an `endorse` never hides code that ignores it.
- Every verdict states **what would change it**: the measurement, spike or fact
  that would flip it.
- Hand-offs, as recommendations: decisions to record `/decision-log`; risks
  accepted with conditions `/risk-register`; missing or vague drivers
  `/specify`; docs that disagree with code `/drift-check` or
  `/documentation-sync`; an endorsed change to build `/build-plan`; a diff that
  also needs line-level review `/pr-review`.

## Side effects

- Reads files and git history; `gh pr view` / `gh pr diff` read PR data only.
- Runs no builds, tests or benchmarks by default; a needed spike is proposed.
- Lead writes the report under `tasks/architecture-review/`; workers only an assigned path.

## Approval boundaries

- A spike, benchmark or test run to settle a trade-off needs the user's yes.
- Never edit code, ADRs, docs or the decision log, commit, push or comment on a
  PR, in any role. Confirming assumed drivers (step 2) is the user's call.

## Multi-agent use

- **Worker:** handed drivers, a map and named decisions, do steps 4-6 for those.
  Handed only a subject, do steps 1-6 and the cross-decision pass. Return the
  schema's JSON; unconfirmed drivers and spikes go in `needs_lead`.
- **Lead:** in a fan-out, owns steps 1-3, the cross-decision pass and the report.
  Up to about three decisions need no fan-out: one shared map is cheap to hold.
- **Unit of fan-out:** one decision, with the shared drivers and structure map
  passed in. Pipeline: each assessment is useful as it arrives.
- **Barrier:** the cross-decision pass needs all results, because decisions
  interact (a queue plus a sync API can contradict each other).
- **Verify:** a second agent argues for the strongest rejected alternative of
  each `revise`, `reject` or `blocking` result and re-checks its cited evidence.
  The lead keeps a verdict only if it survives. With no second agent, do both
  yourself, list each such verdict or finding in `unverified` as "not
  independently challenged", and return `status: partial`.

```js
export const meta = { name: 'architecture-review', description: 'Assess design decisions and trade-offs', phases: [{ title: 'Assess' }, { title: 'Challenge' }, { title: 'Combine' }] }
const { subject, drivers, map, decisions, schema } = args
phase('Assess')
const harsh = r => r.result.decisions.some(x => ['revise', 'reject'].includes(x.verdict)) || r.result.findings.some(f => f.severity === 'blocking')
const assessed = (await pipeline(decisions, d => agent(
  `role: worker. /architecture-review steps 4-6 for decision ${d.id}: ${d.statement}. Subject ${subject}. Drivers: ${JSON.stringify(drivers)}. Map: ${map}. Read-only.`,
  { label: `assess-${d.id}`, phase: 'Assess', schema }),
  r => r && harsh(r) ? agent(`role: worker. Argue for the strongest rejected alternative and re-check every cited source; keep only verdicts you cannot overturn, set the rest to insufficient-evidence: ${JSON.stringify(r.result)}`,
    { label: 'challenge', phase: 'Challenge', schema }) : r)).filter(Boolean)
phase('Combine')
const review = await agent(
  `role: worker. /architecture-review cross-decision pass: find decisions that contradict each other or share a failure mode. Inputs: ${JSON.stringify(assessed.map(a => a.result))}`,
  { label: 'combine', phase: 'Combine', schema })
log(`${decisions.length} decisions assessed, ${review ? review.result.findings.length : 0} findings; report write left to the lead`)
return { assessed, review }
```

## Output

Lead role, markdown: **Subject, mode and SHA** · **Drivers** (id, kind, source,
assumed) · **Decisions** table (id, statement, reversibility, verdict,
conformance if set, what would change it) · per decision **Alternatives and trade-offs** · **Findings** (id,
severity, kind, evidence, recommendation) · **Hand-offs** · **Unverified** ·
**Needs you**. Worker role: the JSON in
[schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No subject found** (no doc, branch, PR or paths named or reachable):
  `status: blocked`; ask for one (a worker puts the ask in `needs_lead`).
- **Subject found but it holds no design decisions:** `status: ok`, empty
  `decisions`, and a hand-off (see the last bullet).
- **No written drivers:** assume per step 2, `status: partial`.
- **Referenced doc, ADR or PR unreachable** (`gh` absent, link dead, private
  wiki): assess from what is reachable, list the rest in `unverified`.
- **Subject is not a design** (a bug report, a style nit): say so and point to
  `/pr-review` or `/ci-triage` instead of forcing a verdict.

## Examples

- *Normal:* "/architecture-review docs/rfc/012-event-bus.md" → 3 decisions; the
  bus endorsed with conditions (idempotent consumers, DR-3 throughput measured);
  "shared events table read by two services" revised: two owners for one table.
- *Missing context:* "is this the right architecture?" in a repo with no docs →
  map `src/`, infer four quality attributes, mark them assumed, ask to confirm.
- *As built:* "is the order-queue ADR sound, and does the code follow it?" →
  `endorse`, conformance `partial`: one of three writers bypasses the queue
  (`major`, because that writer is still switched off).
- *Unexpected input:* a PR that only renames files → zero decisions, `status: ok`, suggest `/pr-review`.

## Notes

- **Never fabricate.** A trade-off without a source is `unknown`. A diagram or
  doc is a claim about the code, not the code.
- Judge against this project's drivers, not fashion: "the usual pattern" is not a driver.
- Reviews expire when the SHA or the document changes. Quote both beside every verdict.
