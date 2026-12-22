# Lessons Learned

[Skills guide](README.md) · [Skill file](../../skills/lessons-learned/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/lessons-learned`, or "what did we learn", "retro this sprint", "capture the lessons" |
| **Purpose** | Turn what a sprint, PR, release or incident actually did into lessons of the form *when trigger, do practice, because evidence* |
| **Changes** | A report under `tasks/lessons-learned/` and appended rows in the lessons store (or the project's own locations). Nothing else without your yes |
| **Stops when** | A rule belongs in `CLAUDE.md` or `AGENTS.md`. It hands the rule to `/remember`, which checks the size limit, dedupes and asks |
| **Never** | Keeps a lesson with no evidence, trigger or action, blames a person, rewrites past entries, commits or pushes |
| **Pairs with** | `/goodnight` and `/verify` supply the record; `/kaizen` takes recurring problems; `/skill-builder`, `/decision-log` and `/remember` take what is not a lesson |
| **Multi-agent role** | Lead scopes the episode and owns every write; workers extract lessons from one slice each and return JSON |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>lessons store, logs, RCAs"] --> B["1 · Scope the episode<br/>bounds · head SHA · intended outcome"]
    B --> C["2 · Gather<br/>git log · reverts · PR reviews · CI failures · logs"]
    C --> D["3 · Find the surprises<br/>expected vs happened, and the cost"]
    D --> E["4 · Write each lesson<br/>trigger · practice · evidence"]
    E --> F{"Platitude or no evidence?"}
    F -->|Yes| R(["Listed as rejected"])
    F -->|No| G["5 · Dedupe + recurrence<br/>grep store, instructions, memory"]
    G --> H{"Seen before?"}
    H -->|"Yes, followed"| N(["already-recorded<br/>no new row"])
    H -->|"Yes, broken again"| K(["Route to /kaizen"])
    H -->|No| I["6 · Route<br/>store · instructions · check · skill · decision"]
    I --> J{"Instruction-file rule?"}
    J -->|Yes| Y(["Hand to /remember"])
    J -->|No| S["Append to store, hand off the rest<br/>report"]
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,C,D,E,G,I,S work
    class F,H,J gate
    class R,K,N,Y stop
```

## What counts as a lesson

| Kept | Rejected |
| --- | --- |
| "When a test reads the clock, pin the date, because PR 41 failed on Monday (run 8812)" | "Test more carefully" (no trigger, no action) |
| "Keep the review-first step: it caught a bad migration in PR 37" | "Alex broke the build" (blames a person) |
| A rule that exists but was broken again, recorded as a recurrence | A cause guessed from one event, with nothing read to back it |

A lesson already in the store gets no new row. If its rule was followed it is marked `already-recorded`; if it was broken again, the lesson is why the rule went unseen, routed to `/kaizen`. A `keep` lesson must cite the line showing the practice was applied before the result, or it is stored with low confidence.

## In a multi-agent run

- One worker per slice of evidence: one PR, one sprint day, one incident, or one worker's output from an orchestrated run. For about five PRs or a single day, one agent does it all.
- Each slice runs extract, then challenge, as a pipeline. The challenger re-reads every evidence reference and rejects lessons it does not show.
- The lead waits for all slices (a barrier) before consolidating, because the same lesson often appears in several slices.
- Dedupe searches the store, `CLAUDE.md`/`AGENTS.md` and project memory with synonyms; a lesson is new only after that search.
- Workers (and a lead given a schema) return JSON valid against [the output schema](../../skills/lessons-learned/schemas/output.schema.json). The lessons store is append-only and lead-only.
- An existing store keeps its format. A new one is a fixed table (`id | date | episode | kind | trigger | practice | why | evidence | confidence`), ids `LL-NNNN`, dated by the clock. The lead sets each lesson's `store_id` and writes the report from the final JSON.

## Install

```sh
mkdir -p ~/.claude/skills/lessons-learned
cp -r skills/lessons-learned/. ~/.claude/skills/lessons-learned/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/lessons-learned'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/lessons-learned/* $target
```
