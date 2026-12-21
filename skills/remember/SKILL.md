---
name: remember
description: >-
  Capture a piece of durable project knowledge (a standing rule, a user
  preference, a verified gotcha, a pointer to where something lives) in the
  store the project has approved for it, deduplicated and with its source. Use
  when the user types /remember, or says "remember this", "remember that...",
  "from now on", "don't forget", "note this for next time", "make this a rule",
  "save this to memory", or when a session ends with a lesson that must survive
  it. Routes task state to /checkpoint and decisions to /decision-log instead of
  storing them. Works in any project and supports worker role in multi-agent
  runs (returns candidate entries as JSON; only the lead writes the store).
---

# Remember — capture durable project knowledge

A memory entry is a note to **every future session**, read before it knows
anything else. It must be true, short, findable and in the one place the
project expects it. The failure modes are storing the wrong kind of thing,
storing it twice, storing a guess as a rule, and storing it somewhere nobody
reads. This skill guards against all four.

**Announce at start:** "I'm using the remember skill to capture this in the project's knowledge store."

Shared rules (roles, output envelope, files, parallel safety):
[multi-agent contract](references/multi-agent-contract.md).

**Role.** Worker if the prompt says `role: worker` or hands you a schema or
output path with no user conversation; otherwise lead. In worker role every
"ask the user" below becomes a `result.questions` item plus a `needs_lead`
entry, and every store write becomes a `needs_lead` entry with the entry left at
`action: "proposed"`. A worker writes nothing but its own assigned output file.

## 0. Learn the conventions

- Read the clock: `date '+%Y-%m-%d'` (bash) or `Get-Date -Format 'yyyy-MM-dd'`
  (PowerShell). Every entry is dated with it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` and any project memory index for the
  **approved stores** and what each holds: an instruction file (rules every
  session obeys), a memory directory with an index file (for example Claude
  Code's per-project auto-memory with `MEMORY.md`), a decisions register, a
  docs folder, a vault. Note any **dual-write** rule (one fact, two stores),
  size limits on instruction files, entry format, and values that must never be
  written (secrets, client data, personal details).
- The approved store is the one the project names. A store named in the current
  request wins for the write; still report any dual-write store the project
  names. If none is named, use the agent's own memory store if one exists;
  otherwise propose `docs/knowledge/<slug>.md` and ask. **Never create a new store silently**, and
  never keep an in-repo copy of a store the project keeps elsewhere.

## 1. State the candidate

Write each thing to remember as one entry with:

- **Statement** — one sentence, imperative or factual ("Stage explicit paths,
  never `git add -A`").
- **Why** — the incident, ruling or reason. A rule without a why gets deleted.
- **How to apply** — when it triggers and what to do differently.
- **Source** — `user_stated` (quote the user's words and date), `observed`
  (the command, file:line or URL that shows it), or `inferred` (your
  conclusion). Never upgrade inferred to user_stated.
- **Scope** — this project, this user across projects, or every agent in the repo.

## 2. Check it is durable knowledge

Ask: will this still be true and useful in a month, for someone who never saw
this session? If not, route it instead of storing it:

| It is... | Send to |
| --- | --- |
| Where the current task stands, next step | `/checkpoint` |
| A decision with options, rationale, consequences | `/decision-log` (store a one-line pointer here only if the project wants it) |
| A pattern across several incidents | `/lessons-learned`, then `/kaizen` |
| A recurring multi-step workflow | `/skill-builder` |
| A number a command can print (test count, version) | Store the command, not the number |
| A doc that is out of date | `/documentation-sync` |

## 3. Verify before storing

- **Observed facts:** re-check now. `git grep -n "<symbol>"`, read the file at
  the line, run the command. If the entry stores a command, run that exact text
  and quote globs as git pathspecs (`git ls-files -- 'dir/*.sh'`; an unquoted
  glob skips nested files). If the check fails, do not store it.
- **User rules:** keep their exact wording; if ambiguous, ask one clarifying
  question (lead) before writing. `verified: true` here means quoted and dated,
  not checked against code.
- **Inferred rules:** store only after the user confirms, or mark the entry
  "inferred, unconfirmed" if the project allows that; otherwise return it as a
  proposal.

## 4. Deduplicate against the store

Search the store before writing, with two or three distinctive keywords (never
the value of a secret; search its label):

```sh
grep -rniE "keyword1|keyword2" <store-path>      # bash
Get-ChildItem -Recurse -File <store-path> | Select-String -Pattern 'keyword1|keyword2'   # PowerShell
```

- **Same fact already stored:** update that entry (add the new evidence or
  date); do not add a second one.
- **Contradicts an existing entry:** do not silently overwrite. Show both to the
  user; on confirmation mark the old one `SUPERSEDED <date> by <new entry>` and
  write the new one. Deleting an entry needs explicit approval.
- **Related but different:** write a new entry and cross-link both.

## 5. Write it in the store's format

- Follow the project's format. Default for a memory directory: one file per
  entry, `<kebab-slug>.md`, with a short frontmatter (`name`, `description`,
  `type`) and a body of Statement / Why / How to apply / Source; then one index
  line in the index file: `- [Title](file.md) — hook in under 120 characters`.
- Instruction files (`CLAUDE.md`, `AGENTS.md`) get rules only, one line each,
  in the right section; detail goes in the linked doc. Check the size limit
  first (`wc -l CLAUDE.md` or `(Get-Content CLAUDE.md).Count`).
- Dual-write rule: write every store it names in the same turn, except a decisions register (`stores[].kind` `decisions-register`). That half belongs to `/decision-log`: run its steps 1-4 for it (lead), or put it in `needs_lead` as a `/decision-log` hand-off (worker, no-user write agent, or a lead who cannot run it or reach the register: status `partial`). Set `reachable: null` for a store you did not probe. Never append a decision row directly.
- Re-read the target file immediately before writing; another session or cron
  may have changed it. Append or edit in place; never rewrite the whole file.
- Never write credentials, tokens, client data or personal details; name the
  setting key or env var instead. A refused secret goes in `result.refused`
  (label and reason only), not in `entries`, and its value appears in no field.

## 6. Read back

Re-open what you wrote and confirm the entry and its index line are present and
readable. Report the path(s). If the store is tracked by git, it stays
uncommitted; say so and point to `/goodnight`.

## Side effects

- Writes or edits entries in the approved store and its index. **Lead-only**:
  the store is shared and append-mostly (contract section 3).
- Read-only git (`git grep`, `git log`) and file reads to verify claims.
- No commit, push or branch change in any role.

## Approval boundaries

- Ask before editing a checked-in instruction file (`CLAUDE.md`, `AGENTS.md`):
  it changes the behaviour of every future agent in the repo.
- Ask before creating a new store, writing outside the repository to a place the
  project does not name, deleting an entry, or superseding one.
- Ask before storing an inferred rule as a rule.
- Never store secrets or client data, even when told to "remember everything".
  Contract section 2: the value stays out of every field.

## Multi-agent use

- **Worker:** never writes the store. Return each candidate in `result.entries`
  with `action: "proposed"`, its source, verification and the duplicate search
  you ran; put the write in `needs_lead`. Writing into your own output file is fine.
- **Lead:** the single writer. Collect candidates, deduplicate them against each
  other and the store, ask the user where approval is needed, then write.
- **Unit of fan-out:** one source to harvest (a worker's final report, a sprint
  log, a merged PR, an incident thread). A single "remember this" from the user
  runs as a single agent: there is nothing to split.
- **Pipeline then barrier:** extract and verify per source as each arrives; the
  dedupe-and-write step is a barrier, because two sources often yield the same fact.
- **Verify:** a second agent, given only the candidate and repository access,
  re-runs its evidence check and grep against the store, and returns the same
  schema: confirmed entries keep `verified: true, action: "proposed"` (with
  `duplicate_of` set if they update an existing entry); refuted or exact
  duplicates become `action: "skipped"` with `skip_reason`. Only verified,
  proposed entries reach the lead's write.
- **The write agent cannot ask the user.** In a workflow it writes only entries
  that need no approval (step 3 and Approval boundaries); instruction-file edits,
  supersedes, deletes, decisions-register rows and inferred rules come back in `result.questions` and
  `needs_lead` for the main session to settle.

```js
export const meta = { name: 'remember-harvest', description: 'Harvest durable knowledge from finished streams', phases: [{ title: 'Extract' }, { title: 'Verify' }, { title: 'Write' }] }
const schema = args.schema // skills/remember/schemas/output.schema.json, parsed
const checked = await pipeline(args.sources,
  (s) => agent(`role: worker. Run /remember over ${s.path}. Store: ${args.store}. Propose entries only; do not write the store.`,
    { label: `extract ${s.id}`, phase: 'Extract', schema }),
  (r) => r && agent(`role: worker. Independently verify each entry in ${JSON.stringify(r.result.entries)} against the repo and grep ${args.store} for duplicates. Return the same schema with verified set and action "proposed" or "skipped".`,
    { label: `verify ${r.summary.slice(0, 30)}`, phase: 'Verify', schema }))
phase('Write')
const confirmed = checked.filter(Boolean).flatMap((r) => r.result.entries.filter((e) => e.verified && e.action === 'proposed'))
log(`${confirmed.length} confirmed candidates`)
const out = await agent(`role: lead (integration owner, no user available). Deduplicate these against each other and ${args.store}, then write per /remember step 5 only those needing no approval; return the rest in result.questions and needs_lead: ${JSON.stringify(confirmed)}`, { label: 'write', phase: 'Write', schema })
log(`written: ${out ? out.artifacts.length : 0}; waiting on user: ${out ? out.needs_lead.length : 'write agent failed'}`)
return out || confirmed
```

## Output

Lead: a short markdown reply (the schema JSON too, if given one) — for each entry, the action (created / updated /
superseded / routed), the one-line statement, and the path written; then
anything rejected and where it was routed, and any question waiting on the user.
Worker: one JSON object valid against [`schemas/output.schema.json`](schemas/output.schema.json).

## Failure handling

- **No approved store named:** lead proposes one location and asks; worker
  returns the entries with `status: blocked` and the question in `needs_lead`.
- **Store unreachable** (vault on another drive, memory dir missing): write
  nothing elsewhere as a substitute. Return the drafted entry, `status:
  partial`, and say where it should go once reachable.
- **Nothing durable in the input:** store nothing; say what it was routed to.
- **Unexpected input** (a secret, a whole transcript, "remember to do X
  tomorrow"): refuse the secret, extract only durable items from the
  transcript, route reminders to `/checkpoint` or the task tracker.

## Examples

- *"/remember: never deploy before 16:30."* — Greps the store, finds no match,
  writes `deploy-window-1630.md` with the quoted rule and date, adds one index
  line, replies with the path.
- *"Remember this"* with no named store and no memory directory — proposes
  `docs/knowledge/`, asks before creating it.
- *"Remember that tests are at 412 passing."* — Stores the command that prints
  the count, not the number, and says why.

## Notes

- **Never fabricate.** No source you did not see, no write you did not read back.
- **One fact, one place.** Update beats append; supersede beats contradict.
- Short beats complete: the entry is read at the start of every session.
