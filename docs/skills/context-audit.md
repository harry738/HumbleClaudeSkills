# Context Audit

[Skills guide](README.md) · [Skill file](../../skills/context-audit/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/context-audit`, or "check CLAUDE.md for stale rules" |
| **Purpose** | Find instructions that contradict each other or no longer match the repository |
| **Changes** | One report in `tasks/context-audit/`. Instruction files only for fixes you approve by id |
| **Stops when** | Two sources conflict and the project states no precedence: that finding waits for your ruling (the rest of the report still completes), or an edit or `git fetch` would need your yes |
| **Never** | Picks a winner on its own, softens a safety rule, or runs a test suite to prove a command exists |
| **Pairs with** | `/decision-log` records your ruling · `/documentation-sync` fixes wider doc drift · `/kaizen` for rules that keep going stale |
| **Multi-agent role** | Worker per instruction file, lead compares across files. Single agent below about eight sources |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>precedence, line budget, report home"] --> B["1 · Inventory sources<br/>CLAUDE.md, AGENTS.md, skills, settings, memory"]
    B --> C["2 · Extract claims<br/>paths, commands, settings, rules, dates"]
    C --> D["3 · Check against the repo<br/>git ls-files · git grep · git log"]
    D --> E["4 · Compare across sources<br/>conflict · duplicate · superseded · oversize"]
    E --> F{"Conflict with no<br/>stated precedence?"}
    F -->|Yes| X(["Mark needs_ruling<br/>ask you"])
    F -->|No| G["5 · Report<br/>file:line evidence + proposed fix"]
    X --> G
    G --> H{"Fixes approved<br/>by id?"}
    H -->|Yes| I["6 · Apply those edits only<br/>lead, explicit paths"]
    H -->|No| Z(["Done: report only"])
    classDef audit fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,C,D,E,G,I audit
    class F,H gate
    class X,Z stop
```

## What counts as a finding

| Type | Means | Typical severity |
| --- | --- | --- |
| conflict | Two live sources say different things; an agent cannot obey both | high |
| stale | A path, command, setting or dated rule no longer matches the repository | medium (high on a hard stop) |
| superseded | An entry marked superseded or corrected is still loaded or indexed | medium |
| duplicate | The same rule in several places with drifting wording | low |
| oversize | A file over the project's line budget | low |

An old rule is not stale. Stale means it no longer matches the code, or its own stated condition has passed.

## In a multi-agent run

- The lead inventories sources and hands one instruction file to each worker.
- Workers extract and check claims for their file only and return JSON valid against [the output schema](../../skills/context-audit/schemas/output.schema.json). They never ask you, edit instructions, fetch or decide conflicts; those steps come back in `needs_lead`.
- Per-file checks run as a pipeline. Cross-file comparison is a barrier: it needs every claim at once.
- A second agent re-runs the evidence for each high-severity finding before the lead reports it.
- Only the lead writes the report and, after your approval, edits instruction files.

## Install

```sh
mkdir -p ~/.claude/skills/context-audit
cp -r skills/context-audit/. ~/.claude/skills/context-audit/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/context-audit'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/context-audit/* $target
```
