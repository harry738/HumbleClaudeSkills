# Quality Gate

[Skills guide](README.md) · [Skill file](../../skills/quality-gate/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/quality-gate`, or "is this done?", "gate this PR" |
| **Purpose** | Judge whether the evidence offered really shows each acceptance criterion met at the commit being gated |
| **Changes** | Nothing in the code. May re-run a recorded check locally. The verdict goes under `tasks/quality-gate/` |
| **Stops when** | There are no criteria to gate against, or a waiver or costly re-run needs your yes |
| **Never** | Waives a criterion itself, approves or merges a PR, edits tests, or rewords a criterion |
| **Pairs with** | `/specify` and `/verify` before, `/ci-triage` and `/delegate` for the gaps, `/release-readiness` after |
| **Multi-agent role** | Lead owns the verdict and waivers. Workers grade one criterion each, and a second agent tries to refute every `met` |

## What makes evidence count

| Test | Question | Fails when |
| --- | --- | --- |
| Relevance | Does it test *this* criterion? | The test mocks the code under test, or only asserts "no error" |
| Freshness | Was it produced at the gated SHA? | Older run, and the criterion's files changed since |
| Provenance | Did anyone see it? | Only claimed by an agent or person, nothing to inspect |
| Outcome | Does it show the *Then*, unhappy paths included? | A green suite with no assertion on the behaviour |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>Definition of Done, required checks, waiver rules"] --> B["1 · Target SHA + criteria<br/>spec, issue, PR body, plan"]
    B --> C{"Any criteria?"}
    C -->|No| X(["Blocked: offer /specify"])
    C -->|Yes| D["2 · Collect offered evidence<br/>tag provenance and SHA"]
    D --> E["3 · Grade each criterion<br/>relevance · freshness · provenance · outcome"]
    E --> F{"Waiver or costly re-run needed?"}
    F -->|Yes| Y(["Ask you"])
    F -->|No| G["4 · Verdict<br/>pass · waivers · insufficient · fail"]
    Y --> G
    G --> H["Next action per gap<br/>/verify · /ci-triage · /delegate · /specify"]
    classDef step fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,D,E,G,H step
    class C,F gate
    class X,Y stop
```

Only a `must` criterion that is not met fails the gate. An unmet `should` or
`may` waits for your acceptance, and a criterion the spec contradicts is
`untestable`. Re-runs happen in a detached scratch worktree at the head SHA (after your yes),
so untracked reports never block them. A verdict holds for one head SHA. When the head moves, criteria whose files
changed are re-graded or the verdict is marked stale.

## In a multi-agent run

- **Up to about ten criteria:** one agent grades them all.
- **More, or criteria spanning services:** one worker per criterion, as a
  pipeline. Workers return `verdict: not_decided`; the lead sets the overall
  verdict once every grade is in (a barrier).
- **Refute pass:** a second agent re-reads the cited test and SHA for every
  `met` grade. A refuted grade drops to `insufficient` before the lead decides.
- Workers return JSON valid against
  [`output.schema.json`](../../skills/quality-gate/schemas/output.schema.json).
  Waiver requests, recording a granted waiver in `/decision-log`, costly
  re-runs and the report write go to `needs_lead`.
- Hand-off fields name skills as `/name` (for example
  `next_action.skill: /verify`), like every other skill's schema.
- Typical chain: `/agent-review` → `/integration-review` → `/verify` →
  `/quality-gate` → `/release-readiness`.

## Install

```sh
mkdir -p ~/.claude/skills/quality-gate
cp -r skills/quality-gate/* ~/.claude/skills/quality-gate/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/quality-gate'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/quality-gate/* $target
```
