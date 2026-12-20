# Resume

[Skills guide](README.md) · [Skill file](../../skills/resume/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/resume`, or "pick up where we left off" |
| **Purpose** | Restart an interrupted task from what is true now, not from what the saved context remembers |
| **Changes** | Nothing but remote-tracking refs (`git fetch`) and test output. Switches branch only after you say continue |
| **Stops when** | No saved context is found, the named branch or worktree is gone, or a stash or someone else's push needs your call |
| **Never** | Commits, pushes, pops a stash, edits the checkpoint, or treats an old approval as current |
| **Pairs with** | [Checkpoint](checkpoint.md) writes the context it reads; [Switch project](switch-project.md) runs both; [Prioritise](prioritise.md) ranks several recovered tasks |
| **Multi-agent role** | Worker: read-only, one saved context, returns JSON. Lead: shows the report and continues the work |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>checkpoint home, test command, protected branches"] --> B["1 · Find saved context<br/>checkpoint · handover · worklog · git · PRs"]
    B --> C{"Found?"}
    C -->|No| X(["Report live state<br/>ask what you were doing"])
    C -->|Yes| D["2 · Extract claims<br/>branch, sha, tests, PR, next step"]
    D --> E["3 · Check each claim<br/>fetch · status · log · gh pr · re-run tests"]
    E --> F{"Anything drifted?"}
    F -->|No| G["4 · Next step = the saved one"]
    F -->|Yes| H["4 · Next step rebuilt<br/>from the live state"]
    G --> R["Resume report"]
    H --> R
    R --> Q{"Lead: continue?"}
    Q -->|Yes| S["5 · Switch to branch / worktree<br/>start the step"]
    Q -->|Needs approval| Y(["Stash, shared branch or hard stop:<br/>ask you"])
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,G,H,R,S work
    class C,F,Q gate
    class X,Y stop
```

## Claim verdicts

| Verdict | Means | Example |
| --- | --- | --- |
| Holds | Re-checked and still true | HEAD is still `a1b2c3d`, the same two tests fail |
| Drifted | True when saved, not now | "PR #42 awaiting review" but it is now merged |
| Unverifiable | Could not be checked | `gh` not authenticated, worklog on another machine |

## In a multi-agent run

- One worker per saved context. Resuming a single task runs as one agent; fan out only when several tasks were cut off together, such as a usage limit across worktrees.
- Results flow through a pipeline: each report is usable as it arrives. A second agent independently re-checks the claims marked "holds", PR and test claims first, before the lead acts on the report.
- The lead runs `git fetch` once before starting workers; workers skip it, because worktrees share one ref store.
- Workers never switch branches, pop stashes, ask you questions or continue the work. Those go in `needs_lead`, and the lead does them after you approve.
- Output schema: [`skills/resume/schemas/output.schema.json`](../../skills/resume/schemas/output.schema.json).

## Tips

- Run `/checkpoint` before compacting or switching. Resume works without one, but it can only report the live state and ask.
- Put the checkpoint location in `CLAUDE.md` if it is not `tasks/checkpoint/`.
