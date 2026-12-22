# Risk Register

[Skills guide](README.md) · [Skill file](../../skills/risk-register/SKILL.md) · [Multi-agent contract](../multi-agent-contract.md)

## At a glance

| | |
| --- | --- |
| **Command** | `/risk-register`, or "what could go wrong?", "review the risks" |
| **Purpose** | Keep one living, ranked list of future risks, each written as cause → event → impact, scored likelihood × impact and backed by evidence |
| **Changes** | The register (`tasks/risk-register/register.md` or the project's own) and a dated review snapshot, after you approve the changes |
| **Stops when** | It would create a register, close, accept or downgrade a risk, or name an owner. It asks you first |
| **Never** | Decides to accept a risk, deletes a row, invents a score or owner, or posts anything outward |
| **Pairs with** | /blockers (risks that already happened), /decision-log (record an acceptance), /prioritise and /delegate (turn mitigations into work), /security-architect-review and /architecture-review (deeper findings) |
| **Multi-agent role** | Worker per source area or project (collect and score). Lead dedupes, ranks, asks you and writes the register |

## The steps

```mermaid
flowchart TD
    A["0 · Clock + conventions<br/>register path, hard stops, decision log"] --> B["1 · Load the register"]
    B --> C{"Register found?"}
    C -->|No| C2["Draft a new one<br/>created only on approval"]
    C -->|Yes| D["2 · Collect signals<br/>incidents + backlog · concerns · time bombs · bus factor · CI · deps · other skills' reports"]
    C2 --> D
    D --> E["3 · Write as cause → event → impact<br/>dedupe against existing rows"]
    E --> F{"Already happened?"}
    F -->|Yes| F2["Issue: hand to /blockers<br/>mark row realised"]
    F -->|No| G["4 · Re-open cited sources, then score L × I<br/>same event? outcome matches? mitigation removes the cause?"]
    F2 --> G
    G --> H["5 · Rank + propose<br/>mitigation and proposed owner"]
    H --> I{"Close, accept, owner<br/>or new register?"}
    I -->|Yes| X(["Stop and ask you"])
    I -->|No| W["6 · Update register (lead)<br/>re-read first, keep history"]
    X --> W
    classDef step fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef stop fill:#fde8e8,stroke:#dc2626,color:#7f1d1d
    class A,B,C2,D,E,F2,G,H,W step
    class C,F,I gate
    class X stop
```

## How a risk is scored

| Score | Likelihood | Impact |
| --- | --- | --- |
| 1 | No sign it is building | Cosmetic |
| 3 | Has happened once, or conditions are present | A release slips or a feature breaks |
| 5 | Trigger date passed or under 2 weeks away | Money, security, legal or irreversible harm |

Likelihood looks three months ahead. Score = likelihood × impact (1–25). A row where nothing
observed shows the cause or trigger is present has its likelihood capped at 2 and is listed as unverified. Scores order the list; they are not
probabilities.

## In a multi-agent run

- One worker per source area (code and dependencies; delivery and CI; docs,
  worklogs and other skills' reports) or per registered project. New rows carry
  temporary ids like `api/N1`; only the lead assigns `R-` ids.
- A second worker re-scores each row blind to the first score as it arrives
  (pipeline). Dedupe and ranking wait for every unit (barrier).
- Every agent is read-only, so no worktrees are needed. Only the lead writes the
  register or asks you anything.
- Output validates against
  [`schemas/output.schema.json`](../../skills/risk-register/schemas/output.schema.json).

## Tips

- Run alone or unattended, it drafts a missing register and records the request to create it for you instead of asking.
- Each risk lists its past events with the cause seen in each, and an event with a different cause never raises the score. Likelihood 3 or more needs a same-cause event, a dated trigger or conditions observed present. Each past event also records its outcome, and only one that reached the claimed impact counts. Every rate in a row names its denominator, and every incident-record file found is listed (file names and a search of the text, source code excluded).
- A failing check only counts as blocking merges if it is in the default branch's required checks, which the run reads and records; otherwise merge-block impact is capped at 2.
- Name your hard stops in `CLAUDE.md`. Risks touching them score highest impact.
- Put an expiry date on every ignore or suppression. Dated triggers are the
  easiest risks to find and the most often missed.
