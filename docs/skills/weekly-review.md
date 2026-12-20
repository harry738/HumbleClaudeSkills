# Weekly Review

[Skills guide](README.md) · [Skill file](../../skills/weekly-review/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/weekly-review`, or "how did the week go", "plan next week" |
| **Purpose** | Score last week's commitments against what merged, then propose up to five priorities for next week |
| **Changes** | One review file (`tasks/weekly-review/<date>-week.md` by default) and an optional worklog pointer. Lead only |
| **Stops when** | The window or branch is invalid, or a project is not in the registry (it asks before reading an unregistered project) |
| **Never** | Commits, posts or sends the review without approval, edits the roadmap, or counts anything a command did not show |
| **Pairs with** | [GoodNight](goodnight.md) worklogs feed it. `/prioritise` ranks its proposals, `/blockers` takes cross-project waits, `/parallel-plan` splits the confirmed work |
| **Multi-agent role** | Worker per registered project (collect and score); lead merges and sets priorities |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>window, worklog, registry"] --> B["1 · Last week's commitments<br/>previous review or plan"]
    B --> C{"Baseline found?"}
    C -->|No| N["Mark 'no baseline'"]
    C -->|Yes| D["2 · Collect<br/>git log · gh pr list · worklog · CI"]
    N --> D
    D --> E{"Sources reachable?"}
    E -->|Some missing| P["List in Not verified<br/>status: partial"]
    E -->|All| F["3 · Planned vs done<br/>done · partial · slipped · dropped"]
    P --> F
    F --> G["4 · Carry-overs + blockers"]
    G --> H["5 · Up to five priorities<br/>goal · why now · acceptance"]
    H --> I{"User approves write?"}
    I -->|Yes| W["6 · Write review file"]
    I -->|No| R(["Report only"])
    classDef week fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,G,H,W,N week
    class C,E,I gate
    class P,R stop
```

## Planned versus done

| State | Counts when |
| --- | --- |
| done | Merged to the default branch, with a PR number or commit hash |
| partial | Some of it merged, the rest still open |
| slipped | Not started or not merged, with the reason if one was recorded |
| dropped | A recorded decision abandoned it |

"PR opened" and "finished in chat" are not done. Merges that match no commitment are listed as unplanned work.

## In a multi-agent run

- Each worker gets one registered project, runs steps 0 to 4 and returns the JSON envelope from [`output.schema.json`](../../skills/weekly-review/schemas/output.schema.json). Workers write nothing shared.
- Collection is a pipeline: a second agent re-runs each worker's quoted commands and checks every `done` against `git log` before the result counts.
- Priority-setting is a barrier: the lead needs every project at once, because they compete for the same week.
- The lead writes the review file after the user has seen it. In a workflow, the merge agent is a read-only worker (integration owner) and the main session does the writes from its `needs_lead`. A single project runs as one agent.
- Costly gaps go to `/lessons-learned` (this week as the episode); a carry-over seen in two or more reviews goes to `/kaizen`.

## Tips

- Keep reviews in one folder so the next run finds last week's priorities without asking.
- Confirm the proposed priorities at the end of the review; they become next week's baseline.
- An item carried three weeks running is a candidate to drop, not to push harder.
