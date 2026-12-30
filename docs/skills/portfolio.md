# Portfolio

[Skills guide](README.md) · [Skill file](../../skills/portfolio/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/portfolio`, or "how are all my projects doing?" |
| **Purpose** | One status table across the projects you registered, with a health value and a reason for each |
| **Changes** | Nothing by default. On request: a report file beside the registry, or a `git fetch` for fresh remote state |
| **Stops when** | No registry exists. It shows the format and asks which paths to register |
| **Never** | Scans the disk for projects, reads an unregistered project, commits, pushes or fixes anything |
| **Pairs with** | [GoodMorning](goodmorning.md) before it; `/prioritise`, `/blockers` and `/switch-project` after it |
| **Multi-agent role** | Lead reads the registry and renders; one worker per project returns the JSON contract |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>find the registry"] --> B{"Registry found?"}
    B -->|No| X(["Blocked: show the format<br/>ask which paths to register"])
    B -->|Yes| C["1 · Reachable?<br/>path exists, is a git repo"]
    C -->|No| U["Mark unknown, with the error"]
    C -->|Yes| D["2 · Local git state<br/>status · last commit · worktrees · stashes"]
    D --> E{"gh available<br/>and repo set?"}
    E -->|Yes| F["3 · Remote state<br/>open PRs · checks · default-branch CI"]
    E -->|No| G["Remote fields unverified"]
    F --> H["4 · Worklog + blockers<br/>newest entry only"]
    G --> H
    H --> I["5 · Health<br/>red · amber · green · unknown, with reason"]
    U --> R["6 · Report<br/>red first, Needs attention (max 5)"]
    I --> R
    classDef work fill:#e0f2fe,stroke:#0284c7,color:#075985
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef soft fill:#fef3c7,stroke:#d97706,color:#78350f
    class A,C,D,F,H,I,R work
    class B,E gate
    class X stop
    class U,G soft
```

## Health rules

| Health | When |
| --- | --- |
| Red | Default-branch CI failing, or a stated blocker with no owner |
| Amber | Failing PR checks, uncommitted work on the default branch, unpushed commits, nothing new in 7+ days, or no CI result for the default branch |
| Green | None of the above, with local and remote state both read |
| Unknown | Not enough could be read to decide |

A project whose remote state was not checked is never green.

Default-branch CI is read from push-triggered runs only, so bot and scheduled
runs do not turn a project red; the newest run of each workflow counts, worst
wins. The default branch comes from GitHub when it disagrees with a stale local
`origin/HEAD`. "Failing" means a `FAILURE`, `ERROR` or `TIMED_OUT` check;
cancelled and skipped checks do not count. A worklog outside the repo is not
read and is listed as unverified.

## The registry

Only projects listed in `~/.claude/portfolio/projects.yaml` (or a registry your
project instructions name) are read. Each entry needs `name` and `path`; `repo`,
`worklog`, `blockers`, `default_branch` and `visibility` are optional. Adding or
widening an entry needs your yes.

## In a multi-agent run

- The lead reads the registry and gives each worker one entry. Workers do not
  share files, so no worktrees are needed. Under about four projects it runs as
  a single agent.
- Results go through a pipeline: each is checked as it arrives. An independent
  verifier re-runs the command a red or green rests on; a mismatch becomes
  unknown. If the verifier itself fails, the project is kept but marked partial.
- Without a fetch, ahead/behind are as old as the last fetch (the `FETCH_HEAD`
  file's time), and the report says so.
- Only the final ordering and the Needs attention list wait for every project.
- Workers return JSON matching
  [`output.schema.json`](../../skills/portfolio/schemas/output.schema.json).
  Saving the report and editing the registry stay with the lead.
