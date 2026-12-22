# PR Review

[Skills guide](README.md) · [Skill file](../../skills/pr-review/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/pr-review`, `/pr-review 214`, or "review my diff before I merge" |
| **Purpose** | Find the defects that break on real inputs, the callers a change silently breaks, and code that will be hard to change, each with a file:line and a failure scenario |
| **Changes** | Nothing in the PR. Runs the project's tests in a clean tree; the report goes under `tasks/pr-review/` |
| **Stops when** | There is no target or diff, or posting the review to the PR needs your yes |
| **Never** | Posts, approves, pushes, merges, edits the PR's files or re-runs CI without approval |
| **Pairs with** | `/specify` and `/build-plan` for intent, `/integration-review` across branches, `/ci-triage` for red jobs, `/security-architect-review` for security-heavy changes, `/delegate` for the fixes |
| **Multi-agent role** | Lead runs it whole for small changes. Workers review one file group each, and an independent agent tries to refute every serious finding |

## Severities

| Severity | Means | Example |
| --- | --- | --- |
| blocking | Wrong result, data loss, crash, broken caller, security hole | Retry re-sends after a 409 and duplicates the upload |
| should-fix | Likely bug, missing test, project-rule violation | New branch has no test that fails without it |
| nit | Style or naming | Misleading variable name |
| question | Intent unclear, asked rather than asserted | "Should an empty list return 0 or throw?" |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>test command, review rules, protected areas"] --> B["1 · Target + SHAs<br/>PR, branch or local diff"]
    B --> C{"Anything to review?"}
    C -->|No| X(["Blocked: say what to pass"])
    C -->|Yes| D["2 · Read the intent<br/>PR body, issue, spec, commits"]
    D --> E["3 · Size the change<br/>numstat vs -w, skip generated"]
    E --> F["4 · Review each file group<br/>correctness, contract, tests, rules, docs vs code, maintainability"]
    F --> G["5 · Run checks<br/>or read CI as reported"]
    G --> H["6 · Verify findings<br/>try to refute each one"]
    H --> I["7 · Verdict + report"]
    I --> J{"Post to the PR?"}
    J -->|You approve| K(["gh pr review with the shown text"])
    J -->|No| L(["Report only"])
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    classDef done fill:#dcfce7,stroke:#16a34a,color:#14532d
    class A,B,D,E,F,G,H,I step
    class C,J gate
    class X stop
    class K,L done
```

The review is valid for the recorded head SHA only. A push after it makes it stale.

## In a multi-agent run

- **Small changes (under about 400 lines):** one agent does it all. One reader
  holding the whole change is where broken callers get found.
- **Larger changes:** one worker per file group (a module plus its tests) in a
  pipeline; each group's serious findings go straight to an independent
  verifier told to refute them; the verifier replies in a fixed shape
  (`{id, verdict: confirmed|plausible|refuted, evidence: [file:line], reason}`,
  `$defs/refutation` in the schema), so the verdict stage reads fields, not prose. Dedupe, ranking and the verdict wait for all of
  them (a barrier).
- A worker given the whole PR does every step and returns a real verdict; one
  given a file group returns verdict `none` and leaves the open-PR loop to the lead. Step 2 runs a fixed loop over every other
  open PR (ancestor of the head, or named in its commits) and records each in
  `related_prs` with any merge condition; step 4 lists every doc statement it
  checked against the code in `doc_claims`; and step 6 re-reads the cited line of every
  finding, nits and questions included.
- Workers return JSON that validates against
  [`output.schema.json`](../../skills/pr-review/schemas/output.schema.json).
  Posting the review and writing the report go to `needs_lead`.
- Typical chain: workers build → `/agent-review` → `/pr-review` →
  `/integration-review` → `/verify`.

## Install

```sh
mkdir -p ~/.claude/skills/pr-review
cp -r skills/pr-review/* ~/.claude/skills/pr-review/
```

Windows PowerShell:

```powershell
$target = Join-Path $HOME '.claude/skills/pr-review'
New-Item -ItemType Directory -Force -Path $target | Out-Null
Copy-Item -Recurse skills/pr-review/* $target
```
