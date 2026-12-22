# Parallel Plan

[Skills guide](README.md) · [Skill file](../../skills/parallel-plan/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/parallel-plan`, or "what can run in parallel?" |
| **Purpose** | Split a backlog into streams that never edit the same file, stacked where they would |
| **Changes** | One plan file, `tasks/parallel-plan/<date>-<slug>.md` (lead only). Nothing else |
| **Sources** | Items given, a `/prioritise` or `/build-plan` output, or the backlog |
| **Stops when** | No items or no acceptance lines, or a hard stop is in scope (parked in deferred). Asks before exceeding the agent or CI cap; otherwise overflow waits for the next wave |
| **Never** | Creates branches or worktrees, starts agents, or forces parallelism on items that share files |
| **Pairs with** | `/prioritise` before it; `/delegate` and `/worktree-manager` after it; `/integration-review` checks the result |
| **Multi-agent role** | Lead or worker. Footprinting fans out per item; planning is a barrier; a second agent challenges the plan |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>agent cap, CI capacity, shared files"] --> B["1 · Collect items<br/>id, goal, acceptance · base SHA"]
    B --> C{"Acceptance line?"}
    C -->|No| D(["Deferred: needs /specify"])
    C -->|Yes| E["2 · Footprint per item<br/>writes, reads, hot files, co-change"]
    E --> F["3 · Conflict graph<br/>write-write · hot-file · contract · dependency"]
    F --> G["4 · Streams + waves<br/>stack conflicts, split shared interfaces"]
    G --> H{"5 · Same-wave paths disjoint?<br/>every item placed once?"}
    H -->|No| G
    H -->|Yes| I["6 · Plan file + summary"]
    E -.->|"low confidence"| S(["Serial lane"])
    I --> J["/delegate · /worktree-manager"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    class A,B,E,F,G,I work
    class C,H gate
    class D,S stop
    class J handover
```

## What decides a conflict

| Kind | Example | Plan result |
| --- | --- | --- |
| Write-write | Both edit `src/billing/invoice.ts` | Stacked in one stream |
| Hot file | Both add a migration or change the lockfile | Stacked in one stream |
| Contract | One changes an API type the other reads | Split the shared type or library into an earlier wave; the rest run in parallel after it |
| Dependency | One needs the other's feature to start | Later wave; stacked in one stream when, after any split, each would be alone in its wave |
| Unknown | Footprint confidence is low and the areas are near | Stacked; with no clean area, serial lane run by the integration owner |

## In a multi-agent run

- One read-only worker per item predicts its footprint. No worktrees are needed for this.
- A barrier follows: the conflict graph needs every footprint at once.
- A planning worker returns the plan as JSON matching `schemas/output.schema.json`.
- An independent challenger tries to find one file that two same-wave streams must both change. Any hit sends the plan back to step 4.
- Only the lead writes the plan file, names the integration owner, and starts the build.

## Tips

- If you give more builders than the plan can use, it makes every split that keeps acceptance (such as pulling out a shared module) and reports any idle builders left.
- With nobody to ask, the skill plans the conservative way and lists any split that changes acceptance as a variant for you to approve.
- Name your shared files (registries, migrations, generated code) in `CLAUDE.md` so step 2 treats them as hot.
- State your agent cap and CI capacity. The skill caps each wave at the number of builders you give it, or at the smaller of the two if you give none.
- Every contract or dependency conflict gets a `split_checks` row in the JSON saying what shared code was found, whether it was split out, and why.
- A plan is valid for one base SHA. Re-plan the next wave after each merge.
