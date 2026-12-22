# Integration Review

[Skills guide](README.md) · [Skill file](../../skills/integration-review/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/integration-review`, or "will these branches conflict?" |
| **Purpose** | Find where concurrent streams break each other before they merge, and propose a merge order |
| **Changes** | Nothing in any stream. With your approval, one scratch worktree for a combined test run, removed afterwards. The report goes under `tasks/integration-review/` |
| **Stops when** | No stream or an unreadable base, or the scratch worktree needs your yes. One stream still gets its footprint and merge verdict |
| **Never** | Merges, rebases, pushes, comments on PRs or edits a stream's files |
| **Pairs with** | `/parallel-plan` before, `/agent-review` beside it, `/verify` after, `/delegate` for the fixes |
| **Multi-agent role** | Lead runs it whole. Workers footprint one stream each, and a verifier re-runs every blocking finding |

## What it catches

| Kind | Example | Severity |
| --- | --- | --- |
| Textual | `git merge-tree` reports conflicted paths | blocking |
| Semantic | One stream removes `getPlan()`, another's new code calls it | blocking |
| Hotspot | Two new migrations both numbered `0042`; same settings key registered twice | blocking or review |
| Overlap | Same file, clean merge, needs a look | review |
| Duplicate | Same work item built twice | info |
| Combined-red | Each stream passes alone, the merged tree fails tests | blocking |
| Base mismatch | Streams branched from different bases | info |

A stream cut from another stream's branch lists that branch's files separately
(`inherited_files`) and merges after it.

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>base branch, test command, hotspots"] --> B["1 · Stream set + base<br/>fetch, record head SHAs"]
    B --> C{"Any stream?"}
    C -->|No| X(["Blocked: say what is missing"])
    C -->|Yes| D["2 · Footprint each stream<br/>files, removed identifiers, hotspots"]
    D --> E["3 · Compare every pair<br/>merge-tree, semantic grep, hotspots"]
    E --> F{"Blocking textual conflict?"}
    F -->|Yes| H["5 · Merge order + report"]
    F -->|No| G{"Scratch worktree approved?"}
    G -->|No| H
    G -->|Yes| I["4 · Integration run<br/>merge in order, run tests, remove worktree"]
    I --> H
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,I,H step
    class C,F,G gate
    class X stop
```

Every finding carries a `reproduce` command and the SHAs it was seen at. When a
head moves, the finding is stale.

## In a multi-agent run

- **Small sets (up to about four streams):** one agent does it all. The pairwise
  git checks are fast and need one consistent view of the refs.
- **Larger sets:** fan out one worker per stream for the footprint (a pipeline),
  then one comparison over all footprints (a barrier), then a verifier per
  blocking finding.
- Workers return JSON that validates against
  [`output.schema.json`](../../skills/integration-review/schemas/output.schema.json).
  The integration run, the report write and any approval go to `needs_lead`.
- Typical chain: `/parallel-plan` → workers build → `/agent-review` →
  `/integration-review` → `/verify` → `/quality-gate`.

## Install

```sh
mkdir -p ~/.claude/skills/integration-review
cp -r skills/integration-review/* ~/.claude/skills/integration-review/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/integration-review'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/integration-review/* $target
```
