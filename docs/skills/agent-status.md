# Agent Status

[Skills guide](README.md) · [Skill file](../../skills/agent-status/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/agent-status`, or "what are the agents doing?" |
| **Purpose** | One evidence-backed state per registered agent or job: running, needs review, blocked, failed, stale, done |
| **Changes** | Nothing by default. Lead may `git fetch --prune` and, on request, write `tasks/agent-status/<date>-<slug>.md` |
| **Stops when** | No registry exists (reports what git shows), or a probe would leave the repository without your approval |
| **Never** | Starts, stops, messages or re-runs an agent, job or CI run. Never reads other sessions it was not given |
| **Pairs with** | `/parallel-plan` and `/delegate` register the work; `/agent-review`, `/integration-review` and `/ci-triage` act on what it finds |
| **Multi-agent role** | Lead or worker. Workers probe one repository or worktree each (a worker given the whole job does the lead's steps too) and return the JSON schema |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>registry location, CI provider, stale threshold"] --> B["1 · Build the registry<br/>packets · plans · worktrees · branches · session jobs"]
    B --> C{"Anything registered?"}
    C -->|No| U(["Report git-visible worktrees as unregistered<br/>status: partial"])
    C -->|Yes| D["2 · Probe each entry<br/>git status/log · gh pr · gh run · output files"]
    D --> E{"Source reachable?"}
    E -->|No| K["Mark unknown<br/>list under Not reachable"]
    E -->|Yes| F["3 · Classify<br/>first matching rule wins"]
    F --> G{"failed / blocked / stale?"}
    G -->|Yes| V["Verify: re-run the probe<br/>mismatch becomes unknown"]
    G -->|No| R
    V --> R["4 · Report<br/>table · counts · needs you · next skill"]
    K --> R
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,R work
    class V,K assure
    class C,E,G gate
    class U stop
```

## States

Checked in this order; the first match wins. Whether an entry is registered (named by a packet, plan or sprint log) is a separate flag, so an unregistered PR with red CI still shows as `failed`.

| State | Means |
| --- | --- |
| `done` | Valid output with `status: ok`, merged PR, or job exited 0 |
| `abandoned` | PR closed unmerged, or branch archived or superseded, nothing uncommitted |
| `failed` | Non-zero exit, `status: failed`, or red CI on the latest head |
| `blocked` | `status: blocked`, open `needs_lead`, or PR conflicts |
| `needs_review` | Open PR with green CI, or `partial` output awaiting the lead |
| `running` | Activity inside the stale threshold |
| `stale` | Work in flight (open PR, uncommitted work, commits not on base, in-progress claim), quiet past the threshold, under 7 days |
| `dormant` | Same, quiet 7 days or more |
| `unknown` | No source could be reached |

The threshold is the project's if stated; otherwise 12h when a sprint log from the last 24h exists, else 2h. A log line saying "finished" is not evidence. If it disagrees with git, the report shows the contradiction.

## In a multi-agent run

- Under about five entries it runs as a single agent; probes are cheap.
- Larger runs fan out one worker per repository or worktree, as a pipeline. Workers only read, so no worktree isolation is needed, and they skip `git fetch`.
- Any entry reported `failed`, `blocked`, `stale` or `dormant` is re-probed a second time before it reaches you: by the lead or a second agent, or by a lone worker for its own entries.
- Worker output validates against [`schemas/output.schema.json`](../../skills/agent-status/schemas/output.schema.json).
- The lead owns the merged report and any file write.

## Install

```sh
mkdir -p ~/.claude/skills/agent-status
cp -R skills/agent-status/. ~/.claude/skills/agent-status/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/agent-status'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item skills/agent-status/* $target -Recurse -Force
```
