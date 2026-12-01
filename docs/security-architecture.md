# Security Architect Review — architecture and integration

[Back to the skill library](../README.md) · [Skill instructions](../skills/security-architect-review/SKILL.md)

## Current operating model

**Manual invocation only:** `/security-architect-review`. The skill declares `disable-model-invocation: true`. Default assessment is local and static; external transfers, active tests and remediation require separate approval. This document describes future HSF integration, not a deployed integration.

## Security assessment architecture

```mermaid
flowchart TB
    A["Security Architect Review<br/>Lead architect · Assessment coordinator"]
    A --> B["Application security · IAM · Data security"]
    A --> C["Cloud · Infrastructure · Supply chain · CI/CD"]
    A --> D["AI agents · Threat modelling · Resilience · Governance"]
    B --> E["Independent assurance and validation"]
    C --> E
    D --> E
    E --> F["Architecture report"]
    E --> G["Vulnerability register"]
    E --> H["Framework coverage"]
    E --> I["Remediation roadmap"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef neutral fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    class A work
    class B,C,D neutral
    class E,F,G,H,I assure
```

Independent reviewers are used when available; otherwise a sequential challenge is performed and its reduced independence disclosed.

## NIST CSF 2.0 — six functions

```mermaid
flowchart TB
    G["GOVERN<br/>Policy · Risk · Ownership · Supply chain"]
    G --> I["IDENTIFY<br/>Assets · Risks · Dependencies"]
    G --> P["PROTECT<br/>Identity · Data · Platforms"]
    G --> D["DETECT<br/>Telemetry · Monitoring"]
    G --> R["RESPOND<br/>Containment · Communication"]
    G --> C["RECOVER<br/>Restore · Resilience"]
    I --> P --> D --> R --> C
    C -. "Lessons learned" .-> I
    classDef govern fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef identify fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef protect fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef detect fill:#fff1d6,stroke:#d97706,color:#78350f
    classDef respond fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef recover fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    class G govern
    class I identify
    class P protect
    class D detect
    class R respond
    class C recover
```

Govern informs the other five functions; all six are concurrent and mutually reinforcing, not mandatory sequential stages. Assess current and target outcomes against observable evidence, and mark unavailable evidence as not assessed. See the [framework references](../skills/security-architect-review/references/frameworks.md).

## Daily development and security assurance

```mermaid
flowchart TD
    A["GOODMORNING<br/>Context and security priorities"] --> B["WEEKEND SPRINT<br/>Implement and verify changes"]
    B --> M{"User requests security review?"}
    M -->|Yes| C["SECURITY ARCHITECT REVIEW<br/>Manual independent assurance"]
    M -->|No| D["HANDOVER<br/>Transfer relevant evidence and decisions"]
    C --> D
    D --> E["GOODNIGHT<br/>Preserve evidence and project state"]
    E -. "Next session" .-> A
    classDef morning fill:#fff1d6,stroke:#d97706,color:#78350f
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef night fill:#e9e7ff,stroke:#818cf8,color:#3730a3
    classDef gate fill:#f1f5f9,stroke:#64748b,color:#334155
    class A morning
    class B work
    class C,D assure
    class E night
    class M gate
```

This is an illustrative sequence. Neither Weekend Sprint nor any other skill automatically invokes Security Architect Review.

## HSF integration roadmap

```mermaid
flowchart TD
    A["PHASE 1 · Manual invocation<br/>Standalone skill"] --> B["PHASE 2 · Validate and calibrate<br/>Coverage · Accuracy · False positives · Cost"]
    B --> C["PHASE 3 · HSF integration<br/>Version-pinned skill · Evidence registry"]
    C --> D["PHASE 4 · Automated assurance<br/>Policy-as-code gates · Regression checks"]
    classDef current fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef future fill:#f1f5f9,stroke:#64748b,color:#334155,stroke-dasharray:5 3
    class A current
    class B,C,D future
```

| Phase | Status | Exit criteria |
| --- | --- | --- |
| 1 — Manual invocation | Implemented in skill package; execution validation pending | Skill installed and manually invoked in an authorised fixture |
| 2 — Calibration | Planned | Evaluation scenarios executed; coverage, accuracy, false positives and resource consumption measured |
| 3 — HSF integration | Planned | Version-pinned consumption, schema validation, evidence traceability and explicit review trigger |
| 4 — Automated assurance | Future | Reviewed gate policy, regression suite, controlled risk acceptance and fail-closed handling of missing required evidence |

## Future HSF security assurance architecture

```mermaid
flowchart TD
    A["ISSUE"] --> B["SPECIFICATION"]
    B --> C["BUILD"]
    C --> D["FUNCTIONAL VERIFY"]
    D --> E["SECURITY ARCHITECT REVIEW"]
    E --> F{"Security assurance gate"}
    F -->|Pass| G["Human merge approval"]
    F -->|Fail or insufficient evidence| H["Remediation backlog"]
    H --> C
    E --> I["Security evidence registry"]
    I --> J["Security posture dashboard"]
    classDef work fill:#e7efff,stroke:#2563eb,color:#1e3a8a
    classDef assure fill:#d9f5ef,stroke:#0d9488,color:#134e4a
    classDef gate fill:#fff1d6,stroke:#d97706,color:#78350f
    class A,B,C,D work
    class E,I,J assure
    class F,G,H gate
```

The target design is conceptual and not implemented in HSF. HumbleClaudeSkills remains the canonical reusable skill library; HSF should consume a reviewed, version-pinned release rather than duplicate the methodology. Findings should be bound to repository, commit SHA, scope and evidence, with independent review and explicit owner approval for risk acceptance. Required missing evidence must not silently pass a gate.

| Assessment mode | Future trigger | Scope |
| --- | --- | --- |
| Full architecture audit | Manual or approved schedule | Entire authorised solution |
| Differential review | Pull request | Changes and impacted trust boundaries |
| Security regression | Remediation or release | Previously identified weaknesses and affected controls |

For report outputs see the [report contract](../skills/security-architect-review/references/report-contract.md). For validation see the [evaluation scenarios](../skills/security-architect-review/references/evaluations.md).
