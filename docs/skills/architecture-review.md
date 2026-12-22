# Architecture Review

[Skills guide](README.md) · [Skill file](../../skills/architecture-review/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/architecture-review`, or "review this design", "what are the trade-offs?" |
| **Purpose** | Judge each design decision against the project's own drivers and its alternatives, with a verdict and what would change it |
| **Changes** | Nothing in the code, ADRs or docs. The report goes under `tasks/architecture-review/` |
| **Stops when** | No subject can be found, or the drivers are only assumed and need your confirmation. A subject with no design decisions ends `ok` with a pointer to `/pr-review` |
| **Never** | Edits code, ADRs or the decision log, runs spikes without your yes, commits, pushes or comments on PRs |
| **Pairs with** | `/specify` before, `/decision-log` and `/risk-register` after, `/build-plan` for endorsed changes, `/security-architect-review` for security design |
| **Multi-agent role** | Lead pins drivers and the structure map. Workers assess one decision each; a challenger argues for the rejected alternative |

## Verdicts

| Verdict | Means |
| --- | --- |
| `endorse` | Serves the drivers better than the alternatives |
| `endorse-with-conditions` | Sound if the listed conditions hold. The ceiling when drivers are only assumed |
| `revise` | The direction is right, a named part is not |
| `reject` | An alternative serves the drivers better; it says which |
| `insufficient-evidence` | Cannot be judged from what is reachable; it names the spike or fact needed |

The verdict judges the decision, not the code. A review of something already
built also says whether the code follows each decision: `follows`, `partial`,
`violates`, `not-built` or `not-assessed`. So a sound decision that the code
ignores reads `endorse` with `violates`, plus a finding.

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>architecture docs, ADRs, quality attributes"]
    B["1 · Subject, mode, SHA<br/>proposal · change · as-built"]
    A --> S{"Subject found?"}
    S -->|No| X(["Blocked: ask for the doc, branch or paths"])
    S -->|Yes| B
    B --> C{"Any design decisions?"}
    C -->|No| Z(["Not a design: status ok, point to /pr-review"])
    C -->|Yes| D["2 · Pin the drivers<br/>source for each, never invented"]
    D --> E{"Drivers only assumed?"}
    E -->|Yes| Y(["Ask you to confirm"])
    E -->|No| F["3 · Map the structure<br/>imports, call sites, change coupling"]
    Y --> F
    F --> G["4 · Alternatives + trade-offs<br/>status quo included, reversibility"]
    G --> H["5 · Failure patterns<br/>boundary leaks, cycles, no rollback"]
    H --> I["6 · Verdict per decision<br/>does the code follow it, what would change it, hand-offs"]
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,G,H,I step
    class S,C,E gate
    class X,Y,Z stop
```

One-way doors (data model, public API, storage, vendor lock) get the full
treatment. Two-way doors get a light one.

## In a multi-agent run

- **Up to about three decisions:** one agent does it all. The structure map is
  shared and cheap to hold once.
- **Larger reviews:** the lead fixes the subject, drivers and map, then fans out
  one worker per decision (a pipeline). Any `revise`, `reject` or `blocking`
  result goes straight to a challenger that argues for the strongest rejected
  alternative and re-checks the cited evidence.
- **No second agent available:** the reviewer argues the other side itself, lists
  those verdicts as not independently challenged, and returns `partial`.
- A worker given only a subject does the whole review, not just its later steps.
- A final cross-decision pass (a barrier) catches decisions that contradict
  each other.
- Workers return JSON that validates against
  [`output.schema.json`](../../skills/architecture-review/schemas/output.schema.json).
  Confirming drivers, spikes and the report write go to `needs_lead`.
- Typical chain: `/specify` → `/architecture-review` → `/decision-log` →
  `/build-plan` → workers build → `/drift-check`.

## Install

```sh
mkdir -p ~/.claude/skills/architecture-review
cp -r skills/architecture-review/* ~/.claude/skills/architecture-review/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/architecture-review'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/architecture-review/* $target
```
