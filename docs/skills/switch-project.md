# Switch Project

[Skills guide](README.md) · [Skill file](../../skills/switch-project/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/switch-project <path or name>`, or "switch to the billing API" |
| **Purpose** | Park the current project with nothing lost, and start the next one from its own recorded state |
| **Changes** | One checkpoint file in the project you leave. Commits, stashes and pushes only if you approve |
| **Stops when** | The target is unknown or ambiguous (after parking the current project), or a commit would land on a protected branch |
| **Never** | Carries one project's content into the other, guesses a project path, or starts the next task |
| **Pairs with** | `/checkpoint` and `/resume` (it is both in one move), `/portfolio` for the project registry, `/ci-triage` for failing checks found in the target |
| **Multi-agent role** | Lead or worker. As a worker it writes only its assigned checkpoint path and returns JSON |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>checkpoint home, protected branches, registry"] --> C["1 · Survey current project<br/>branch · HEAD · status · stash · unpushed"]
    C --> D{"Uncommitted work?"}
    D -->|No| F["3 · Write checkpoint"]
    D -->|Yes| E["2 · Leave in place (default)<br/>WIP commit or stash only with approval"]
    E --> F
    F --> B{"Target known?"}
    B -->|No| Q(["Ask which project<br/>worker: partial + needs_lead"])
    B -->|Yes| G["4 · Prepare target, read-only<br/>instructions · last checkpoint · git -C log"]
    G --> H{"Checkpoint HEAD matches?"}
    H -->|No| I["Mark stale<br/>list commits since"]
    H -->|Yes| J["5 · Start-here brief"]
    I --> J
    J --> K(["Tell you how to open the session there"])
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef done fill:#dcfce7,stroke:#16a34a,color:#14532d
    class A,C,E,F,G,I,J work
    class B,D,H gate
    class Q stop
    class K done
```

## What the brief looks like

```text
Parked web-app: feat/login @ 3f2a91c · 3 dirty · 0 unpushed · checkpoint tasks/checkpoint/2026-12-20-1415-login-refresh.md
Open threads: token lifetime still waiting on product
billing-api: main @ 8c04d1e · checkpoint 2026-12-18 (stale: 2 commits since)
Start here: rerun the invoice rounding test after the two new commits   Test: pnpm test
Blockers: none found
Move: open a new session in ../billing-api, then /resume
```

## In a multi-agent run

- The two halves are independent: the **leave** side writes one file, the **enter**
  side only reads. A lead can run them as two workers in parallel and wait for both.
- To park several projects at once, give each leave worker its own checkpoint path.
- A separate verify agent re-runs `git status` and `git rev-parse` in the parked
  project and confirms the checkpoint matches before the lead says nothing was lost.
- Workers never commit, stash, push or stop processes. They return those steps in
  `needs_lead`, and the lead asks you.

## Tips

- A second checkpoint for the same task is re-checked, not copied, and says which file it supersedes.
- The checkpoint never names the project you are moving to.
- Keep a project registry (see `/portfolio`) so "switch to billing" resolves without asking.
- Name client-confidential material in each project's `CLAUDE.md`. The skill keeps it out of the other project's brief.
