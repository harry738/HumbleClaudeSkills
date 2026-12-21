# Build Plan

[Skills guide](README.md) · [Skill file](../../skills/build-plan/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/build-plan`, or "how should we implement this?" |
| **Purpose** | Turn one specified item into small, ordered steps, each with its files, test, verify command and the acceptance criteria it proves |
| **Changes** | One plan file, `tasks/build-plan/<date>-<item-id>.md` (lead only). Commits it, on a new local branch, only if asked |
| **Stops when** | The item has no testable acceptance criteria, or a step would cross a hard stop |
| **Never** | Edits code, pushes, or invents acceptance criteria |
| **Pairs with** | `/specify` before it; `/parallel-plan` for many items; `/verify` checks the same criteria after the build |
| **Multi-agent role** | Lead or worker. One read-only worker per item, piped straight to an independent challenger |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>test command, hard stops, plan home"] --> B["1 · Pin the input<br/>goal, AC1..n, out of scope, base SHA"]
    B --> C{"Testable criteria?"}
    C -->|No| D(["Hand to /specify"])
    C -->|Yes| E["2 · Survey the code<br/>git grep, covering tests, history, baseline"]
    E --> F["3 · Write steps<br/>files, test first, verify, covers"]
    F -.->|hard stop| P(["Needs approval"])
    F --> G{"4 · Every AC checked?<br/>commands and paths real?"}
    G -->|No| F
    G -->|Yes| H["5 · Plan file + summary"]
    H --> I["Build, then /verify"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    class A,B,E,F,H work
    class C,G gate
    class D,P stop
    class I handover
```

## What every step carries

| Field | Example |
| --- | --- |
| Change | Compute VAT in the invoice total |
| Files | modify `src/billing/invoice.ts`, create `src/billing/invoice.test.ts` |
| Test first | `adds VAT at the configured rate` |
| Verify | One entry per criterion: kind, command (never chained), expected, and a proof line (the test's own name in the output, not a count) because some runners exit 0 when no test matches. E.g. `pnpm vitest run src/billing/invoice.test.ts --reporter=verbose` expects exit code 0 and the line `adds VAT at the configured rate` |
| Covers | AC1 |

## In a multi-agent run

- One read-only worker per item runs steps 1 to 4 and returns JSON matching `schemas/output.schema.json`. No worktrees are needed.
- Workers use the base SHA the lead hands them and do not fetch or run the test baseline; the lead fetches and runs the baseline once.
- Each plan goes straight to a challenger (pipeline, no barrier): it looks for a criterion with no real check, a proof line that would print without the test, a missing path, or a command the project cannot run.
- Any defect sends the plan back to step 3.
- Overlap between items is not checked here. Use `/parallel-plan` for that.
- Only the lead writes plan files and decides to start the build. With nobody to ask, open spec questions go in `questions`, the plan uses the spec's recommended answers, and status is `partial`.
- A single worker given the whole job also runs the baseline.

## Tips

- Put your single-file test command in `CLAUDE.md`. Verify commands are only as precise as that.
- Number your acceptance criteria in the spec. The plan's traceability table uses the same ids, and so does `/verify`.
- A plan is valid for one base SHA. Re-plan if the base moves before the build starts.
