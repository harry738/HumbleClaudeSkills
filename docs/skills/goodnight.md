# GoodNight

[Skills guide](README.md) · [Skill file](../../skills/goodnight/SKILL.md) · Previous: [GoodMorning](goodmorning.md) · Next: [Handover](handover.md)

![GoodNight banner](../images/banner-goodnight.svg)

## At a glance

| | |
| --- | --- |
| **Command** | `/goodnight`, or "I'm done for the day" |
| **Purpose** | Close the session with nothing lost: verified, committed, pushed and logged |
| **Changes** | Git (commit and push to the current non-protected branch) and the worklog |
| **Stops when** | A safety rail trips or tests fail. It asks you before going on |
| **Never** | Commits to `main`, commits secrets, or starts new work |
| **Pairs with** | [GoodMorning](goodmorning.md) reads the worklog entry tomorrow |

## What you see at the end

![Example GoodNight output](../images/terminal-goodnight.svg)

## The six steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>test command, commit style, protected branches"] --> B["1 · Survey<br/>git status · diff --stat"]
    B --> C{"Tree clean?"}
    C -->|Yes| L["5 · Worklog entry"]
    C -->|No| D["2 · Safety rails"]
    D --> E{"Any rail tripped?"}
    E -->|Yes| X(["Stop and ask you"])
    E -->|No| F["3 · Run tests<br/>read the exit code directly"]
    F --> G{"Green?"}
    G -->|No| Y(["Report failures<br/>ask: WIP commit or stop"])
    G -->|Yes| H["4 · Commit + push<br/>explicit paths, project style"]
    H --> L
    L --> S["6 · Tidy-up summary"]
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,H,L,S night
    class C,E,G gate
    class X,Y stop
```

## Safety rails

![GoodNight safety rails](../images/goodnight-rails.svg)

| Rail | Checks | If it trips |
| --- | --- | --- |
| Branch | Not on `main`, `master` or a branch the project marks protected | No commit. Offers to create a branch |
| Secrets | API keys, tokens, passwords, private keys, a tracked `.env` | Unstages and warns |
| Forbidden settings | Any value the project names as never-commit (for example a live flag) | Stops and asks |
| Look before staging | Reads the diff, stages explicit paths only | Surfaces deleted tests, weakened checks or someone else's work |

## The worklog entry

If the project has no format of its own, the entry uses five headings:

```mermaid
flowchart LR
    A["TL;DR"] --> B["Shipped"] --> C["Open & blockers"] --> D["Decisions"] --> E["Next"]
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    class A,B,C,D,E night
```

- If today's file already exists, it appends under the right headings. It never overwrites someone else's lines.
- If the log location is unreachable, it skips the entry and says so in the summary.

## Tidy-up summary

| Line | Contains |
| --- | --- |
| Committed | Hash and one line per commit, plus push confirmation |
| Still open | Work left uncommitted on purpose, failing tests, TODOs touched today |
| Loose ends | Scratch files, half-done refactors, what to pick up first |
| Waiting on others | Reviews or decisions that block the next step |

## Install

```sh
mkdir -p ~/.claude/skills/goodnight
cp skills/goodnight/SKILL.md ~/.claude/skills/goodnight/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/goodnight'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/goodnight/SKILL.md (Join-Path $target 'SKILL.md')
```

## Tips

- Put your test command and protected branches in `CLAUDE.md`. The skill reads them in step 0.
- Name any never-commit values (live flags, prod URLs) in `CLAUDE.md` so rail 3 can check them.
- Fixes found during the wind-down go in "Loose ends", not into tonight's commit.
