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
    E -->|All| F["3 · Planned vs done<br/>done · superseded · partial · unverifiable · slipped · dropped"]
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
| done | The stated change is on the default branch, with a PR number or commit hash |
| superseded | Met by a different merged change, which is cited |
| partial | Some of it merged, the rest still open |
| unverifiable | The deliverable lives outside the repo, or there is no record either way; says where and why it cannot be checked |
| slipped | A repo change absent from the default branch at the window end (an open PR alone is not enough), or a record says it was not done (work only logged or noted counts), with the reason if recorded |
| dropped | A recorded decision abandoned it |

"PR opened", "logged" and "finished in chat" are not done. Merges that match no commitment are listed as unplanned work. One row per stated objective; items the plan marks excluded or gated are not commitments. The per-state counts are recorded in `state_counts` and are the only numbers the summary quotes.

## CI

Runs come from `gh run list` with the event kept; Dependabot (`dynamic`) runs are left out of the counts. Each project records runs, successes, failures, cancellations and every failed or cancelled run with its commit, and the summary quotes the failure and cancelled counts beside any "green".

## Past windows

If the window ended before today, open PRs and CI are read as of the window end, not today, and ages are measured from that date. Worklogs are read from the last commit before the window end (if that version lacks the window's entries, the latest one is read and only entries dated in the window are kept; time-only entries are dated from their heading or commit), and each proposed priority is checked against what merged since, so a week that has already passed is flagged and anything already resolved is marked and listed last. Day boundaries use a stated timezone. A baseline written inside the window is flagged, and carry-over week counts are left out when there is no earlier review.

## In a multi-agent run

- Each worker gets one registered project, runs steps 0 to 4 (a worker given the whole job also runs step 5) and returns the JSON envelope from [`output.schema.json`](../../skills/weekly-review/schemas/output.schema.json). Workers write nothing shared.
- Collection is a pipeline: a second agent re-runs each worker's quoted commands and checks every `done` against `git log` before the result counts.
- Priority-setting is a barrier: the lead needs every project at once, because they compete for the same week.
- The lead writes the review file after the user has seen it. In a workflow, the merge agent is a read-only worker (integration owner) and the main session does the writes from its `needs_lead`. A single project runs as one agent.
- Costly gaps go to `/lessons-learned` (this week as the episode); a carry-over seen in two or more reviews goes to `/kaizen`.

## Tips

- Keep reviews in one folder so the next run finds last week's priorities without asking.
- Confirm the proposed priorities at the end of the review; they become next week's baseline.
- An item carried three weeks running is a candidate to drop, not to push harder.
