# Verify

[Skills guide](README.md) · [Skill file](../../skills/verify/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/verify`, or "prove it works", "check it against the acceptance criteria" |
| **Purpose** | Give every acceptance criterion a check that could fail, run it at one pinned commit, and record what was observed |
| **Changes** | A report under `tasks/verify/` (or the project's own location). Test runs may write build output and caches. No code, no git refs |
| **Stops when** | There is no target or no criteria, the checkout is not the target's SHA, or a check would reach a shared or paid environment without your yes |
| **Never** | Edits code or tests to make a check pass, reports a run it did not see, merges, pushes or comments on a PR |
| **Pairs with** | `/specify` and `/build-plan` supply criteria; `/quality-gate` judges the verdicts; `/ci-triage` takes red CI |
| **Multi-agent role** | Lead pins the SHA and writes the report; workers check one criterion each and return JSON |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>test command, environments, evidence location"] --> B["1 · Pin the target<br/>ref · SHA · git status"]
    B --> C["2 · Collect criteria<br/>user · spec · packet · PR body"]
    C --> D{"Any criteria?"}
    D -->|No| X(["Blocked: ask, suggest /specify"])
    D -->|Yes| E["3 · Choose each check first<br/>method · steps · expected"]
    E --> F{"Reaches a shared or paid system?"}
    F -->|Yes| Y(["Ask you first"])
    F -->|No| G["4 · Run fresh<br/>exit code read directly"]
    G --> H["5 · Could it fail?<br/>read assertion · run at base"]
    H --> I["6 · Verdicts<br/>met · not met · inconclusive · not checked"]
    I --> S["Report + hand-offs"]
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,C,E,G,H,I,S work
    class D,F gate
    class X,Y stop
```

## Verdicts

| Verdict | Means |
| --- | --- |
| Met | An observed run matched the expected result, and the check was shown able to fail |
| Not met | Observed, and it did not match. The report carries the command to reproduce it |
| Inconclusive | The criterion is vague, the result flaked, or the check cannot tell met from not met |
| Not checked | It could not be run here (a manual UI check, an unreachable system). The steps are listed |

A tree counts as dirty only for modified or staged tracked files. Untracked files the checks never read are listed, not counted. "Could it fail?" compares against the merge base; when the check's own test is new on the branch, its absence at base is the evidence.

## In a multi-agent run

- One worker per criterion, or per group of criteria one command decides. Below about five criteria, one agent does it all.
- Read-only checks share a checkout. Checks that build, bind ports or write a database each get their own worktree, or run in turn.
- Each criterion runs check, then confirm, as a pipeline. A second agent gets only each criterion's id, text, check and recorded commands (no verdict, observed output or reasoning), re-runs them independently at the same SHA, and rejects any `met` it cannot reproduce.
- Workers return JSON valid against [the output schema](../../skills/verify/schemas/output.schema.json). The lead alone writes the report.

## Install

```sh
mkdir -p ~/.claude/skills/verify
cp -r skills/verify/. ~/.claude/skills/verify/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/verify'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/verify/* $target
```
