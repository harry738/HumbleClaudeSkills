# Documentation Sync

[Skills guide](README.md) · [Skill file](../../skills/documentation-sync/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/documentation-sync <files>`, or "the README is out of date" |
| **Purpose** | Check every factual claim in the named docs (commands, paths, links, env vars, settings, versions, counts, status lines) against the repository, then fix the stale ones |
| **Changes** | Doc files in scope, only the edits you approve. Saves a report under `tasks/documentation-sync/` if you agree |
| **Stops when** | No docs are named or found, a fix needs a regenerate command or an owner decision (always so when it would loosen a safety rule or limit), or the doc may be right and the code wrong |
| **Never** | Edits code to match a doc, rewrites historical records, hand-edits generated files, or pushes |
| **Pairs with** | [Drift Check](drift-check.md) when a spec may be the correct side (an approved drift-check spec fix is applied here; an ADR goes to Decision Log as a supersession) · [Roadmap](roadmap.md) for commitments · [Context Audit](context-audit.md) for agent instructions · [Decision Log](decision-log.md) for owner rulings |
| **Multi-agent role** | Lead scopes and approves; one worker per doc file checks, a second re-checks, workers in their own worktrees apply |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>doc locations, generated files, doc tests"] --> B{"Docs in scope?"}
    B -->|No| X(["Blocked: list doc files, ask"])
    B -->|Yes| C["1 · Fix the snapshot<br/>branch + SHA, classify each file"]
    C --> D["2 · Extract claims<br/>command · path · link · env · setting · count · status"]
    D --> E["3 · Check against the authority<br/>manifest · git ls-files · git grep · registry"]
    E --> E2["Reverse check<br/>real vs listed set, sizes recorded"]
    E2 --> F{"Doc wrong, or code?"}
    F -->|Code may be wrong| Y(["Hand to /drift-check"])
    F -->|Doc stale| G["4 · Propose exact edits<br/>worst first"]
    G --> H{"Approved?"}
    H -->|No| R["Report only"]
    H -->|Yes| I["Apply smallest span<br/>regenerate, never hand-edit generated"]
    I --> J["5 · Re-check + diff numstat"]
    J --> R
    classDef know fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,C,D,E,E2,G,I,J,R know
    class B,F,H gate
    class X,Y stop
```

## Verdicts

| Verdict | Means |
| --- | --- |
| Current | The claim matches the repository |
| Stale | It was true once; the repository has moved on |
| Broken | A dead link, missing path or missing anchor, or a table, list or code fence that does not render |
| Undocumented | The code has it (a setting, an env var) and the doc omits it. Up to 10 get one finding each; beyond that one finding carries the total and the full list, and the doc records real, listed and missing counts |
| Unverifiable | The source it needed, such as live config or an external URL, was out of reach. A source that was reachable but not opened is not this; it is opened, or listed as unchecked |
| Skipped | A historical record (changelog entry, ADR, journal); never rewritten |

## In a multi-agent run

- The lead fixes the scope and a SHA, then gives each worker one doc file and
  a mode: `report` (read-only, shared checkout) or `apply` (own worktree).
- Each file moves through check, verify, then apply as soon as it is ready. The
  verifier re-runs the authority check for every `stale`, `broken` and
  `undocumented` verdict, checks the proposed replacement text against the
  code (each statement is listed with its source, and any pointer it adds is
  opened), and corrects any it cannot reproduce. Those are not edited.
- Apply workers edit only their own file and may commit on their own branch.
  The lead merges the branches one at a time, then fixes anchor links that
  cross files.
- Under about five files or forty claims it runs as a single agent.

## Install

```sh
mkdir -p ~/.claude/skills/documentation-sync
cp -r skills/documentation-sync/. ~/.claude/skills/documentation-sync/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/documentation-sync'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/documentation-sync/* $target
```
