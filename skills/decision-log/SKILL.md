---
name: decision-log
description: >-
  Record a decision that has been made: the context, the options considered,
  who decided and when, the rationale, the consequences and what would make it
  worth revisiting. Appends to the project's own decision store (a table, an
  ADR folder) and marks what it supersedes; never edits history. Use when the user types /decision-log, or says "log this decision", "record
  that we decided", "write an ADR", "add this to the decisions", "we're going
  with X", or when /blockers, /context-audit, /drift-check or
  /release-readiness hands over a ruling. Works in any project because it
  learns the store and its format first, and runs as a worker (extract
  candidate decisions from one source) in multi-agent runs.
---

# Decision log — decisions, rationale and consequences

A decision that lives only in a conversation does not exist next session. This
skill turns one into a durable record someone can find, trust and challenge. It
records decisions; it never makes them. A recommendation or an agent's
preference is not a decision until a named decider accepts it.

**Announce at start:** "I'm using the decision-log skill to record this decision."

## 0. Learn the conventions

- Read the clock (`date -Iseconds`, or `Get-Date -Format o` in PowerShell).
  The record's date is when the decision was made (from the source), and the
  log date is now.
- Read the project's instructions (`CLAUDE.md` / `AGENTS.md` / `README`) and
  memory for: the **decision store** and its format, the **id scheme**, the
  **status words**, **who may decide** what (owner, tech lead, council), and
  any rule that a decision must also be mirrored elsewhere (a memory file, a
  wiki). Project rules override everything below.
- Without a stated store, look:
  `git ls-files | grep -E -i '(^|/)(adrs?|([a-z0-9]+[-_])?decisions?([-_](log|records?|register))?)(/[^/]+)?\.md$'`
  (PowerShell: pipe to `Select-String -Pattern` with the same pattern).
  Common shapes: `docs/adr/NNNN-<slug>.md` (one file per decision),
  `DECISIONS.md` or `docs/decisions.md` (a table or dated sections).
- Several stores: use the one with an index or convention file. In each other
  store search for the id, not for any line holding the number. Copy
  `<prefix>` from how its headings or table cells write ids (`ADR-`, `D-`,
  `\[D-` for a linked cell, empty for a bare number), write `<n>` without
  leading zeros, and run
  `git grep --untracked -n -E '^(#+ +|\| *)<prefix>0*<n>([^0-9]|$)' -- <store>`
  (outside the repository: `grep -rnE`), then for file names
  `git ls-files -co --exclude-standard <store> | grep -E '(^|/)([A-Za-z]+[-_])?0*<n>[-_.]'`:
  `0007-x.md` can be headed `ADR-0007`. Count only hits on a record's own
  heading, first table cell or file name; `### D7` or `| 7 |` inside a record
  is not an id. A counted hit means the number is taken: try the next until it
  is free in every store. List each store, command and counted hits in
  `store.other_stores`, and the choice in `needs_lead`.
- No store anywhere: propose `tasks/decision-log/decisions.md`, one markdown
  section per decision, ids `D-0001` upward, and create it only after the
  user says yes (see Approval boundaries). A worker reports `store.exists:
  false` and puts the creation in `needs_lead`.

## 1. Pin down the decision

From the user's words, or the source handed over, extract exactly:

- **Question** decided, in one line. **Decision**, in one line, as an action
  ("Use Postgres for the job queue"), not a topic ("Queue").
- **Decider** and **date decided**. Both come from the source. If the decider
  is unknown or is the agent itself, stop: it is a proposal, not a decision.
  "I decided" in this turn names the requester: use their name from git config
  or project memory (not a placeholder), else write "requester" (a named decider) and list it in `unverified`.
- **Options considered**, including "do nothing" if it was on the table. Only
  options the source names; never invent alternatives to look thorough.
- **Rationale**: the reasons given, in the decider's terms. Mark any reason you
  inferred as inferred.

If the source is ambiguous ("let's probably go with X"), ask the decider one
question with your reading marked as the recommended option. Do not log it as
accepted on a guess. A worker never asks: it returns the item under `skipped`
(`undecided`) or as a record with `write_state: "needs_confirmation"`, and
puts the question in `needs_lead`.

## 2. Check the log before writing

- Search the store for the same topic: `git grep -n -i "<key term>" -- <store>`
  (a store outside the repository, such as a vault: `grep -rn -i "<key term>" <store>`).
- **Already recorded, same decision:** don't duplicate. Report the existing id.
- **Contradicts an accepted record:** this is a supersession. Confirm with the
  user that the new decision replaces the old one, then link both ways. A
  worker fills `supersedes` and puts the confirmation in `needs_lead`.
- **Narrows or extends one:** record it as new and reference the related id.
- `git grep` the code for what the decision rules out, and for code that fails
  its stated reason (for "no runtime dependencies":
  `git grep -lE "from ['\"][^.'\"]" -- src` lists files with package imports).
  Use `-l`, so each file is one hit. Put each search in `result.drift_searches`
  with its command, `hits` (number of files) and every file in `files`; `[]` if
  the decision rules out nothing in code. Open each file: name every one that
  really conflicts under follow-ups for `/drift-check`, and say why the others
  do not. Change no code here.

## 3. Draft the record

Use the store's format. Without one, use these fields, in order:

| Field | Content |
| --- | --- |
| `id` · `title` | next id in the scheme · the decision line |
| `status` | `accepted` (default), `proposed` only if the user asks to log a proposal or the project reserves the decision for someone else, `superseded`, `rejected`, `deprecated` |
| `date` · `decider` | from the source; `logged` is today's clock reading |
| `context` | the problem and constraints at the time, two to four lines |
| `options` | each with a one-line trade-off |
| `decision` · `rationale` | what was chosen and why |
| `consequences` | positive, negative (cost, risk accepted, what it rules out), follow-ups |
| `revisit_when` | a concrete trigger: a metric, a date, an event. `null` if none given, unless the store requires the section: then write one marked `Inferred:` in the record and the JSON (`Inferred: if the queue passes 500 jobs/s`), never "Null" or blank |
| `supersedes` · `related` · `evidence` | ids, and links to the source (PR, handover, file:line) |

Keep it short. Link the discussion; do not paste it.

## 4. Confirm, then append (lead)

- If the user stated the decision in this turn, in their own words, write it.
  If the wording came from a transcript, handover, PR thread or a worker,
  show the draft and wait for a yes. With nobody to ask, write nothing: return
  the draft as `needs_confirmation` and the run is `partial`.
- Start each consequence you inferred with `Inferred:`, in the record and the JSON.
- Re-read the store right before writing; take the next free id from that read
  (free in the other stores too, step 0).
- **Append only.** A new row, section or ADR file, in the existing file's line
  endings (the `w/` column of `git ls-files -co --eol <file>`; for a new ADR
  file, those of its newest sibling). Read and write bytes (python `"rb"`, `"wb"`), not
  `sed -i`; then the same command must show the same `w/` value, and
  `git diff --numstat` zero deletions apart from a confirmed status edit. The one permitted edit to an
  existing record is its `status` and a `superseded_by` pointer, and only after
  the user confirmed the supersession.
- Set `result.mirror_rule`: `none` (the project requires no copy), `required`,
  or `unclear` (a rule exists but may not cover this decision). List every
  mirror the rule names in `result.mirrors`.
  - `required`: write each in the same turn; a memory or instruction store per
    /remember steps 4-6 (dedupe, store format, index line, read back).
  - `unclear`: ask the user. Until they answer, `done: false`, the question in
    `needs_lead` with a recommended answer. Nobody to ask: write no mirror.
  - Lead: status is `ok` only if the rule is `none` or every mirror has
    `done: true`, else `partial`. A worker reports `done: false` and lists the
    write in `needs_lead`.
- An index or README row for the new record is part of the append, not an edit
  of history.
- Commit only if the project's conventions or the user say to: stage the
  explicit path (`git add <store-path>`), never `git add -A`.

## 5. Hand off the consequences

Follow-up work → `/delegate` or `/prioritise`. A decision that becomes a
standing rule for agents → `/remember`, unless step 4 already mirrored it into that store; also `/context-audit` if old
instructions now conflict. Code that contradicts it → `/drift-check`. A risk
accepted → `/risk-register`. Open questions still undecided stay with
`/blockers`.

## Side effects

- Reads project files, git history and the sources it was pointed at.
- **Lead only:** the store append, the one permitted status / `superseded_by`
  edit, any required mirror write, and a commit if the project asks for one.
- A worker writes nothing, or only the output path it was given. No messages,
  comments or tracker changes in any role.

## Approval boundaries

Ask the user before:

- Logging a decision whose wording did not come from the user in this turn.
- Marking any existing record superseded, rejected or deprecated.
- Creating a new decision store when none exists, or writing outside the
  project's stated one.
- Recording a decision the project's rules say someone else must make (for
  example a hard stop reserved for the owner). Log it as `proposed`, never
  `accepted`.

## Multi-agent use

Follows the [multi-agent contract](references/multi-agent-contract.md). The
decision store is a shared append-only file: **only the lead writes it.**

- **Worker:** given one source, runs steps 1–3 and returns records with
  `id: null`, `write_state: "candidate"`, plus `skipped` items. Never appends;
  the write goes in `needs_lead`.
- **Lead:** dedupes candidates against each other and the store, assigns ids,
  asks the user about anything not in their own words, appends (step 4).
- **Unit of fan-out:** one source per worker (a session transcript, a
  handover, a PR thread, a sprint log). A single decision the user just stated
  runs as a single agent: there is nothing to split.
- **Pipeline, then a barrier:** extract and verify run per source as results
  arrive; dedupe and id assignment wait for all of them.
- **Verify step:** a second worker re-reads each candidate's source and checks
  the decider, the date and that the text is a decision, not a suggestion.
  What it cannot reproduce becomes `skipped`. No worktrees: workers are
  read-only.

```js
export const meta = { name: 'decision-log', description: 'Extract decisions from sources; the lead appends them', phases: [{ title: 'Extract' }, { title: 'Verify' }, { title: 'Dedupe' }] }
const { sources, store, schema } = args // sources: [{ name, path }]; store: decision store path
const results = await pipeline(sources,
  s => agent(`role: worker. Run /decision-log steps 1-3 on ONLY ${s.path}. Read ${store} to spot duplicates. Return candidates with id null. Write nothing.`,
    { label: `extract:${s.name}`, phase: 'Extract', schema }),
  r => r && agent(`role: worker. Re-read each candidate's source. Keep only text a named decider accepted; check decider and date. Move the rest to skipped. Same schema.\n${JSON.stringify(r)}`,
    { label: 'verify', phase: 'Verify', schema }))
const ok = results.filter(Boolean)
log(`${ok.length}/${sources.length} sources returned`)
phase('Dedupe')
return agent(`role: worker. Merge these candidates, drop duplicates of each other and of ${store}, flag supersessions. Do not write the store; put the append in needs_lead.\n${JSON.stringify(ok)}`,
  { label: 'dedupe', phase: 'Dedupe', schema })
```

## Output

As a worker, return one JSON object that validates against
[`schemas/output.schema.json`](schemas/output.schema.json). As the lead, render:

```markdown
## Decision log — <date> · <store path>
**Recorded:** <id> <title> — decided by <decider> on <date> (supersedes <id>)
**Rationale:** <one line> · **Consequences:** <accepted cost> · **Revisit when:** <trigger>
**Needs your yes:** drafts not in your own words, supersessions
**Skipped:** <text> — proposal / undecided / already <id>
**Follow-ups:** <task> → /delegate · contradiction in <file> → /drift-check
```

## Failure handling

- **No decider or date in the source:** don't log it as accepted. Ask, or
  return it under `skipped` with reason `undecided`.
- **Store unreachable or unwritable** (another drive, a vault, no permission):
  `partial`, `write_state: "not_written"`; give the drafted record in full so the user can paste it, and say
  where it should go.
- **Store format unclear:** copy the most recent entries' shape, and say so.
- **Unexpected input** (decide for the user, rewrite or delete a record): don't.
  Offer a new record that supersedes the old one, after the user confirms.

## Examples

- **Normal:** "/decision-log we're dropping Redis for Postgres SKIP LOCKED,
  revisit at 500 jobs/s." Finds `docs/adr/`, no conflict, appends
  `0007-postgres-job-queue.md` with Redis kept as the rejected option.
- **Missing context:** "Log what we decided about auth." No decider or date in
  the session: drafts it, asks who decided and when, writes nothing yet.
- **Unexpected input:** "Change D-0012 to say we chose GraphQL." D-0012 is
  accepted. Proposes D-0019 superseding D-0012, marks D-0012 only after a yes.

## Notes

- **Never fabricate** a decider, date, option or reason. Leave it `null`, say so.
- One decision per record: a meeting that settled three things is three records.
- A decision with no negative consequence is usually missing its cost. Ask.
