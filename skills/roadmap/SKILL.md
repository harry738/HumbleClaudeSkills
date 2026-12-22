---
name: roadmap
description: >-
  Compare what a project's roadmap says against what the code, git history and
  pull requests show was actually built. Use when the user types "/roadmap", or
  asks "is the roadmap up to date", "what's on the roadmap that isn't done",
  "which roadmap items actually shipped", "check the roadmap against the code",
  or "what did we build that isn't on the roadmap". Reports each commitment as
  delivered, partial, not started, overclaimed, underclaimed, stale, closed or
  unverifiable, with the evidence for each verdict, plus shipped work the roadmap never mentions.
  Read-only: it proposes roadmap edits and never applies them. Works in any
  project and runs as a worker, one batch of items per agent.
---

# Roadmap — commitments versus implementation

A roadmap is a claim about the code, not evidence of it. This skill takes each
commitment, looks for the implementation itself (commits, call sites, tests,
merged PRs) and reports where the two disagree. A ticked row with no code
behind it is the most important finding; an untouched row the code already
satisfies is the second.

**Announce at start:** "I'm using the roadmap skill to compare roadmap commitments with what was built."

Contract for roles, output and parallel safety: [multi-agent contract](references/multi-agent-contract.md).

## 0. Learn the conventions

- Read the clock in UTC (`date -u +%FT%TZ`; PowerShell
  `(Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')`). "Stale" is measured against it.
- Read the project's instructions (and memory, if you may; if not, say so in `unverified`) for: **where the roadmap lives** and who owns it (some projects make it
  owner-only), the **item id format** (`PROJ-123`, `#123`, a slug),
  how ids appear in **branch names and commit messages**, the **default branch**,
  and the **test command**.
- Artifacts go to the project's convention, otherwise
  `tasks/roadmap/<YYYY-MM-DD>-<slug>.md` (lead only). A worker parses
  `git show "$sha":<path>` in memory; scratch files go in a `roadmap/` folder outside the repo.

## 1. Find the roadmap and read it from the authority

- Candidates, in order: the path the instructions name; `docs/**/roadmap.*`,
  `ROADMAP.md`; GitHub milestones and project boards
  (`gh api repos/{owner}/{repo}/milestones`, `gh project item-list`).
- Read the committed version on the default branch, not the working tree
  (`<default>` below is the branch found in step 0, often `main`):
  `git fetch --all --prune`, then `sha=$(git rev-parse origin/<default>)` and
  `git show "$sha":<path>`. Record the ref name and that SHA as the snapshot the
  report is about; every later command in this run uses the SHA, not the moving
  ref, so a fetch mid-run cannot change what is being judged. A worker with no
  SHA resolves `origin/<default>` locally, never fetches, and lists "snapshot not
  confirmed by a fetch" in `unverified`.
- If two roadmaps exist (a file and a board), compare both and report the
  disagreement as a finding; do not pick one silently.
- If the user gives a scope (an id range), record it in `source.scope`, count and
  look for unlisted work only inside it, and give the number of unlisted ids
  outside it in `summary`. Set `source.unlisted_since` in step 4, once the evidence is in.

## 2. Normalise into commitments

One row per item: `id`, `title`, `claimed_status` (exactly as written),
`target` date if any, acceptance text if any, and declared dependencies.
Keep the project's status words (map only for counting). No id: use a title slug.

## 3. Gather implementation evidence, per item

Look for the thing, not for reports about it. For each item:

- **History:** `git log "$sha" --oneline -i --grep "<id>"` and the title's
  key noun; `git branch -r --list "*<id>*"`. A commit labelled with another id, or naming this id only in its body, goes in `gap`.
- **PRs, in bulk:** read PR numbers from the history once
  (`git log "$sha" --first-parent --format='%h %s'`: squash subjects end `(#N)`,
  merge commits say `Merge pull request #N`), then use
  `gh pr list --state all --limit 100 --search "<id>" --json number,state,mergedAt,title`
  only for ids that misses (it cannot cover 50 ids in one query). Merged counts;
  open or closed-unmerged does not. A PR merged after `$sha` is reported but does
  not make the item delivered at this snapshot.
- **Code:** an id grep finds commits and docs, seldom code. Run
  `git grep -n "<name>" "$sha"` for the module, setting or endpoint the row
  names. A new module with no call site is not delivered; grep for the caller. If the
  id grep finds only docs commits, the code sits in a squash without the id: run
  `git log "$sha" --diff-filter=A --format=%h -- <file the row names>` or
  `git log "$sha" --oneline -S"<setting or symbol>"`.
- **Docs, analysis and ops rows:** the committed file the row names is the
  deliverable (`git show --first-parent --name-only --format= <commit>` lists it,
  for merge commits too).
- **Claims in the roadmap:** a row's own "done in #N" note, a status word and an
  inbox proposal are claims, not evidence. A commit that does not resolve
  (`git cat-file -t <sha>`) or touches none of the files the row names is not
  evidence. Set `evidence_strength` on each item: `change_checked` (you opened the diff
  hunk or current code that meets the acceptance text; cite it as a
  `diff:<sha>:<path>` entry in `evidence_refs`, no entry, no label),
  `files_checked` (the commit resolves, touches the files the row names, and a
  caller or test was grepped), `commit_only` (only a subject or PR number matched)
  or `row_only` (nothing found beyond the row). `delivered` and `underclaimed`
  need `change_checked` or `files_checked`. `counts.by_strength` must add up to
  `total`, and `summary` gives the delivered split, e.g. "39 delivered (6
  change_checked, 33 files_checked)".
- **Tests:** a test that names the behaviour. Read what it asserts; a passing
  test whose mock does the work is not evidence. Run the targeted test only if
  it is cheap and the verdict hinges on it.
- **Switches:** if the item ships behind a flag, delivered-but-off is a
  distinct fact; say which, and where the live value is read from. Put the value
  in `behind_switch.live_value`, or `unread` if you could not read it. If the item
  closes only on a live reading, put that in `closing_condition`.

## 4. Classify

| Verdict | Meaning |
| --- | --- |
| `delivered` | Merged on the default branch, `change_checked` or `files_checked`, meets the acceptance text; code rows also have a caller and a test |
| `partial` | Some acceptance met, or merged but unwired, behind a switch the item says should be on, or built but open on an outside step (`closing_condition`) |
| `not_started` | A row that expects code, claimed planned, and no commit, branch, PR or code found |
| `overclaimed` | Roadmap says done, in progress or removed; the evidence does not support it (a rejected row whose code is still live: name the residue in `gap`) |
| `underclaimed` | Roadmap says planned, accepted, in progress or similar; the code already satisfies it |
| `stale` | Not delivered, and the target date passed or "in progress" with no commit naming the id or touching its files for more than 30 days |
| `closed` | Roadmap says rejected, superseded or dropped, and the code agrees (nothing is left to do) |
| `unverifiable` | Too vague to test, a decision, watch or reference row with no deliverable (say which in `gap`), an item whose only support is a matched subject or PR number (`commit_only`), or the source was unreachable |

When `underclaimed` and `stale` both apply, report `underclaimed` and put the age
in `gap`.

Then, once all items are classified, find **unlisted work** by set difference,
not by the roadmap's edit date: every merged PR or commit whose id (project id
format) is absent from the roadmap file, plus id-less merged PRs merged on or after
`source.unlisted_since`. That date is the earliest commit date among the commit
entries of the in-scope items' `evidence_refs` (all items, with no scope; no
commit at all: `roadmap_last_changed`); an id-less PR
has no place in an id range, so older ones are not listed. Drop commits already in
an item's `evidence_refs`, docs-only commits (`gh pr view <N> --json files` lists
no code or test path) and dependency bumps. Itemise the rest, newest 30; for
more, set `unlisted_not_itemised`: `count` of the filtered set, `command` that
lists the candidates, and `filters` naming each filter applied after it. For each
id run `git log "$sha" --oneline --grep "<id>"`: `ref` is the commit that holds
the code, never a PR closed unmerged; say "inbox only" only if no commit under
that id touches code. List with
`git log "$sha" --first-parent --format='%h %cI %s'` or
`gh pr list --state merged --limit 200 --search "merged:>=<date>" --json number,title,mergedAt`.
Record the roadmap's last change (`git log -1 --format=%cI "$sha" -- <path>`) as
`roadmap_last_changed`. Report them; do not invent ids for them.

## 5. Propose edits, do not apply them

For each mismatch write the smallest correction: a status change, a new row
for unlisted work, a date question for a stale item. Return these as proposals,
addressed to the project's inbox or owner if it has one. First grep the inbox at
the snapshot (`git grep -n "<id>" "$sha" -- <inbox dir>`); if a proposal is already
pending, cite it in `already_proposed_in` and state any disagreement. Applying any of them is
a separate, approved action.

## 6. Report

Lead: render **Output**, worst first (`overclaimed`, `stale`, `underclaimed`,
`partial`; then the rest); offer to save it. Worker: return only the JSON object.

## Side effects

- Reads: roadmap, git history, `gh` PR/milestone queries, tests. The lead runs
  `git fetch` once in step 1; workers never do (concurrent fetches race on ref
  locks and move `origin/<default>` under the others).
- Writes (lead only): the report file under `tasks/roadmap/` when the user
  agrees. Workers write only the output path they were given, if any.
- Never writes the roadmap, issues, milestones or boards.

## Approval boundaries

- Editing the roadmap, issues, milestones, cards or PRs needs explicit approval.
## Multi-agent use

- **Worker:** receives a batch of items, the snapshot SHA and the roadmap path.
  Does steps 3 and 4 for that batch against that SHA only (no fetch), returns the
  schema, and puts proposed edits in `result.proposed_edits` and any wanted
  roadmap write in `needs_lead`. Given a batch, it skips unlisted-work detection
  (it needs every item). Given the whole roadmap, it does every step, including
  unlisted work and counts.
- **Lead:** steps 0-2, splits items, merges results by id, runs unlisted-work
  detection over the merged set, ranks, reports. A workflow's final merge agent
  is the integration owner for this step only: it merges and returns the schema,
  writes no files; saving the report and any roadmap edit stay in `needs_lead`.
- **Unit of fan-out:** a batch of 10-20 items; under ~20 items, one agent.
- **Pipeline, then one barrier:** classify → verify per batch; the barrier is
  unlisted-work detection and ranking.
- **Verify step:** a second agent re-derives every `delivered`, `overclaimed`
  and `underclaimed` verdict from its cited evidence alone and sets
  `verified: true` on those it reproduces; a verdict it cannot reproduce
  becomes `unverifiable`. A single agent cannot do it: it leaves `verified` unset, lists
  "no independent verify" in `unverified` and sets `status: partial`.

```js
export const meta = { name: 'roadmap-check', description: 'Roadmap vs implementation', phases: [{ title: 'Classify' }, { title: 'Verify' }, { title: 'Merge' }] }
const { sha, path, batches, schema } = args // sha: lead fetched once and resolved origin/<default>
phase('Classify')
const checked = await pipeline(batches,
  (batch) => agent(`role: worker. Use the roadmap skill, steps 3-4 only, at commit ${sha} (${path}); do not fetch. Items: ${JSON.stringify(batch)}`,
    { label: `classify ${batch[0]?.id ?? 'batch'}`, phase: 'Classify', schema }),
  (out) => out && agent(`role: worker. Verify step of the roadmap skill: re-derive each delivered/overclaimed/underclaimed verdict at ${sha} from its cited evidence only; set verified true where reproduced, downgrade the rest to unverifiable. Return the same schema. Input: ${JSON.stringify(out)}`,
    { label: 'verify', phase: 'Verify', schema }))
phase('Merge')
const done = checked.filter(Boolean)
const items = done.flatMap((r) => r.result.items)
const edits = done.flatMap((r) => r.result.proposed_edits)
log(`${items.length} items classified in ${done.length}/${batches.length} batches`)
return agent(`role: worker, integration owner for the merge step of the roadmap skill (read-only; write nothing). At ${sha}: find unlisted work (merged PRs or commits whose id is absent from ${path}, plus id-less merged PRs), recount, rank, keep these proposed edits and add any for unlisted work. Items: ${JSON.stringify(items)} Edits: ${JSON.stringify(edits)}`,
  { label: 'merge', phase: 'Merge', schema })
```

## Output

Lead markdown:

```markdown
## Roadmap check — <project> @ <short sha>, <date>
Source: <path or board> · <n> items · delivered <a> · partial <b> · not started <c>
· overclaimed <d> · underclaimed <e> · stale <f> · closed <h> · unverifiable <g>
### Mismatches (worst first)
- <id> <title> — roadmap: <claimed> · found: <verdict> — <one-line evidence> → <proposed edit>
### Unlisted work
- <PR/commit> <title> — no matching item
### Not checked
- <item or source> — <why>
```

Worker role: one JSON object valid against
[schemas/output.schema.json](schemas/output.schema.json).

## Failure handling

- **No roadmap found:** stop with `status: blocked`, list the paths and
  commands tried, and ask where it lives. Do not reconstruct one from issues.
- **`gh` missing, unauthenticated, not used, or no remote:** continue on local git
  only, set `status: partial`, and list "PR evidence" in `unverified`.
- **Unparseable roadmap** (free prose, broken YAML, no parser installed): extract
  what has an id or a clear heading (`grep`/`awk` will do; with Python on Windows set `PYTHONIOENCODING=utf-8`), mark the rest
  `unverifiable`, quote the line that failed.
- **Unexpected input** (a spec, a backlog of 500 tickets, a changelog): say what
  it looks like; suggest `/drift-check` for a spec or `/prioritise` for a
  backlog, and only proceed if the user confirms it is the roadmap.

## Notes

- No verdict without a cited command or `file:line` actually run or read;
  "probably shipped" is `unverifiable`. Ask before a slow or stateful suite.
- Hand-offs: `/prioritise` ranks what is left, `/blockers` takes stale items,
  `/drift-check` goes deeper on one spec.
