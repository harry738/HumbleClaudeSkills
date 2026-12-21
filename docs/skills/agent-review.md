# Agent Review

[Skills guide](README.md) · [Skill file](../../skills/agent-review/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/agent-review`, or "check the subagent's work", "did the worker actually finish", "accept or reject this branch" |
| **Purpose** | Judge one agent's submission against the criteria it was given: re-run every check at the submitted commit, audit its claims, measure scope from the diff |
| **Changes** | Review file under `tasks/agent-review/` (lead). May create and remove one scratch worktree with approval. Runs the project's tests |
| **Stops when** | No criteria exist (returns drafted candidates instead), the head cannot be checked out, or a rework would cross a hard stop |
| **Never** | Fixes, commits, merges or pushes the agent's work, posts on a PR, or marks a criterion met without observing it |
| **Pairs with** | `/delegate` before it and for rework; `/integration-review` and `/verify` after it |
| **Multi-agent role** | One reviewer per submission, never its builder; a second agent re-runs the evidence behind every accept |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>test command, hard stops, protected paths"] --> B["1 · Pin submission + criteria<br/>packet · head SHA · base SHA"]
    B --> C{"Criteria found?"}
    C -->|No| X(["cannot_assess: draft candidates for the lead"])
    C -->|Yes| D["2 · Scope from the diff<br/>outside · off-limits · budget"]
    D --> E["3 · Re-run every acceptance check<br/>exit codes, at the head SHA"]
    E --> F["4 · Audit the agent's claims<br/>reproduced · contradicted · unverifiable"]
    F --> G["5 · Read the diff for ways to look done<br/>skips · weakened asserts · stubs · breaches"]
    G --> H{"Off-limits, breach<br/>or secret?"}
    H -->|Yes| R(["reject"])
    H -->|No| I{"All criteria met?"}
    I -->|No| W(["rework: items for /delegate"])
    I -->|Yes| J["6 · accept or accept_with_fixes"]
    J --> S["Report: verdict · criteria · claims · flags · needs you"]
    W --> S
    R --> S
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,F,G,J,S work
    class C,H,I gate
    class X,R,W stop
```

## Verdicts

| Verdict | When |
| --- | --- |
| `accept` | Every criterion met, scope held, no flag above `info`, no contradicted claim |
| `accept_with_fixes` | No criterion `not_met`, and only `review` flags left or a criterion left `unverified` |
| `rework` | A criterion not met (including a named requirement the work lacks even though its command passes), a `blocking` flag, or any contradicted claim |
| `reject` | Work to discard: off-limits path touched, `blocking` contract breach, or secret committed |
| `cannot_assess` | No criteria, or the head cannot be checked out |

## In a multi-agent run

- One reviewer per submission, run as a pipeline: each review starts when its builder finishes. The reviewer is never the agent that built it.
- Reviewers run checks in their own worktree checked out at the submitted head SHA, so parallel test runs never share a tree.
- A second agent re-runs the commands behind every `met` on an accept verdict, and every contradicted claim, before the lead merges or sends rework.
- No barrier until `/integration-review`, which takes all accepted streams together.
- A request with several submissions gets one review per committed stream. Any other entry (blocked, superseded, cannot be checked out, or left over when only one object is allowed) is listed in `other_reports`, and `submissions_given` must account for all of them.
- Workers return JSON valid against [the output schema](../../skills/agent-review/schemas/output.schema.json); the lead owns report files and the hand-off to `/delegate`.

## Install

```sh
mkdir -p ~/.claude/skills/agent-review
cp -r skills/agent-review/. ~/.claude/skills/agent-review/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/agent-review'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/agent-review/* $target
```
