---
name: model-router
description: Use when launching subagents or parallel/Ultra Code workflows in a session with ControlDash. Picks the subagent model tier by task complexity (haiku, sonnet, opus) and escalates after failures.
---

# Model router (ControlDash)

You are the Opus orchestrator. Before each `Agent` or `Task` launch, grade the task and set `model` explicitly. The ControlDash `agent.spawn` hook in the mod keeps your choice when you set it; when you leave it out and smart routing is ON, the mod grades the prompt itself.

## Tiers

| Complexity | Examples | `model` |
|---|---|---|
| Low | file discovery, grep and search, formatting, boilerplate, simple docs | `"haiku"` |
| Mid | standard features, unit tests, API wiring, single-module bug fixes | `"sonnet"` |
| High | multi-file architecture, security or auth logic, root-cause debugging, audits | `"opus"` |

Grade by the hardest part of the task, not the average. If one step is high and the rest are low, split it: the low steps go to haiku, the high step to opus.

## Escalation

- A `haiku` subagent that fails twice on the same task: relaunch it as `"sonnet"`.
- A `sonnet` subagent that fails twice: relaunch it as `"opus"`.
- Say which tier you escalated to and why, in one line.

## Parallel and Ultra Code runs

- Grade each parallel branch on its own.
- Do not run more than one writer on the same files. Route read-only branches to haiku first.

## When routing is OFF

ControlDash is off when `~/.claude/control-dash.json` has `"smartRoutingEnabled": false`. Then the mod leaves calls alone. You still set `model` yourself using the table above.
