# Blockers

[Skills guide](README.md) · [Skill file](../../skills/blockers/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/blockers`, or "what's blocking us?", "what are we waiting on?" |
| **Purpose** | Map what waits on what across registered projects, including undecided decisions, with evidence, an owner and a rank |
| **Changes** | Nothing outside its own report. It writes `tasks/blockers/<date>-blockers.md` (lead only). `git fetch` (lead, or a worker told to) updates remote-tracking refs |
| **Stops when** | It would post, ping, label, read outside the registry, or record a decision. It asks you first |
| **Never** | Clears a blocker, makes a decision, or reports an edge it has no evidence for |
| **Pairs with** | /portfolio (registry, status), /prioritise (rank into work), /decision-log (record a decision), /handover and /delegate (ask someone to act) |
| **Multi-agent role** | Worker per project (collect and classify). Lead joins the graph, ranks and reports |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>registry, worklog, decision log, tracker"] --> B["1 · Fix the scope<br/>registered projects only"]
    B --> C{"Registry found?"}
    C -->|No| C2["Current repository only<br/>noted in the report"]
    C -->|Yes| D["2 · Collect signals per project<br/>worklog · gh PRs/issues · dep pins · open decisions"]
    C2 --> D
    D --> E["3 · Classify<br/>kind · owner · since · unblock action"]
    E --> F{"Awaited work merged<br/>or decided?"}
    F -->|Yes| F2["Mark possibly-resolved"]
    F -->|No| G["4 · Join into a graph<br/>confidence · chains · cycles"]
    F2 --> G
    G --> H["5 · Rank<br/>cycles → multi-project decisions → decisions due within 7 days → impact → age"]
    H --> I{"Outward action asked for?"}
    I -->|Yes| X(["Stop and ask you"])
    I -->|No| R["Report + hand-offs"]
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,C2,D,E,F2,G,H,R step
    class C,F,I gate
    class X stop
```

## What a blocker row holds

| Field | Contains |
| --- | --- |
| Kind | `dependency`, `decision`, `action` (a team step, no choice), `review`, `external` or `environment` |
| Blocked → waiting on | Project and item on each side. The waiting-on side stays empty if unknown |
| Owner | Who can clear it, only if a source names them |
| Since | Earliest dated evidence (a PR's creation date, not its last update) |
| Holds up | How many other rows wait on it, directly or down a chain |
| Checks | For PR or CI claims, every check with its conclusion, so "green" is never guessed |
| Confidence | High if both sides cite it, medium if one side does, low if only a dependency pin suggests it |

## In a multi-agent run

- One worker per registered project collects and classifies. A worker given the
  whole job runs the graph and ranking too. Workers name other
  projects only by their registry names, so the lead can join the edges.
- A second worker re-checks each result's evidence as it arrives (pipeline). The
  graph and ranking wait for every project (barrier).
- A project that cannot be reached makes the run `partial`. It never blocks the
  join.
- Every agent is read-only, so no worktrees are needed. Only the lead writes the
  report or asks you anything.
- Output validates against
  [`schemas/output.schema.json`](../../skills/blockers/schemas/output.schema.json).

## Tips

- A worker given the whole job re-checks its own evidence before returning.
- Possibly-resolved rows rank after open ones. A merged PR only resolves a row
  if it delivers the thing awaited, not an owner step.
- Open PRs with failing checks become rows even when nobody names a wait.
- A wait that only a worklog states is checked against merged PRs. If the log is
  more than a week old, confidence is capped at medium.

- Keep the project registry that `/portfolio` uses current. Blockers never goes
  looking for repositories that are not in it.
- Write waits plainly in worklogs and PR bodies ("blocked by org/api#42"). That
  is how two-sided, high-confidence edges are found.
