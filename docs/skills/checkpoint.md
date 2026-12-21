# Checkpoint

[Skills guide](README.md) · [Skill file](../../skills/checkpoint/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/checkpoint`, or "save where we are", "before I compact", "park this" |
| **Purpose** | Write down the task's goal, git state, next step and decisions so a reader with no memory of the session can restart |
| **Changes** | One new file, by default `tasks/checkpoint/<YYYY-MM-DD>-<HHMM>-<slug>.md`. Nothing in git |
| **Stops when** | Outside a repository with no named location. It asks where to write |
| **Never** | Commits, stashes, pushes, stops processes, or writes secrets into the file |
| **Pairs with** | [Resume](resume.md) reads it · [Switch project](switch-project.md) = checkpoint + resume · [GoodNight](goodnight.md) commits the code |
| **Multi-agent role** | Single agent per context. A worker checkpoints only its own task and returns JSON; the lead links worker checkpoints |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>checkpoint home, task id, never-write values"] --> B{"In a git repo?"}
    B -->|No| Q(["Ask where to write<br/>worker: JSON only"])
    B -->|Yes| C["1 · Mechanical state<br/>branch · HEAD · status · diff --stat · stashes · worktrees · PR"]
    Q --> D
    C --> D["2 · Reasoning<br/>goal · done · in progress · next steps · decisions · dead ends · open questions"]
    D --> E{"Goal or next step unknown?"}
    E -->|Yes| G["Record context gaps<br/>status: partial"]
    E -->|No| F["3 · Write a new checkpoint file<br/>never overwrite an earlier one"]
    G --> F
    F --> H["4 · Cold-read check<br/>can a stranger name the next step?"]
    H -->|No| F
    H -->|Yes| S["Reply: path + Resume here line<br/>suggest /compact if asked"]
    classDef save fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,C,D,F,G,S save
    class B,E,H gate
    class Q stop
```

## What goes in the file

| Section | Contains |
| --- | --- |
| Resume here | The first next step, one concrete action |
| Goal | One sentence and the acceptance line |
| Done | Each finished piece with its evidence (commit, test, output) |
| In progress | The half-done edit: file, function, what is left |
| Decisions and dead ends | What was chosen and why, and what was tried and failed |
| Open questions | Who must answer, and what is blocked |
| Verify | The exact commands that prove the work is done |
| State | Git status, stashes, worktrees, background processes |
| Context gaps | Anything not verified, marked as such |

## In a multi-agent run

- Only the agent that holds the context can save it, so the skill does not fan out over one conversation.
- Before pausing a multi-stream run, the lead asks each live worker to checkpoint itself into its own worktree, named with its work-item id. Workers never write shared logs; those go in `needs_lead`.
- For streams whose agents have ended, one agent per worktree can rebuild the git state; reasoning fields are marked unverified.
- Verify: a second agent reads only the file, runs a `/resume` dry-run, and must name the same branch and next step.
- Any role returns the JSON object when the caller asks for it. `checkpoint_path` is relative to `repo_root`, and `dirty_files` never lists the checkpoint file itself.
- Output schema: [`skills/checkpoint/schemas/output.schema.json`](../../skills/checkpoint/schemas/output.schema.json).

## Tips

- Name your checkpoint home and task-id style in `CLAUDE.md`; step 0 reads them.
- Checkpoint before `/compact`, not after: after compaction the reasoning is already gone.
- Every `path:line` in the file is read from `grep -n` or `cat -n` at write time; without a look, only the path and function name are given. The time carries a numeric UTC offset.
