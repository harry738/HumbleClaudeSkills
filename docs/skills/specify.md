# Specify

[Skills guide](README.md) · [Skill file](../../skills/specify/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/specify`, or "write a spec", "turn this into acceptance criteria", "make this testable" |
| **Purpose** | Turn a request, issue or PRD into numbered requirements, each with Given/When/Then criteria and the check that proves it |
| **Changes** | One spec file under `tasks/specify/` (or the project's spec location). No git refs, no posts |
| **Stops when** | There is no requirement text, the input is a solution with no stated need, or a requirement would cross a hard stop |
| **Never** | Invents numbers or test commands, resolves conflicts silently, or answers open questions for the user |
| **Pairs with** | `/build-plan` and `/delegate` after it; `/verify`, `/quality-gate` and `/drift-check` use its criteria later |
| **Multi-agent role** | Lead owns the spec and the questions; workers specify one section each and return JSON |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>spec format, test command, hard stops"] --> B["1 · Gather sources verbatim<br/>S1, S2 … with quotes"]
    B --> C{"Any requirement text?"}
    C -->|No| X(["blocked: ask for the source"])
    C -->|Yes| D["2 · Read current behaviour<br/>git grep · existing tests"]
    D --> E["3 · Bound the scope<br/>in · out"]
    E --> F{"One outcome?"}
    F -->|No| P(["Split, or suggest /parallel-plan"])
    F -->|Yes| G["4 · Numbered requirements<br/>must / should / may, unhappy paths"]
    G --> H["5 · Acceptance criteria<br/>Given · When · Then · check · expected"]
    H --> I{"Every requirement checkable?"}
    I -->|No| Q["Move to open questions"]
    I -->|Yes| J["6 · Conflicts · assumptions · questions"]
    Q --> J
    J --> K["7 · Write spec + cold-read"]
    K --> S["Summary: counts · conflicts · questions · next"]
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,G,H,J,K,Q,S work
    class C,F,I gate
    class X,P stop
```

## What a requirement looks like

| Field | Example |
| --- | --- |
| Requirement | R1 · must · reject the 6th login attempt within 60 s per IP |
| Source | S1 issue 214: "block an IP after five failed logins in a minute" |
| Criterion | R1.1 Given 5 failed attempts, When a 6th arrives, Then HTTP 429 |
| Check | `pnpm test src/auth/login.ratelimit.test.ts` → exit 0 |

## In a multi-agent run

- A single feature runs as one agent. Large sources (three or more independent sections) fan out one section per worker, each with its own id prefix.
- Each section runs specify, then verify, as a pipeline. The verifier checks every requirement traces to a quote and every criterion has a check and expected result.
- One barrier at the end: a reconcile pass looks for conflicts and duplicates across sections. The lead merges the parts and asks the user the open questions.
- Workers return JSON valid against [the output schema](../../skills/specify/schemas/output.schema.json), write no files unless given a path, and never edit a shared spec.
- With nobody to ask, the spec is written on the recommended answers, labelled as assumptions, with the questions listed for the lead. Status is `partial` while questions are unanswered. The cold-read also checks requirements against each other and against those recommendations, and the JSON is built from the saved file so the two match.

## Install

```sh
mkdir -p ~/.claude/skills/specify
cp -r skills/specify/. ~/.claude/skills/specify/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/specify'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/specify/* $target
```
