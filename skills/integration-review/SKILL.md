---
name: integration-review
description: >-
  Detect conflicts between concurrent workstreams (branches, worktrees, open
  PRs) before they are merged: textual merge conflicts, semantic breaks (one
  stream removes or renames what another newly uses), collisions in shared
  hotspots (migrations, lockfiles, settings registries, CI config), duplicated
  work, and a combined tree that fails tests although each stream passes alone.
  Recommends a merge order. Use when the user types /integration-review, or
  says "will these branches conflict", "check the parallel work fits together",
  "integration check", "what order should we merge these", or after several
  agents have finished building in parallel. Read-only by default. Works in any
  project and supports worker role in multi-agent runs.
---

# Integration review — do the concurrent streams fit together?

Each stream can be green on its own and the set still breaks on merge. This
skill compares every pair of streams against their common base, proves each
conflict with a command anyone can re-run, and proposes the merge order that
needs the fewest rebases. It does not merge, rebase or fix anything: it reports.
It follows the [multi-agent contract](references/multi-agent-contract.md).

**Announce at start:** "I'm using the integration-review skill to check <N> streams against <base>."

## 0. Learn the conventions

- Read the clock (`date`, or `Get-Date` in PowerShell). The report is filed under it.
- Read `CLAUDE.md` / `AGENTS.md` / `README` for: the **base branch**, the
  **test, typecheck and lint commands**, **merge rules** (who merges, queue,
  required checks), and project **hotspots** (migrations folder, settings or
  feature-flag registry, generated files, version files). Project rules win.
- Artifacts go to `tasks/integration-review/<YYYY-MM-DD>-<slug>.md` unless the
  project keeps them elsewhere. A worker writes only the path it was given.

## 1. Fix the stream set and the base

- Take streams from, in order: the user's or lead's list; a `/parallel-plan`
  file under `tasks/`; `git worktree list --porcelain`; open PRs
  (`gh pr list --state open --json number,headRefName,baseRefName,headRefOid,files`).
  A stream is a branch, worktree or PR, never a step or item inside a plan: count
  streams from refs you resolved, not from the plan's wording.
- A list the user or lead gave is the whole scope. Name another open PR in
  `unverified` only if its `files` overlap the scope's paths; otherwise ignore it.
- Lead role: `git fetch --all --prune` first, so refs are current (read its exit
  code directly, not through a pipe). Worker role:
  do not fetch (parallel fetches contend for ref locks); use the refs or SHAs the
  lead gave, and if they look stale put a fetch in `needs_lead`. Record each
  stream's head SHA (`git rev-parse <ref>`) and the base SHA. The review is valid
  only for those SHAs; say so in the output.
- A PR from a fork has no local branch: compare by its `headRefOid`, made
  reachable with `git fetch origin pull/<n>/head` (lands in `FETCH_HEAD`, creates
  no branch; lead role).
- A stream with uncommitted tracked changes in its worktree
  (`git -C <path> status --short`; untracked reports under `tasks/` do not count)
  cannot be compared honestly. Give it `state: "dirty"`, list it in
  `unverified`, and do not guess its content.
- A stream cut from another stream's branch (`git merge-base --is-ancestor <other> <S>`
  exits 0) inherits that branch's commits, and `B...S` lists them as its own. Set
  `inherited_from` to that ref, put the files of `git diff --name-only B...<other>`
  in `inherited_files` (they stay in `files_changed`; `<other>...S` is the
  stream's own work), and order the ancestor first.
- Streams on different bases: compare each against its own base and flag the
  mismatch as a finding of kind `base-mismatch`.

## 2. Footprint each stream

For each stream S against base B (three-dot = since the merge base):

- Files: `git diff --name-status B...S`.
- Removed or renamed definitions: `git diff -U0 B...S` and read the `-` lines
  that define exported functions, classes, types, routes, settings keys, env
  vars, DB columns, CLI flags. Note each identifier.
- New uses: the identifiers that `+` lines introduce or call.
- Hotspots touched: migrations (note the sequence number or timestamp of each new
  one), lockfiles and manifests, schema files, settings/flag registries, CI
  workflows, generated code, version or changelog files.
- Alone-result, if cheap and known: the stream's own CI status
  (`gh pr checks <n>`) or its worker's reported test run. Never re-label a
  claimed result as observed.

## 3. Compare every pair

For each pair (S1, S2), N streams = N(N-1)/2 pairs:

1. **Textual.** `git merge-tree --write-tree --name-only S1 S2`. Exit 0 = clean;
   exit 1 = conflicts, conflicted paths are listed after the tree id. Read the
   exit code directly (`echo $?` / `$LASTEXITCODE`), not through a pipe. Needs
   git 2.38+; on older git use the scratch tree in step 4 with
   `git merge --no-commit --no-ff` then `git merge --abort`.
2. **Semantic.** For each identifier S1 removes or renames, look for it in the
   lines S2 adds (added lines only, not context or removed lines):
   `git diff -U0 B...S2 | grep -n -E '^\+.*\b<identifier>\b'` (PowerShell:
   `git diff -U0 B...S2 | Select-String -Pattern '^\+.*\b<identifier>\b'`). A
   hit is a break that merges cleanly and fails later. Here grep's output is the
   evidence; its exit code only says hit (0) or no hit (1). Repeat with roles
   swapped.
3. **Hotspot.** Both add a migration with the same number or out of order; both
   change a lockfile; both register the same settings key, route or flag; both
   edit CI config. Each is a finding even when textual merge is clean.
4. **Overlap.** Both touch the same file but merge cleanly: kind `overlap`,
   severity `review`. Name the hunks so a reviewer can look in a minute.
5. **Duplicate.** Same new file names, same issue or work-item id in commit
   subjects (`git log --oneline B..S`), or the same function added twice.

Severity: `blocking` (textual, semantic, migration collision, combined-red),
`review` (overlap, lockfile, shared config), `info` (duplicate, base mismatch).

## 4. Integration run (combined tests)

Only when no `blocking` textual conflict stops it, and only with an approved
scratch worktree:

- Lead role: ask once, or use `/worktree-manager`. Then
  `git worktree add --detach <scratch-path> <base>`, then in it merge each
  stream in the proposed order: `git -C <scratch-path> merge --no-ff --no-edit <ref>`.
  HEAD is detached, so the merge commits belong to no branch and no shared ref
  moves. Stop at the first merge that conflicts, record it as a `textual`
  finding (a conflict against the earlier merges in the order), and run
  `git -C <scratch-path> merge --abort`.
- Install dependencies the project's way, then run its test (and typecheck)
  command. Record command, exit code (read directly, not through a pipe) and the
  first failing tests.
- Remove only the worktree you created: `git worktree remove <scratch-path>`.
  It refuses if the tree has modified or untracked files (install output, build
  artifacts); since you created it and nothing in it is anyone's work, use
  `git worktree remove --force <scratch-path>` for that one path only.
- Worker role: do this only if the lead assigned a scratch path; otherwise put
  it in `needs_lead` and report `integration_run.result: "not_run"`.

## 5. Merge order and report

- Order: streams with no blocking findings first, smallest footprint first; a
  stream that removes something another uses goes *after* the user of it is
  adapted, or the pair is stacked. State the reason for each position.
- For each finding give a `reproduce` command and a one-line recommendation
  (rebase S2 on S1, renumber migration, stack, merge as-is and review hunk X).
- Hand-offs: fixes via `/delegate`; each stream's output `/agent-review`; the
  merged result `/verify`; a red CI job `/ci-triage`.

## Side effects

- `git fetch --all --prune` updates remote-tracking refs (no local branch moves).
  Lead role only.
- `git merge-tree --write-tree` writes unreferenced objects (collected by `git gc`).
- Step 4 creates and removes one scratch worktree and runs the project's
  install and test commands (may download packages). Lead-only unless assigned.
- `gh` calls only read PR data. Lead role writes the report under `tasks/integration-review/`.

## Approval boundaries

- Creating the scratch worktree and running installs/tests needs the user's yes
  (or an approved `/worktree-manager` run). A lead with nobody to ask goes ahead
  (local, reversible), says so, and still removes it.
- Never merge, rebase, push, stage, comment on a PR, or edit any stream's
  files, in any role. A proposed fix is a recommendation, not an action.

## Multi-agent use

- **Worker:** given streams and a base, do steps 1-3 (and 4 only with an
  assigned scratch path), return one JSON object valid against
  `schemas/output.schema.json`, no prose. Put the integration run, report write
  and any approval in `needs_lead`.
- **Lead:** owns the stream list, the scratch worktree, the integration run and
  the report. Runs as a single agent for up to about four streams (six pairs);
  pairwise git checks are fast and need one consistent view of the refs.
- **Unit of fan-out:** one stream's footprint (step 2), for larger sets; a
  pipeline. **Barrier:** pairwise comparison (step 3) and ordering need all footprints.
- **Verify:** a second agent re-runs every `blocking` finding's `reproduce`
  command at the recorded SHAs and confirms or rejects it before the lead acts.

```js
export const meta = { name: 'integration-review', description: 'Detect conflicts between concurrent workstreams', phases: [{ title: 'Footprint' }, { title: 'Compare' }, { title: 'Verify' }] }
const { base, streams, schema } = args
phase('Footprint')
const prints = (await pipeline(streams, s => agent(
  `role: worker. /integration-review step 2 only, stream ${s.id} (${s.ref}) vs ${base}. Read-only, no fetch.`,
  { label: `footprint-${s.id}`, phase: 'Footprint', schema }))).filter(Boolean)
phase('Compare')
const review = await agent(
  `role: worker. /integration-review step 3 and 5 for base ${base} using these footprints: ${JSON.stringify(prints)}. Run every pairwise merge-tree yourself.`,
  { label: 'compare', phase: 'Compare', schema })
phase('Verify')
const blocking = review ? review.result.conflicts.filter(c => c.severity === 'blocking') : []
const verdict = { type: 'object', required: ['id', 'reproduced', 'observed'], properties: {
  id: { type: 'string' }, reproduced: { type: 'boolean' }, observed: { type: 'string' } } }
const checks = (await pipeline(blocking, c => agent(
  `role: worker. Read-only. Re-run at the recorded SHAs and say whether finding ${c.id} reproduces: ${c.reproduce}`,
  { label: `verify-${c.id}`, phase: 'Verify', schema: verdict }))).filter(Boolean)
log(`${blocking.length} blocking, ${checks.filter(v => v.reproduced).length} reproduced; integration run left to the lead`)
return { blocking, checks }
```

## Output

Lead role, markdown: **Base and SHAs** · **Streams** (id, ref, head, files, alone
result) · **Findings** table (id, kind, severity, streams, files, reproduce,
recommendation) · **Clean pairs** · **Merge order** with reasons · **Integration
run** (command, exit code, or why not run) · **Unverified** · **Needs you**.
Worker role: the JSON in [schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **One stream:** do steps 1, 2 and 5 (footprint, hotspots, whether it can merge
  as is); there are no pairs, so say "no pairs to compare" in `unverified` and
  return `status: ok`. **No stream, or an unreadable base:** `status: blocked`,
  naming the missing input.
- **Ref missing or unfetchable, `gh` absent or unauthenticated:** review the
  reachable streams, list the rest in `unverified`, `status: partial`.
- **Dirty worktree or force-pushed stream mid-review:** re-read the SHA; if it
  moved, re-run that stream's pairs or give the stream `state: "stale"`.
- **Integration run fails for an environment reason** (install, DB, network):
  report `result: "error"` with the cause, not as a code conflict.

## Examples

- *Normal:* "/integration-review feat/auth feat/billing feat/settings" → 3 pairs;
  billing removes `getPlan()` that settings newly calls (semantic, blocking);
  auth and billing both add migration `0042` (hotspot, blocking). Order: auth,
  billing (renumber to 0043), settings after it adapts.
- *Missing context:* no list given → read `git worktree list` and open PRs, show
  the set found, ask to confirm it.
- *Unexpected input:* a stream is a tag or a commit on the base already
  (`git merge-base --is-ancestor <ref> <base>` exits 0) → report it with
  `state: "merged"`, drop it from the pairs and the merge order.

## Notes

- **Never fabricate.** Every finding carries a command that reproduces it. A
  clean `merge-tree` is not a green build; say which was observed.
- Say "clean" only for what you checked: name the command and any untracked files.
- Reviews expire when any head moves. Quote the SHAs beside every verdict.
