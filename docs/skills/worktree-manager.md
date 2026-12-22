# Worktree Manager

[Skills guide](README.md) · [Skill file](../../skills/worktree-manager/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/worktree-manager`, or "clean up merged worktrees", "give each agent its own worktree" |
| **Purpose** | Keep one checkout per agent: know what each worktree holds, create new ones safely, remove only what is provably preserved |
| **Changes** | Nothing by default. With approval: `git worktree add/remove/prune`, `git branch -d`, the register in `tasks/worktree-manager/` |
| **Stops when** | A create or removal needs approval, Git refuses a non-forced remove, or the base branch is unknown |
| **Never** | `--force` removes, a blanket `branch -D` (only one at a time, PR quoted, separately approved), touching the primary checkout, or removing a dirty, unpushed, locked or session-owned worktree |
| **Pairs with** | [`/parallel-plan`](parallel-plan.md) decides the streams, [`/delegate`](delegate.md) writes the task packets, [`/integration-review`](integration-review.md) checks the branches before merge |
| **Multi-agent role** | Lead creates and removes; workers run a read-only audit of assigned worktrees |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>base branch, naming, worktree path, install + test"] --> B["1 · Inventory<br/>fetch · worktree list · status · ahead/behind · merge evidence"]
    B --> C["2 · Classify<br/>main · dirty · unpushed · active · merged · stale · prunable · locked · detached"]
    C --> D{"Request?"}
    D -->|Inventory| R["5 · Report"]
    D -->|Create| E["3 · Plan create<br/>free branch, ignored path, pinned commit or origin/base"]
    D -->|Clean up| F["4 · Propose merged + prunable<br/>exact commands, ignored files listed"]
    E --> G{"Approved?"}
    F --> G
    G -->|No| R
    G -->|Yes| H["Re-check each item<br/>right before acting"]
    H --> I["Run without --force<br/>stop at first non-zero exit"]
    I --> J{"Git refused?"}
    J -->|Yes| X(["Report what Git protected<br/>no escalation"])
    J -->|No| K["Install + test new worktrees<br/>update register"]
    K --> R
    classDef wt fill:#e6f4ea,stroke:#16a34a,color:#14532d
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,C,E,F,H,I,K,R wt
    class D,G,J gate
    class X stop
```

## How "merged" is proven

| Evidence | Trusted for removal |
| --- | --- |
| `git merge-base --is-ancestor <branch> origin/<base>` exits 0, and the branch has commits of its own (reflog is more than `Created from`) | Yes |
| Ancestry on a branch that was never committed on | No: a fresh branch is always an ancestor |
| `gh pr list --head <branch> --json state,headRefOid` shows `MERGED` and `headRefOid` equals the local tip | Yes |
| `MERGED` but the local tip differs | No: commits added after the merge would be lost |
| `git branch --merged` alone | No: squash merges defeat it |
| No `gh`, no ancestry | No: status is unknown, the worktree is kept |

## Which base a new worktree uses

The commit the task or packet pins, when there is one (it may sit on an unmerged
branch, so it is checked with `rev-parse` and never swapped for `origin/<base>`).
Otherwise `origin/<base>` after a fetch. The base used goes in the register and
in `base_commit` of the output.

A packet whose base is provisional, or waits on a stream that is not merged yet, gets
no worktree: the exact command goes in `needs_lead`, the register row says
`deferred`, and the status is `partial`.

A task message that says the creation is approved counts as approval for it; one
that only asks for worktrees does not. Removals always need your yes.

## In a multi-agent run

- **Before the fan-out**, the lead creates one worktree per stream (or lets the
  Workflow harness do it with `isolation:'worktree'`) and records the owner of each.
- **During the run**, workers edit only their own worktree and never create or
  remove one; a worker audit is read-only, skips `git fetch` (the lead fetches
  once before fanning out) and returns `needs_lead` items instead.
- **After the merge**, the lead runs inventory and clean-up. Audits can fan out
  one worktree per worker and stream back (pipeline); the removal table is the
  only barrier, because you approve it as one batch.
- **Verification:** the lead re-checks every removal candidate immediately before
  running the command, so a worker's `merged` claim is never acted on unchecked.
- Output schema: [`schemas/output.schema.json`](../../skills/worktree-manager/schemas/output.schema.json).
