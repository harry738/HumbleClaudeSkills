# Spike

[Skills guide](README.md) · [Skill file](../../skills/spike/SKILL.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/spike`, `/spike prep`, `/spike resume`, `/spike score` |
| **Purpose** | Turn a short window of plentiful tokens into tested, reviewed branches |
| **Changes** | Plan, status and handover files in `tasks/spike/<date>/`, a results log, one worktree and branch per lane. Pushes and draft PRs only if you or the project allow them |
| **Stops when** | The reserved last 20% of the window starts, or two fix rounds are used up on a lane. At 10 unmerged branches it stops starting new builds |
| **Never** | Merges, weakens a check, or touches a branch it does not own |
| **Pairs with** | `/parallel-plan` cuts the lanes; `/integration-review` and `/release-readiness` before you merge |
| **Multi-agent role** | Lead only. It starts one builder and at least one attacker per lane |

## The steps

```mermaid
flowchart TD
    A["0 · Set the box<br/>end time, rules, measured machine limits"] --> B["1 · Take stock<br/>roadmap, issues, open PRs, unmerged cap"]
    B --> C["2 · Cut lanes<br/>no shared files, nothing unaccounted for"]
    C --> D["3 · Build<br/>one agent and worktree per lane, test first"]
    D --> E{"4 · Attack<br/>a different agent tries to break it"}
    E -->|"Problem, up to 2 rounds"| D
    E -->|Holds| F["Combined run of all lanes"]
    F --> G(["5 · Hand over<br/>branches and merge order, unmerged"])
    G --> H["6 · Keep score<br/>how much merged without rework"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef handover fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    class A,B,C,D,F,H work
    class E gate
    class G handover
```

## Spike or Weekend Sprint?

| | Spike | Weekend Sprint |
| --- | --- | --- |
| **You are** | Around, short on time | Away |
| **Shape** | Many lanes at once | One goal at a time |
| **Merging** | Never | By the project's merge rule |

## Tips

- Run `/spike prep` the day before, so the window opens with agents building.
- Say when the window ends. The skill keeps the last fifth for review and handover.
- The machine usually runs out before the tokens do. `measure-run.mjs` times a test run and suggests how many fit at once.
- `check-lanes.mjs` fails the plan if two lanes share a file or an item is unaccounted for. With `--actual` it checks what the branches really changed.
- `/spike score` later shows how much of the work merged without rework.
- It is not a prototype skill: the code is meant to be merged later.
