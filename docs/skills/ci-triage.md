# CI Triage

[Skills guide](README.md) · [Skill file](../../skills/ci-triage/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/ci-triage`, or "why is CI red", "the job has been queued for ages" |
| **Purpose** | Find the cause of each failed or queued CI job, proved by a log line or command, with one next action per job |
| **Changes** | Nothing on the CI host. Runs the failing step locally to reproduce. The report goes under `tasks/ci-triage/` |
| **Stops when** | No current run exists for the target SHA, or a rerun, cancel or runner restart needs your yes |
| **Never** | Disables or skips a required check, marks a test skipped to go green, admin-merges past red, or deletes runs |
| **Pairs with** | `/delegate` for code fixes, `/verify` after the fix, `/integration-review` for combined-red trees, `/pr-review`, `/kaizen` for repeat flakes |
| **Multi-agent role** | Lead groups root causes and owns approvals. Workers diagnose one job each; a verifier re-checks every cited log line |

## What it sorts jobs into

| Class | Means |
| --- | --- |
| `code` | The change broke a test, build, type check or lint |
| `flaky` | Passed at the same SHA on another attempt, or on the project's flaky list |
| `infra` | Runner, disk, memory, network or service container |
| `config` | Workflow file, missing secret, token permission, runner image |
| `dependency` | A new upstream version or lockfile drift |
| `quota` | Rate limit or plan quota of a tool the job calls |
| `cancelled` | Superseded by a newer run, or stopped by the workflow's timeout |
| `unknown` | No log line, attempt or command proves a cause yet |
| `not-triggered` · `approval-gate` · `no-runner` · `concurrency` | Why a queued job never started |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>provider, required checks, runners, test command"] --> B["1 · Target + head SHA<br/>gh pr checks · gh run list"]
    B --> C{"Current run exists?"}
    C -->|No| X(["Blocked: report stale or missing run"])
    C -->|Yes| D["2 · Sort jobs by state"]
    D --> E{"Queued or failed?"}
    E -->|Queued| F["3 · Why not starting<br/>trigger, approval, runner, concurrency, quota"]
    E -->|Failed| G["4 · First real error<br/>--log-failed, classify cause"]
    G --> H["5 · Base branch + local repro<br/>exit code read directly"]
    F --> I["6 · Group root causes<br/>one next action per job"]
    H --> I
    I --> J{"Action needs approval?"}
    J -->|Yes| Y(["Ask you: rerun, cancel, runner restart"])
    J -->|No| K["Report"]
    Y --> K
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,F,G,H,I,K step
    class C,E,J gate
    class X,Y stop
```

A verdict is valid only for the SHA it was read at. A new push makes it stale. For a run id, the run's own head SHA is compared with its PR or branch tip, never with your local checkout.

When a PR only bumps a tool or library and untouched code now fails, the class is `dependency`: base passes because it has the old version, so fix the code on base first, then rebase the bump.

## In a multi-agent run

- **Up to about three failing jobs:** one agent does it all, so grouping stays honest.
- **More jobs:** one worker per failed or queued job, in a pipeline; each
  diagnosis goes straight to a verifier that re-fetches the log and checks the
  `first_error` line and any `flaky` or `infra` claim. Only grouping into root
  causes waits for all results.
- Workers return JSON that validates against
  [`output.schema.json`](../../skills/ci-triage/schemas/output.schema.json).
  Reruns, cancels, the report write, and any local repro without its own
  worktree go to `needs_lead`.
- Typical chain: `/ci-triage` → `/delegate` (fix) → `/verify` → `/quality-gate`.

## Install

```sh
mkdir -p ~/.claude/skills/ci-triage
cp -r skills/ci-triage/* ~/.claude/skills/ci-triage/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/ci-triage'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/ci-triage/* $target
```
