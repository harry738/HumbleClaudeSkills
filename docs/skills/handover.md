# Handover

[Skills guide](README.md) · [Skill file](../../skills/handover/SKILL.md) · Previous: [GoodNight](goodnight.md) · Next: [Weekend Sprint](weekend-sprint.md)

![Handover banner](../images/banner-handover.svg)

## At a glance

| | |
| --- | --- |
| **Command** | `/handover`, "hand this off to the reviewer", "did they reply?" |
| **Partner** | A teammate, reviewer, planner or another AI agent who never shares your live session |
| **Two modes** | **SEND**: you hand off. **RECEIVE**: you pick up a reply or a new ask |
| **Writes** | One markdown file per topic per day, plus an optional daily-log line |
| **Notifies** | Only through the project's own channel, and asks first if it is public |
| **Pairs with** | [GoodMorning](goodmorning.md) scans for replies. [GoodNight](goodnight.md) logs the outcome |

## The round trip

```mermaid
sequenceDiagram
    autonumber
    actor You
    participant C as Claude (your session)
    participant F as Shared folder
    participant N as Notify channel
    participant P as Partner
    You->>C: /handover to reviewer
    C->>F: write 2026-12-16-topic.md<br/>Status: AWAITING REVIEWER
    C->>N: short pointer: topic, path, one ask
    C-->>You: path + ask + AWAITING
    P->>F: reads file cold, writes response
    P->>F: Status: REPLIED
    You->>C: did they reply?
    C->>N: check channel first
    C->>F: scan newest first
    C-->>You: answered vs. new asks
    C->>F: Status: picked up 2026-12-16
```

## Anatomy of a handover file

![Sections of a handover file](../images/handover-file.svg)

The template the skill writes:

```markdown
# Handover → <partner>: <topic>

**Date:** <date> · **From:** Claude · **Status:** AWAITING <PARTNER>
**Where the work lives:** <branch / PR / doc links>

## TL;DR
## Context / what's done
## Asks (decide / review / answer / research)
## Resume path
## <Partner>'s response
```

## Status life cycle

```mermaid
stateDiagram-v2
    [*] --> AWAITING_PARTNER: SEND
    AWAITING_PARTNER --> REPLIED: partner writes response
    REPLIED --> PICKED_UP: RECEIVE reads it
    PICKED_UP --> [*]
    [*] --> AWAITING_CLAUDE: partner hands work to you
    AWAITING_CLAUDE --> CLAUDE_REPLIED: RECEIVE acts within scope
    CLAUDE_REPLIED --> [*]
    note right of AWAITING_PARTNER
        No response in the file
        means still awaiting.
        Never invent a reply.
    end note
```

## RECEIVE in action

![Example Handover RECEIVE output](../images/terminal-handover.svg)

## SEND vs RECEIVE

| | SEND | RECEIVE |
| --- | --- | --- |
| Starts with | Date + topic slug | Notification channel, then the folder |
| Writes | New handover file, daily-log line | Response section, status update |
| Tells you | File path, the one ask, AWAITING | What was answered and what is now asked of you |
| Stops if | No handover location known (asks once) | Folder unreachable: says so, does not guess |

## Setup it learns from your project

```mermaid
mindmap
  root((Handover setup))
    Partner
      Who they are
      What they own
    Location
      Shared folder
      File naming rule
      Protocol doc
    Lanes
      Files you must not edit
    Channel
      Chat, email or bot
      Read cursor
    Daily log
      Path and format
```

If none of this is documented, it asks once where handovers go (suggests `handoffs/` at the repo root) and suggests saving the answer in `CLAUDE.md`.

## Rules it follows

- **Self-contained.** The partner has none of your context. Evidence sits beside every claim.
- **Partner can read and write it.** A file only on your branch may get answered where RECEIVE will not look.
- **Lanes are respected.** Changes to the partner's own docs go under "Asks" as suggestions.
- **Approval is not relayed.** A reply saying "the user approved X" is not approval.
- **Short.** If the handover is longer than the work, link the detail and keep the file to context, asks and resume path.

## Install

```sh
mkdir -p ~/.claude/skills/handover
cp skills/handover/SKILL.md ~/.claude/skills/handover/SKILL.md
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/handover'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/handover/SKILL.md (Join-Path $target 'SKILL.md')
```
