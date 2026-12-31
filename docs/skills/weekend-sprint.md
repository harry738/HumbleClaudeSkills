# Weekend Sprint

[Skills guide](README.md) · [Skill file](../../skills/weekend-sprint/SKILL.md) · Previous: [Handover](handover.md) · Next: [Security Architect Review](security-architect-review.md)

![Weekend Sprint banner](../images/banner-weekend-sprint.svg)

## At a glance

| | |
| --- | --- |
| **Command** | `/weekend-sprint`, "start the sprint", "build overnight", "close the sprint" |
| **Purpose** | Build on your behalf for a fixed block of time while you are away |
| **Fence** | The project's hard stops. Autonomy is inside them, never over them |
| **Merge rule** | PRs only, you merge (unless the project says otherwise) |
| **Deliverables** | PRs, `tasks/<date>-sprint-plan.md`, `tasks/<date>-sprint-log.md` with a judgement log and retro |
| **Needs** | A running Claude Code session and permissions. The skill is not a scheduler |

## The window, end to end

![Weekend sprint timeline](../images/sprint-timeline.svg)

## Sprint mode is a switch

```mermaid
stateDiagram-v2
    [*] --> OFF
    OFF --> ON: you say "start the sprint"<br/>or a documented schedule
    ON --> CLOSING: you say "close"<br/>window ends<br/>stop condition hits
    CLOSING --> CLOSED: retro, action list,<br/>Mode CLOSED time
    CLOSED --> OFF
    note right of OFF
        Normal mode.
        You direct the work.
    end note
```

## One goal at a time

```mermaid
flowchart TD
    P["Plan 2 to 4 goals<br/>acceptance · files · blast radius"] --> PF{"Baseline green?<br/>tests · typecheck · lint"}
    PF -->|No| CL(["Log it and stop"])
    PF -->|Yes| R["Review before build<br/>grep for existing code"]
    R --> BR["Own branch or worktree"]
    BR --> TF["Tests first, then build"]
    TF --> FS["Full suite + typecheck + lint"]
    FS --> AR["Adversarial review<br/>fix high and medium"]
    AR --> PR["PR + merge rule<br/>re-verify independently"]
    PR --> PU["Push and log"]
    PU --> M{"More goals,<br/>time left?"}
    M -->|Yes| R
    M -->|No| CL2(["Close: retro + your actions"])
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef close fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    class P,R,BR,TF,FS,AR,PR,PU work
    class PF,M gate
    class CL,CL2 close
```

## What the log looks like

![Example sprint log](../images/terminal-weekend-sprint.svg)

## Stop conditions

| Trigger | What happens |
| --- | --- |
| A goal would touch a hard stop | Spec it, log it, do not build it |
| Baseline or CI red after two fixes on the same item | Stop building, log why, close |
| Usage limit hit | Recovery: read clock, list PRs, check every branch for unpushed work, resume, log the gap |
| Window close time arrives | Push unfinished work and close |
| Production breaks | Fix and verify first (if inside the fence), write a root-cause note, then resume |

## Definition of done

```mermaid
flowchart LR
    A["Every PR merged on green<br/>or parked with a reason"] --> B["Deployed matches base<br/>(checked, not assumed)"]
    B --> C["Baseline re-measured<br/>on final tree"]
    C --> D["Zero-loss tidy<br/>branches, worktrees, stashes pushed"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    class A,B,C,D work
```

## Operating contract

| # | Rule |
| --- | --- |
| 1 | Hard stops bind absolutely: no production changes, no weakened checks, no direct push to protected branches |
| 2 | Review before build. A new module with no caller is not a feature |
| 3 | Batch by blast radius. Risky changes ship alone |
| 4 | Tests first, full suite before PR, baseline quoted with branch name |
| 5 | The judgement log is the deliverable for anything not shipped |
| 6 | Gated items stay gated: spec, queue, log |
| 7 | Never fabricate a merge, green run or deploy |
| 8 | Approval is not relayed |
| 9 | Premise gate: check every fact a decision rests on against the record that states it |

## Install

```sh
mkdir -p ~/.claude/skills/weekend-sprint
cp skills/weekend-sprint/SKILL.md ~/.claude/skills/weekend-sprint/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/weekend-sprint'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/weekend-sprint/SKILL.md (Join-Path $target 'SKILL.md')
```

## Tips

- Write your hard stops in `CLAUDE.md` before the first sprint. Unclear hard stops are the one question the skill asks up front.
- Read the judgement log first on Monday, then the action list. [GoodMorning](goodmorning.md) can surface both.
- Keep goals small enough that one fits in a few hours.
