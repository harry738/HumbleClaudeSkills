# Delegate

[Skills guide](README.md) · [Skill file](../../skills/delegate/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/delegate`, or "hand this to a subagent", "write a brief for another agent" |
| **Purpose** | Turn one piece of work into a packet another agent can run cold: goal, base commit, exact scope, acceptance checks, stop conditions, return contract |
| **Changes** | Packet files under `tasks/delegate/` (or the project's own location). No git refs, no pushes |
| **Stops when** | The goal or base is missing, the item is really several outcomes, or the work would cross a hard stop |
| **Never** | Launches agents, creates worktrees, sends packets to people or sessions, or pastes secrets |
| **Pairs with** | `/parallel-plan` before it; `/worktree-manager`, then `/agent-review` and `/integration-review` after |
| **Multi-agent role** | Lead owns packet files and dispatch; workers draft one packet each and return JSON |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>hard stops, test command, packet location"] --> B["1 · Pin the work item<br/>one packet = one outcome"]
    B --> C{"One outcome?"}
    C -->|No| P(["Suggest /parallel-plan"])
    C -->|Yes| D["2 · Pin the base<br/>branch · commit · git status"]
    D --> E{"Depends on uncommitted work?"}
    E -->|Yes| N(["needs_lead: commit first"])
    E -->|No| F["3 · Scope by evidence<br/>edit · create · read · off-limits"]
    F --> G{"Crosses a hard stop?"}
    G -->|Yes| H(["Return as a decision"])
    G -->|No| I["4 · Acceptance checks<br/>criterion · command · expected"]
    I --> J["5 · Context as pointers<br/>6 · Constraints + stop conditions"]
    J --> K["7 · Write packet + cold-read"]
    K --> S["Summary: packets · overlaps · gaps · next"]
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,I,J,K,S work
    class C,E,G gate
    class P,N,H stop
```

## What a packet contains

| Section | Holds |
| --- | --- |
| Goal | One sentence starting with a verb, plus why |
| Base | Branch and full commit the recipient starts from |
| Scope | Files it may edit, files it creates, files to read, files it must not touch |
| Isolation | `worktree`, `none` or `read-only` |
| Acceptance | Each criterion with the command that checks it and the expected result |
| Context | Pointers (`file:line`, issues, docs) with one line on why each matters; binding rules quoted verbatim |
| Constraints / stop conditions | Lead-only actions it must not take, a size budget, and when to return `blocked` |
| Return | The schema to return (or the contract envelope) with its required fields listed, and the return file, by default `tasks/delegate/results/<date>-<id>.json`, which the scope check ignores |
| Depends on | Packets that must land first (stacked work) |

## In a multi-agent run

- One worker per work item (one `/parallel-plan` stream). Fan out only at three or more items.
- Each packet runs draft, then verify, as a pipeline. A second agent checks every path exists at the base commit and every acceptance command is runnable.
- One barrier at the end: the lead compares edit sets across all packets. Packets that claim the same file are stacked, never run in parallel.
- Packet files are untracked, so a worktree cannot read them: paste the packet text into the recipient's prompt. Committing it does not help a worktree cut from the older pinned base.
- A packet pins the plan's base. It pins HEAD instead only when the work needs a later commit and HEAD contains the plan's base; the extra commits are listed. A serial lane or an unapproved variant gets no packet.
- A packet that needs another packet's unmerged output is marked provisional: it keeps the plan's base, says "DO NOT START" until the lead re-pins after that packet merges, and lists the files that appear only then separately. The upstream packet owns the shared interface.
- Workers (or a lead given the schema) return JSON valid against [the output schema](../../skills/delegate/schemas/output.schema.json) and never dispatch a packet.

## Install

```sh
mkdir -p ~/.claude/skills/delegate
cp -r skills/delegate/. ~/.claude/skills/delegate/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/delegate'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/delegate/* $target
```
