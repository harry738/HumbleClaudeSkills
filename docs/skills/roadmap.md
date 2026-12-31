# Roadmap

[Skills guide](README.md) · [Skill file](../../skills/roadmap/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/roadmap`, or "is the roadmap up to date?" |
| **Purpose** | Check every roadmap commitment against the merged code, PRs and tests, and find shipped work the roadmap never lists |
| **Changes** | Nothing by default. Saves a report under `tasks/roadmap/` only if you agree |
| **Stops when** | No roadmap can be found, or the input is not a roadmap. It asks where to look |
| **Never** | Edits the roadmap, issues, milestones or boards. Edits come back as proposals |
| **Pairs with** | [Prioritise](prioritise.md) ranks what is left · [Drift Check](drift-check.md) goes deeper on one item · [Weekly Review](weekly-review.md) may use the period's marked rows as its baseline |
| **Multi-agent role** | Lead splits items into batches; read-only workers classify; a second worker verifies each verdict |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>roadmap path, id format, owner rule"] --> B["1 · Read roadmap at origin/main<br/>record ref + SHA"]
    B --> C{"Roadmap found?"}
    C -->|No| X(["Blocked: list paths tried, ask"])
    C -->|Yes| D["2 · Normalise<br/>one row per commitment"]
    D --> E["3 · Evidence per item<br/>git log · gh pr list · git grep · tests"]
    E --> F["4 · Classify<br/>delivered · partial · not started<br/>overclaimed · underclaimed · stale · closed · unverifiable"]
    F --> G["Unlisted work<br/>merged, but its id is not in the roadmap"]
    G --> H["5 · Propose edits<br/>never applied"]
    H --> I["6 · Report, worst mismatch first"]
    classDef plan fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,F,G,H,I plan
    class C gate
    class X stop
```

## Verdicts

| Verdict | Means |
| --- | --- |
| Delivered | Merged, wired to a caller and tested, with the change opened (`change_checked`) or its files and caller grepped (`files_checked`); the summary gives the split (docs rows: the named file is committed) |
| Partial | Some acceptance met, unwired, switched off, or built and waiting on an outside step |
| Not started | A row that expects code, claimed planned, and no commit, branch, PR or code |
| Overclaimed | Roadmap says done, in progress or removed; the code does not back it |
| Underclaimed | Roadmap says planned or in progress; the code already does it. Wins over stale |
| Stale | Not delivered, and past its target date or "in progress" with no commit for over 30 days |
| Closed | Rejected, superseded or dropped, and the code agrees |
| Unverifiable | Too vague to test, a decision, watch or reference row with no deliverable, an item backed only by a matched commit subject or PR number, or a source was unreachable |

## In a multi-agent run

- The lead fetches once, reads the roadmap at a fixed SHA and hands each worker 10-20
  items plus that SHA, so every worker judges the same snapshot.
- Each batch moves through classify then verify as soon as it is ready. The
  verifier re-derives `delivered`, `overclaimed` and `underclaimed` from the
  cited evidence alone and downgrades anything it cannot reproduce.
- Only the lead looks for unlisted work (merged work whose id is absent from the
  roadmap), because it needs every item, and only the lead can write the report
  or, with your approval, change the roadmap. A single worker given the whole
  roadmap does it too.
- Workers are read-only, so they share the checkout; no worktrees needed. Only
  the lead runs `git fetch`, once, before handing out the SHA.
- Unlisted work leaves out commits already cited as row evidence, docs-only commits and
  dependency bumps; it itemises the newest 30 and gives a count, command and filters for the rest. Id-less merged PRs count only from the earliest commit date of the items in scope (`unlisted_since`).
  Before proposing an edit it checks the project's inbox for one already pending.
- A single agent cannot run the independent verify step, so it reports `partial`.
- Under about 20 items it runs as a single agent.

## Install

```sh
mkdir -p ~/.claude/skills/roadmap
cp -r skills/roadmap/. ~/.claude/skills/roadmap/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/roadmap'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/roadmap/* $target
```
