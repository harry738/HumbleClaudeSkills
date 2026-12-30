# Remember

[Skills guide](README.md) · [Skill file](../../skills/remember/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/remember`, or "remember this", "from now on", "make this a rule", "note this for next time" |
| **Purpose** | Store one durable fact, rule or preference, with its source, in the one place the project expects it |
| **Changes** | An entry and its index line in the project's approved store (memory directory, instruction file, docs or vault). Nothing in git |
| **Stops when** | No approved store is named, the fact fails its check, or it contradicts an existing entry. It asks you |
| **Never** | Creates a store silently, stores a guess as a rule, writes secrets, or deletes an entry without approval |
| **Pairs with** | [Checkpoint](checkpoint.md) takes task state · `/decision-log` takes decisions · `/lessons-learned` takes patterns · [GoodNight](goodnight.md) commits a tracked store |
| **Multi-agent role** | Workers propose entries as JSON; only the lead writes the store, after a dedupe barrier |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>approved stores, format, dual-write, never-write values"] --> B{"Store named?"}
    B -->|No| Q(["Propose a location and ask<br/>worker: status blocked"])
    B -->|Yes| C["1 · State the candidate<br/>statement · why · how to apply · source · scope"]
    C --> D{"Durable knowledge?"}
    D -->|No| R(["Route to /checkpoint, /decision-log,<br/>/lessons-learned or a command"])
    D -->|Yes| E["3 · Verify<br/>git grep · read file:line · quote the user"]
    E --> F{"Check passed?"}
    F -->|No| X(["Do not store<br/>report why"])
    F -->|Yes| G["4 · Dedupe against the store<br/>grep two or three keywords"]
    G --> H{"Contradicts an entry?"}
    H -->|Yes| Y(["Show both, ask<br/>supersede on approval"])
    H -->|No| I["5 · Write in the store's format<br/>re-read first, edit in place, index line"]
    Y --> I
    I --> J["6 · Read back and report the path"]
    classDef know fill:#ecfdf5,stroke:#059669,color:#065f46
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,C,E,G,I,J know
    class B,D,F,H gate
    class Q,R,X,Y stop
```

## What an entry holds

| Field | Contains |
| --- | --- |
| Statement | One sentence, imperative or factual |
| Why | The incident, ruling or reason behind it |
| How to apply | When it triggers and what to do differently |
| Source | The user's quoted words and date, the command or file:line that shows it, or "inferred" |
| Scope | This project, this user, or every agent in the repo |

## In a multi-agent run

- A single "remember this" runs as one agent. Fan-out helps only when harvesting several sources at the end of a run: one worker per worker report, sprint log or merged PR.
- Workers never write the store. They return candidates with `action: "proposed"`, the evidence check and the duplicate search they ran.
- Extraction and verification run as a pipeline; the write is a barrier, because two sources often yield the same fact.
- Verify: a second agent re-runs each candidate's evidence check and grep against the store. Only confirmed entries reach the lead.
- A write agent inside a workflow cannot ask you, so it writes only entries that need no approval and hands instruction-file edits, supersedes, decisions-register rows (those belong to `/decision-log`) and inferred rules back to the main session.
- Output schema: [`skills/remember/schemas/output.schema.json`](../../skills/remember/schemas/output.schema.json).

## Tips

- Name your knowledge store, its format and any dual-write rule in `CLAUDE.md`; step 0 reads them.
- Store the command that prints a number, never the number itself.
- A secret you ask it to remember is refused and reported by label only; its value appears nowhere in the output.
- A store named in your request wins for the write; dual-write stores the project names are still reported.
