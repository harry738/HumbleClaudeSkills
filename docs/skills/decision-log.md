# Decision log

[Skills guide](README.md) · [Skill file](../../skills/decision-log/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/decision-log`, or "log this decision", "write an ADR", "we're going with X" |
| **Purpose** | Turn a decision that was made into a durable record: context, options, decider, rationale, consequences and a revisit trigger |
| **Changes** | Appends to the project's decision store (lead only). With no store, it proposes `tasks/decision-log/decisions.md` and creates it only after you agree |
| **Stops when** | The decider or date is unknown, the wording is not yours, or it would supersede a record. It asks you first |
| **Never** | Makes the decision, invents options or reasons, or rewrites an old record |
| **Pairs with** | /blockers and /context-audit (hand over rulings), /remember (standing rules), /drift-check (code that contradicts it), /delegate (follow-ups) |
| **Multi-agent role** | Worker per source extracts candidate records. Lead dedupes, assigns ids and appends |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>store, format, id scheme, who decides"] --> B["1 · Pin down the decision<br/>question · decision · decider · date · options"]
    B --> C{"Named decider<br/>and date?"}
    C -->|No| X(["Ask, or skip as undecided"])
    C -->|Yes| D["2 · Check the log<br/>git grep the store and the code"]
    D --> E{"Already recorded?"}
    E -->|Yes| R1["Report the existing id"]
    E -->|No| F{"Contradicts an<br/>accepted record?"}
    F -->|Yes| Y(["Confirm supersession with you"])
    F -->|No| G["3 · Draft the record<br/>store's format, or the default fields"]
    Y --> G
    G --> H{"Your own words<br/>this turn?"}
    H -->|No| Z(["Show draft, wait for yes"])
    H -->|Yes| I["4 · Re-read store, next id, append"]
    Z --> I
    I --> J["5 · Hand off consequences<br/>/delegate · /remember · /drift-check"]
    classDef step fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,G,I,J,R1 step
    class C,E,F,H gate
    class X,Y,Z stop
```

## What a record holds

| Field | Contains |
| --- | --- |
| Question and decision | One line each. The decision is an action, not a topic |
| Decider and date | Taken from the source. Without them the record cannot be `accepted` |
| Options | Only those the source names, each with its trade-off |
| Rationale | The decider's reasons. Any inferred reason is marked as inferred |
| Consequences | Gains, accepted costs and risks, and follow-up work |
| Revisit when | A concrete trigger: a metric, a date or an event |
| Supersedes | Older records it replaces. The old record gets only a status change |

## In a multi-agent run

- One worker per source (a transcript, a handover, a PR thread, a sprint log)
  extracts candidate records with no id. Workers write nothing.
- A second worker re-reads each source as results arrive (pipeline) and drops
  anything that was a suggestion rather than a decision.
- Dedupe and id assignment wait for every source (barrier). Only the lead
  re-reads the store, appends, and asks you about drafts not in your words.
- A single decision you just stated runs as a single agent.
- Output validates against
  [`schemas/output.schema.json`](../../skills/decision-log/schemas/output.schema.json).

## Tips

- Name your decision store and who may decide what in `CLAUDE.md`. Step 0 reads it.
- With more than one store (say an ADR folder and a decisions table), it picks the one with an
  index, and searches the other stores' record headings, table ids and file names (not any line that holds the number), so a number such as 0007 is never reused.
- If your project also wants a copy in a memory file or wiki, a run that could
  not write it, or cannot tell whether the rule applies, reports `partial`, not `ok`.
- It lists every code file its searches match, with the command and count, and hands the ones that really conflict to /drift-check.
- "I decided" in your message counts: you are recorded as the decider.
- Say the cost out loud when you decide ("we accept the extra ops work"). It
  becomes the consequences line instead of a question.
