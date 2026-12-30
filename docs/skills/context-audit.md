# Context Audit

[Skills guide](README.md) · [Skill file](../../skills/context-audit/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/context-audit`, or "check CLAUDE.md for stale rules" |
| **Purpose** | Find instructions that contradict each other or no longer match the repository |
| **Changes** | One report in `tasks/context-audit/`. Instruction files only for fixes you approve by id |
| **Stops when** | Two sources conflict and the project states no precedence, or a fix would loosen a safety rule to match the code: that finding waits for your ruling (the rest of the report still completes). An edit or `git fetch` also needs your yes |
| **Never** | Picks a winner on its own, softens a safety rule, or runs a test suite to prove a command exists |
| **Pairs with** | `/decision-log` records your ruling · `/documentation-sync` fixes wider doc drift · `/kaizen` for rules that keep going stale |
| **Multi-agent role** | Worker per instruction file, lead compares across files. Single agent below about eight sources |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>precedence, size budget, report home"] --> B["1 · Inventory sources<br/>CLAUDE.md, AGENTS.md, agents, skills, settings, memory"]
    B --> C["2 · Extract claims<br/>paths, commands, settings, rules, coverage, dates"]
    C --> D["3 · Check against the repo<br/>git ls-files · git grep · git log"]
    D --> E["4 · Compare across sources<br/>conflict · duplicate · superseded · gap · oversize"]
    E --> F{"Conflict with no precedence,<br/>or fix loosens a safety rule?"}
    F -->|Yes| X(["Mark needs_ruling<br/>ask you"])
    F -->|No| G["5 · Report<br/>file:line evidence + checked fix"]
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
| conflict | Two live sources say different things; an agent cannot obey both | high if obeying one loosens a safety rule or breaks an everyday command, otherwise medium |
| stale | A path, command, setting or dated rule no longer matches the repository | medium (high on the same test, or when the code does not enforce a stated safety limit) |
| superseded | An entry marked superseded or corrected is still loaded or indexed | medium |
| gap | A list that claims to be complete but is not, or a CI check no instruction mentions | medium |
| duplicate | The same rule in several places with drifting wording | low |
| oversize | A file over the project's size budget (lines, bytes or tokens) | low |

An old rule is not stale. Stale means it no longer matches the code, or its own stated condition has passed. For a setting or limit, the audit compares the stated value with the code and looks for overrides, and it checks its own proposed wording the same way.

The sources table says how far each file was checked: `all`, `some`, `search_only` or `not_read`. Anything but `all` is also listed under Unverified and makes the run `partial`, so a file nobody finished does not look clean.

Lines about live systems, money, credentials, limits, permissions and destructive commands are found with a fixed search and checked first in every file. Each source reports how many such lines it has, how many were checked, and the line numbers of any that were not.

## In a multi-agent run

- A single worker given the whole audit runs every analysis step itself.
- In a fan-out, the lead inventories sources and hands one instruction file to each worker.
- Workers extract and check claims for their file only and return JSON valid against [the output schema](../../skills/context-audit/schemas/output.schema.json). They never ask you, edit instructions, fetch or decide conflicts; those steps come back in `needs_lead`.
- Per-file checks run as a pipeline. Cross-file comparison is a barrier: it needs every claim at once.
- A second agent re-runs the evidence and checks the proposed wording for each high-severity or gap finding before the lead reports it. If one goes without that check, the status is `partial`.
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
