# Prioritise

[Skills guide](README.md) · [Skill file](../../skills/prioritise/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/prioritise`, or "what should I work on first?" |
| **Purpose** | Rank tasks by urgency, value, risk of delay and what they unblock, with a reason and evidence for every rank |
| **Changes** | One ranking file (`tasks/prioritise/<date>-<slug>.md` or the project's plan location). Nothing in the tracker |
| **Stops when** | There is no task set to rank, or a ranking would override a project ruling or existing P0 without your word |
| **Never** | Changes labels, milestones or issue state, closes stale issues, or invents a deadline |
| **Pairs with** | `/portfolio` feeds it; `/parallel-plan` splits the Now bucket; `/blockers` chases the Blocked bucket |
| **Multi-agent role** | Worker scores one project and returns JSON; the lead merges, buckets and writes the file |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>priority scheme, rulings, deadlines"] --> B["1 · Collect candidates<br/>user list · roadmap · gh issues/PRs"]
    B --> C{"Any tasks?"}
    C -->|No| X(["Ask for a list or path"])
    C -->|Yes| D["2 · Establish facts<br/>deadline · breakage · dependencies · staleness"]
    D --> E["3 · Score 0-3<br/>urgency · value · risk · unblocks"]
    E --> F["Overrides<br/>blocked · rulings / P0 · hard stops"]
    F --> G["4 · Bucket<br/>Now · Next · Later · Blocked · Park"]
    G --> H{"5 · Top 5 backed<br/>by evidence?"}
    H -->|No| E
    H -->|Yes| S["Present ranking<br/>write file (lead only)"]
    classDef rank fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,F,G,S rank
    class C,H gate
    class X stop
```

## Scoring

`score = 2 × urgency + 2 × value + risk + unblocks` (0 to 18). Effort only breaks ties, smaller first.

| Dimension | 3 means |
| --- | --- |
| Urgency | Broken now, due within 2 days, or overdue and still open |
| Value | Unblocks users or revenue, or a stated goal |
| Risk of delay | Security, data loss, safety or compliance exposure |
| Unblocks | Three or more other tasks, or a whole stream |

Ties break on effort, then the project's own priority. A project's own priority scheme always wins. The skill maps its scores onto your labels and lists any disagreement rather than reordering quietly.

## In a multi-agent run

- **Fan-out unit:** one project or repository. A single repo under about 30 tasks runs as one agent.
- **Shape:** per-project scoring runs as a pipeline; ranking is one barrier, because every score is needed together.
- **Verify:** an independent agent re-checks the deadline, blocker and CI evidence behind the top 5 before the lead presents.
- **Scope:** one project by default; several only from the `/portfolio` registry. An unregistered project is out of scope and needs your word to read.
- **Top N:** asking for the top 10 sets capacity to 10 and prints Now as the ordered list. Now is filled by rank even if some score under 7; Next is any other item scoring 7 or more; Later is 6 or less.
- **Sources:** every source you name is merged; with none named, the first that exists is used.
- **Hand-off:** each item carries a nullable `acceptance` line; items without one get `needs_spec: true` ("needs /specify") because `/parallel-plan` defers them.
- **Breakage** is read from the project's own CI workflow only; bot-maintenance runs are ignored. A blocked item that also needs a hard-stop action stays in Blocked with the flag.
- **Workers** never touch the tracker. Proposed label changes go in `needs_lead` for you to approve.
- Output schema: [`schemas/output.schema.json`](../../skills/prioritise/schemas/output.schema.json).

## Install

```sh
mkdir -p ~/.claude/skills/prioritise
cp -r skills/prioritise/* ~/.claude/skills/prioritise/
```
