# Release Readiness

[Skills guide](README.md) · [Skill file](../../skills/release-readiness/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/release-readiness`, or "are we ready to release v2.3?" |
| **Purpose** | A GO / GO WITH CONDITIONS / NO-GO / UNKNOWN verdict for one pinned commit SHA, with evidence for every criterion |
| **Changes** | Nothing in the code or the release. Fetches tags, reads CI and issues, may run the test and audit commands. The report goes under `tasks/release-readiness/` |
| **Stops when** | No candidate can be found, the candidate moves mid-check, or a project hard stop is met |
| **Never** | Deploys, tags, creates a release, bumps a version, merges, pushes or re-runs CI |
| **Pairs with** | `/verify` and `/quality-gate` before it, `/ci-triage` for red CI, `/documentation-sync` for the changelog, `/decision-log` for waivers |
| **Multi-agent role** | Lead pins the SHA and issues the verdict. Workers check one criterion group each, and a verifier re-checks every blocking pass and fail |

## The criteria

| Id | Criterion | Blocking |
| --- | --- | --- |
| RR-01 | Candidate identity: on the release branch, on the remote, tag free | yes |
| RR-02 | CI green on this exact SHA | yes |
| RR-03 | Tests pass at this SHA | yes |
| RR-04 | Version and changelog | no |
| RR-05 | Migrations ordered; every destructive step guarded; reversible, or forward-only on purpose (a project rollback policy counts) | yes |
| RR-06 | New config and env keys documented, with a default or marked required; a key that switches on spending, orders, outbound calls or telemetry by default fails unless documented as intended | yes |
| RR-07 | Dependency changes and audit | no |
| RR-08 | No open release blockers | yes |
| RR-09 | Upstream `/verify` and `/quality-gate` evidence for this SHA | no, unless the gate failed or a must criterion is not met at this SHA |
| RR-10 | Rollback path | yes |
| RR-11 | Deploy window and freeze rules | no |

Each breaking-change candidate says whether it is in the candidate delta (`in_delta`). The report goes in the lead's own checkout. Dependency majors and new config keys are extracted from the manifest and `.env` diffs, not sampled; a list that is not exhaustive starts with `partial:`.

A project's own release checklist replaces the criteria above. No evidence is
`unknown`, never `pass`.

Criteria are judged on the release range (previous release to the SHA). The
report also counts the candidate delta (release branch to the SHA) and, when the
SHA is not yet on the release branch, adds an **If merged** line of what would
still fail. Open PRs that are not release blockers are listed as context only.

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>release branch, tags, version, changelog"] --> B["1 · Pin candidate SHA<br/>fetch tags, previous release"]
    B --> C{"Candidate found?"}
    C -->|No| X(["Blocked: ask which ref"])
    C -->|Yes| D["2 · Scope the range<br/>migrations, config, deps, API removals"]
    D --> E["3 · Check RR-01 to RR-11<br/>verdict, observed, source"]
    E --> F{"Blocking fail?"}
    F -->|Yes| N(["NO-GO"])
    F -->|No| G{"Blocking unknown?"}
    G -->|Yes| U(["UNKNOWN"])
    G -->|No| H{"Non-blocking gaps?"}
    H -->|Yes| C2(["GO WITH CONDITIONS"])
    H -->|No| OK(["GO"])
    N --> R["5 · Report + hand-offs"]
    U --> R
    C2 --> R
    OK --> R
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef go fill:#dcfce7,stroke:#16a34a,color:#14532d
    class A,B,D,E,R step
    class C,F,G,H gate
    class X,N,U stop
    class C2,OK go
```

## In a multi-agent run

- **One component, modest range:** one agent does it all; the checks are quick reads.
- **Several components or a large range:** the lead pins the SHA once, fans out
  one worker per criterion group or component, and a second agent re-checks that
  group's blocking passes and fails as the next pipeline stage. A disputed or
  unverified claim counts as `unknown`. The only barrier is the verdict.
- Workers return JSON that validates against
  [`output.schema.json`](../../skills/release-readiness/schemas/output.schema.json)
  with `verdict: "not_assessed"`. Waivers, scratch-worktree test runs and the
  report write go to `needs_lead`.
- Typical chain: `/integration-review` → `/verify` → `/quality-gate` →
  `/release-readiness` → the user releases.
