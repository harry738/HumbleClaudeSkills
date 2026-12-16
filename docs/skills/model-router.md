# Model Router

[Skills guide](README.md) · [Skill file](../../plugins/control-dash/skills/model-router/SKILL.md) · [ControlDash plugin](../../plugins/control-dash/README.md) · Previous: [Security Architect Review](security-architect-review.md)

![Model Router banner](../images/banner-model-router.svg)

## At a glance

| | |
| --- | --- |
| **Ships in** | The ControlDash plugin, not as a standalone skill |
| **Triggers** | Any subagent launch (`Agent` or `Task`), including parallel and Ultra Code runs |
| **Purpose** | Pick the cheapest model that can do each subagent's job, and escalate on failure |
| **Toggle** | Click `ROUTE` in the ControlDash band, type `/route`, or press `r` after ctrl+x tab |
| **Setting** | `smartRoutingEnabled` in `~/.claude/control-dash.json` |
| **Changes** | Only the `model` field on a subagent launch |

## The three tiers

![Model router tiers](../images/router-tiers.svg)

| Complexity | Examples | `model` |
| --- | --- | --- |
| Low | File discovery, grep and search, formatting, boilerplate, simple docs | `"haiku"` |
| Mid | Standard features, unit tests, API wiring, single-module bug fixes | `"sonnet"` |
| High | Multi-file architecture, security or auth logic, root-cause debugging, audits | `"opus"` |

Grade by the hardest step, not the average. A mixed task is split: low steps to haiku, the hard step to opus.

## In the band

![ControlDash band and routed launches](../images/terminal-model-router.svg)

## Who sets the model

```mermaid
sequenceDiagram
    autonumber
    participant O as Opus orchestrator
    participant H as ControlDash agent.spawn hook
    participant A as Subagent
    O->>O: grade the task (skill table)
    alt orchestrator set model
        O->>H: Agent(prompt, model)
        H->>A: launch with that model (kept)
    else model left out, routing ON
        O->>H: Agent(prompt)
        H->>H: grade the prompt itself
        H->>A: launch with haiku / sonnet / opus
    else routing OFF
        O->>H: Agent(prompt, model)
        H->>A: launch unchanged
    end
```

## Escalation

```mermaid
flowchart LR
    H["haiku"] -->|"fails twice<br/>same task"| S["sonnet"] -->|"fails twice<br/>same task"| O["opus"]
    style H fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    style S fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    style O fill:#f3e8ff,stroke:#9333ea,color:#581c87
```

The orchestrator says which tier it moved to and why, in one line.

## Parallel runs

- Each parallel branch is graded on its own.
- Never more than one writer on the same files.
- Read-only branches go to haiku first.

## Install

```sh
claude plugin install control-dash@HumbleClaudeSkills
```

To turn routing off, set `"smartRoutingEnabled": false` in `~/.claude/control-dash.json`. The orchestrator still sets `model` itself from the table above.
