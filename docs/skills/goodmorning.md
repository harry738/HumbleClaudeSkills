# GoodMorning

[Skills guide](README.md) · [Skill file](../../skills/goodmorning/SKILL.md) · Next: [GoodNight](goodnight.md)

![GoodMorning banner](../images/banner-goodmorning.svg)

## At a glance

| | |
| --- | --- |
| **Command** | `/goodmorning`, or "catch me up", "where are we", "daily brief" |
| **Purpose** | Reload context at the start of a session and rank what is blocking you |
| **Reads** | Worklog or journal, handover inbox, git state, a cheap health check |
| **Writes** | Nothing. It may run `git fetch --prune`, which updates remote-tracking refs |
| **Ends with** | "Anything you want to add to today's priorities before we start?" |
| **Pairs with** | [GoodNight](goodnight.md) writes the worklog this skill reads. [Handover](handover.md) replies show up in the brief |

## What the brief looks like

![Example GoodMorning output](../images/terminal-goodmorning.svg)

Every brief has the same six blocks in the same order:

![Sections of the GoodMorning brief](../images/goodmorning-brief.svg)

## How it works

```mermaid
flowchart TD
    A["Read the clock<br/>date / Get-Date"] --> B["Learn the project<br/>CLAUDE.md · AGENTS.md · README · memory"]
    B --> C{"Which sources exist?"}
    C --> W["Worklog<br/>latest entry, any age"]
    C --> I["Handover inbox<br/>new replies and asks"]
    C --> G["Git<br/>status · log · fetch · behind/ahead"]
    C --> R["Running state<br/>health endpoint or status command"]
    W & I & G & R --> S{"Anything surprising<br/>in git?"}
    S -->|Yes| T["Run tests once"]
    S -->|No| P["Skip tests"]
    T --> BR["Build the brief"]
    P --> BR
    BR --> Q["Ask what to add"]
    Q --> U(["You decide the day"])
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef src fill:#ffffff,stroke:#d97706,color:#78350f
    class A,B,BR,Q morning
    class C,S gate
    class W,I,G,R,T,P src
```

### When a source is missing

The brief never fails because one source is down. It says so in a line and moves on.

| Source | If it is missing | Shown as |
| --- | --- | --- |
| Worklog | Fall back to recent git history | "No worklog; summary from git log" |
| Handover inbox | Skip the inbox scan | "No handover folder documented" |
| Remote | Skip fetch and ahead/behind | "No remote configured" |
| Health check | Skip running state | "No running service / couldn't reach it from here" |
| Old worklog | Still used, but flagged | "Last entry is 6 days old" |

## How blockers are ranked

```mermaid
flowchart LR
    A["1 · Time-gated<br/>a window closes today"] --> B["2 · Needs you<br/>a decision only you can make"] --> C["3 · Standing<br/>parked, nice-to-have"]
    style A fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    style B fill:#fff1d6,stroke:#d97706,color:#78350f
    style C fill:#f1f5f9,stroke:#64748b,color:#334155
```

- A gated item that is not today is labelled plainly: "tomorrow, not today".
- Each blocker gets what it is, why it blocks, and the next action if there is an obvious one.
- A light day is reported as a light day. No made-up busywork.

## Rules it follows

| Rule | Why |
| --- | --- |
| Read-only | A brief is not a work session. You decide what to act on |
| Checks beat notes | A worklog saying "deployed" is a claim. Git log or the health endpoint wins, and mismatches are pointed out |
| No made-up replies | If a source could not be reached, the brief says so |
| Tests only on surprise | The last commit already ran them. Re-running slows the brief |

## Install

```sh
mkdir -p ~/.claude/skills/goodmorning
cp skills/goodmorning/SKILL.md ~/.claude/skills/goodmorning/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/goodmorning'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/goodmorning/SKILL.md (Join-Path $target 'SKILL.md')
```

## Tips

- Keep a worklog. Add its path to `CLAUDE.md` so the brief finds it without guessing.
- Document your health check command in `CLAUDE.md` too. One cheap command is enough.
- Run [GoodNight](goodnight.md) at the end of each session. It writes the entry this brief reads first.
